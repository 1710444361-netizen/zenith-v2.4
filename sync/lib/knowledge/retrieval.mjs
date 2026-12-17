/**
 * 户外知识库 · 确定性检索内核（服务端，纯 JS，从 retrieval.ts 直译）。
 *
 * 这个文件决定「哪些切片能进入回答」，因此它必须是纯函数、可复算、无任何模型参与。
 *
 * 打分公式（BM25）：
 *   idf(t)      = ln(1 + (N - df(t) + 0.5) / (df(t) + 0.5))
 *   score(t, d) = idf(t) * tf(t,d) * (k1 + 1) / (tf(t,d) + k1 * (1 - b + b * dl(d) / avgdl))
 *   bm25        = Σ_t score(t, d)
 *   final       = bm25 + category_boost
 */
import {
  BM25_PARAMS,
  CATEGORY_TRIGGERS,
  KNOWLEDGE_CHUNKS,
  KNOWLEDGE_CORPUS_VERSION,
} from "./corpus.mjs";

/** 低于该分数视为噪声命中，宁可返回空也不硬凑。 */
export const MIN_SCORE = 0.45;

/** 词项上限：防止长问题把检索退化成「什么都匹配一点」。 */
export const MAX_QUERY_TERMS = 24;

export const DEFAULT_TOP_K = 5;
export const CATEGORY_BOOST_PER_HIT = 0.5;
export const CATEGORY_BOOST_CAP = 1.5;

/** 停用词。中文按 bigram 过滤，这里收录高频双字组合；英文数字词单独判断。 */
const STOPWORDS = new Set([
  "的", "了", "是", "在", "我", "有", "和", "就", "不", "人", "都", "一", "上", "也",
  "很", "到", "说", "要", "去", "你", "会", "着", "看", "好", "这", "那", "吗", "呢",
  "吧", "啊", "呀", "嘛", "哦", "嗯", "个", "把", "被", "让", "给", "对", "从", "向",
  "怎么", "什么", "如何", "为何", "为何", "可以", "应该", "需要", "我们", "你们", "他们",
  "她们", "咱们", "这个", "那个", "这些", "那些", "一下", "一些", "还是", "就是", "因为",
  "所以", "但是", "如果", "已经", "可能", "没有", "现在", "时候", "一个", "一直", "不能",
  "能不", "不是", "是不", "是不", "能是", "是否", "要不", "不要", "不会", "没能", "么办",
  "怎样", "这么", "那么", "多少", "哪些", "哪个", "哪里", "什么", "怎办", "该怎", "么做",
  "的话", "之类", "等等", "以及", "并且", "而且", "或者", "然后", "还有", "有点", "一点",
  "the", "and", "for", "with", "what", "how", "when", "why", "should", "can", "are",
  "was", "were", "does", "did", "have", "has", "not", "you", "your", "our", "this",
  "that", "from", "into", "about", "there", "their", "will", "would", "could",
]);

const PUNCTUATION = /[，。！？、；：""''（）【】《》〈〉…—·,.!?;:()[\]{}"'`~@#$%^&*+=|\\/<>\-_\n\r\t]/g;

function isCjk(value) {
  return /^[\u4e00-\u9fff]/.test(value);
}

/**
 * 分词：中文切成 bigram（双字组合），同时保留 2–6 字的整词；
 * 英文与数字按整段保留（≥2 字符）。不做同义词扩展、不做语义推断。
 */
export function tokenizeQuery(query) {
  const normalized = query.toLowerCase().replace(PUNCTUATION, " ");
  const segments = normalized.split(/\s+/).filter(Boolean);
  const terms = [];
  const seen = new Set();

  const push = (term) => {
    if (term.length < 1 || term.length > 12) return;
    if (STOPWORDS.has(term)) return;
    if (seen.has(term)) return;
    if (terms.length >= MAX_QUERY_TERMS) return;
    seen.add(term);
    terms.push(term);
  };

  for (const segment of segments) {
    const runs = segment.match(/[\u4e00-\u9fff]+|[a-z0-9]+/g) ?? [];
    for (const run of runs) {
      if (isCjk(run)) {
        if (run.length === 1) {
          push(run);
          continue;
        }
        // 3–4 字的整词精度更高；2 字已由 bigram 覆盖，5 字以上多为短语。
        if (run.length >= 3 && run.length <= 4) push(run);
        for (let i = 0; i < run.length - 1; i += 1) push(run.slice(i, i + 2));
      } else if (run.length >= 2) {
        push(run);
      }
    }
  }

  return terms;
}

function countOccurrences(haystack, needle) {
  if (needle.length === 0) return 0;
  let count = 0;
  let index = haystack.indexOf(needle);
  while (index !== -1) {
    count += 1;
    index = haystack.indexOf(needle, index + needle.length);
  }
  return count;
}

function round4(value) {
  return Math.round(value * 10000) / 10000;
}

/** 检索文本与缓存长度：只算一次，全进程复用。 */
const INDEXED = KNOWLEDGE_CHUNKS.map((chunk) => {
  const searchText = `${chunk.heading} ${chunk.text} ${chunk.keywords.join(" ")}`.toLowerCase();
  return {
    chunk,
    searchText,
    bodyText: chunk.text.toLowerCase(),
    dl: searchText.length,
  };
});

const TOTAL_CHUNKS = INDEXED.length;
const AVG_DL = INDEXED.reduce((sum, item) => sum + item.dl, 0) / Math.max(1, TOTAL_CHUNKS);

/**
 * 检索主函数。纯函数：同样的输入永远得到同样的输出（含 tie-break）。
 * tie-break 规则：score 降序 → bm25 降序 → chunk_id 升序。
 */
export function retrieve(options) {
  const query = options.query.trim();
  const topK = options.topK ?? DEFAULT_TOP_K;
  const category = options.category ?? "all";
  const terms = tokenizeQuery(query);
  const queryLower = query.toLowerCase();

  const candidates =
    category === "all" ? INDEXED : INDEXED.filter((item) => item.chunk.category === category);

  // df 在全语料上统计一次，各 term 复用。
  const termStats = terms.map((term) => {
    let df = 0;
    for (const item of INDEXED) {
      if (item.searchText.includes(term)) df += 1;
    }
    const idf = Math.log(1 + (TOTAL_CHUNKS - df + 0.5) / (df + 0.5));
    return { term, df, idf };
  });

  // 重叠去重：按「词长降序 → idf 降序 → 字典序升序」处理词项，
  // 每个词项只统计尚未被占据的出现位置，计入后占据该位置。
  const orderedStats = [...termStats].sort(
    (a, b) => b.term.length - a.term.length || b.idf - a.idf || a.term.localeCompare(b.term),
  );

  const k1 = BM25_PARAMS.k1;
  const b = BM25_PARAMS.b;

  const scored = [];

  for (const item of candidates) {
    const details = [];
    let bm25 = 0;
    const occupied = new Uint8Array(item.searchText.length);

    for (const stat of orderedStats) {
      const rawTf = countOccurrences(item.searchText, stat.term);
      if (rawTf === 0) continue;

      // 只统计「整段位置都还空着」的出现，计入后占据这段位置。
      let tf = 0;
      let cursor = item.searchText.indexOf(stat.term);
      while (cursor !== -1) {
        const end = cursor + stat.term.length;
        let free = true;
        for (let position = cursor; position < end; position += 1) {
          if (occupied[position] === 1) {
            free = false;
            break;
          }
        }
        if (free) {
          tf += 1;
          for (let position = cursor; position < end; position += 1) occupied[position] = 1;
        }
        cursor = item.searchText.indexOf(stat.term, end);
      }
      if (tf === 0) continue;

      const denominator = tf + k1 * (1 - b + (b * item.dl) / AVG_DL);
      const contribution = (stat.idf * tf * (k1 + 1)) / denominator;
      bm25 += contribution;
      details.push({
        term: stat.term,
        tf,
        raw_tf: rawTf,
        idf: round4(stat.idf),
        contribution: round4(contribution),
        in_body: item.bodyText.includes(stat.term),
      });
    }

    if (details.length === 0 || bm25 < MIN_SCORE) continue;

    details.sort((a, c) => c.contribution - a.contribution || a.term.localeCompare(c.term));

    const triggers = CATEGORY_TRIGGERS[item.chunk.category];
    const triggerHits = triggers.filter((trigger) => queryLower.includes(trigger.toLowerCase()));
    const boost = Math.min(CATEGORY_BOOST_CAP, triggerHits.length * CATEGORY_BOOST_PER_HIT);

    scored.push({
      chunkId: item.chunk.chunk_id,
      bm25: round4(bm25),
      hit: {
        rank: 0,
        score: round4(bm25 + boost),
        bm25_score: round4(bm25),
        category_boost: round4(boost),
        matched_terms: details.slice(0, 6).map((detail) => detail.term),
        term_detail: details,
        chunk: item.chunk,
      },
    });
  }

  scored.sort(
    (a, c) =>
      c.hit.score - a.hit.score || c.bm25 - a.bm25 || a.chunkId.localeCompare(c.chunkId),
  );

  const hits = scored.slice(0, topK).map((entry, index) => ({
    ...entry.hit,
    rank: index + 1,
  }));

  const method = [
    `BM25（k1=${k1}, b=${b}）在 ${TOTAL_CHUNKS} 个章节切片上打分，检索文本 = 章节标题 + 正文 + 领域关键词。`,
    `N 与 avgdl 恒按全语料计算，故同一问题在不同分类下的 idf 口径一致（avgdl=${AVG_DL.toFixed(1)}）。`,
    "重叠去重：按词长降序 → idf 降序 → 字典序处理词项，同一段原文只被一个词项计分（tf 为有效次数，raw_tf 为原始次数）。",
    `分类加权上限 ${CATEGORY_BOOST_CAP}，且只对 bm25 > 0 的切片生效，不会凭空造出命中。`,
    `低于 ${MIN_SCORE} 分视为噪声，直接不返回 —— 检索不到就明确拒答，不硬凑。`,
  ].join("");

  return {
    query,
    query_terms: terms,
    hits,
    meta: {
      top_k: topK,
      category_filter: category,
      corpus_chunks: TOTAL_CHUNKS,
      scored_chunks: candidates.length,
      matched_chunks: scored.length,
      bm25_params: { k1, b },
      method,
      corpus_version: KNOWLEDGE_CORPUS_VERSION,
    },
  };
}

/** 分类统计：供语料库视图使用。 */
export function countByCategory() {
  const counts = Object.fromEntries(
    Object.keys(CATEGORY_TRIGGERS).map((key) => [key, 0]),
  );
  for (const chunk of KNOWLEDGE_CHUNKS) counts[chunk.category] += 1;
  return counts;
}
