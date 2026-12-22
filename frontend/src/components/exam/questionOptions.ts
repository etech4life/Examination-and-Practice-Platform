import type { ExamOption, ExamQuestion } from '@/services/examService';

const TRUE_FALSE: ExamOption[] = [
  { key: 'true', text: 'True' },
  { key: 'false', text: 'False' },
];

/** Options to render; true/false questions from the course bank carry none. */
export function displayOptions(question: Pick<ExamQuestion, 'type' | 'options'>): ExamOption[] {
  if (question.options?.length) return question.options;
  return question.type === 'truefalse' ? TRUE_FALSE : [];
}

/** Letter badge for an option: short keys (a, b) are shown as-is, others get A, B, C... */
export function optionLabel(key: string, index: number): string {
  return key.length <= 2 ? key.toUpperCase() : String.fromCharCode(65 + index);
}
