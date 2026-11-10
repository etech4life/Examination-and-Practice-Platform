import { Bookmark, RotateCcw, ChevronLeft, ChevronRight } from 'lucide-react';
import type { QuestionWithAnswer } from '@/types';

interface QuestionCardProps {
  question: QuestionWithAnswer;
  selectedOptionId?: string;
  isFlagged: boolean;
  totalQuestions: number;
  currentIndex: number;
  onSelectOption: (optionId: string) => void;
  onClearOption: () => void;
  onToggleFlag: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export default function QuestionCard({
  question,
  selectedOptionId,
  isFlagged,
  totalQuestions,
  currentIndex,
  onSelectOption,
  onClearOption,
  onToggleFlag,
  onPrev,
  onNext,
}: QuestionCardProps) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-xs p-6 lg:p-8 flex flex-col justify-between min-h-[480px]">
      <div>
        {/* Question Meta Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-4 mb-6">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-gray-900 bg-gray-100 px-3 py-1 rounded-md">
              Question {currentIndex + 1} of {totalQuestions}
            </span>
            {question.section && (
              <span className="text-xs font-medium text-primary bg-primary/10 px-2.5 py-1 rounded-md">
                {question.section}
              </span>
            )}
            <span className="text-xs font-semibold text-gray-500">
              ({question.marks} mark{question.marks > 1 ? 's' : ''})
            </span>
          </div>

          {/* Flag / Bookmark button */}
          <button
            type="button"
            onClick={onToggleFlag}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              isFlagged
                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                : 'text-gray-500 hover:bg-gray-100 border border-gray-200'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isFlagged ? 'fill-amber-600 text-amber-600' : ''}`} />
            {isFlagged ? 'Flagged for Review' : 'Flag Question'}
          </button>
        </div>

        {/* Question Text */}
        <h3 className="text-base lg:text-lg font-medium text-gray-900 leading-relaxed mb-6">
          {question.text}
        </h3>

        {/* Multiple Choice Options */}
        <div className="space-y-3">
          {question.options.map((option) => {
            const isSelected = selectedOptionId === option.id;
            return (
              <label
                key={option.id}
                onClick={() => onSelectOption(option.id)}
                className={`flex items-start gap-3 p-4 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'border-primary bg-primary/5 ring-2 ring-primary/20 text-gray-900 shadow-xs'
                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50/70 text-gray-800'
                }`}
              >
                <div
                  className={`flex items-center justify-center w-6 h-6 rounded-full border text-xs font-bold shrink-0 mt-0.5 transition-colors ${
                    isSelected
                      ? 'border-primary bg-primary text-white'
                      : 'border-gray-300 bg-white text-gray-600'
                  }`}
                >
                  {option.label}
                </div>
                <span className="text-sm font-normal leading-normal">{option.text}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Footer Navigation & Controls */}
      <div className="pt-8 border-t border-gray-100 mt-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          {selectedOptionId && (
            <button
              type="button"
              onClick={onClearOption}
              className="flex items-center gap-1 text-xs text-gray-400 hover:text-red-500 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Clear selected choice
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onPrev}
            disabled={currentIndex === 0}
            className="flex items-center gap-1 px-4 py-2 text-sm font-medium border border-gray-200 rounded-lg text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" /> Previous
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={currentIndex === totalQuestions - 1}
            className="flex items-center gap-1 px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-dark disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
