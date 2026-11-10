// ==========================================
// MIFOTRA exam blueprint constants
// ==========================================
import type { MifotraExamConfig, MifotraSection } from '@/types';

export const MIFOTRA_SECTIONS: MifotraSection[] = [
  {
    part: 1,
    name: 'Short Answer',
    description: 'General and public-service knowledge',
    questionRange: [1, 30],
    marksPerQuestion: 1,
    duration: 30,
    questionCount: 30,
  },
  {
    part: 2,
    name: 'Analytical',
    description: 'Job-competence reasoning',
    questionRange: [31, 40],
    marksPerQuestion: 3,
    duration: 30,
    questionCount: 10,
  },
  {
    part: 3,
    name: 'Descriptive',
    description: 'Case-study, scenario, and calculation sets',
    questionRange: [41, 50],
    marksPerQuestion: 4,
    duration: 90,
    questionCount: 10,
  },
];

export const MIFOTRA_CONFIG: MifotraExamConfig = {
  language: 'en',
  sections: MIFOTRA_SECTIONS,
  totalQuestions: 50,
  totalMarks: 100,
  totalDuration: 150, // 2h 30m
};

export const LANGUAGE_OPTIONS = [
  { value: 'en' as const, label: 'English' },
  { value: 'fr' as const, label: 'Français' },
  { value: 'rw' as const, label: 'Ikinyarwanda' },
];

export const APP_NAME = 'UR Exam Platform';
export const APP_DESCRIPTION = 'Digital Exam-Readiness & Practice Platform for University of Rwanda';

export const COLLEGES = [
  'College of Arts and Social Sciences (CASS)',
  'College of Business and Economics (CBE)',
  'College of Education (CE)',
  'College of Medicine and Health Sciences (CMHS)',
  'College of Science and Technology (CST)',
  'College of Agriculture, Animal Sciences and Veterinary Medicine (CAVM)',
];
