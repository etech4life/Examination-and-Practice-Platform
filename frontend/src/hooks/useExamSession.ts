import { useState, useEffect, useCallback } from 'react';
import type { QuestionWithAnswer, ExamResult, AnswerResult, ExamType } from '@/types';

interface UseExamSessionOptions {
  sessionId: string;
  examType: ExamType;
  title: string;
  questions: QuestionWithAnswer[];
  totalDurationSeconds: number;
  onFinish?: (result: ExamResult) => void;
}

export function useExamSession({
  sessionId,
  examType,
  title,
  questions,
  totalDurationSeconds,
  onFinish,
}: UseExamSessionOptions) {
  const storageKey = `exam_session_${sessionId}`;

  // Restore saved progress from localStorage if available
  const [answers, setAnswers] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.answers || {};
      }
    } catch {
      // ignore
    }
    return {};
  });

  const [flaggedIds, setFlaggedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.flaggedIds || [];
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [result, setResult] = useState<ExamResult | null>(null);

  // Sync state to localStorage on every change
  useEffect(() => {
    if (!isSubmitted) {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          answers,
          flaggedIds,
          lastUpdated: new Date().toISOString(),
        })
      );
    }
  }, [answers, flaggedIds, isSubmitted, storageKey]);

  const selectAnswer = useCallback((questionId: string, optionId: string) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: optionId,
    }));
  }, []);

  const clearAnswer = useCallback((questionId: string) => {
    setAnswers((prev) => {
      const copy = { ...prev };
      delete copy[questionId];
      return copy;
    });
  }, []);

  const toggleFlag = useCallback((questionId: string) => {
    setFlaggedIds((prev) =>
      prev.includes(questionId) ? prev.filter((id) => id !== questionId) : [...prev, questionId]
    );
  }, []);

  const goToNext = useCallback(() => {
    setCurrentIndex((prev) => Math.min(prev + 1, questions.length - 1));
  }, [questions.length]);

  const goToPrev = useCallback(() => {
    setCurrentIndex((prev) => Math.max(prev - 1, 0));
  }, []);

  const jumpToQuestion = useCallback((index: number) => {
    if (index >= 0 && index < questions.length) {
      setCurrentIndex(index);
    }
  }, [questions.length]);

  const restoreProgress = useCallback(
    (savedAnswers: Record<string, string>, savedIndex: number) => {
      setAnswers(savedAnswers);
      setCurrentIndex(Math.max(0, Math.min(savedIndex, questions.length - 1)));
    },
    [questions.length]
  );

  // Complete and grade the exam (supports server-returned ExamResult or local grading)
  const submitExam = useCallback(
    (timeTakenSeconds: number = totalDurationSeconds, serverResult?: ExamResult | null) => {
      if (serverResult) {
        try {
          localStorage.removeItem(storageKey);
        } catch {
          // ignore storage cleanup failure
        }
        setResult(serverResult);
        setIsSubmitted(true);
        if (onFinish) onFinish(serverResult);
        return;
      }

      let earnedMarks = 0;
      let totalMarks = 0;

      const answerResults: AnswerResult[] = questions.map((q) => {
        totalMarks += q.marks;
        const selectedOptionId = answers[q.id] || null;
        const selectedOption = q.options.find((opt) => opt.id === selectedOptionId);
        const correctOption = q.options.find((opt) => opt.id === q.correctOptionId);
        const isCorrect = Boolean(q.correctOptionId && selectedOptionId === q.correctOptionId);

        const marksAwarded = isCorrect ? q.marks : 0;
        earnedMarks += marksAwarded;

        return {
          questionId: q.id,
          questionNumber: q.number,
          questionText: q.text,
          selectedOptionId,
          selectedOptionText: selectedOption ? `${selectedOption.label}. ${selectedOption.text}` : null,
          correctOptionId: q.correctOptionId || '',
          correctOptionText: correctOption ? `${correctOption.label}. ${correctOption.text}` : '',
          isCorrect,
          marks: q.marks,
          marksAwarded,
          explanation: q.explanation || '',
        };
      });

      const percentage = totalMarks > 0 ? Math.round((earnedMarks / totalMarks) * 100) : 0;

      const calculatedResult: ExamResult = {
        id: `res-${Date.now()}`,
        sessionId,
        examType,
        paperTitle: title,
        score: earnedMarks,
        totalMarks,
        percentage,
        timeTaken: timeTakenSeconds,
        completedAt: new Date().toISOString(),
        answers: answerResults,
      };

      try {
        const historyStr = localStorage.getItem('ur_exam_results_history');
        const history: ExamResult[] = historyStr ? JSON.parse(historyStr) : [];
        localStorage.setItem('ur_exam_results_history', JSON.stringify([calculatedResult, ...history]));
        localStorage.removeItem(storageKey);
      } catch {
        // ignore storage error
      }

      setResult(calculatedResult);
      setIsSubmitted(true);

      if (onFinish) {
        onFinish(calculatedResult);
      }
    },
    [answers, examType, onFinish, questions, sessionId, storageKey, title, totalDurationSeconds]
  );

  const answeredCount = Object.keys(answers).length;
  const totalCount = questions.length;
  const unansweredCount = totalCount - answeredCount;

  return {
    currentIndex,
    currentQuestion: questions[currentIndex],
    answers,
    flaggedIds,
    answeredCount,
    unansweredCount,
    totalCount,
    isSubmitted,
    result,
    selectAnswer,
    clearAnswer,
    toggleFlag,
    goToNext,
    goToPrev,
    jumpToQuestion,
    restoreProgress,
    submitExam,
  };
}
