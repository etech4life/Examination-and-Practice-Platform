import { Bookmark } from 'lucide-react';
import type { QuestionWithAnswer } from '@/types';

interface QuestionPaletteProps {
  questions: QuestionWithAnswer[];
  currentIndex: number;
  answers: Record<string, string>;
  flaggedIds: string[];
  onSelectIndex: (index: number) => void;
}

export default function QuestionPalette({
  questions,
  currentIndex,
  answers,
  flaggedIds,
  onSelectIndex,
}: QuestionPaletteProps) {
  const answeredCount = Object.keys(answers).length;
  const progressPercent = Math.round((answeredCount / questions.length) * 100);

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-xs p-5">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-bold text-gray-900">Question Palette</h4>
        <span className="text-xs font-semibold text-primary">{progressPercent}% done</span>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-gray-100 rounded-full h-1.5 mb-5 overflow-hidden">
        <div
          className="bg-primary h-1.5 rounded-full transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Status Legends */}
      <div className="grid grid-cols-2 gap-2 text-xs text-gray-600 mb-5 pb-4 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded-sm bg-primary/20 border border-primary" />
          <span>Answered ({answeredCount})</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded-sm bg-gray-100 border border-gray-300" />
          <span>Unanswered ({questions.length - answeredCount})</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded-sm bg-amber-100 border border-amber-400 flex items-center justify-center text-[10px] text-amber-700">★</span>
          <span>Flagged ({flaggedIds.length})</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded-sm ring-2 ring-primary bg-white border border-gray-300" />
          <span>Current</span>
        </div>
      </div>

      {/* Number Buttons Grid */}
      <div className="grid grid-cols-5 gap-2 max-h-[360px] overflow-y-auto pr-1">
        {questions.map((q, index) => {
          const isCurrent = currentIndex === index;
          const isAnswered = Boolean(answers[q.id]);
          const isFlagged = flaggedIds.includes(q.id);

          return (
            <button
              key={q.id}
              type="button"
              onClick={() => onSelectIndex(index)}
              className={`relative h-10 w-full rounded-lg text-xs font-bold transition-all flex items-center justify-center cursor-pointer ${
                isCurrent
                  ? 'ring-2 ring-primary ring-offset-1 border-primary bg-primary text-white shadow-xs'
                  : isAnswered
                  ? 'bg-primary/10 text-primary border border-primary/30 hover:bg-primary/20'
                  : 'bg-gray-50 text-gray-700 border border-gray-200 hover:bg-gray-100'
              }`}
            >
              {q.number || index + 1}
              {isFlagged && (
                <Bookmark className="w-2.5 h-2.5 absolute top-1 right-1 fill-amber-500 text-amber-500" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
