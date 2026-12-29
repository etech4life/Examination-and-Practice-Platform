import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, AlertTriangle, Info } from 'lucide-react';

export type Notice = {
  tone: 'error' | 'warning' | 'info';
  title: string;
  message: string;
  staffLink?: boolean;
  resetLink?: boolean;
};

/**
 * Horizontal step track: the next step slides in from the right. The box is
 * as tall as the step on screen, off-screen steps are inert, and focusing a
 * field can never scroll the track sideways.
 */
export function StepSlider({ step, panes }: { step: number; panes: ReactNode[] }) {
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const [height, setHeight] = useState<number | undefined>(undefined);
  const count = panes.length;

  useLayoutEffect(() => {
    const el = refs.current[step - 1];
    if (!el) return;
    const update = () => setHeight(el.offsetHeight);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [step]);

  return (
    <div
      className="relative overflow-hidden transition-[height] duration-300 ease-out motion-reduce:transition-none"
      style={{ height }}
      onScroll={(e) => {
        e.currentTarget.scrollLeft = 0;
      }}
    >
      <div
        className="flex items-start transition-transform duration-300 ease-out motion-reduce:transition-none"
        style={{ width: `${count * 100}%`, transform: `translateX(-${((step - 1) * 100) / count}%)` }}
      >
        {panes.map((pane, index) => (
          <div
            key={index}
            ref={(el) => {
              refs.current[index] = el;
            }}
            style={{ width: `${100 / count}%` }}
            className="px-6 sm:px-12 pt-6 pb-10"
            inert={step !== index + 1}
          >
            {pane}
          </div>
        ))}
      </div>
    </div>
  );
}

export function StepProgress({ step, total, label, color }: { step: number; total: number; label: string; color: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex flex-1 items-center gap-1.5" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className="h-1 flex-1 transition-colors duration-300"
            style={{ backgroundColor: step > i ? color : '#e2e8f0' }}
          />
        ))}
      </div>
      <p className="text-[11px] font-bold tabular-nums text-black/40" aria-live="polite">
        <span className="sr-only">Step {step} of {total}: {label}</span>
        <span aria-hidden="true">{step}/{total}</span>
      </p>
    </div>
  );
}

export function NoticeBox({ notice }: { notice: Notice }) {
  const tones = {
    warning: { box: 'bg-amber-50 border-amber-200 border-l-amber-500 text-amber-900', icon: <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" /> },
    info: { box: 'bg-sky-50 border-sky-200 border-l-ur-primary text-ur-navy', icon: <Info className="w-4 h-4 shrink-0 mt-0.5 text-ur-ink" /> },
    error: { box: 'bg-red-50 border-red-200 border-l-red-500 text-red-900', icon: <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" /> },
  }[notice.tone];
  return (
    <div role={notice.tone === 'info' ? 'status' : 'alert'} className={`mt-4 flex gap-2.5 p-3  border border-l-4 text-xs ${tones.box}`}>
      {tones.icon}
      <div className="space-y-0.5">
        <p className="font-bold">{notice.title}</p>
        <p className="leading-relaxed">{notice.message}</p>
        {notice.staffLink && (
          <Link to="/staff/login" className="inline-block pt-0.5 font-bold text-ur-ink hover:underline">
            Switch to staff sign-in
          </Link>
        )}
        {notice.resetLink && (
          <Link to="/forgot-password" className="inline-block pt-0.5 font-bold text-ur-ink hover:underline">
            Reset my PIN
          </Link>
        )}
      </div>
    </div>
  );
}

/** Small inline error under a field. */
export function FieldError({ message }: { message: string }) {
  return (
    <span className="flex items-start gap-1 text-red-600 font-medium">
      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-px" />
      {message}
    </span>
  );
}

export function SubmitButton({
  loading,
  disabled,
  color,
  loadingText,
  children,
}: {
  loading: boolean;
  disabled?: boolean;
  color: string;
  loadingText: string;
  children: ReactNode;
}) {
  const off = loading || disabled;
  return (
    <button
      type="submit"
      disabled={off}
      style={off ? undefined : { backgroundColor: color }}
      className="w-full h-12 hover:brightness-110 active:brightness-95 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold text-sm transition-[filter,background-color] cursor-pointer flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-500"
    >
      {loading ? (
        <>
          <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent animate-spin" />
          <span>{loadingText}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
