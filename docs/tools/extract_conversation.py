#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""从 WorkBuddy 本地会话 jsonl 提取脱敏后的逐轮对话记录（Markdown）。

用法：
    python3 docs/tools/extract_conversation.py \
        --session /path/to/<session>.jsonl \
        --out evidence/raw-conversation \
        --name "2026-12-16_V4.0-V4.2开发会话"

规则（与 evidence/raw-conversation/README.md 一致）：
  * 逐字保留用户输入（<user_query> 内文）与 AI 回复正文（output_text）；
  * 工具调用以「名称 + 关键参数」摘要列出，不导出工具原始输出；
  * 省略系统提醒、任务完成通知、上下文压缩摘要等框架消息；
  * 脱敏：密钥（sk-/ghp_/github_pat_）、姓名、居住地、微信 wxid 与本地微信路径、
    个人邮箱、/Users/<user> 统一替换为 ~/。
脚本只读取本地文件，不联网、不修改源文件。
"""
import argparse
import datetime
import json
import os
import re
import sys

ROOT_HINT = "zenith-repo/"


def _extra_pairs():
    """读取本机脱敏词表（不随仓库分发）。

    优先级：环境变量 ZENITH_REDACT_PAIRS（"原词=替换;原词=替换"）>
    文件 ~/.zenith-redact.txt（每行 "原词=替换"，# 开头为注释）。
    """
    pairs = []
    env = os.environ.get("ZENITH_REDACT_PAIRS", "")
    text = env
    path = os.path.expanduser("~/.zenith-redact.txt")
    if not text and os.path.exists(path):
        try:
            text = open(path, encoding="utf-8").read()
        except Exception:
            text = ""
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        if k.strip():
            pairs.append((k.strip(), v.strip()))
    return pairs


def redact(s: str) -> str:
    if not s:
        return s
    # 密钥 / 令牌
    s = re.sub(r"(?<![A-Za-z0-9_])sk-[A-Za-z0-9_\-]{16,}", "[API_KEY已省略]", s)
    s = re.sub(r"ghp_[A-Za-z0-9]{12,}", "[GITHUB_PAT已省略]", s)
    s = re.sub(r"github_pat_[A-Za-z0-9_]{12,}", "[GITHUB_PAT已省略]", s)
    # 个人信息（具体词条不写进仓库：从本机 ~/.zenith-redact.txt 或环境变量 ZENITH_REDACT_PAIRS 读取）
    for orig, repl in _extra_pairs():
        if orig:
            s = s.replace(orig, repl)
    s = re.sub(r"wxid_[a-z0-9]+", "wxid_***", s)
    s = re.sub(r"/Users/mac/Library/Containers/com\.tencent\.xinWeChat/[^\s\"'<>，。；)）]*",
               "[本地微信临时文件路径已省略]", s)
    s = re.sub(r"/Users/mac/Library/Containers/[^\s\"'<>，。；)）]*", "[本地应用路径已省略]", s)
    s = re.sub(r"[A-Za-z0-9._%+\-]+@(?:qq|163|126|gmail)\.com", "[邮箱已省略]", s)
    s = re.sub(r"/Users/mac/", "~/", s)
    s = s.replace("/Users/mac", "~")
    return s


def clean_user_text(raw: str) -> str:
    t = raw
    # 抽取 <user_query> 内文（若存在）
    m = re.findall(r"<user_query>([\s\S]*?)</user_query>", t)
    if m:
        t = "\n".join(x.strip() for x in m)
    t = re.sub(r"<image_local_path>[\s\S]*?</image_local_path>", "", t)
    t = re.sub(r"<system-reminder[\s\S]*?</system-reminder>", "", t)
    t = re.sub(r"<long_text_quote>", "", t)
    t = re.sub(r"</long_text_quote>", "", t)
    t = re.sub(r'^@long-text:"[^"]*"\s*', "", t, flags=re.S)
    t = re.sub(r'@image#\d+:[^\s]+', "[截图]", t)
    t = re.sub(r'@"/Users/mac/[^"]*"', "[本地附件]", t)
    t = re.sub(r'@~/[^\s]*', "[本地附件]", t)
    t = re.sub(r"~/\.workbuddy/clipboard-images/\S+", "[截图]", t)
    t = t.strip()
    return t


def is_harness_message(s: str) -> bool:
    if not s:
        return True
    for tag in ("<task-notification", "<cb_summary", "<conversation_history_summary",
                "<system-reminder", "Please continue with the conversation based on the summarized context"):
        if s.lstrip().startswith(tag):
            return True
    return False


def tool_summary(name: str, raw_args: str) -> str:
    try:
        a = json.loads(raw_args) if raw_args else {}
    except Exception:
        a = {}
    if not isinstance(a, dict):
        a = {}
    if name in ("Edit", "Write", "Read", "MultiEdit"):
        p = a.get("file_path") or a.get("path") or ""
        if ROOT_HINT in p:
            p = p.split(ROOT_HINT, 1)[1]
        return f"`{name}` `{p[:120]}`"
    if name == "Bash":
        cmd = (a.get("command") or "").replace("\n", " ")
        desc = a.get("description") or ""
        s = cmd[:140] + ("…" if len(cmd) > 140 else "")
        return f"`Bash` `{s}`" + (f"（{desc[:40]}）" if desc else "")
    if name == "Skill":
        return f"`Skill` `{str(a.get('skill',''))[:60]}`"
    if name in ("WebFetch",):
        return f"`WebFetch` `{str(a.get('url',''))[:100]}`"
    if name in ("WebSearch",):
        return f"`WebSearch` `{str(a.get('query',''))[:100]}`"
    keys = ("file_path", "path", "url", "query", "pattern", "prompt", "args", "text")
    bits = []
    for k in keys:
        if k in a and a[k]:
            bits.append(f"{k}={str(a[k])[:60]}")
            break
    return f"`{name}`" + (f" `{bits[0][:120]}`" if bits else "")


def fmt_quote(text: str) -> str:
    lines = text.splitlines()
    out = []
    for ln in lines:
        out.append("> " + ln if ln.strip() else ">")
    return "\n".join(out)


def extract(session_path: str):
    days = {}
    order = []
    with open(session_path, encoding="utf-8", errors="replace") as f:
        for line in f:
            try:
                o = json.loads(line)
            except Exception:
                continue
            t = o.get("type")
            ts = o.get("timestamp")
            if isinstance(ts, str):
                try:
                    ts = int(ts)
                except Exception:
                    ts = None
            if not ts:
                continue
            dt = datetime.datetime.fromtimestamp(ts / 1000)
            date_key = dt.strftime("%Y-%m-%d")
            entry = None
            if t == "message" and o.get("role") == "user":
                txt = "".join(c.get("text", "") for c in o.get("content", [])
                              if isinstance(c, dict) and c.get("type") in ("input_text", "text"))
                if "<user_query>" in txt:
                    u = clean_user_text(txt)
                    if u:
                        entry = ("user", dt, u, None)
                elif txt.strip() and not is_harness_message(txt.strip()):
                    u = clean_user_text(txt)
                    if u:
                        entry = ("user", dt, u, None)
            elif t == "message" and o.get("role") == "assistant":
                txt = "".join(c.get("text", "") for c in o.get("content", [])
                              if isinstance(c, dict) and c.get("type") == "output_text")
                txt = txt.strip()
                if txt:
                    entry = ("assistant", dt, txt, None)
            elif t == "function_call":
                entry = ("tool", dt, o.get("name", ""), o.get("arguments", ""))
            if entry is None:
                continue
            days.setdefault(date_key, []).append(entry)
            order.append(date_key)
    return days


def render_day(day: str, entries, title: str, session_id: str, source: str) -> str:
    lines = [
        f"# {title} · 原始开发会话脱敏记录（{day}）",
        "",
        f"> 来源：WorkBuddy 本地会话 `{session_id}`（工作区 `{os.path.basename(os.path.dirname(source))}`）  ",
        "> 说明：逐字保留用户输入与 AI 回复正文；工具调用仅保留「名称 + 关键参数」摘要，省略工具原始输出、系统提醒、任务通知与上下文压缩摘要；",
        "> 敏感信息已按 `README.md` 规则脱敏。本文件由 `docs/tools/extract_conversation.py` 生成，**未改写任何对话内容**。",
        "",
        "---",
        "",
    ]
    n_user = 0
    for kind, dt, a, b in entries:
        hm = dt.strftime("%H:%M")
        if kind == "user":
            n_user += 1
            lines.append(f"## [{n_user:02d}] {hm} · 用户")
            lines.append("")
            lines.append(fmt_quote(redact(a)))
            lines.append("")
        elif kind == "assistant":
            lines.append(f"### {hm} · AI 回复")
            lines.append("")
            lines.append(redact(a))
            lines.append("")
        elif kind == "tool":
            lines.append(f"- {redact(tool_summary(a, b))}")
    # 末尾补换行
    lines.append("")
    return "\n".join(lines)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--session", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--name", required=True)
    ap.add_argument("--title", default=None)
    args = ap.parse_args()
    days = extract(args.session)
    os.makedirs(args.out, exist_ok=True)
    sid = os.path.basename(args.session).replace(".jsonl", "")
    total_u = total_a = total_t = 0
    for day in sorted(days):
        entries = days[day]
        total_u += sum(1 for e in entries if e[0] == "user")
        total_a += sum(1 for e in entries if e[0] == "assistant")
        total_t += sum(1 for e in entries if e[0] == "tool")
        md = render_day(day, entries, args.title or args.name, sid, args.session)
        path = os.path.join(args.out, f"{args.name}-{day}.md")
        with open(path, "w", encoding="utf-8") as f:
            f.write(md)
        print(f"wrote {path} ({len(md)//1024} KB, entries={len(entries)})")
    print(f"total user={total_u} assistant={total_a} tool_calls={total_t}")


if __name__ == "__main__":
    main()
