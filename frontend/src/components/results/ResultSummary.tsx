import { Trophy, Clock, CheckCircle2, XCircle, AlertCircle, RotateCcw, Home } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ExamResult } from '@/types';

interface ResultSummaryProps {
  result: ExamResult;
  onRetake: () => void;
}

export default function ResultSummary({ result, onRetake }: ResultSummaryProps) {
  const isPassing = result.percentage >= 50;
  const correctCount = result.answers.filter((a) => a.isCorrect).length;
  const incorrectCount = result.answers.filter((a) => a.selectedOptionId && !a.isCorrect).length;
  const unattemptedCount = result.answers.filter((a) => !a.selectedOptionId).length;

  const minutesTaken = Math.floor(result.timeTaken / 60);
  const secondsTaken = result.timeTaken % 60;

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden mb-8">
      {/* Top Banner */}
      <div
        className={`p-6 lg:p-8 text-center text-white ${
          isPassing
            ? 'bg-gradient-to-r from-emerald-600 to-teal-700'
            : 'bg-gradient-to-r from-amber-600 to-rose-700'
        }`}
      >
        <div className="inline-flex p-3 rounded-full bg-white/20 backdrop-blur-xs mb-3">
          <Trophy className="w-8 h-8 text-amber-300" />
        </div>
        <h2 className="text-2xl lg:text-3xl font-extrabold">
          {isPassing ? 'Exam Completed Successfully!' : 'Practice Session Completed'}
        </h2>
        <p className="text-white/80 text-sm mt-1">
          {result.paperTitle} · {new Date(result.completedAt).toLocaleDateString()}
        </p>

        {/* Score pill */}
        <div className="mt-6 inline-flex items-baseline gap-2 bg-white/15 backdrop-blur-md px-6 py-3 rounded-2xl border border-white/20">
          <span className="text-4xl font-extrabold">{result.score}</span>
          <span className="text-xl text-white/80">/ {result.totalMarks} marks</span>
          <span className="text-sm font-semibold px-2.5 py-0.5 rounded-full bg-white/25 ml-2">
            {result.percentage}%
          </span>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-gray-100 border-b border-gray-100">
        <div className="p-5 text-center">
          <div className="flex items-center justify-center gap-1.5 text-emerald-600 mb-1">
            <CheckCircle2 className="w-4 h-4" />
            <span className="text-xs font-bold uppercase tracking-wider">Correct</span>
          </div>
          <p className="text-2xl font-bold text-gray-900">{correctCount}</p>
        </div>

        <div className="p-5 text-center">
          <div className="flex items-center justify-center gap-1.5 text-rose-600 mb-1">
            <XCircle className="w-4 h-4" />
            <span className="text-xs font-bold uppercase tracking-wider">Incorrect</span>
          </div>
          <p className="text-2xl font-bold text-gray-900">{incorrectCount}</p>
        </div>

        <div className="p-5 text-center">
          <div className="flex items-center justify-center gap-1.5 text-amber-600 mb-1">
            <AlertCircle className="w-4 h-4" />
            <span className="text-xs font-bold uppercase tracking-wider">Skipped</span>
          </div>
          <p className="text-2xl font-bold text-gray-900">{unattemptedCount}</p>
        </div>

        <div className="p-5 text-center">
          <div className="flex items-center justify-center gap-1.5 text-primary mb-1">
            <Clock className="w-4 h-4" />
            <span className="text-xs font-bold uppercase tracking-wider">Time Spent</span>
          </div>
          <p className="text-2xl font-bold text-gray-900">
            {minutesTaken}m {secondsTaken}s
          </p>
        </div>
      </div>

      {/* Action buttons */}
      <div className="p-4 bg-gray-50 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-gray-500">
          Tip: Active retrieval followed by reviewing worked solutions is proven to boost retention.
        </p>
        <div className="flex items-center gap-3">
          <button
            onClick={onRetake}
            className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-gray-700 bg-white border border-gray-200 hover:bg-gray-100 rounded-lg shadow-xs transition cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" /> Retake Test
          </button>
          <Link
            to="/dashboard"
            className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-primary hover:bg-primary-dark rounded-lg shadow-xs transition"
          >
            <Home className="w-4 h-4" /> Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
