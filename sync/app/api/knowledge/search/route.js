import { z } from "zod";
import { searchKnowledge, invalidKnowledgeEnvelope } from "../../../../lib/knowledge/index.mjs";

export const runtime = "nodejs";

const requestSchema = z.object({
  query: z.string().trim().min(2, "问题至少需要 2 个字符").max(200, "问题不能超过 200 个字符"),
  top_k: z.number().int().min(1).max(10).optional(),
  category: z
    .enum([
      "all",
      "basics",
      "weather",
      "navigation",
      "altitude",
      "hypothermia",
      "gear",
      "first_aid",
      "retreat_rescue",
    ])
    .optional(),
});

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
    return reply(req, invalidKnowledgeEnvelope("knowledge_base_search", ["请求体必须是 JSON"]), 415);

  let payload;
  try {
    payload = await req.json();
  } catch {
    return reply(
      req,
      invalidKnowledgeEnvelope("knowledge_base_search", ["请求体不是合法 JSON"]),
      400,
    );
  }

  if (payload === null || typeof payload !== "object") {
    return reply(
      req,
      invalidKnowledgeEnvelope("knowledge_base_search", ["请求体必须是 JSON 对象"]),
      400,
    );
  }

  const parsed = requestSchema.safeParse(payload);
  if (!parsed.success) {
    return reply(
      req,
      invalidKnowledgeEnvelope(
        "knowledge_base_search",
        parsed.error.issues
          .slice(0, 6)
          .map((issue) => `${issue.path.join(".") || "(根)"}：${issue.message}`),
      ),
      400,
    );
  }

  const envelope = searchKnowledge(parsed.data);
  return reply(req, envelope, 200);
}

export function GET(req) {
  return reply(
    req,
    invalidKnowledgeEnvelope("knowledge_base_search", ["该接口只接受 POST JSON"]),
    405,
  );
}
