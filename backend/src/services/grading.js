const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

export function normalizeText(value = '') {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function countWords(value = '') {
  const normalized = normalizeText(value);
  return normalized ? normalized.split(' ').length : 0;
}

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'because', 'by', 'for', 'from', 'has',
  'have', 'in', 'is', 'it', 'its', 'of', 'on', 'or', 'that', 'the', 'their', 'this',
  'to', 'was', 'were', 'which', 'with', 'can', 'will', 'not', 'using', 'used',
]);

function semanticTokens(text) {
  return normalizeText(text)
    .split(' ')
    .filter((token) => token.length > 2 && !STOP_WORDS.has(token));
}

function termFrequency(tokens) {
  const map = new Map();
  for (const token of tokens) map.set(token, (map.get(token) || 0) + 1);
  return map;
}

export function cosineSimilarity(leftText, rightText) {
  const left = termFrequency(semanticTokens(leftText));
  const right = termFrequency(semanticTokens(rightText));
  if (!left.size || !right.size) return 0;

  let dot = 0;
  for (const [term, count] of left) {
    if (right.has(term)) dot += count * right.get(term);
  }
  const leftNorm = Math.sqrt([...left.values()].reduce((sum, n) => sum + n * n, 0));
  const rightNorm = Math.sqrt([...right.values()].reduce((sum, n) => sum + n * n, 0));
  if (!leftNorm || !rightNorm) return 0;
  return dot / (leftNorm * rightNorm);
}

// Always returns { matched, missing, ratio } so callers can destructure safely,
// even when a question has no marking keywords (e.g. imported past papers).
export function keywordCoverage(text, keywords = []) {
  const normalized = ` ${normalizeText(text)} `;
  if (!keywords.length) return { matched: [], missing: [], ratio: 0 };
  const matched = keywords.filter((keyword) => {
    const needle = normalizeText(keyword);
    return needle && normalized.includes(needle);
  });
  return {
    matched,
    missing: keywords.filter((keyword) => !matched.includes(keyword)),
    ratio: matched.length / keywords.length,
  };
}

export function gradeObjective(instance, value) {
  const expected = String(instance.correctAnswer ?? '').trim().toLowerCase();
  const given = String(value ?? '').trim().toLowerCase();
  const correct = expected !== '' && given === expected;
  return {
    correct,
    awarded: correct ? instance.marks : 0,
    feedback: correct
      ? 'Correct.'
      : `Expected answer: ${instance.correctAnswer}.`,
  };
}

export function gradeNumeric(instance, value) {
  const expected = Number(instance.correctAnswer);
  const given = Number(String(value).replace(/[^0-9.\-]/g, ''));
  if (!Number.isFinite(given) || !Number.isFinite(expected)) {
    return { correct: false, awarded: 0, feedback: `Expected answer: ${instance.correctAnswer}.` };
  }
  const tolerance = Math.max(0.02, Math.abs(expected) * 0.02);
  const correct = Math.abs(given - expected) <= tolerance;
  return {
    correct,
    awarded: correct ? instance.marks : 0,
    feedback: correct ? 'Correct.' : `Expected answer: ${instance.correctAnswer}.`,
  };
}

export function gradeShort(instance, value) {
  const rubric = instance.rubric || {};
  const keywords = rubric.keywords || [];
  const coverage = keywordCoverage(value, keywords);
  const { matched, missing } = coverage;
  // Without marking keywords, measure overlap with the model answer instead.
  // Similarity is scaled up because a good paraphrase rarely exceeds ~0.6.
  const modelAnswer = rubric.modelAnswer || instance.correctAnswer || '';
  const ratio = keywords.length
    ? coverage.ratio
    : clamp(cosineSimilarity(value, modelAnswer) / 0.6);
  const words = countWords(value);
  const minWords = rubric.minWords || 20;
  if (words === 0) {
    return {
      correct: false,
      awarded: 0,
      feedback: 'No answer submitted.',
      matched,
      missing,
    };
  }
  const lengthScore = clamp(words / minWords);
  const score = clamp(ratio * 0.7 + lengthScore * 0.3);
  const awarded = Math.round(score * instance.marks * 10) / 10;
  const parts = [];
  if (matched.length) parts.push(`Covered: ${matched.join(', ')}.`);
  if (missing.length) parts.push(`Develop further: ${missing.join(', ')}.`);
  if (!keywords.length && modelAnswer) {
    parts.push(score >= 0.5 ? 'Your answer aligns with the model answer.' : `Compare with the model answer: ${modelAnswer}`);
  }
  if (words < minWords) parts.push(`Aim for at least ${minWords} words for a complete answer.`);
  return {
    correct: score >= 0.5,
    awarded,
    feedback: parts.join(' ') || 'Answer recorded.',
    score,
    matched,
    missing,
  };
}
