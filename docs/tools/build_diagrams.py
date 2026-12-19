#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ZENITH 参赛文档配图生成器（PIL，无网络依赖）。

生成 5 张 1600x900 的结构化示意图，输出到 docs/figures/：
  fig1-architecture.png     系统总体架构（三端一体）
  fig2-modules.png          核心功能模块与业务闭环
  fig3-ai-workflow.png      AI 工作流程（产品内决策流 + AI 协同开发闭环）
  fig4-data-flow.png        数据流转（行程同步 / 商业事件 / 数据源快照）
  fig5-business-roadmap.png 商业转化漏斗与三阶段落地路线

图内事实均取自仓库实际实现（388 路线 / 160 轨迹 / 56+16+26 目录 / 48 切片等）。
"""
import math
import os
import re
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.normpath(os.path.join(HERE, "..", "figures"))

HEITI_M = "/System/Library/Fonts/STHeiti Medium.ttc"
HEITI_L = "/System/Library/Fonts/STHeiti Light.ttc"
SONG = "/System/Library/Fonts/Supplemental/Songti.ttc"

W, H = 1600, 900
BG = "#F7F6F1"
CARD = "#FFFFFF"
INK = "#141414"
MUTED = "#666661"
LINE = "#D4D5CF"
GOLD = "#A98242"
GOLD_BG = "#F4EEE3"
DARK = "#1D1D1D"
GREEN = "#2F6F52"
GREEN_BG = "#EAF2ED"
AMBER = "#9A6416"
AMBER_BG = "#F7EEDD"
GRAY_BG = "#EFEFEA"

TOKEN_RE = re.compile(r"[A-Za-z0-9_./:+<>=\-–—%]+|\s+|.", re.S)


# 配图在 PDF 中以约 158mm 宽显示；统一放大约 22% 字号以提升打印可读性（布局按换行自动折行）。
FONT_SCALE = 1.22


def font(size, bold=False, song=False):
    size = int(round(size * FONT_SCALE))
    if song:
        return ImageFont.truetype(SONG, size, index=1)
    return ImageFont.truetype(HEITI_M if bold else HEITI_L, size, index=1)


def new_canvas(title, subtitle):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 8], fill=GOLD)
    d.text((56, 38), title, font=font(42, True), fill=INK)
    d.text((56, 98), subtitle, font=font(21), fill=MUTED)
    return img, d


def wrap_text(d, text, fnt, max_w):
    """按「拉丁词 / 数字不拆、中文逐字」规则折行。"""
    lines = []
    for raw in text.split("\n"):
        cur = ""
        for tok in TOKEN_RE.findall(raw):
            if tok.isspace():
                if cur and d.textlength(cur + " ", font=fnt) <= max_w:
                    cur += " "
                continue
            if d.textlength(cur + tok, font=fnt) <= max_w:
                cur += tok
            else:
                if cur.strip():
                    lines.append(cur.rstrip())
                cur = tok
                # 单个 token 仍超宽（极端情况）→ 按字符硬拆
                while d.textlength(cur, font=fnt) > max_w and len(cur) > 1:
                    k = len(cur) - 1
                    while k > 1 and d.textlength(cur[:k], font=fnt) > max_w:
                        k -= 1
                    lines.append(cur[:k])
                    cur = cur[k:]
        if cur.strip():
            lines.append(cur.rstrip())
    return lines


def box(d, x, y, w, h, title, lines=None, accent=GOLD, fill=CARD, title_size=24,
        body_size=18, dash=False, tag=None, tag_color=None, title_color=INK,
        body_color=MUTED, align="left", pad=18):
    r = 14
    d.rounded_rectangle([x, y, x + w, y + h], radius=r, fill=fill, outline=LINE, width=2)
    if dash:
        # 虚线卡片（未接入 / 预留）覆盖一圈短划线
        step = 14
        for px in range(x + r, x + w - r, step):
            d.line([px, y, min(px + 8, x + w - r), y], fill=LINE, width=2)
            d.line([px, y + h, min(px + 8, x + w - r), y + h], fill=LINE, width=2)
        for py in range(y + r, y + h - r, step):
            d.line([x, py, x, min(py + 8, y + h - r)], fill=LINE, width=2)
            d.line([x + w, py, x + w, min(py + 8, y + h - r)], fill=LINE, width=2)
    # 顶部强调条
    d.rounded_rectangle([x, y, x + w, y + 8], radius=4, fill=accent)
    d.rectangle([x, y + 4, x + w, y + 8], fill=accent)

    tag_w = 0
    if tag:
        tgf = font(15, True)
        tag_w = int(d.textlength(tag, font=tgf)) + 22
        d.rounded_rectangle([x + w - pad - tag_w, y + 20, x + w - pad, y + 46],
                            radius=13, fill=tag_color or GOLD_BG)
        d.text((x + w - pad - tag_w + 11, y + 24), tag, font=tgf, fill=INK)

    tf = font(title_size, True)
    title_lines = wrap_text(d, title, tf, w - 2 * pad - tag_w - (8 if tag else 0))
    if not lines:
        ty = y + (h - len(title_lines) * (title_size + 6)) / 2 - 2
    else:
        ty = y + 20
    for i, t in enumerate(title_lines):
        yy = ty + i * (title_size + 6)
        if align == "center":
            d.text((x + (w - d.textlength(t, font=tf)) / 2, yy), t, font=tf, fill=title_color)
        else:
            d.text((x + pad, yy), t, font=tf, fill=title_color)
    cy = ty + len(title_lines) * (title_size + 6) + (8 if lines else 0)
    bf = font(body_size)
    for ln in (lines or []):
        for seg in wrap_text(d, ln, bf, w - 2 * pad - 4):
            if align == "center":
                d.text((x + (w - d.textlength(seg, font=bf)) / 2, cy), seg, font=bf, fill=body_color)
            else:
                d.text((x + pad, cy), seg, font=bf, fill=body_color)
            cy += body_size + 8
    return cy


def arrow_head(d, px, py, ang, color, head=12):
    p1 = (px - head * math.cos(ang - 0.42), py - head * math.sin(ang - 0.42))
    p2 = (px - head * math.cos(ang + 0.42), py - head * math.sin(ang + 0.42))
    d.polygon([(px, py), p1, p2], fill=color)


def arrow(d, x1, y1, x2, y2, color=GOLD, width=3, head=12, both=False, label=None, label_size=15):
    d.line([x1, y1, x2, y2], fill=color, width=width)
    ang = math.atan2(y2 - y1, x2 - x1)
    arrow_head(d, x2, y2, ang, color, head)
    if both:
        arrow_head(d, x1, y1, ang + math.pi, color, head)
    if label:
        lf = font(label_size)
        tw = d.textlength(label, font=lf)
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2
        d.rounded_rectangle([mx - tw / 2 - 8, my - 13, mx + tw / 2 + 8, my + 13], radius=8, fill=BG)
        d.text((mx - tw / 2, my - 10), label, font=lf, fill=MUTED)


def poly_arrow(d, pts, color=GOLD, width=3, head=12):
    """折线箭头：pts = [(x,y), ...]，终点带箭头。"""
    for i in range(len(pts) - 2):
        d.line([pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]], fill=color, width=width)
    x1, y1 = pts[-2]
    x2, y2 = pts[-1]
    d.line([x1, y1, x2, y2], fill=color, width=width)
    arrow_head(d, x2, y2, math.atan2(y2 - y1, x2 - x1), color, head)


def badge(d, x, y, text, fg=INK, bg=GOLD_BG, size=15):
    f = font(size, True)
    tw = d.textlength(text, font=f)
    d.rounded_rectangle([x, y, x + tw + 24, y + 27], radius=13, fill=bg)
    d.text((x + 12, y + 4), text, font=f, fill=fg)
    return tw + 24


def section_label(d, x, y, text, color=GOLD):
    f = font(19, True)
    tw = d.textlength(text, font=f)
    d.rectangle([x - 4, y - 2, x + tw + 8, y + 24], fill=BG)
    d.text((x, y), text, font=f, fill=color)


def save(img, name):
    os.makedirs(OUT_DIR, exist_ok=True)
    p = os.path.join(OUT_DIR, name)
    img.save(p, "PNG", optimize=True)
    print("saved", p, img.size)


# ─────────────────────────────────────────────────────────────
# 图 1：系统总体架构
# ─────────────────────────────────────────────────────────────
def fig_architecture():
    img, d = new_canvas(
        "ZENITH 系统总体架构（三端一体）",
        "静态 Web（Next.js 导出）× Vue3/Capacitor App × Next.js 同步与业务 API；本地 PGlite 开发 / 生产 Supabase 双轨",
    )
    # 客户端
    box(d, 56, 176, 640, 208, "Web 静态站 · live/public",
        ["Next.js 15 导出 · React 19 · 24 个页面",
         "388 条路线 · 160 条轨迹 · 98 项目录条目",
         "原生 WebGL 3D 轨迹 · 双主题 Token · 无障碍"],
        accent=GOLD, title_size=25, body_size=19)
    box(d, 728, 176, 400, 208, "App 端 · Capacitor 7",
        ["Vue 3.5 + Vite 6 · taozhiyaoyao-app",
         "43 个页面视图 · 离线优先存储",
         "与 Web 共用同一套同步 wire format"],
        accent=GOLD, title_size=25, body_size=19)
    box(d, 1160, 176, 384, 208, "运营看板 · admin",
        ["/admin/clicks.html（不进导航）",
         "X-Admin-Token 鉴权 · 只读聚合",
         "点击 ≠ 成交（三层口径分列）"],
        accent=DARK, title_size=25, body_size=19)

    # 客户端 → 服务层箭头（标签放在箭头靠下处，避开分区标题）
    for x in (376, 928, 1352):
        arrow(d, x, 384, x, 476)
    for x, label in [(376, "同源 /api/*"), (928, "/api/sync · CORS 白名单"), (1352, "/api/click/stats")]:
        lf = font(13)
        tw = d.textlength(label, font=lf)
        d.rectangle([x - tw / 2 - 6, 446, x + tw / 2 + 6, 468], fill=BG)
        d.text((x - tw / 2, 449), label, font=lf, fill=MUTED)

    # 服务层
    box(d, 56, 476, 700, 236, "同步与业务 API",
        ["/api/sync：登录 / 注册 / pull / push（乐观并发 · 幂等回执）",
         "/api/click · /api/click/stats：商业事件与只读聚合",
         "/api/knowledge/{ask,search,library}：知识问答",
         "Zod 校验 · 体积上限 · 限流 · fail-closed 鉴权"],
        accent=GOLD, title_size=25, body_size=18)
    box(d, 800, 476, 744, 236, "知识检索模块 · lib/knowledge（纯 JS）",
        ["BM25 检索（k1=1.2, b=0.6）：16 篇文档 → 48 切片",
         "抽取式回答：逐句引用 + grounded 标记",
         "llm_configured = false（不依赖外部模型 Key）",
         "无结果 / 无依据 → 如实告知，不生成无据内容"],
        accent=GREEN, title_size=25, body_size=18, tag="确定性优先", tag_color=GREEN_BG)
    arrow(d, 756, 594, 800, 594, color=GREEN, head=10)

    # 服务层 → 数据层
    arrow(d, 406, 712, 406, 764, label="RLS / security definer RPC", label_size=14)
    arrow(d, 1172, 712, 1172, 764, label="只读语料", label_size=14)

    # 数据层
    box(d, 56, 764, 1488, 108, "存储与数据资产",
        ["本地开发：PGlite（嵌入式 PostgreSQL） ｜ 生产：Supabase（PostgreSQL + Auth + RLS） ｜ schema.sql 幂等重放",
         "静态快照：routes-v3.json · routes-tracks.json · commerce/catalog.json（随 Git 版本化）"],
        accent=DARK, title_size=22, body_size=17)

    # 分区标签（后画，带底色，避免被箭头压住）
    section_label(d, 56, 140, "客户端层")
    section_label(d, 56, 420, "服务层（Next.js API Routes · sync/）")
    section_label(d, 56, 724, "数据层")
    save(img, "fig1-architecture.png")


# ─────────────────────────────────────────────────────────────
# 图 2：核心功能模块
# ─────────────────────────────────────────────────────────────
def fig_modules():
    img, d = new_canvas(
        "核心功能模块与业务闭环",
        "先有行程，再有装备，最后才到消费：每一步都有真实来源与可验证产出",
    )
    section_label(d, 56, 136, "主业务链路（真实数据流）")
    y, bh, bw, gap = 168, 178, 276, 24
    xs = [56 + i * (bw + gap) for i in range(5)]
    titles = ["① 路线库", "② Expedition 规划", "③ 装备清单 + 预算", "④ 真实商品渠道", "⑤ 目的地服务"]
    bodies = [
        ["388 条路线 · 160 条轨迹", "官方 GPX / 海拔 / 实走笔记", "来源 · 更新 · 通行状态"],
        ["搜索 → 详情 → 建计划", "日期 / 人数 / 天数 / 时长", "本地草稿 → 账号云端同步"],
        ["规则引擎生成 7 类装备", "经济 / 均衡 / 专业三档", "明示「内置估算非报价」"],
        ["56 件品牌官方商品", "16 个淘宝品类入口", "¥ 主价 + 官方外链 · 缺货标注"],
        ["26 项官方服务 · 4 区域", "住宿页面独立 · 交通标 BLOCKED", "未覆盖区域如实告知"],
    ]
    for i, x in enumerate(xs):
        box(d, x, y, bw, bh, titles[i], bodies[i], accent=GOLD, title_size=22, body_size=16)
        if i < 4:
            arrow(d, x + bw + 3, y + bh / 2, xs[i + 1] - 3, y + bh / 2, head=9)

    # 闭环：⑤ → ②
    s4 = xs[4] + bw / 2
    s1 = xs[1] + bw / 2
    poly_arrow(d, [(s4, y + bh + 2), (s4, 366), (s1, 366), (s1, y + bh + 2)])
    d.rectangle([640, 352, 960, 380], fill=BG)
    d.text((668, 356), "服务信息回填行程决策（闭环）", font=font(16), fill=MUTED)

    # 支撑层
    y2 = 424
    bw2, bh2 = 476, 156
    cards = [
        ("账号与跨端同步", ["Supabase Auth / PGlite · RLS 行级隔离", "IndexedDB outbox · 乐观并发 · 冲突副本"]),
        ("知识问答", ["BM25 48 切片 → 抽取式回答", "逐句引用 · grounded 标记 · 无据如实说明"]),
        ("风险评估（七维规则）", ["risk-intel-engine-v1 / rules-v1", "不产生数值风险分 · 缺数据「无法判定」"]),
        ("商业事件与运营看板", ["曝光 / 详情 / 外链点击 → /api/click", "/api/click/stats 只读聚合 · 点击 ≠ 成交"]),
        ("体验与无障碍", ["双主题 Token · 原生 WebGL 3D 轨迹", "skip link · Esc 关闭弹窗 · 移动端无溢出"]),
        ("数据可信度 provenance", ["REAL / DEMO / INFERRED / UNKNOWN 四态", "98 项目录条目均为 REAL + 来源日期"]),
    ]
    for idx, (t, ls) in enumerate(cards):
        cx = 56 + (idx % 3) * (bw2 + 30)
        cy = y2 + (idx // 3) * (bh2 + 16)
        accent = GREEN if idx in (0, 1) else (GOLD if idx in (2, 3) else DARK)
        box(d, cx, cy, bw2, bh2, t, ls, accent=accent, title_size=21, body_size=16)

    box(d, 56, 800, 1488, 48,
        "统一口径：真实数据零虚构 · 曝光 ≠ 点击 ≠ 成交 ≠ 佣金 · 缺能力就标 BLOCKED",
        [], accent=DARK, title_size=19, align="center")
    section_label(d, 56, 392, "支撑与反馈层")
    save(img, "fig2-modules.png")


# ─────────────────────────────────────────────────────────────
# 图 3：AI 工作流程图
# ─────────────────────────────────────────────────────────────
def fig_ai_workflow():
    img, d = new_canvas(
        "AI 工作流程：产品内决策流 + AI 协同开发闭环",
        "产品内：确定性规则与检索优先，不编造、可降级；开发中：Prompt → 方案 → 约束 → 代码 → 验证 → 修复",
    )
    section_label(d, 56, 130, "A · 产品内 AI 决策流（当前真实实现，llm_configured = false）")
    box(d, 56, 170, 290, 128, "用户输入 / 操作",
        ["自然语言问题", "路线 / 装备 / 服务页面操作"], title_size=20, body_size=16, accent=DARK, align="center")
    arrow(d, 346, 234, 392, 234, head=9)
    box(d, 392, 170, 300, 128, "意图路由（确定性）",
        ["关键词与页面上下文", "规则计算 / 检索 / 服务跳转"], title_size=20, body_size=16, align="center")

    # 三个分支
    branches = [
        (152, 122, "① 装备 / 预算 → 规则引擎（纯函数）",
         ["按活动类型、天数、人数与装备计算；输出三档预算",
          "明示「内置估算，非商家报价」，可解释、可离线 QA"]),
        (284, 138, "② 户外知识 → BM25 检索 + 抽取式回答",
         ["BM25（k1=1.2, b=0.6）检索 48 切片 → 最相关片段原文摘录",
          "逐句标注 citations；grounded 标记是否有据；缺依据 → 明确告知",
          "不调用外部大模型（无 Key 也可用，零常驻费用）"]),
        (434, 128, "③ 风险评估 → 七维规则引擎",
         ["risk-intel-engine-v1 / risk-intel-rules-v1，输出规则命中与解释",
          "不产生数值风险分；缺数据 = 「无法判定」，不编造安全结论"]),
    ]
    for by, bh, t, ls in branches:
        box(d, 780, by, 700, bh, t, ls, accent=GREEN, title_size=20, body_size=16)
    # 路由 → 分支（折线）
    for by, bh, _, _ in branches:
        my = by + bh / 2
        poly_arrow(d, [(692, 234), (738, 234), (738, my), (778, my)], head=9)
    # 分支 → 输出（右侧汇流）
    for by, bh, _, _ in branches:
        my = by + bh / 2
        d.line([1480, my, 1516, my], fill=GOLD, width=3)
    d.line([1516, 213, 1516, 652], fill=GOLD, width=3)
    arrow(d, 1516, 652, 1490, 652, head=9)

    box(d, 56, 596, 1432, 112, "统一输出与人工确认",
        ["回答 / 清单 / 建议均带来源与边界标注 → 用户可在页面修改、确认后保存；不自动下单、不替用户承诺安全 → 依赖不可用时降级（静态数据仍可查、本地草稿不丢）"],
        accent=GOLD, title_size=20, body_size=16)

    section_label(d, 56, 716, "B · AI 协同开发闭环（Vibe Coding，证据链见 evidence/ 与 git log）")
    steps = ["原始 Prompt", "AI 读懂架构", "方案 + 约束", "AI 修改代码", "验证发现 Bug", "定位并修复", "回归归档"]
    bw = 200
    gapx = (1488 - 7 * bw) / 6
    yy = 748
    for i, s in enumerate(steps):
        x = 56 + i * (bw + gapx)
        accent = GOLD if i not in (4, 5) else AMBER
        box(d, x, yy, bw, 84, s, [], accent=accent, title_size=19, align="center")
        if i < 6:
            arrow(d, x + bw + 2, yy + 42, x + bw + gapx - 2, yy + 42, head=8)
    save(img, "fig3-ai-workflow.png")


# ─────────────────────────────────────────────────────────────
# 图 4：数据流转
# ─────────────────────────────────────────────────────────────
def fig_dataflow():
    img, d = new_canvas(
        "数据流转：行程同步 / 商业事件归因 / 数据源快照",
        "账号数据与商业事件分库分口径；曝光、点击、成交三层永不混算",
    )
    # ① 行程同步
    section_label(d, 56, 134, "① 行程草稿 → 跨端同步（Web ↔ App）")
    y, bh = 170, 128
    box(d, 56, y, 200, bh, "用户填写行程", ["日期 / 人数 / 天数", "装备与备注"], title_size=19, body_size=16)
    arrow(d, 256, y + 64, 314, y + 64, head=9)
    box(d, 316, y, 220, bh, "本地草稿 localStorage", ["trip:<routeId>", "断网也不丢"], title_size=19, body_size=16)
    arrow(d, 536, y + 64, 604, y + 64, head=9)
    box(d, 606, y, 240, bh, "sync 客户端队列", ["IndexedDB 持久化", "op_id · base rev"], title_size=19, body_size=16)
    arrow(d, 846, y + 64, 944, y + 64, head=9, label="/api/sync", label_size=14)
    box(d, 946, y, 250, bh, "同步服务鉴权", ["令牌解析 owner_id", "幂等回执 · 版本校验"], title_size=19, body_size=16)
    arrow(d, 1196, y + 64, 1284, y + 64, head=9)
    box(d, 1286, y, 240, bh, "数据库", ["PGlite（开发）", "Supabase + RLS"], title_size=19, body_size=16)
    # 返回路径
    d.line([1406, y + bh, 1406, 330], fill=MUTED, width=2)
    d.line([1406, 330, 156, 330], fill=MUTED, width=2)
    arrow(d, 156, 330, 156, y + bh + 2, color=MUTED, width=2, head=9)
    d.rectangle([500, 316, 1050, 344], fill=BG)
    d.text((522, 320), "增量拉取（known rev）→ Web / App 恢复；冲突保留副本，不静默覆盖", font=font(15), fill=MUTED)

    # ② 商业事件
    section_label(d, 56, 372, "② 商业事件 → 服务端归因 → 运营看板（仅事实，不含金额）")
    y2, bh2 = 408, 146
    box(d, 56, y2, 270, bh2, "页面触发 · track.js",
        ["曝光 · 详情 · 外链点击", "event_id UUID", "会话去重（每条目一次）"], title_size=19, body_size=15)
    arrow(d, 326, y2 + 73, 364, y2 + 73, head=9)
    box(d, 366, y2, 260, bh2, "离线队列 localStorage",
        ["离线失败时暂存", "联网自动回放", "沿用原 event_id"], title_size=19, body_size=15)
    arrow(d, 626, y2 + 73, 664, y2 + 73, head=9)
    box(d, 666, y2, 290, bh2, "服务端校验与落库",
        ["Zod · ≤2KB · 限流", "ref_id / kind 白名单", "clicks 表（event_id 幂等）"], title_size=19, body_size=15)
    arrow(d, 956, y2 + 73, 994, y2 + 73, head=9)
    box(d, 996, y2, 548, bh2, "GET /api/click/stats → 运营看板",
        ["X-Admin-Token 鉴权（生产未配置即 403）",
         "SQL / zenith_click_stats() 只返回聚合值",
         "admin/clicks.html：排行 · 路线归因 · 趋势",
         "口径：仅站内行为，不代表成交 / 订单 / 收入"],
        title_size=19, body_size=15, accent=DARK)

    # ③ 数据源快照
    section_label(d, 56, 588, "③ 官方数据源快照 → 页面展示（provenance 四态）")
    y3, bh3 = 624, 132
    box(d, 56, y3, 430, bh3, "官方公开来源（快照）",
        ["香港渔护署 · 台湾观光署", "Recreation.gov · TravelYosemite", "品牌官方商品页"],
        title_size=19, body_size=15, accent=GREEN)
    arrow(d, 486, y3 + 66, 524, y3 + 66, head=9)
    box(d, 526, y3, 430, bh3, "静态数据资产（随仓库版本化）",
        ["routes-v3.json · routes-tracks.json", "commerce/catalog.json", "98 项目录条目均为 provenance=REAL"],
        title_size=19, body_size=15, accent=GREEN)
    arrow(d, 956, y3 + 66, 994, y3 + 66, head=9)
    box(d, 996, y3, 548, bh3, "页面展示：来源 / 核实日期 / 官方外链",
        ["provenance：REAL / DEMO / INFERRED / UNKNOWN",
         "不虚构价格、库存与成交；缺数据标「暂未接入」",
         "外链一律指向官方页面，站内不伪造交易"],
        title_size=19, body_size=15, accent=GOLD)

    box(d, 56, 796, 1488, 74,
        "三层口径：① 站内行为（已实现，本看板） ｜ ② 联盟平台数据（0 接入） ｜ ③ 实际结算数据（0 接入）",
        ["点击不能当订单数，曝光不能当点击，预估佣金绝不写入 affiliate_conversions（当前空表）"],
        accent=DARK, title_size=18, body_size=15)
    save(img, "fig4-data-flow.png")


# ─────────────────────────────────────────────────────────────
# 图 5：商业转化漏斗与落地路线
# ─────────────────────────────────────────────────────────────
def fig_business():
    img, d = new_canvas(
        "商业转化漏斗与分阶段落地路线（阶段 0–3）",
        "先做真数据与真闭环，再谈变现：当前能证明的是站内行为，成交与佣金必须等联盟真实接入",
    )
    section_label(d, 56, 134, "A · 转化漏斗：已埋点事实 vs 未接入环节")
    stages = [
        ("曝光 impression", "卡片进入视口 · 每会话每条目一次", "已埋点", GREEN_BG, GREEN, False),
        ("详情 detail_view", "打开商品 / 服务详情弹窗", "已埋点", GREEN_BG, GREEN, False),
        ("外链点击 click", "跳转官方商城 / 官方预订平台", "已埋点 · 看板可查", GREEN_BG, GREEN, False),
        ("联盟跳转（带跟踪参数）", "获批联盟账号并签发跟踪链接后才有", "未接入", AMBER_BG, AMBER, True),
        ("成交 / 佣金 / 结算", "须联盟真实回传（当前 0 条）", "未接入", AMBER_BG, AMBER, True),
    ]
    ry0, rh, rgap = 170, 62, 7
    for i, (name, desc, tag, bg, fg, dashed) in enumerate(stages):
        x = 56 + i * 64
        w = 1010 - i * 128
        y = ry0 + i * (rh + rgap)
        fill = CARD if not dashed else "#FBF8F1"
        d.rounded_rectangle([x, y, x + w, y + rh], radius=12, fill=fill, outline=LINE, width=2)
        d.rounded_rectangle([x, y, x + w, y + 7], radius=3, fill=(GOLD if not dashed else AMBER))
        if dashed:
            step = 14
            for px in range(x + 12, x + w - 12, step):
                d.line([px, y + rh, min(px + 8, x + w - 12), y + rh], fill=LINE, width=2)
        d.text((x + 24, y + 10), name, font=font(19, True), fill=INK)
        d.text((x + 24, y + 36), desc, font=font(15), fill=MUTED)
        badge(d, x + w - 150, y + 17, tag, fg=fg, bg=bg, size=14)

    rx, rw = 1160, 384
    box(d, rx, 170, rw, 172, "当前可以对外说的数字",
        ["· 388 路线 / 160 轨迹",
         "· 98 项目录条目（REAL）",
         "· 56 商品 · 16 渠道 · 26 服务",
         "· 事件埋点 3 类 · 看板可查"],
        accent=GOLD, title_size=20, body_size=16)
    box(d, rx, 358, rw, 172, "当前不能对外说的（0 数据）",
        ["· 成交订单 / GMV / 收入 / 佣金",
         "· 用户规模、日活、留存",
         "· 任何「已盈利 / 盈利预测」",
         "看板联盟成交区固定显示「尚未接入」"],
        accent=AMBER, title_size=20, body_size=16)

    section_label(d, 56, 538, "B · 三阶段落地路线（目标为计划值，非既成业绩）")
    ry, ph = 578, 208
    phases = [
        ("阶段 0 · 已建成 2026-12",
         ["真实数据基线 + 全链路闭环", "同步 / 埋点 / 看板 / 双主题 / 3D", "50+ 次细粒度提交 · 12+ 组证据链", "开源仓库与 10 分钟复现"], GREEN),
        ("阶段 1 · 种子验证 0–3 月",
         ["高校户外社团 + 徒步社群种子用户", "路线攻略内容与收集反馈", "验证 查→规划→清单 是否走通", "指标：周留存 / 清单生成率"], GOLD),
        ("阶段 2 · 联盟变现 3–6 月",
         ["申请 AvantLink / Impact 联盟计划", "获批后替换跟踪链接并做披露", "看板接入真实联盟回传（只读）", "指标：外链点击 → 联盟成交"], GOLD),
        ("阶段 3 · 规模与 B 端 6–12 月",
         ["区域与服务扩展（更多官方来源）", "营地 / 景区 / 俱乐部合作", "多语言与轻量会员增值服务", "探索 B 端脱敏数据合作"], DARK),
    ]
    pw = 358
    pgap = (1488 - 4 * pw) / 3
    for i, (t, ls, accent) in enumerate(phases):
        x = 56 + i * (pw + pgap)
        box(d, x, ry, pw, ph, t, ls, accent=accent, title_size=17, body_size=16)
        if i < 3:
            arrow(d, x + pw + 2, ry + ph / 2, x + pw + pgap - 2, ry + ph / 2, head=8)

    box(d, 56, 806, 1488, 56,
        "判断标准：只有当第②层（联盟真实回传）出现真实数据，才把「点击」升级为「成交」口径对外表述。",
        [], accent=DARK, title_size=18, align="center")
    save(img, "fig5-business-roadmap.png")


if __name__ == "__main__":
    fig_architecture()
    fig_modules()
    fig_ai_workflow()
    fig_dataflow()
    fig_business()
