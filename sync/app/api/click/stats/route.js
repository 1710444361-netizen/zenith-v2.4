import path from "node:path";
import { timingSafeEqual } from "node:crypto";
import { openDatabase } from "../../../../local-db.mjs";

export const runtime = "nodejs";

// 商业点击归因看板 · 只读聚合接口。
// 只返回聚合计数（按条目 / 来源 / 日期），不返回 event_id、UA、任何个人字段，也不含成交/金额。

function reply(req, value, status = 200) {
  const origin = req.headers.get("origin");
  const allowed = (process.env.SYNC_ORIGINS || "").split(",");
  const headers = { "Cache-Control": "no-store", Vary: "Origin" };
  if (origin && allowed.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type, X-Admin-Token";
    headers["Access-Control-Allow-Methods"] = "GET, OPTIONS";
  }
  return Response.json(value, { headers, status });
}

export function OPTIONS(req) {
  return reply(req, {});
}

function localHost(req) {
  return ["localhost", "127.0.0.1", "::1"].includes(
    req.headers.get("host")?.split(":")[0] || "",
  );
}

// 常量时间比较令牌，长度不同时安全地返回 false（不抛异常）。
function safeTokenEqual(provided, expected) {
  const a = Buffer.from(String(provided ?? ""));
  const b = Buffer.from(String(expected ?? ""));
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

// 鉴权规则（fail-closed）：
// 判据以「是否走本地 PGlite 模式」为准（ZENITH_LOCAL_DIR），而非 NODE_ENV——
// 因为 local.mjs 用 next({dev:false}) 启动，NODE_ENV 恒为 "production"，不能作为「本地调试」的可靠信号。
// 1. 未配置 ZENITH_LOCAL_DIR（= 走 Supabase 的生产路径）：强制要求 ZENITH_ADMIN_TOKEN，
//    未配置令牌或令牌不符一律 403，绝不凭客户端可伪造的 Host 头放行。
// 2. 配置了 ZENITH_LOCAL_DIR（= 本地 PGlite 调试）：未配置令牌时仅允许本机 localhost 访问。
function authorized(req) {
  const token = process.env.ZENITH_ADMIN_TOKEN;
  const provided = req.headers.get("x-admin-token");

  if (token) {
    // 已配置令牌：必须提供且常量时间相等（缺失/错误一律拒绝）。
    return safeTokenEqual(provided, token);
  }

  // 未配置令牌：
  const isLocalMode = Boolean(process.env.ZENITH_LOCAL_DIR);
  if (!isLocalMode) return false; // 生产路径无令牌 = 拒绝，绝不回退到 Host 判断。

  // 仅本地 PGlite 模式 + 本机访问才放行（开发调试路径）。
  return localHost(req);
}

export async function GET(req) {
  if (!authorized(req))
    return reply(req, { error: "需要管理员令牌（X-Admin-Token）" }, 403);

  try {
    if (process.env.ZENITH_LOCAL_DIR) {
      // 本地分支额外收紧：即使已通过鉴权，也仅限本机访问（防误配 ZENITH_LOCAL_DIR 时外网可读）。
      if (!localHost(req)) return reply(req, { error: "本机实例仅限本地访问" }, 403);
      globalThis.zenithDB ??= openDatabase(path.resolve(process.env.ZENITH_LOCAL_DIR));
      const db = await globalThis.zenithDB;

      const totals = (
        await db.query(`
          select count(*)::int as total,
                 count(*) filter (where kind = 'product')::int as product_clicks,
                 count(*) filter (where kind = 'service')::int as service_clicks,
                 count(distinct ref_id)::int as distinct_refs,
                 min(created_at) as first_at,
                 max(created_at) as last_at
          from zenith_sync.clicks`)
      ).rows[0];

      const top = (
        await db.query(`
          select kind, ref_id, coalesce(source, 'unknown') as source, count(*)::int as clicks
          from zenith_sync.clicks
          group by 1, 2, 3
          order by clicks desc, ref_id
          limit 50`)
      ).rows;

      const bySource = (
        await db.query(`
          select coalesce(source, 'unknown') as source, count(*)::int as clicks
          from zenith_sync.clicks
          group by 1
          order by clicks desc`)
      ).rows;

      const byDay = (
        await db.query(`
          select to_char(created_at, 'YYYY-MM-DD') as day, count(*)::int as clicks
          from zenith_sync.clicks
          group by 1
          order by 1`)
      ).rows;

      return reply(req, {
        mode: "local",
        total: totals.total,
        by_kind: { product: totals.product_clicks, service: totals.service_clicks },
        distinct_refs: totals.distinct_refs,
        first_at: totals.first_at,
        last_at: totals.last_at,
        top,
        by_source: bySource,
        by_day: byDay,
        generated_at: new Date().toISOString(),
        note: "仅统计外链点击事实，不代表成交、订单或收入。",
      });
    }

    const { cloudClickStats } = await import("../../../../cloud-click-stats.mjs");
    const stats = await cloudClickStats();
    return reply(req, { mode: "supabase", ...stats });
  } catch {
    return reply(req, { error: "统计暂时不可用（后端或数据库未就绪）" }, 503);
  }
}
