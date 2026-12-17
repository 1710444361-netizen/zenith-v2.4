import { loadKnowledgeLibrary, invalidKnowledgeEnvelope } from "../../../../lib/knowledge/index.mjs";

export const runtime = "nodejs";

function reply(req, value, status = 200) {
  const origin = req.headers.get("origin");
  const allowed = (process.env.SYNC_ORIGINS || "").split(",");
  const headers = { "Cache-Control": "no-store", Vary: "Origin" };
  if (origin && allowed.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type";
    headers["Access-Control-Allow-Methods"] = "GET, OPTIONS";
  }
  return Response.json(value, { headers, status });
}

export function OPTIONS(req) {
  return reply(req, {});
}

export function GET(req) {
  const envelope = loadKnowledgeLibrary();
  return reply(req, envelope, 200);
}

export function POST(req) {
  return reply(
    req,
    invalidKnowledgeEnvelope("knowledge_base_library", ["该接口只接受 GET，不接受请求体"]),
    405,
  );
}
