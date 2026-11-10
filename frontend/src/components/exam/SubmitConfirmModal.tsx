import { AlertCircle, CheckCircle2, Bookmark, Send, X } from 'lucide-react';

interface SubmitConfirmModalProps {
  isOpen: boolean;
  totalQuestions: number;
  answeredCount: number;
  unansweredCount: number;
  flaggedCount: number;
  onConfirm: () => void;
  onClose: () => void;
}

export default function SubmitConfirmModal({
  isOpen,
  totalQuestions,
  answeredCount,
  unansweredCount,
  flaggedCount,
  onConfirm,
  onClose,
}: SubmitConfirmModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden border border-gray-100">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50/50">
          <h3 className="text-base font-bold text-gray-900">Confirm Exam Submission</h3>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {unansweredCount > 0 ? (
            <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-sm">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">You have unanswered questions!</p>
                <p className="text-xs text-amber-700 mt-0.5">
                  You have answered {answeredCount} of {totalQuestions} questions. Once submitted, you cannot revise your answers.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-sm">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">All questions attempted!</p>
                <p className="text-xs text-emerald-700 mt-0.5">
                  Great job completing all {totalQuestions} questions. Ready to submit?
                </p>
              </div>
            </div>
          )}

          {/* Quick Breakdown */}
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-200/80">
              <p className="text-xl font-bold text-gray-900">{answeredCount}</p>
              <p className="text-xs text-gray-500 font-medium mt-0.5">Answered</p>
            </div>
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-200/80">
              <p className="text-xl font-bold text-gray-900">{unansweredCount}</p>
              <p className="text-xs text-gray-500 font-medium mt-0.5">Unanswered</p>
            </div>
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-200/80">
              <div className="flex items-center justify-center gap-1">
                <Bookmark className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                <p className="text-xl font-bold text-gray-900">{flaggedCount}</p>
              </div>
              <p className="text-xs text-gray-500 font-medium mt-0.5">Flagged</p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-gray-50/80 border-t border-gray-100 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-200/70 rounded-lg transition cursor-pointer"
          >
            Review Questions
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-secondary hover:bg-secondary-light rounded-lg shadow-xs transition cursor-pointer"
          >
            <Send className="w-4 h-4" /> Yes, Submit Now
          </button>
        </div>
      </div>
    </div>
  );
}
