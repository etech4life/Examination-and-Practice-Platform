import type { PastPaper, QuestionWithAnswer } from '@/types';

export interface PastPaperWithDetails extends PastPaper {
  questions: QuestionWithAnswer[];
}

export const MOCK_PAST_PAPERS: PastPaperWithDetails[] = [
  {
    id: 'cst2201-2024-s1',
    module: {
      id: 'mod-cst-2201',
      code: 'CST2201',
      name: 'Data Structures and Algorithms',
      department: 'Computer Science',
      college: 'College of Science and Technology (CST)',
      academicYear: 2,
    },
    year: 2024,
    semester: 1,
    title: 'Final Examination — Data Structures and Algorithms (CST2201)',
    questionCount: 4,
    duration: 120, // 2 hours
    hasWorkedSolutions: true,
    createdAt: '2024-06-15T09:00:00Z',
    questions: [
      {
        id: 'cst2201-q1',
        number: 1,
        section: 'Section A: Foundations',
        text: 'What is the worst-case time complexity of searching for an element in an unbalanced Binary Search Tree (BST) containing n nodes?',
        marks: 5,
        options: [
          { id: 'cst-q1-a', label: 'A', text: 'O(1)' },
          { id: 'cst-q1-b', label: 'B', text: 'O(log n)' },
          { id: 'cst-q1-c', label: 'C', text: 'O(n)' },
          { id: 'cst-q1-d', label: 'D', text: 'O(n log n)' },
        ],
        correctOptionId: 'cst-q1-c',
        explanation: 'In the worst case, an unbalanced BST degenerates into a linear linked list (skewed tree) where each parent has only one child. Finding an element requires traversing all n nodes, resulting in O(n) time complexity.'
      },
      {
        id: 'cst2201-q2',
        number: 2,
        section: 'Section A: Foundations',
        text: 'Which data structure follows the Last-In, First-Out (LIFO) operational discipline and is fundamentally utilized in call stack function execution?',
        marks: 5,
        options: [
          { id: 'cst-q2-a', label: 'A', text: 'Queue' },
          { id: 'cst-q2-b', label: 'B', text: 'Stack' },
          { id: 'cst-q2-c', label: 'C', text: 'Heap' },
          { id: 'cst-q2-d', label: 'D', text: 'Circular Linked List' },
        ],
        correctOptionId: 'cst-q2-b',
        explanation: 'A Stack strictly enforces the LIFO principle. The activation records of recursive and sequential subroutine invocations are pushed onto and popped from the system runtime call stack.'
      },
      {
        id: 'cst2201-q3',
        number: 3,
        section: 'Section B: Graph Algorithms',
        text: 'Dijkstra\'s single-source shortest path algorithm operates reliably under which of the following conditions?',
        marks: 5,
        options: [
          { id: 'cst-q3-a', label: 'A', text: 'Graphs with negative cycle edge weights' },
          { id: 'cst-q3-b', label: 'B', text: 'Graphs with exclusively non-negative edge weights' },
          { id: 'cst-q3-c', label: 'C', text: 'Only Directed Acyclic Graphs (DAGs)' },
          { id: 'cst-q3-d', label: 'D', text: 'Complete bipartite unweighted graphs only' },
        ],
        correctOptionId: 'cst-q3-b',
        explanation: 'Dijkstra\'s algorithm adopts a greedy choice strategy assuming that adding an edge never decreases path cost. It guarantees optimal shortest paths only when edge weights are strictly non-negative.'
      },
      {
        id: 'cst2201-q4',
        number: 4,
        section: 'Section B: Sorting & Hashing',
        text: 'When resolving collisions in open-address hash tables via Linear Probing, which phenomenon frequently degrades search efficiency toward O(n)?',
        marks: 5,
        options: [
          { id: 'cst-q4-a', label: 'A', text: 'Primary Clustering' },
          { id: 'cst-q4-b', label: 'B', text: 'Secondary Clustering' },
          { id: 'cst-q4-c', label: 'C', text: 'Hash Thrashing' },
          { id: 'cst-q4-d', label: 'D', text: 'Deadlock cascade' },
        ],
        correctOptionId: 'cst-q4-a',
        explanation: 'Primary clustering occurs in linear probing because unoccupied slots adjacent to occupied slots are more likely to be filled, creating long continuous blocks of occupied table cells that slow down lookups.'
      }
    ]
  },
  {
    id: 'cst1101-2024-s2',
    module: {
      id: 'mod-cst-1101',
      code: 'CST1101',
      name: 'Introduction to Programming',
      department: 'Computer Science',
      college: 'College of Science and Technology (CST)',
      academicYear: 1,
    },
    year: 2024,
    semester: 2,
    title: 'Mid-Term Examination — Introduction to Programming in C/Python',
    questionCount: 3,
    duration: 90,
    hasWorkedSolutions: true,
    createdAt: '2024-11-02T10:00:00Z',
    questions: [
      {
        id: 'cst1101-q1',
        number: 1,
        section: 'Memory & Variables',
        text: 'In the C programming language, what does the dereference operator (*) applied to a pointer variable p do?',
        marks: 5,
        options: [
          { id: 'cst1101-opt-1a', label: 'A', text: 'Returns the memory address of p itself' },
          { id: 'cst1101-opt-1b', label: 'B', text: 'Accesses the value stored at the address pointed to by p' },
          { id: 'cst1101-opt-1c', label: 'C', text: 'Multiplies p by 2' },
          { id: 'cst1101-opt-1d', label: 'D', text: 'Frees the allocated heap memory block' },
        ],
        correctOptionId: 'cst1101-opt-1b',
        explanation: 'The asterisk (*) operator when used as a unary dereference operator retrieves or modifies the data stored in the target memory address referenced by the pointer.'
      },
      {
        id: 'cst1101-q2',
        number: 2,
        section: 'Control Flow',
        text: 'What will be the output of evaluating `[x * 2 for x in range(4) if x % 2 == 0]` in Python?',
        marks: 5,
        options: [
          { id: 'cst1101-opt-2a', label: 'A', text: '[0, 2, 4, 6]' },
          { id: 'cst1101-opt-2b', label: 'B', text: '[0, 4]' },
          { id: 'cst1101-opt-2c', label: 'C', text: '[2, 4]' },
          { id: 'cst1101-opt-2d', label: 'D', text: '[0, 2]' },
        ],
        correctOptionId: 'cst1101-opt-2b',
        explanation: '`range(4)` generates 0, 1, 2, 3. The condition `x % 2 == 0` filters for even numbers (0 and 2). The transformation `x * 2` yields `[0*2, 2*2]` which evaluates to `[0, 4]`.'
      },
      {
        id: 'cst1101-q3',
        number: 3,
        section: 'Scope and Lifetime',
        text: 'Which storage class keyword in C retains variable values between multiple function calls within the same process execution?',
        marks: 5,
        options: [
          { id: 'cst1101-opt-3a', label: 'A', text: 'auto' },
          { id: 'cst1101-opt-3b', label: 'B', text: 'register' },
          { id: 'cst1101-opt-3c', label: 'C', text: 'static' },
          { id: 'cst1101-opt-3d', label: 'D', text: 'volatile' },
        ],
        correctOptionId: 'cst1101-opt-3c',
        explanation: 'A variable declared `static` within a function preserves its allocated memory and retained value across consecutive function invocations until program termination.'
      }
    ]
  }
];
