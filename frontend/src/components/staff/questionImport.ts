import type { QuestionInput } from '@/services/staffService';

// Client-side parsing of question files. The server validates every row
// again; this only turns a file into rows and gives an early, friendly preview.

/** RFC 4180-style CSV: quoted fields, escaped quotes, commas/newlines inside quotes. */
export function parseCsv(textInput: string): string[][] {
  const text = textInput.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field);
      if (row.some((cell) => cell.trim() !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field);
  if (row.some((cell) => cell.trim() !== '')) rows.push(row);
  return rows;
}

const normaliseHeader = (h: string) => h.trim().toLowerCase().replace(/[\s-]+/g, '_');

export function csvToQuestions(text: string): QuestionInput[] {
  const [header, ...rows] = parseCsv(text);
  if (!header) throw new Error('The CSV file is empty.');
  const columns = header.map(normaliseHeader);
  if (!columns.includes('type') || !columns.includes('prompt')) {
    throw new Error('The CSV needs at least "type" and "prompt" columns. Download the template to see the format.');
  }
  return rows.map((cells) => {
    const get = (name: string) => {
      const index = columns.indexOf(name);
      return index >= 0 ? (cells[index] ?? '').trim() : '';
    };
    const lettered = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((l) => get(`option_${l}`)).filter(Boolean);
    return {
      type: get('type').toLowerCase(),
      prompt: get('prompt'),
      options: lettered.length ? lettered : get('options') ? get('options').split('|').map((o) => o.trim()) : undefined,
      correctAnswer: get('correct_answer') || get('answer'),
      modelAnswer: get('model_answer') || undefined,
      keywords: get('keywords') || undefined,
      marks: get('marks') || 1,
      difficulty: get('difficulty') || 'medium',
      topic: get('topic'),
      explanation: get('explanation') || undefined,
    };
  });
}

export function jsonToQuestions(text: string): QuestionInput[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('The file is not valid JSON.');
  }
  const list = Array.isArray(data) ? data : (data as { questions?: unknown })?.questions;
  if (!Array.isArray(list)) throw new Error('The JSON must be an array of questions, or an object with a "questions" array.');
  return list as QuestionInput[];
}

export async function readQuestionFile(file: File): Promise<QuestionInput[]> {
  if (file.size > 2 * 1024 * 1024) throw new Error('The file is larger than 2 MB.');
  const name = file.name.toLowerCase();
  const text = await file.text();
  if (name.endsWith('.json')) return jsonToQuestions(text);
  if (name.endsWith('.csv')) return csvToQuestions(text);
  throw new Error('Upload a .json or .csv file. Word and PDF papers must be converted first (use the CSV template).');
}

export const JSON_TEMPLATE = JSON.stringify(
  {
    questions: [
      {
        type: 'mcq',
        prompt: 'Which data structure follows the Last-In-First-Out principle?',
        options: ['Queue', 'Stack', 'Linked list', 'Heap'],
        correctAnswer: 'B',
        marks: 2,
        topic: 'Data structures',
        difficulty: 'easy',
        explanation: 'A stack removes the most recently added element first.',
      },
      { type: 'truefalse', prompt: 'Binary search requires a sorted list.', correctAnswer: 'true', marks: 1, topic: 'Algorithms' },
      { type: 'numeric', prompt: 'How many edges does a tree with 10 nodes have?', correctAnswer: '9', marks: 2, topic: 'Graphs' },
      {
        type: 'short',
        prompt: 'Explain the difference between a process and a thread.',
        modelAnswer: 'A process is an independent program in execution with its own memory; threads run within a process and share its memory.',
        keywords: ['memory', 'shared', 'independent'],
        marks: 4,
        topic: 'Operating systems',
      },
    ],
  },
  null,
  2
);

export const CSV_TEMPLATE = [
  'type,prompt,option_a,option_b,option_c,option_d,correct_answer,marks,topic,difficulty,explanation,model_answer,keywords',
  'mcq,"Which data structure follows the Last-In-First-Out principle?",Queue,Stack,Linked list,Heap,B,2,Data structures,easy,"A stack removes the most recently added element first.",,',
  'truefalse,Binary search requires a sorted list.,,,,,true,1,Algorithms,medium,,,',
  'numeric,How many edges does a tree with 10 nodes have?,,,,,9,2,Graphs,medium,,,',
  'short,Explain the difference between a process and a thread.,,,,,,4,Operating systems,medium,,"A process is an independent program in execution with its own memory; threads run within a process and share its memory.",memory|shared|independent',
].join('\n');

export function downloadText(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
