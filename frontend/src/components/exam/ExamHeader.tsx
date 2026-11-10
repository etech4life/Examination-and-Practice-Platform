import { Clock, AlertTriangle, Send } from 'lucide-react';

interface ExamHeaderProps {
  title: string;
  formattedTime: string;
  isUrgent: boolean;
  isCritical: boolean;
  onOpenSubmitModal: () => void;
  examTypeBadge?: string;
}

export default function ExamHeader({
  title,
  formattedTime,
  isUrgent,
  isCritical,
  onOpenSubmitModal,
  examTypeBadge,
}: ExamHeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-white border-b border-gray-200 px-4 py-3 lg:px-8 shadow-xs">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        {/* Title & Badge */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {examTypeBadge && (
              <span className="text-xs font-semibold px-2 py-0.5 rounded-sm bg-primary/10 text-primary">
                {examTypeBadge}
              </span>
            )}
            <h2 className="text-base lg:text-lg font-bold text-gray-900 truncate">
              {title}
            </h2>
          </div>
        </div>

        {/* Live Timer */}
        <div
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border font-mono font-bold text-sm lg:text-base transition-colors ${
            isCritical
              ? 'bg-red-50 text-red-600 border-red-300 animate-pulse'
              : isUrgent
              ? 'bg-amber-50 text-amber-700 border-amber-300'
              : 'bg-gray-50 text-gray-800 border-gray-200'
          }`}
        >
          {isCritical ? (
            <AlertTriangle className="w-4 h-4 text-red-600 animate-bounce" />
          ) : (
            <Clock className="w-4 h-4 text-gray-500" />
          )}
          <span>{formattedTime}</span>
        </div>

        {/* Finish / Submit button */}
        <button
          onClick={onOpenSubmitModal}
          className="flex items-center gap-2 px-4 py-2 bg-secondary hover:bg-secondary-light text-white text-sm font-semibold rounded-lg shadow-xs transition-colors cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Submit Exam</span>
        </button>
      </div>
    </header>
  );
}
