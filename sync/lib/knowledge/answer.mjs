/**
 * 户外知识库 · 回答生成层（纯 JS，从 answer.ts 直译，只保留真实降级路径）。
 *
 * 职责边界（这是本模块可信度的落点）：
 * - 检索结果由 retrieval.mjs 独占，回答层无权改变「哪些片段算相关」；
 * - 本后端不配置模型密钥（llm_configured 恒为 false），因此一律走抽取式原文摘录：
 *   逐句标注出处、不改写、不推断、不补库外知识，绝不伪造生成式回答；
 * - 任何规范代号 / 条款编号一律从输出中剥离并留档，不伪造出处。
 */

// ---------------------------------------------------------------------------
// 一、禁止伪造出处：规范代号与条款编号剥离
// ---------------------------------------------------------------------------

const REFERENCE_PATTERNS = [
  // 标准代号：GB / GB/T / GBZ / ISO / IEC / ASTM / UIAA 等 + 可选斜杠后缀 + 数字
  /\b(?:GB|GBT|GBZ|ISO|IEC|ASTM|UIAA|ANSI|JIS|DIN|EN)\s*(?:\/\s*[A-Z]{1,2})?\s*\d[\d.\-—:]*/gi,
  // 条款编号：第 X 条 / 第 X 款 / 第 X 项 / 第 X 章
  /第\s*[0-9一二三四五六七八九十百]+\s*[条款项章节]/g,
  // 「国家标准 XXXX」这类机构加编号
  /(?:国家队?标准|行业标准|地方标准|团体标准|部颁标准|国标|部标)\s*[A-Za-z]*\s*\d[\d.\-—:]*/g,
];

const REFERENCE_PLACEHOLDER = "〔此处原有规范编号已移除：知识库不提供标准原文与条款编号〕";

/** 剥离疑似伪造的规范编号；原文片段原样留档，便于核查是否误伤。 */
export function stripForbiddenReferences(input) {
  let text = input;
  const fragments = [];
  for (const pattern of REFERENCE_PATTERNS) {
    text = text.replace(pattern, (matched) => {
      if (fragments.length < 10) fragments.push(matched);
      return REFERENCE_PLACEHOLDER;
    });
  }
  return { text, fragments: Array.from(new Set(fragments)) };
}

// ---------------------------------------------------------------------------
// 二、抽取式回答（无密钥时的真实降级）
// ---------------------------------------------------------------------------

const SENTENCE_PATTERN = /[^。；！？]+[。；！？]?/g;

/**
 * 把切片正文切成句子，按「命中的词项贡献之和」排序。
 * 全部句子都是原文子串，因此天然满足 quote 逐字校验。
 */
export function rankSentences(hits) {
  const scored = [];

  for (const hit of hits) {
    const sentences = hit.chunk.text.match(SENTENCE_PATTERN) ?? [];
    for (const raw of sentences) {
      const sentence = raw.trim();
      if (sentence.length < 8) continue;
      const lower = sentence.toLowerCase();
      let score = 0;
      for (const detail of hit.term_detail) {
        if (lower.includes(detail.term)) score += detail.contribution;
      }
      scored.push({ hit, sentence, score });
    }
  }

  scored.sort(
    (a, b) =>
      b.score - a.score || a.hit.rank - b.hit.rank || b.sentence.length - a.sentence.length,
  );

  return scored;
}

/** 抽取式回答：原文摘录 + 逐句出处，不改写、不推断、不补库外知识。 */
export function buildExtractiveAnswer(query, hits) {
  if (hits.length === 0) {
    return { text: "", citations: [] };
  }

  const ranked = rankSentences(hits);
  const picked = [];
  const usedSentences = new Set();
  const usedChunks = new Set();

  for (const item of ranked) {
    if (picked.length >= 4) break;
    if (usedChunks.has(item.hit.chunk.chunk_id)) continue;
    if (usedSentences.has(item.sentence)) continue;
    usedChunks.add(item.hit.chunk.chunk_id);
    usedSentences.add(item.sentence);
    picked.push(item);
  }

  // 兜底：如果所有命中句都因为长度不足被过滤，就取每条切片的首句。
  if (picked.length === 0) {
    for (const hit of hits.slice(0, 3)) {
      const first = (hit.chunk.text.match(SENTENCE_PATTERN) ?? [])[0]?.trim();
      if (first) picked.push({ hit, sentence: first, score: 0 });
    }
  }

  // 按检索序号排列，使正文编号、引用编号、检索明细编号三者完全一致。
  const ordered = [...picked].sort((a, b) => a.hit.rank - b.hit.rank);

  const citations = ordered.map((item) => ({
    index: item.hit.rank,
    chunk_id: item.hit.chunk.chunk_id,
    doc_id: item.hit.chunk.doc_id,
    doc_title: item.hit.chunk.doc_title,
    category: item.hit.chunk.category,
    heading: item.hit.chunk.heading,
    quote: item.sentence,
    quote_verified: true,
    source_note: item.hit.chunk.source_note,
  }));

  const lines = ordered.map((item) => {
    const sanitized = stripForbiddenReferences(item.sentence).text;
    return `${item.hit.rank}. ${sanitized}〔出处：《${item.hit.chunk.doc_title}》· ${item.hit.chunk.heading}〕`;
  });

  const header = `未调用模型：以下是知识库中与「${query}」最相关的原文摘录，逐句标注出处，未做改写或推断。编号即检索片段序号，可在下方检索明细中逐条核对。`;

  return { text: [header, "", ...lines].join("\n"), citations };
}

// ---------------------------------------------------------------------------
// 三、回答主函数（真实降级：本后端不配 LLM Key）
// ---------------------------------------------------------------------------

/**
 * 回答主函数。本后端不配置 LLM_API_KEY，因此只走抽取式原文摘录，
 * 明确标注未调用模型 —— 不伪造生成式回答。
 */
export async function answerKnowledge(context) {
  const { query, hits } = context;

  const base = {
    citations: [],
    dropped_citations: [],
    sanitized_fragments: [],
    model: null,
    llm_configured: false,
    prompt_chunk_ids: hits.map((hit) => hit.chunk.chunk_id),
    retrieval_is_deterministic: true,
    citation_must_exist_in_retrieval: true,
    prompt_contains_retrieved_chunks_only: true,
  };

  // 检索为空：明确拒答，而不是凭空作答。
  if (hits.length === 0) {
    return {
      ...base,
      mode: "extractive",
      provenance: "DEMO",
      text: "",
      limitations: [
        "知识库中没有检索到与该问题相关的片段，因此不生成回答。",
        "可以换一种说法，或先在下方按分类浏览语料，确认这个主题是否已被收录。",
      ],
      grounded: false,
      note: "检索无命中：本模块选择明确拒答，不用模型补充知识库以外的内容。",
    };
  }

  const extractive = buildExtractiveAnswer(query, hits);
  const sanitized = stripForbiddenReferences(extractive.text);
  return {
    ...base,
    mode: "extractive",
    provenance: "DEMO",
    text: sanitized.text,
    citations: extractive.citations,
    sanitized_fragments: sanitized.fragments,
    limitations: [
      "LLM_API_KEY（服务端密钥）未配置：当前为抽取式回答，只做原文摘录与出处标注，不含任何模型生成内容。",
      "摘录只覆盖检索命中的片段，可能未涵盖问题的全部方面。",
    ],
    grounded: extractive.citations.length > 0,
    note: `未配置模型密钥，已降级为原文摘录：${extractive.citations.length} 条引用全部逐字取自检索片段。`,
  };
}
