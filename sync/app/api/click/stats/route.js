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

      const range = (
        await db.query(`
          select count(*)::int as total_events,
                 min(created_at) as first_at,
                 max(created_at) as last_at
          from zenith_sync.clicks`)
      ).rows[0];

      const byEvent = {};
      for (const r of (
        await db.query(`
          select event_type, count(*)::int as n from zenith_sync.clicks group by 1`)
      ).rows) {
        byEvent[r.event_type] = r.n;
      }

      const clicks = (
        await db.query(`
          select count(*)::int as total,
                 count(*) filter (where kind = 'product')::int as product,
                 count(*) filter (where kind = 'service')::int as service,
                 count(distinct ref_id)::int as distinct_refs
          from zenith_sync.clicks where event_type = 'click'`)
      ).rows[0];

      const topByKind = async (kind) =>
        (
          await db.query(
            `select ref_id, count(*)::int as clicks
             from zenith_sync.clicks
             where event_type = 'click' and kind = $1
             group by ref_id order by clicks desc, ref_id limit 50`,
            [kind],
          )
        ).rows;
      const topProducts = await topByKind("product");
      const topServices = await topByKind("service");

      const byRoute = async (kind) =>
        (
          await db.query(
            `select route_id, count(*)::int as clicks
             from zenith_sync.clicks
             where event_type = 'click' and kind = $1
               and route_id is not null and route_id <> ''
             group by route_id order by clicks desc, route_id limit 50`,
            [kind],
          )
        ).rows;
      const byRouteProduct = await byRoute("product");
      const byRouteService = await byRoute("service");

      const bySource = (
        await db.query(`
          select coalesce(source, 'unknown') as source, count(*)::int as clicks
          from zenith_sync.clicks where event_type = 'click'
          group by 1
          order by clicks desc`)
      ).rows;

      const byDay = (
        await db.query(`
          select to_char(created_at, 'YYYY-MM-DD') as day, count(*)::int as clicks
          from zenith_sync.clicks where event_type = 'click'
          group by 1
          order by 1`)
      ).rows;

      const byWeek = (
        await db.query(`
          select to_char(date_trunc('week', created_at), 'YYYY-MM-DD') as week, count(*)::int as clicks
          from zenith_sync.clicks where event_type = 'click'
          group by 1
          order by 1`)
      ).rows;

      const conversions = (
        await db.query(
          "select count(*)::int as n from zenith_sync.affiliate_conversions",
        )
      ).rows[0].n;

      return reply(req, {
        mode: "local",
        total_events: range.total_events,
        by_event: byEvent,
        clicks,
        first_at: range.first_at,
        last_at: range.last_at,
        top_products: topProducts,
        top_services: topServices,
        by_route_product: byRouteProduct,
        by_route_service: byRouteService,
        by_source: bySource,
        by_day: byDay,
        by_week: byWeek,
        affiliate: {
          conversions,
          status: conversions > 0 ? "has_conversions" : "not_connected",
          note:
            conversions > 0
              ? "已导入联盟平台成交记录（以联盟平台原始报表为准）"
              : "尚未接入真实联盟成交数据",
        },
        generated_at: new Date().toISOString(),
        note: "仅统计站内外链点击、详情查看与曝光事件，不代表成交、订单或收入。",
      });
    }

    const { cloudClickStats } = await import("../../../../cloud-click-stats.mjs");
    const stats = await cloudClickStats();
    return reply(req, { mode: "supabase", ...stats });
  } catch {
    return reply(req, { error: "统计暂时不可用（后端或数据库未就绪）" }, 503);
  }
}
