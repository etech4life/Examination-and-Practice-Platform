import mammoth from 'mammoth';
import { extractText as extractPdfText, getDocumentProxy } from 'unpdf';
import { ApiError } from '../utils/errors.js';
import { callLLM, llmEnabled } from './aiService.js';

// Turns an exam paper (a Word/PDF/text file, or text typed in the paper
// editor) into draft questions for the bank. Nothing is saved here: the
// teacher reviews and edits the drafts, then saves them through the normal
// all-or-nothing import endpoint, which validates every question again.

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_TEXT_CHARS = 60000;
const CHUNK_CHARS = 6000;
const MAX_CHUNKS = 10;
const TYPES = ['mcq', 'truefalse', 'numeric', 'short', 'essay'];

// ---------------------------------------------------------------------------
// 1. Text from a file
// ---------------------------------------------------------------------------

/** Reads the text of an uploaded file ({ name, data: base64 }). */
export async function textFromFile(file) {
  const name = String(file?.name || '').slice(0, 200);
  const ext = (name.split('.').pop() || '').toLowerCase();
  const data = String(file?.data || '').replace(/^data:[^,]*,/, '');
  if (!data) throw new ApiError(400, 'The file is empty.');
  const buffer = Buffer.from(data, 'base64');
  if (!buffer.length) throw new ApiError(400, 'The file is empty.');
  if (buffer.length > MAX_FILE_BYTES) throw new ApiError(413, 'Files can be at most 5 MB.');

  let text = '';
  try {
    if (ext === 'docx') {
      ({ value: text } = await mammoth.extractRawText({ buffer }));
    } else if (ext === 'pdf') {
      const pdf = await getDocumentProxy(new Uint8Array(buffer));
      ({ text } = await extractPdfText(pdf, { mergePages: true }));
    } else if (['txt', 'md', 'text', 'csv'].includes(ext)) {
      text = buffer.toString('utf8');
    } else if (ext === 'doc') {
      throw new ApiError(415, 'Old .doc files are not supported. In Word, choose File > Save As > Word Document (.docx).');
    } else {
      throw new ApiError(415, 'Upload a Word (.docx), PDF or text (.txt) file.');
    }
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(422, `The file could not be read (${error.message}). Is it a valid ${ext.toUpperCase()} file?`);
  }
  text = normaliseText(text);
  if (!text) {
    throw new ApiError(422, ext === 'pdf'
      ? 'No text was found in this PDF. If it is a scanned image, export it from Word instead, or paste the text.'
      : 'No text was found in this file.');
  }
  return text;
}

export function normaliseText(text) {
  return String(text || '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_TEXT_CHARS);
}

// ---------------------------------------------------------------------------
// 2. Built-in parser (no AI needed) for numbered papers in the editor format:
//
//   1. Question text? (2 marks)
//   A. option   B. option ...      (a trailing * marks the correct option)
//   Answer: B
//   Explanation: ...
//   Topic: ...   Type: short   Model answer: ...   Keywords: a, b
// ---------------------------------------------------------------------------

const QUESTION_START = /^\s*(?:q(?:uestion)?\.?\s*)?(\d{1,3})\s*[.):-]\s+(.*)$/i;
const OPTION_LINE = /^\s*\(?([a-h])[.)]\s+(.+)$/i;
const FIELD_LINE = /^\s*(answer|ans|correct answer|correct|explanation|reason|topic|type|marks?|difficulty|model answer|keywords)\s*[:=-]\s*(.*)$/i;
const MARKS_IN_TEXT = /\(\s*(\d+(?:\.\d+)?)\s*(?:marks?|pts?|points?)\s*\)/i;
const ESSAY_HINT = /\b(discuss|evaluate|critically|in detail|essay|justify your|compare and contrast)\b/i;

export function parseQuestionsLocally(text) {
  const blocks = [];
  let current = null;
  for (const line of normaliseText(text).split('\n')) {
    const start = line.match(QUESTION_START);
    if (start && !OPTION_LINE.test(line)) {
      current = { lines: [start[2]] };
      blocks.push(current);
    } else if (current) {
      current.lines.push(line);
    }
  }
  return blocks.map(parseBlock).filter((q) => q.prompt);
}

function parseBlock({ lines }) {
  const promptLines = [];
  const options = [];
  const q = { type: '', prompt: '', options: [], correctAnswer: '', modelAnswer: '', keywords: [], marks: 0, difficulty: 'medium', topic: '', explanation: '' };
  let starred = '';
  let lastField = null;

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (!line.trim()) { lastField = null; continue; }
    const field = line.match(FIELD_LINE);
    const option = line.match(OPTION_LINE);
    if (field) {
      const key = field[1].toLowerCase();
      const value = field[2].trim();
      if (key.startsWith('ans') || key.startsWith('correct')) { q.correctAnswer = value; lastField = 'answer'; }
      else if (key === 'explanation' || key === 'reason') { q.explanation = value; lastField = 'explanation'; }
      else if (key === 'topic') q.topic = value;
      else if (key === 'type') q.type = value.toLowerCase().replace(/[^a-z]/g, '');
      else if (key.startsWith('mark')) q.marks = Number.parseFloat(value) || 0;
      else if (key === 'difficulty') q.difficulty = value.toLowerCase();
      else if (key === 'model answer') { q.modelAnswer = value; lastField = 'modelAnswer'; }
      else if (key === 'keywords') q.keywords = value.split(/[,;|]/).map((k) => k.trim()).filter(Boolean);
    } else if (option && !lastField) {
      let optionText = option[2].trim();
      if (/^\*|\*$|\(correct\)$/i.test(optionText)) {
        starred = option[1].toUpperCase();
        optionText = optionText.replace(/^\*\s*|\s*\*$|\s*\(correct\)$/gi, '');
      }
      options.push(optionText);
    } else if (lastField === 'explanation') q.explanation += ` ${line.trim()}`;
    else if (lastField === 'modelAnswer') q.modelAnswer += ` ${line.trim()}`;
    else if (!options.length) promptLines.push(line.trim());
  }

  let prompt = promptLines.join(' ').replace(/\s+/g, ' ').trim();
  const marks = prompt.match(MARKS_IN_TEXT);
  if (marks) {
    if (!q.marks) q.marks = Number.parseFloat(marks[1]);
    prompt = prompt.replace(MARKS_IN_TEXT, '').trim();
  }
  q.prompt = prompt;
  q.options = options;

  const answer = q.correctAnswer.trim();
  if (!TYPES.includes(q.type)) {
    if (options.length >= 2) q.type = 'mcq';
    else if (/^(true|false|t|f)$/i.test(answer)) q.type = 'truefalse';
    else if (answer && Number.isFinite(Number(answer.replace(/,/g, '')))) q.type = 'numeric';
    else if (ESSAY_HINT.test(prompt) || q.marks >= 8) q.type = 'essay';
    else q.type = 'short';
  }
  if (q.type === 'mcq') {
    const letter = answer.match(/^\(?([a-h])\)?\b/i)?.[1]?.toUpperCase();
    const byText = options.findIndex((o) => o.toLowerCase() === answer.toLowerCase());
    q.correctAnswer = letter || (byText >= 0 ? String.fromCharCode(65 + byText) : starred);
  } else if (q.type === 'truefalse') {
    q.correctAnswer = /^t/i.test(answer) ? 'true' : /^f/i.test(answer) ? 'false' : '';
  } else if (q.type === 'numeric') {
    q.correctAnswer = answer.replace(/,/g, '');
  } else if (!q.modelAnswer && answer) {
    q.modelAnswer = answer;
    q.correctAnswer = '';
  }
  if (!q.marks) q.marks = q.type === 'essay' ? 10 : q.type === 'short' ? 4 : 1;
  q.explanation = q.explanation.trim();
  q.modelAnswer = q.modelAnswer.trim();
  return q;
}

// ---------------------------------------------------------------------------
// 3. AI conversion
// ---------------------------------------------------------------------------

function systemPrompt({ rewrite, topics, moduleLabel }) {
  return [
    `You convert exam papers for the module "${moduleLabel}" into questions for an online exam platform.`,
    'Return ONLY a JSON object: {"questions":[...]}. Each question has:',
    '- "type": one of "mcq", "truefalse", "numeric", "short", "essay"',
    '- "prompt": the full question text, self-contained',
    '- "options": array of option texts WITHOUT letters (mcq only, 2 to 8 options)',
    '- "correctAnswer": mcq: the letter ("A", "B", ...); truefalse: "true" or "false"; numeric: a plain number; short/essay: ""',
    '- "modelAnswer": short/essay only: a complete model answer (write one if the paper has none)',
    '- "keywords": short/essay only: 3 to 8 key terms a good answer must mention',
    '- "marks": number of marks (use the paper\'s marks; otherwise 1 for mcq/truefalse/numeric, 4 for short, 10 for essay)',
    '- "difficulty": "easy", "medium" or "hard"',
    `- "topic": the topic it tests${topics.length ? `, preferably one of: ${topics.join('; ')}` : ''}`,
    '- "explanation": one or two sentences explaining the correct answer',
    '- "note": empty, or a short warning for the teacher (e.g. "answer not given in the paper; please check")',
    'Rules:',
    '- Keep every question from the paper, in order. Never invent extra questions. Skip instructions, headers and cover pages.',
    '- Split multi-part questions (a), (b), (c) into separate questions, repeating any shared context in each prompt.',
    '- If the paper does not give the answer, work it out and say so in "note".',
    '- Remove anything that cannot work online ("circle", "underline", "write on the answer sheet", "see figure" with no figure) and rephrase.',
    rewrite
      ? '- REWRITE every prompt and option so it is clear, unambiguous, grammatically correct and suitable for an online exam, keeping the same meaning, knowledge tested and difficulty.'
      : '- Keep the original wording; only fix obvious typos and the online-format issues above.',
  ].join('\n');
}

function parseJson(reply) {
  if (!reply) return null;
  const cleaned = reply.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
  const tryParse = (value) => { try { return JSON.parse(value); } catch { return null; } };
  let data = tryParse(cleaned);
  if (!data) {
    const start = cleaned.search(/[[{]/);
    const end = Math.max(cleaned.lastIndexOf('}'), cleaned.lastIndexOf(']'));
    if (start >= 0 && end > start) data = tryParse(cleaned.slice(start, end + 1));
  }
  if (Array.isArray(data)) return data;
  return Array.isArray(data?.questions) ? data.questions : null;
}

/** Splits long papers on blank lines into chunks the model can handle. */
function chunk(text) {
  const parts = [];
  let current = '';
  for (const paragraph of text.split(/\n{2,}/)) {
    if (current && current.length + paragraph.length > CHUNK_CHARS) {
      parts.push(current);
      current = '';
    }
    current += (current ? '\n\n' : '') + paragraph;
  }
  if (current) parts.push(current);
  return parts.slice(0, MAX_CHUNKS);
}

async function aiConvert(text, options) {
  const system = systemPrompt(options);
  const results = [];
  for (const part of chunk(text)) {
    const reply = await callLLM(
      [
        { role: 'system', content: system },
        { role: 'user', content: `Exam paper text:\n"""\n${part}\n"""` },
      ],
      { maxTokens: 6000, temperature: 0.2, timeoutMs: 90000, json: true }
    );
    const questions = parseJson(reply);
    if (!questions) return null; // provider failed: fall back for the whole paper
    results.push(...questions);
  }
  return results;
}

// ---------------------------------------------------------------------------
// 4. Normalise into the import shape
// ---------------------------------------------------------------------------

const str = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

function toDraft(raw, fallbackTopic) {
  const type = TYPES.includes(String(raw?.type).toLowerCase()) ? String(raw.type).toLowerCase() : 'short';
  let options = Array.isArray(raw?.options) ? raw.options : [];
  options = options
    .map((o) => (o && typeof o === 'object' ? o.text : o))
    .map((o) => str(o, 500).replace(/^\(?[A-Ha-h][.)]\s+/, ''))
    .filter(Boolean)
    .slice(0, 8);
  let correct = str(raw?.correctAnswer ?? raw?.answer, 2000);
  if (type === 'mcq') correct = correct.match(/[A-Ha-h]/)?.[0]?.toUpperCase() || '';
  if (type === 'truefalse') correct = /^t/i.test(correct) ? 'true' : /^f/i.test(correct) ? 'false' : '';
  let keywords = raw?.keywords ?? [];
  if (typeof keywords === 'string') keywords = keywords.split(/[,;|]/);
  const marks = Number(raw?.marks);
  return {
    type,
    prompt: String(raw?.prompt ?? '').trim().slice(0, 3000),
    options: type === 'mcq' ? options : [],
    correctAnswer: ['short', 'essay'].includes(type) ? '' : correct,
    modelAnswer: ['short', 'essay'].includes(type) ? String(raw?.modelAnswer ?? raw?.answer ?? '').trim().slice(0, 4000) : '',
    keywords: ['short', 'essay'].includes(type) ? (Array.isArray(keywords) ? keywords : []).map((k) => str(k, 60)).filter(Boolean).slice(0, 15) : [],
    marks: Number.isFinite(marks) && marks > 0 ? Math.min(100, Math.round(marks * 2) / 2) : type === 'essay' ? 10 : type === 'short' ? 4 : 1,
    difficulty: ['easy', 'medium', 'hard'].includes(String(raw?.difficulty).toLowerCase()) ? String(raw.difficulty).toLowerCase() : 'medium',
    topic: str(raw?.topic || raw?.topicTitle, 80) || fallbackTopic,
    explanation: str(raw?.explanation, 2000),
    note: str(raw?.note, 300),
  };
}

/**
 * Converts paper text into drafts. `useAi` asks the model (when configured);
 * otherwise, or if the model fails, the built-in parser is used.
 */
export async function convertPaper(text, { useAi = true, rewrite = false, topics = [], moduleLabel = 'this module' } = {}) {
  const clean = normaliseText(text);
  if (clean.length < 10) throw new ApiError(400, 'Add some questions first: the paper is empty.');
  const fallbackTopic = topics[0] || 'General';
  let method = 'parser';
  let raw = null;
  const warnings = [];

  if (useAi && llmEnabled) {
    raw = await aiConvert(clean, { rewrite, topics, moduleLabel });
    if (raw) method = 'ai';
    else warnings.push('The AI service did not respond, so the built-in parser was used. Check the answers carefully.');
  } else if (useAi) {
    warnings.push('AI is not configured on this server, so the built-in parser was used.');
  }
  if (!raw) raw = parseQuestionsLocally(clean);
  if (clean.length >= MAX_TEXT_CHARS) warnings.push('The paper was very long; only the first 60,000 characters were read.');

  const drafts = raw.map((q) => toDraft(q, fallbackTopic)).filter((q) => q.prompt.length >= 5).slice(0, 200);
  if (!drafts.length) {
    throw new ApiError(422, method === 'ai'
      ? 'No questions were found in this paper.'
      : 'No numbered questions were found. Number each question (1., 2., ...) or use the templates in the editor.');
  }
  return { drafts, method, warnings };
}
