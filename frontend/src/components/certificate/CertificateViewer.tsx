import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Download, Expand, Minimize2, Minus, Plus, Printer, ScanLine, ShieldCheck } from 'lucide-react';
import { printCertificate } from './printCertificate';

// Viewer around a CertificateDocument: zoom, fit, full screen, print and PDF.
// The certificate is sized by width (its layout is in container units), so
// zooming re-lays it out crisply instead of scaling a bitmap. Printing and
// "Download PDF" both use the browser's vector print of the same element on
// A4 landscape, so the PDF matches the preview exactly.

const RATIO = 210 / 297;
const STEPS = [0.5, 0.67, 0.8, 1, 1.25, 1.5, 2];

interface Props {
  children: ReactNode;
  /** File name suggested for the PDF (browsers use the page title). */
  fileName: string;
  /** Public verification link; omitted for previews. */
  verifyHref?: string;
  /** Previews may be printed, but are not offered as a PDF download. */
  official: boolean;
}

export default function CertificateViewer({ children, fileName, verifyHref, official }: Props) {
  const shellRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState<number | 'fit'>('fit');
  const [full, setFull] = useState(false);
  const [pdfHint, setPdfHint] = useState(false);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === shellRef.current);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const pad = full ? 48 : 24;
  // Fit: the whole page visible. In the page itself only the width limits it;
  // in full screen the height does too.
  const fitWidth = Math.max(
    240,
    Math.min(box.w - pad, full ? (box.h - pad) / RATIO : Number.POSITIVE_INFINITY, full ? 2400 : 1100)
  );
  const scale = zoom === 'fit' ? 1 : zoom;
  const width = Math.round(fitWidth * scale);
  const percent = Math.round(scale * 100);

  const step = useCallback(
    (dir: 1 | -1) => {
      const current = zoom === 'fit' ? 1 : zoom;
      const idx = STEPS.findIndex((s) => s >= current - 0.001);
      const next = STEPS[Math.min(STEPS.length - 1, Math.max(0, (idx === -1 ? STEPS.length - 1 : idx) + dir))];
      setZoom(next === 1 ? 'fit' : next);
    },
    [zoom]
  );

  const toggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await shellRef.current?.requestFullscreen();
    } catch {
      /* full screen refused (iframe or browser setting) */
    }
  };

  const onKey = (event: React.KeyboardEvent) => {
    if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      step(1);
    } else if (event.key === '-') {
      event.preventDefault();
      step(-1);
    } else if (event.key === '0') {
      setZoom('fit');
    }
  };

  const download = () => {
    setPdfHint(true);
    window.setTimeout(() => setPdfHint(false), 8000);
    printCertificate(fileName);
  };

  const tool =
    'h-9 min-w-9 px-2.5 inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ur-primary disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer';

  return (
    <div
      ref={shellRef}
      className={`flex flex-col bg-slate-100 border border-slate-200 overflow-hidden ${full ? 'h-screen' : 'rounded-2xl'}`}
      onKeyDown={onKey}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-white border-b border-slate-200" role="toolbar" aria-label="Certificate viewer">
        <div className="flex items-center gap-0.5">
          <button type="button" className={tool} onClick={() => step(-1)} disabled={scale <= STEPS[0]} aria-label="Zoom out" title="Zoom out (−)">
            <Minus className="w-4 h-4" />
          </button>
          <span className="w-12 text-center text-xs font-bold tabular-nums text-slate-600" aria-live="polite">
            {percent}%
          </span>
          <button type="button" className={tool} onClick={() => step(1)} disabled={scale >= STEPS[STEPS.length - 1]} aria-label="Zoom in" title="Zoom in (+)">
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            className={`${tool} ${zoom === 'fit' ? 'bg-slate-100 text-ur-primary-dark' : ''}`}
            onClick={() => setZoom('fit')}
            aria-pressed={zoom === 'fit'}
            title="Fit to screen (0)"
          >
            <ScanLine className="w-4 h-4" /> <span className="hidden sm:inline">Fit</span>
          </button>
          <button type="button" className={tool} onClick={toggleFull} aria-label={full ? 'Exit full screen' : 'Full screen'} title={full ? 'Exit full screen' : 'Full screen'}>
            {full ? <Minimize2 className="w-4 h-4" /> : <Expand className="w-4 h-4" />}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {verifyHref && (
            <a href={verifyHref} target="_blank" rel="noopener" className={tool}>
              <ShieldCheck className="w-4 h-4" /> <span className="hidden sm:inline">Verify</span>
            </a>
          )}
          <button type="button" className={tool} onClick={() => printCertificate(fileName)}>
            <Printer className="w-4 h-4" /> <span className="hidden sm:inline">Print</span>
          </button>
          {official && (
            <button
              type="button"
              onClick={download}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-lg text-xs font-bold text-white bg-ur-primary-dark hover:bg-ur-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ur-primary cursor-pointer"
            >
              <Download className="w-4 h-4" /> Download PDF
            </button>
          )}
        </div>
      </div>

      {pdfHint && (
        <p className="px-4 py-2 bg-sky-50 border-b border-sky-100 text-xs font-semibold text-sky-900" role="status">
          In the print window, choose <strong>Save as PDF</strong> as the destination, then Save.
        </p>
      )}

      <div
        ref={stageRef}
        className={`relative overflow-auto ${full ? 'flex-1' : ''}`}
        style={full ? undefined : { height: Math.max(260, Math.round(fitWidth * RATIO) + pad) }}
        tabIndex={0}
        aria-label="Certificate preview. Use plus and minus to zoom."
      >
        <div className="min-w-full min-h-full flex items-center justify-center" style={{ padding: pad / 2 }}>
          <div className="shrink-0 shadow-[0_18px_50px_-18px_rgba(11,37,69,0.45)] ur-certificate-print bg-white" style={{ width }}>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
