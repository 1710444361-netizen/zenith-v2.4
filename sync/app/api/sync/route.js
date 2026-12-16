import { z } from "zod";
import path from "node:path";
import { localRequest, openDatabase } from "../../../local-db.mjs";
import { cloudRequest } from "../../../cloud.mjs";
import routes from "../../../catalog.json";

export const runtime = "nodejs";
const credentials = {
  email: z.string().trim().email().max(254).toLowerCase(),
  password: z.string().min(10).max(128),
};
const body = z
  .object({
    kind: z.enum([
      "行程",
      "路线",
      "GPX",
      "装备",
      "日志",
      "报告",
      "训练",
      "资料",
    ]),
    title: z.string().trim().min(1).max(100),
    memo: z.string().max(16000),
    route: z.string().max(90),
    routeRev: z.number().int().nonnegative(),
    date: z.union([z.iso.date(), z.literal("")]),
    start: z.union([z.iso.time({ precision: -1 }), z.literal("")]),
    people: z.number().int().min(1).max(50),
    days: z.number().int().min(1).max(365),
    hours: z.number().min(0).max(24),
    rest: z.number().int().min(0).max(600),
    gear: z.string().max(4000),
    gpx: z.string().max(500000),
  })
  .strict()
  .refine((b) => b.kind !== "行程" || (b.date && b.start && b.hours > 0));
const mutation = z
  .object({
    id: z.uuid(),
    operation: z.uuid(),
    base: z.number().int().min(0).max(2147483646),
    body: body.nullable(),
  })
  .strict();
const requestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("login"), ...credentials }).strict(),
  z.object({ action: z.literal("signup"), ...credentials }).strict(),
  z.object({ action: z.literal("logout") }).strict(),
  z
    .object({
      action: z.literal("pull"),
      known: z
        .record(z.uuid(), z.number().int().min(0).max(2147483647))
        .optional(),
    })
    .strict(),
  z.object({ action: z.literal("push"), change: mutation }).strict(),
]);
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
  if (Number(req.headers.get("content-length")) > 2200000)
    return reply(req, { error: "文件过大" }, 413);
  const parsed = requestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return reply(req, { error: "请核对日期、时长、字段长度和登录信息" }, 400);
  const input = parsed.data;
  if (input.action === "pull" && input.known)
    input.change = { known: input.known };
  const data = input.change?.body;
  if (data?.route) {
    const r = routes.find((x) => x.id === data.route);
    if (!r || r.rev !== data.routeRev || (r.blocked && data.kind === "行程"))
      return reply(req, { error: "路线受限或版本已变化，请复核后编辑" }, 422);
  }
  const token = req.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  try {
    let result;
    if (process.env.ZENITH_LOCAL_DIR) {
      const host = req.headers.get("host")?.split(":")[0];
      if (!["localhost", "127.0.0.1"].includes(host))
        return reply(req, { error: "本机实例仅限本地访问" }, 403);
      globalThis.zenithDB ??= openDatabase(
        path.resolve(process.env.ZENITH_LOCAL_DIR),
      );
      result = await localRequest(await globalThis.zenithDB, input, token);
    } else result = await cloudRequest(input, token);
    if (!result)
      return reply(req, { error: "登录失效或注册信息不可用，请重新登录" }, 401);
    return reply(req, result, result.conflict ? 409 : 200);
  } catch {
    return reply(req, { error: "同步服务暂不可用，请稍后重试" }, 503);
  }
}
