import { z } from "zod";
import path from "node:path";
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { openDatabase } from "../../../local-db.mjs";

export const runtime = "nodejs";

// 商业点击事件（可匿名，幂等去重）。event_id 由客户端生成 uuid，重复提交按主键忽略。

// 根据真实商品/服务目录构建 ref_id → kind 白名单，杜绝伪造 ref_id 或 kind 与目录不一致的写入。
// 商品/服务目录的权威源是 live/public/commerce/catalog.json；build-clients.mjs 会把它复制到
// sync/web/commerce/catalog.json（构建产物）。这里惰性读取 web 副本，缺失时回退源码路径，
// 两个都拿不到则 fail-closed：拒绝所有 ref_id（绝不因目录缺失而放行未知条目）。
const CATALOG_PATHS = [
  path.resolve(process.cwd(), "web/commerce/catalog.json"),
  path.resolve(process.cwd(), "../live/public/commerce/catalog.json"),
];

let CATALOG_KIND = null;
function getCatalogKind() {
  if (CATALOG_KIND) return CATALOG_KIND;
  const map = new Map();
  for (const file of CATALOG_PATHS) {
    if (!existsSync(file)) continue;
    try {
      const data = JSON.parse(readFileSync(file, "utf8"));
      for (const p of data.products || []) map.set(p.id, "product");
      for (const s of data.services || []) map.set(s.id, "service");
      if (map.size) {
        CATALOG_KIND = map;
        return CATALOG_KIND;
      }
    } catch {
      // 读取失败继续尝试下一个路径
    }
  }
  // 目录完全不可用：返回空 Map（fail-closed，所有 ref_id 都会被判「未知条目」拒绝）。
  return map;
}

// 请求体大小上限：2KB。点击事件字段极短，超过即视为异常，读取后拒绝。
const MAX_BODY_BYTES = 2048;

const clickSchema = z
  .object({
    event_id: z.uuid(),
    kind: z.enum(["product", "service"]),
    ref_id: z.string().trim().min(1).max(120),
    // 事件类型：click=外链点击（默认，兼容旧客户端）/ detail_view=详情查看 / impression=曝光
    event_type: z.enum(["impression", "detail_view", "click"]).optional(),
    source: z.enum(["gear", "destination", "shop"]).optional(),
    route_id: z.string().max(90).optional(),
    channel: z.string().max(60).optional(),
  })
  .strict();

function reply(req, value, status = 200) {
  const origin = req.headers.get("origin");
  const allowed = (process.env.SYNC_ORIGINS || "").split(",");
  const headers = { "Cache-Control": "no-store", Vary: "Origin" };
  if (origin && allowed.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type";
    headers["Access-Control-Allow-Methods"] = "POST, OPTIONS";
  }
  return Response.json(value, { headers, status });
}

export function OPTIONS(req) {
  return reply(req, {});
}

// —— 单实例基础限流（进程内计数器）——
// 局限：仅对单个 Node 进程有效，多实例部署或重启后计数不共享；不能抵御分布式攻击，
// 只能作为最外层的基础防护。生产多实例需接入反向代理层（如 Cloudflare 限速 / Nginx limit_req）。
const RATE_WINDOW_MS = 60_000; // 1 分钟窗口
const RATE_MAX = 120; // 每 IP 每分钟最多 120 次点击上报
const rateBuckets = new Map(); // ip -> { count, windowStart }

function rateLimited(ip) {
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || now - bucket.windowStart >= RATE_WINDOW_MS) {
    rateBuckets.set(ip, { count: 1, windowStart: now });
    return false;
  }
  bucket.count += 1;
  if (bucket.count > RATE_MAX) return true;
  return false;
}

function clientIp(req) {
  // 反向代理需通过 X-Forwarded-For 传真实客户端 IP；生产须在代理层覆盖，避免伪造。
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim().slice(0, 45);
  return (req.headers.get("x-real-ip") || "").slice(0, 45) || "unknown";
}

export async function POST(req) {
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return reply(req, { error: "需要 JSON" }, 415);

  // 读取原始字节并限制大小，避免超大请求体占用内存。
  let raw;
  try {
    raw = await req.arrayBuffer();
  } catch {
    return reply(req, { error: "请求体读取失败" }, 400);
  }
  if (raw.byteLength > MAX_BODY_BYTES)
    return reply(req, { error: "请求体过大" }, 413);

  let json;
  try {
    json = JSON.parse(Buffer.from(raw).toString("utf8"));
  } catch {
    return reply(req, { error: "事件字段无效" }, 400);
  }
  const validated = clickSchema.safeParse(json);
  if (!validated.success)
    return reply(req, { error: "事件字段无效" }, 400);

  const ev = validated.data;

  // ref_id 必须存在于真实目录，且 kind 必须与目录类型一致。
  const expectedKind = getCatalogKind().get(ev.ref_id);
  if (!expectedKind)
    return reply(req, { error: "未知条目" }, 400);
  if (expectedKind !== ev.kind)
    return reply(req, { error: "条目类型不匹配" }, 400);

  // 基础限流。
  if (rateLimited(clientIp(req)))
    return reply(req, { error: "请求过于频繁" }, 429);

  // 隐私：不保存完整 User-Agent 字符串，仅归约为粗粒度设备分类（浏览器族 + 系统族），
  // 用于归因分析，不采集任何可定位到个人的指纹。详见 docs/生产环境部署手册.md P2-3。
  const ua = classifyUa(req.headers.get("user-agent") || "");
  // 可选登录：带 token 则解析 owner_id，否则匿名（owner 为 null）。
  const token = req.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];

  try {
    let owner = null;
    if (process.env.ZENITH_LOCAL_DIR) {
      const host = req.headers.get("host")?.split(":")[0];
      if (!["localhost", "127.0.0.1"].includes(host))
        return reply(req, { error: "本机实例仅限本地访问" }, 403);
      globalThis.zenithDB ??= openDatabase(
        path.resolve(process.env.ZENITH_LOCAL_DIR),
      );
      const db = await globalThis.zenithDB;
      if (token) {
        const row = (
          await db.query(
            "select account from sessions where token=$1 and expires>now()",
            [hash(token)],
          )
        ).rows[0];
        if (row) owner = row.account;
      }
      await db.query(
        `insert into zenith_sync.clicks(event_id,owner_id,kind,ref_id,source,route_id,channel,ua,event_type)
         values($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict(event_id) do nothing`,
        [ev.event_id, owner, ev.kind, ev.ref_id, ev.source || null, ev.route_id || null, ev.channel || null, ua, ev.event_type || "click"],
      );
    } else {
      // 生产 Supabase：走 security definer RPC，owner 由服务端 token 解析（可选）。
      const { cloudClick } = await import("../../../cloud-click.mjs");
      await cloudClick({ ...ev, event_type: ev.event_type || "click" }, ua, token);
    }
    return reply(req, { recorded: true });
  } catch {
    return reply(req, { error: "记录失败" }, 503);
  }
}

function hash(token) {
  // 与 local-db.mjs 一致的会话 token 哈希
  return createHash("sha256").update(token).digest("hex");
}

// 将 User-Agent 归约为粗粒度分类，不保留完整字符串（隐私最小化）。
// 返回形如 "Chrome/Android"、"Safari/iOS"、"Firefox/macOS" 的标签，或 "unknown"。
function classifyUa(raw) {
  const ua = String(raw || "").slice(0, 300);
  if (!ua) return "unknown";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\/|Opera/.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /CriOS\//.test(ua)
          ? "Chrome"
          : /SamsungBrowser\//.test(ua)
            ? "SamsungBrowser"
            : /(iPhone|iPad|iPod).*Version\/\d.*Safari/.test(ua) || /Safari\//.test(ua) && !/Chrome\//.test(ua)
              ? "Safari"
              : /Chrome\//.test(ua)
                ? "Chrome"
                : "other";
  const os = /Android/.test(ua)
    ? "Android"
    : /iPhone|iPad|iPod/.test(ua)
      ? "iOS"
      : /Windows NT/.test(ua)
        ? "Windows"
        : /Mac OS X|Macintosh/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "other";
  return browser + "/" + os;
}
