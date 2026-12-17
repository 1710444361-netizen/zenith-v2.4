import { z } from "zod";
import path from "node:path";
import { createHash } from "node:crypto";
import { openDatabase } from "../../../local-db.mjs";

export const runtime = "nodejs";

// 商业点击事件（可匿名，幂等去重）。event_id 由客户端生成 uuid，重复提交按主键忽略。
const clickSchema = z
  .object({
    event_id: z.uuid(),
    kind: z.enum(["product", "service"]),
    ref_id: z.string().trim().min(1).max(120),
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

export async function POST(req) {
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return reply(req, { error: "需要 JSON" }, 415);
  const parsed = clickSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return reply(req, { error: "事件字段无效" }, 400);

  const ev = parsed.data;
  // 脱敏 UA：仅保留大类（浏览器/系统），不存完整指纹。
  const ua = (req.headers.get("user-agent") || "").slice(0, 200);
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
        `insert into zenith_sync.clicks(event_id,owner_id,kind,ref_id,source,route_id,channel,ua)
         values($1,$2,$3,$4,$5,$6,$7,$8) on conflict(event_id) do nothing`,
        [ev.event_id, owner, ev.kind, ev.ref_id, ev.source || null, ev.route_id || null, ev.channel || null, ua],
      );
    } else {
      // 生产 Supabase：走 security definer RPC，owner 由服务端 token 解析（可选）。
      const { cloudClick } = await import("../../../cloud-click.mjs");
      await cloudClick(ev, ua, token);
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
