import { useEffect, useState } from 'react';
import { Camera, CameraOff, CheckCircle2, Loader2, ScanFace, ShieldCheck, TriangleAlert } from 'lucide-react';
import { CAMERA_ERROR_TEXT, CAMERA_ISSUE_TEXT, type useCameraMonitor } from '@/hooks/useCameraMonitor';

type CameraApi = ReturnType<typeof useCameraMonitor>;

const PRIVACY = 'Checked on this device only. No video or photos are recorded or sent.';

/** Mirrored camera preview; frames never leave the browser. */
function Preview({ camera, className }: { camera: CameraApi; className: string }) {
  return (
    <video
      ref={camera.attachVideo}
      muted
      playsInline
      autoPlay
      aria-label="Your camera preview"
      className={`${className} bg-slate-900 object-cover -scale-x-100`}
    />
  );
}

/** Camera step on the "Before you begin" screen. */
export function CameraCheck({ camera }: { camera: CameraApi }) {
  const live = camera.running;
  const ready = live && camera.faceSeen;

  return (
    <div className="border border-slate-200">
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
        <p className="text-xs font-extrabold inline-flex items-center gap-2">
          <Camera className="w-4 h-4 text-ur-ink" /> Camera check
        </p>
        {ready ? (
          <span className="text-[11px] font-bold text-emerald-700 inline-flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> Ready
          </span>
        ) : (
          <span className="text-[11px] font-bold text-amber-700">Required for this exam</span>
        )}
      </div>
      <div className="p-4 grid sm:grid-cols-[200px_1fr] gap-4 items-center">
        <div className="relative aspect-[4/3] bg-slate-100 border border-slate-200 overflow-hidden grid place-items-center">
          {live || camera.status === 'starting' ? (
            <Preview camera={camera} className="absolute inset-0 w-full h-full" />
          ) : (
            <CameraOff className="w-7 h-7 text-slate-400" aria-hidden />
          )}
          {camera.status === 'starting' && (
            <span className="absolute inset-0 grid place-items-center bg-slate-900/60 text-white">
              <Loader2 className="w-5 h-5 animate-spin" aria-hidden />
            </span>
          )}
        </div>
        <div className="space-y-2.5 text-xs">
          {camera.error ? (
            <p className="flex items-start gap-2 text-red-700 font-semibold" role="alert">
              <TriangleAlert className="w-4 h-4 shrink-0 mt-px" /> {CAMERA_ERROR_TEXT[camera.error]}
            </p>
          ) : camera.status === 'starting' ? (
            <p className="text-black/70 font-semibold" role="status">Starting your camera and the face check…</p>
          ) : live && !camera.faceSeen ? (
            <p className="flex items-start gap-2 text-black/75 font-semibold" role="status">
              <ScanFace className="w-4 h-4 shrink-0 mt-px text-ur-ink" /> Look at the camera with your face well lit.
            </p>
          ) : ready ? (
            <p className="flex items-start gap-2 text-emerald-800 font-semibold" role="status">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-px" /> Face detected. Keep the camera on until you submit.
            </p>
          ) : (
            <p className="text-black/70">
              Your school requires the camera for this exam. You will be asked to allow camera access.
            </p>
          )}
          <ul className="space-y-1 text-black/60">
            <li>· Stay in front of the camera, alone, in a lit room.</li>
            <li>· No face, another face or a covered camera is logged for your invigilator.</li>
          </ul>
          {!live && camera.status !== 'starting' && (
            <button
              type="button"
              onClick={() => void camera.start()}
              className="h-9 px-4 bg-ur-primary-dark hover:bg-black text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" /> {camera.error ? 'Try again' : 'Turn on camera'}
            </button>
          )}
          <p className="flex items-center gap-1.5 text-[11px] text-black/50">
            <ShieldCheck className="w-3.5 h-3.5" /> {PRIVACY}
          </p>
        </div>
      </div>
    </div>
  );
}

const STATUS_LABEL: Record<string, string> = {
  ok: 'Face detected',
  starting: 'Connecting camera',
  idle: 'Camera off',
  no_face: 'No face detected',
  multiple_faces: 'More than one face',
  covered: 'Camera covered',
  off: 'Camera off',
};

/** Elapsed time since the camera went live, as mm:ss. */
function useLiveClock(running: boolean) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!running) return;
    const started = Date.now();
    setSeconds(0);
    const id = window.setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, [running]);
  const h = Math.floor(seconds / 3600);
  const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
  const sec = String(seconds % 60).padStart(2, '0');
  return h ? `${h}:${m}:${sec}` : `${m}:${sec}`;
}

/** Proctoring camera feed shown beside the questions during the exam. */
export function CameraTile({ camera }: { camera: CameraApi }) {
  const issue = camera.status === 'no_face' || camera.status === 'multiple_faces' || camera.status === 'covered' || camera.status === 'off'
    ? camera.status
    : null;
  const live = camera.running;
  const clock = useLiveClock(live);
  const bad = Boolean(issue || camera.error);
  const corner = `absolute w-5 h-5 ${bad ? 'border-red-500' : 'border-white/80'}`;

  return (
    <section
      aria-label="Proctoring camera"
      className={`bg-ur-navy-deep text-white border ${bad ? 'border-red-500' : 'border-ur-navy-deep'}`}
    >
      <header className="h-9 px-3 flex items-center justify-between text-[11px] font-bold tracking-wide">
        <span className="inline-flex items-center gap-2 uppercase">
          {live ? (
            <>
              <span className="w-2 h-2 bg-red-500 animate-pulse" aria-hidden /> Live
            </>
          ) : (
            <>
              <span className="w-2 h-2 bg-white/40" aria-hidden /> Offline
            </>
          )}
          <span className="text-white/50 font-semibold normal-case">· Proctoring camera</span>
        </span>
        <span className="font-mono tabular-nums text-white/80">{live ? clock : '--:--'}</span>
      </header>

      <div className="relative aspect-video bg-black overflow-hidden">
        {live && <Preview camera={camera} className="absolute inset-0 w-full h-full" />}

        {live && (
          <div className="absolute inset-4 pointer-events-none" aria-hidden>
            <span className={`${corner} top-0 left-0 border-t-2 border-l-2`} />
            <span className={`${corner} top-0 right-0 border-t-2 border-r-2`} />
            <span className={`${corner} bottom-0 left-0 border-b-2 border-l-2`} />
            <span className={`${corner} bottom-0 right-0 border-b-2 border-r-2`} />
          </div>
        )}

        {camera.status === 'starting' && (
          <span className="absolute inset-0 grid place-items-center bg-black/60">
            <Loader2 className="w-6 h-6 animate-spin" aria-hidden />
          </span>
        )}

        {!live && camera.status !== 'starting' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
            <CameraOff className="w-7 h-7 text-white/50" aria-hidden />
            <p className="text-[11px] font-semibold text-white/80" role="alert">
              {camera.error ? CAMERA_ERROR_TEXT[camera.error] : CAMERA_ISSUE_TEXT.off}
            </p>
            <button
              type="button"
              onClick={() => void camera.start()}
              className="h-8 px-3 bg-white text-ur-navy-deep text-[11px] font-extrabold inline-flex items-center gap-1.5 hover:bg-ur-primary-light cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" /> Turn camera back on
            </button>
          </div>
        )}
      </div>

      <footer
        className={`px-3 py-2 flex items-center justify-between gap-3 text-[11px] ${issue ? 'bg-red-600' : ''}`}
        title={issue ? CAMERA_ISSUE_TEXT[issue] : undefined}
      >
        <span className="font-bold inline-flex items-center gap-1.5" role="status">
          {issue ? (
            <TriangleAlert className="w-3.5 h-3.5" aria-hidden />
          ) : camera.status === 'ok' ? (
            <ScanFace className="w-3.5 h-3.5 text-emerald-400" aria-hidden />
          ) : null}
          {STATUS_LABEL[camera.status] ?? 'Camera'}
        </span>
        <span className={`inline-flex items-center gap-1 ${issue ? 'text-white/85' : 'text-white/50'}`}>
          <ShieldCheck className="w-3.5 h-3.5" aria-hidden /> On-device only
        </span>
      </footer>
    </section>
  );
}