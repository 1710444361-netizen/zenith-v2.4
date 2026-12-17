/**
 * 户外知识库 · 服务端组装层（纯 JS，从 data-source.ts 直译）。
 *
 * 三个入口：
 * - loadKnowledgeLibrary()  语料库视图（八个分类 + 文档 + 章节全文）
 * - searchKnowledge()       纯检索，不调用模型，用于「只看检索结果」的场景
 * - askKnowledge()          检索 + 回答（本后端为抽取式原文摘录）
 *
 * 这一层不写数据库：语料是代码内的只读常量，回答是每次请求现算，
 * 因此 persisted 恒为 false，也没有任何会话状态需要保存。
 */
import {
  BM25_PARAMS,
  KNOWLEDGE_CATEGORY_KEYS,
  KNOWLEDGE_CATEGORY_META,
  KNOWLEDGE_CORPUS_STATS,
  KNOWLEDGE_CORPUS_VERSION,
  KNOWLEDGE_DISCLAIMER,
  KNOWLEDGE_SOURCE_NOTE,
  KNOWLEDGE_CHUNKS,
  KNOWLEDGE_DOCS,
} from "./corpus.mjs";
import { retrieve } from "./retrieval.mjs";
import { answerKnowledge } from "./answer.mjs";

const SOURCE_NAME = "内部教学语料库 · lib/knowledge/corpus.mjs（团队整理稿，非国家标准原文）";

function source() {
  return { name: SOURCE_NAME, fetched_at: new Date().toISOString() };
}

/** 非法入参统一信封：不带 data，列出具体缺什么。 */
export function invalidKnowledgeEnvelope(tool, missing) {
  return {
    tool,
    status: "unavailable",
    provenance: "UNKNOWN",
    source: source(),
    data: null,
    missing_fields: missing.length > 0 ? missing : ["请求参数不合法"],
    disclaimer: KNOWLEDGE_DISCLAIMER,
  };
}

// ---------------------------------------------------------------------------
// 语料库视图
// ---------------------------------------------------------------------------

export function buildKnowledgeLibrary() {
  const chunkCounts = new Map();
  for (const chunk of KNOWLEDGE_CHUNKS) {
    chunkCounts.set(chunk.category, (chunkCounts.get(chunk.category) ?? 0) + 1);
  }

  const docs = KNOWLEDGE_DOCS.map((doc) => {
    const chunks = KNOWLEDGE_CHUNKS.filter((chunk) => chunk.doc_id === doc.doc_id);
    return {
      doc_id: doc.doc_id,
      title: doc.title,
      category: doc.category,
      category_label: KNOWLEDGE_CATEGORY_META[doc.category].label,
      section_count: chunks.length,
      char_count: chunks.reduce((sum, chunk) => sum + chunk.char_count, 0),
      sections: chunks.map((chunk) => ({
        chunk_id: chunk.chunk_id,
        heading: chunk.heading,
        char_count: chunk.char_count,
        text: chunk.text,
        keywords: chunk.keywords,
      })),
    };
  });

  return {
    categories: KNOWLEDGE_CATEGORY_KEYS.map((key) => ({
      key,
      label: KNOWLEDGE_CATEGORY_META[key].label,
      en: KNOWLEDGE_CATEGORY_META[key].en,
      icon: KNOWLEDGE_CATEGORY_META[key].icon,
      question: KNOWLEDGE_CATEGORY_META[key].question,
      doc_count: docs.filter((doc) => doc.category === key).length,
      chunk_count: chunkCounts.get(key) ?? 0,
    })),
    docs,
    totals: {
      docs: KNOWLEDGE_CORPUS_STATS.docs,
      chunks: KNOWLEDGE_CORPUS_STATS.chunks,
      chars: KNOWLEDGE_CORPUS_STATS.chars,
      categories: KNOWLEDGE_CORPUS_STATS.categories,
    },
    corpus_version: KNOWLEDGE_CORPUS_VERSION,
    bm25_params: { k1: BM25_PARAMS.k1, b: BM25_PARAMS.b },
    answer_capability: {
      llm_configured: false,
      model: null,
      mode: "extractive",
    },
    source_note: KNOWLEDGE_SOURCE_NOTE,
    persisted: false,
  };
}

export function loadKnowledgeLibrary() {
  return {
    tool: "knowledge_base_library",
    status: "ok",
    provenance: "DEMO",
    source: source(),
    data: buildKnowledgeLibrary(),
    missing_fields: [
      "国家标准 / 行业标准原文与条款编号（本模块不含，也禁止模型代述）",
      "向量检索（pgvector）与 Embedding 模型（当前为 BM25 词项检索，已可复算）",
    ],
    disclaimer: KNOWLEDGE_DISCLAIMER,
  };
}

// ---------------------------------------------------------------------------
// 检索
// ---------------------------------------------------------------------------

function buildMissingFields(data) {
  const missing = [];
  if (data.hits.length === 0) {
    missing.push("知识库中没有检索到与该问题相关的片段（低于噪声阈值，或词项完全未出现）");
  }
  missing.push("国家标准 / 行业标准原文与条款编号（不提供，也禁止模型代述）");
  return missing;
}

export function searchKnowledge(input) {
  const data = retrieve({
    query: input.query,
    topK: input.top_k,
    category: input.category,
  });

  return {
    tool: "knowledge_base_search",
    status: "ok",
    provenance: "DEMO",
    source: source(),
    data,
    missing_fields: buildMissingFields(data),
    disclaimer: KNOWLEDGE_DISCLAIMER,
  };
}

// ---------------------------------------------------------------------------
// 检索 + 回答
// ---------------------------------------------------------------------------

export async function askKnowledge(input) {
  const data = retrieve({
    query: input.query,
    topK: input.top_k,
    category: input.category,
  });

  const answer = await answerKnowledge({
    query: data.query,
    hits: data.hits,
  });
  const payload = { ...data, answer };

  return {
    tool: "knowledge_base_ask",
    status: "ok",
    provenance: "DEMO",
    source: source(),
    data: payload,
    missing_fields: [
      ...buildMissingFields(data),
      ...(answer.grounded ? [] : ["回答没有通过校验的引用支撑，已按「无出处不展示结论」处理"]),
    ],
    disclaimer: KNOWLEDGE_DISCLAIMER,
  };
}
