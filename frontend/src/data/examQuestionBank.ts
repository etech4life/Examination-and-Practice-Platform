import { MOCK_PAST_PAPERS } from './mockPastPapers';
import type { PendingExamItem } from '@/services/studentService';
import type { QuestionWithAnswer } from '@/types';

export interface ExamConfigData {
  id: string;
  courseCode: string;
  title: string;
  durationMinutes: number;
  perQuestionSeconds: number;
  questions: QuestionWithAnswer[];
}

const DBMS_QUESTIONS: QuestionWithAnswer[] = [
  {
    id: 'cst2204-q1',
    number: 1,
    section: 'Section A: Relational Model & Normalization',
    text: 'Which normal form eliminates partial functional dependencies on composite primary keys?',
    marks: 5,
    options: [
      { id: 'cst2204-1a', label: 'A', text: 'First Normal Form (1NF)' },
      { id: 'cst2204-1b', label: 'B', text: 'Second Normal Form (2NF)' },
      { id: 'cst2204-1c', label: 'C', text: 'Third Normal Form (3NF)' },
      { id: 'cst2204-1d', label: 'D', text: 'Boyce-Codd Normal Form (BCNF)' },
    ],
    correctOptionId: 'cst2204-1b',
    explanation:
      'Second Normal Form (2NF) requires that the relation is already in 1NF and every non-prime attribute is fully functionally dependent on the entire primary key.',
  },
  {
    id: 'cst2204-q2',
    number: 2,
    section: 'Section A: Transactions',
    text: 'In the ACID transaction model, which property guarantees that committed updates survive subsequent system crashes?',
    marks: 5,
    options: [
      { id: 'cst2204-2a', label: 'A', text: 'Atomicity' },
      { id: 'cst2204-2b', label: 'B', text: 'Consistency' },
      { id: 'cst2204-2c', label: 'C', text: 'Isolation' },
      { id: 'cst2204-2d', label: 'D', text: 'Durability' },
    ],
    correctOptionId: 'cst2204-2d',
    explanation:
      'Durability guarantees via write-ahead logging and non-volatile storage that once a transaction commits, its state changes remain permanently persisted.',
  },
  {
    id: 'cst2204-q3',
    number: 3,
    section: 'Section B: SQL Querying',
    text: 'Which SQL clause filters grouped aggregate rows after a GROUP BY operation has been executed?',
    marks: 5,
    options: [
      { id: 'cst2204-3a', label: 'A', text: 'WHERE' },
      { id: 'cst2204-3b', label: 'B', text: 'ORDER BY' },
      { id: 'cst2204-3c', label: 'C', text: 'HAVING' },
      { id: 'cst2204-3d', label: 'D', text: 'DISTINCT' },
    ],
    correctOptionId: 'cst2204-3c',
    explanation:
      'WHERE filters individual rows before grouping, whereas HAVING filters groups formed by GROUP BY based on aggregate conditions.',
  },
  {
    id: 'cst2204-q4',
    number: 4,
    section: 'Section B: Indexing',
    text: 'Which index data structure is most widely used by relational database engines to support both equality lookups and sorted range queries?',
    marks: 5,
    options: [
      { id: 'cst2204-4a', label: 'A', text: 'B+ Tree' },
      { id: 'cst2204-4b', label: 'B', text: 'Singly Linked List' },
      { id: 'cst2204-4c', label: 'C', text: 'Fixed-size Stack' },
      { id: 'cst2204-4d', label: 'D', text: 'Static Bitmap Array only' },
    ],
    correctOptionId: 'cst2204-4a',
    explanation:
      'B+ Trees keep all keys in sorted doubly-linked leaf blocks, making both point searches and range scans efficient with minimal disk I/O.',
  },
];

const DISCRETE_MATH_QUESTIONS: QuestionWithAnswer[] = [
  {
    id: 'mat1102-q1',
    number: 1,
    section: 'Section A: Propositional Logic',
    text: 'Which logical expression is the contrapositive of the implication p -> q?',
    marks: 5,
    options: [
      { id: 'mat1102-1a', label: 'A', text: 'q -> p' },
      { id: 'mat1102-1b', label: 'B', text: 'not p -> not q' },
      { id: 'mat1102-1c', label: 'C', text: 'not q -> not p' },
      { id: 'mat1102-1d', label: 'D', text: 'p and not q' },
    ],
    correctOptionId: 'mat1102-1c',
    explanation:
      'The contrapositive of p -> q is (not q) -> (not p), and it is logically equivalent to the original implication.',
  },
  {
    id: 'mat1102-q2',
    number: 2,
    section: 'Section A: Set Theory',
    text: 'If a finite set S has |S| = 5 elements, how many subsets belong to the power set P(S)?',
    marks: 5,
    options: [
      { id: 'mat1102-2a', label: 'A', text: '10' },
      { id: 'mat1102-2b', label: 'B', text: '25' },
      { id: 'mat1102-2c', label: 'C', text: '32' },
      { id: 'mat1102-2d', label: 'D', text: '64' },
    ],
    correctOptionId: 'mat1102-2c',
    explanation: 'A set with n elements has 2^n subsets in its power set. For n = 5, 2^5 = 32.',
  },
  {
    id: 'mat1102-q3',
    number: 3,
    section: 'Section B: Graph Theory',
    text: 'According to the Handshaking Lemma for any finite undirected graph, the sum of all vertex degrees is equal to:',
    marks: 5,
    options: [
      { id: 'mat1102-3a', label: 'A', text: 'Half the number of edges' },
      { id: 'mat1102-3b', label: 'B', text: 'Twice the number of edges' },
      { id: 'mat1102-3c', label: 'C', text: 'Number of vertices minus 1' },
      { id: 'mat1102-3d', label: 'D', text: 'Square of the number of vertices' },
    ],
    correctOptionId: 'mat1102-3b',
    explanation: 'Every edge contributes 2 to the total sum of vertex degrees (one for each endpoint), so sum(deg(v)) = 2|E|.',
  },
];

export function getExamDataForId(
  examId: string,
  brief?: PendingExamItem | null
): ExamConfigData {
  if (examId === 'cst-2204') {
    return {
      id: examId,
      courseCode: brief?.courseCode || 'CST 2204',
      title: brief?.examTitle || 'Database Management Systems - Past Paper (2024)',
      durationMinutes: brief?.durationMinutes || 90,
      perQuestionSeconds: 120, // 2 minutes countdown per question
      questions: DBMS_QUESTIONS,
    };
  }

  if (examId === 'mat-1102') {
    return {
      id: examId,
      courseCode: brief?.courseCode || 'MAT 1102',
      title: brief?.examTitle || 'Discrete Mathematics & Logic - Practice Set',
      durationMinutes: brief?.durationMinutes || 45,
      perQuestionSeconds: 90, // 1 min 30 sec countdown per question
      questions: DISCRETE_MATH_QUESTIONS,
    };
  }

  const dsaPaper = MOCK_PAST_PAPERS[0];
  return {
    id: examId || 'cst-2201',
    courseCode: brief?.courseCode || 'CST 2201',
    title: brief?.examTitle || dsaPaper.title,
    durationMinutes: brief?.durationMinutes || 60,
    perQuestionSeconds: 90, // 1 min 30 sec countdown per question
    questions: dsaPaper.questions,
  };
}
