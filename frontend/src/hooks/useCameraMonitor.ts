import { useCallback, useEffect, useRef, useState } from 'react';
import type { FaceDetector } from '@mediapipe/tasks-vision';

/**
 * Camera checks for exams that require the camera.
 *
 * Everything runs in the browser: frames are read from the camera, passed to
 * an on-device face detector and thrown away. Nothing is recorded or uploaded;
 * only the resulting issues (no face, several faces, camera covered or turned
 * off) are handed to `onIssue`, which reports them to the server.
 */

export type CameraIssue = 'no_face' | 'multiple_faces' | 'covered' | 'off';
export type CameraStatus = 'idle' | 'starting' | 'ok' | CameraIssue;
export type CameraError = 'denied' | 'no_camera' | 'in_use' | 'unsupported' | 'detector';

const CHECK_EVERY_MS = 800;
// How long a condition must last before it counts. Short glances away, a hand
// over the face for a moment or a second person walking past are ignored.
const SUSTAIN_MS: Record<Exclude<CameraIssue, 'off'>, number> = {
  no_face: 6000,
  multiple_faces: 3000,
  covered: 3000,
};
// Back to normal only after this long without an issue, so one condition that
// flickers on and off is reported once.
const RECOVER_MS = 2000;

let detectorPromise: Promise<FaceDetector> | null = null;

/** Loads the detector once per page (engine and model are served by this site). */
function loadDetector(): Promise<FaceDetector> {
  detectorPromise ??= (async () => {
    const { FaceDetector: Detector, FilesetResolver } = await import('@mediapipe/tasks-vision');
    const fileset = await FilesetResolver.forVisionTasks('/mediapipe');
    const create = (delegate: 'GPU' | 'CPU') =>
      Detector.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: '/mediapipe/blaze_face_short_range.tflite', delegate },
        runningMode: 'VIDEO',
        minDetectionConfidence: 0.6,
      });
    try {
      return await create('GPU');
    } catch {
      return create('CPU');
    }
  })();
  detectorPromise.catch(() => {
    detectorPromise = null;
  });
  return detectorPromise;
}

function errorKind(error: unknown): CameraError {
  const name = (error as { name?: string })?.name || '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError') return 'no_camera';
  if (name === 'NotReadableError' || name === 'AbortError' || name === 'TrackStartError') return 'in_use';
  return 'unsupported';
}

/** Mean brightness and contrast of a tiny copy of the frame (0-255). */
function frameLight(video: HTMLVideoElement, canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let sum = 0;
  let sumSq = 0;
  const n = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    const y = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    sum += y;
    sumSq += y * y;
  }
  const mean = sum / n;
  return { mean, spread: Math.sqrt(Math.max(0, sumSq / n - mean * mean)) };
}

export function useCameraMonitor({ onIssue }: { onIssue?: (issue: CameraIssue) => void } = {}) {
  const [status, setStatus] = useState<CameraStatus>('idle');
  const [error, setError] = useState<CameraError | null>(null);
  const [faceSeen, setFaceSeen] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timerRef = useRef<number | undefined>(undefined);
  const detectorRef = useRef<FaceDetector | null>(null);
  const onIssueRef = useRef(onIssue);
  onIssueRef.current = onIssue;
  // Episode tracking: the condition seen now, since when, and whether the
  // current episode has already been reported.
  const episodeRef = useRef<{ seen: CameraStatus; since: number; reported: boolean; okSince: number }>({
    seen: 'ok',
    since: 0,
    reported: false,
    okSince: 0,
  });

  /** Callback ref for whichever <video> shows the preview (it can change). */
  const attachVideo = useCallback((element: HTMLVideoElement | null) => {
    videoRef.current = element;
    if (element && streamRef.current && element.srcObject !== streamRef.current) {
      element.srcObject = streamRef.current;
      element.play().catch(() => undefined);
    }
  }, []);

  const stop = useCallback(() => {
    window.clearInterval(timerRef.current);
    timerRef.current = undefined;
    streamRef.current?.getTracks().forEach((track) => {
      track.onended = null;
      track.stop();
    });
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setStatus('idle');
  }, []);

  const raise = useCallback((issue: CameraIssue) => {
    setStatus(issue);
    onIssueRef.current?.(issue);
  }, []);

  const check = useCallback(() => {
    const video = videoRef.current;
    const detector = detectorRef.current;
    if (!video || !detector || video.readyState < 2 || !video.videoWidth) return;

    let faces = 0;
    try {
      faces = detector.detectForVideo(video, performance.now()).detections.length;
    } catch {
      return;
    }
    let seen: CameraStatus = 'ok';
    if (faces > 1) seen = 'multiple_faces';
    else if (faces === 0) {
      canvasRef.current ??= Object.assign(document.createElement('canvas'), { width: 32, height: 24 });
      const light = frameLight(video, canvasRef.current);
      seen = light && (light.mean < 28 || light.spread < 7) ? 'covered' : 'no_face';
    }
    if (faces === 1) setFaceSeen(true);

    const now = Date.now();
    const episode = episodeRef.current;
    if (seen === 'ok') {
      if (episode.seen !== 'ok') episodeRef.current = { seen: 'ok', since: now, reported: false, okSince: now };
      else if (now - episode.okSince >= RECOVER_MS) setStatus('ok');
      return;
    }
    if (episode.seen !== seen) {
      // A different problem starts its own timer.
      episodeRef.current = { seen, since: now, reported: false, okSince: 0 };
      return;
    }
    const sustain = SUSTAIN_MS[seen as Exclude<CameraIssue, 'off'>];
    if (!episode.reported && now - episode.since >= sustain) {
      episode.reported = true;
      raise(seen as CameraIssue);
    }
  }, [raise]);

  const start = useCallback(async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
      setError('unsupported');
      return false;
    }
    setStatus('starting');
    try {
      const [stream, detector] = await Promise.all([
        streamRef.current
          ? Promise.resolve(streamRef.current)
          : navigator.mediaDevices.getUserMedia({
              video: { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 15 } },
              audio: false,
            }),
        loadDetector().catch((err) => {
          throw Object.assign(new Error('detector'), { name: 'DetectorError', cause: err });
        }),
      ]);
      streamRef.current = stream;
      detectorRef.current = detector;
      const track = stream.getVideoTracks()[0];
      if (track) {
        // Unplugged, switched off in the OS, or permission revoked mid-exam.
        track.onended = () => {
          window.clearInterval(timerRef.current);
          streamRef.current = null;
          raise('off');
        };
      }
      if (videoRef.current) attachVideo(videoRef.current);
      episodeRef.current = { seen: 'ok', since: Date.now(), reported: false, okSince: Date.now() };
      window.clearInterval(timerRef.current);
      timerRef.current = window.setInterval(check, CHECK_EVERY_MS);
      setStatus('ok');
      return true;
    } catch (err) {
      const kind = (err as { name?: string })?.name === 'DetectorError' ? 'detector' : errorKind(err);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setError(kind);
      setStatus('idle');
      return false;
    }
  }, [attachVideo, check, raise]);

  useEffect(() => stop, [stop]);

  return { status, error, faceSeen, running: status !== 'idle' && status !== 'starting' && status !== 'off', start, stop, attachVideo };
}

export const CAMERA_ERROR_TEXT: Record<CameraError, string> = {
  denied: 'Camera access was blocked. Click the camera icon in the address bar, choose Allow, then try again.',
  no_camera: 'No camera was found. Connect a webcam or use a device with a built-in camera.',
  in_use: 'Your camera is being used by another app (for example Zoom or Teams). Close it, then try again.',
  unsupported: 'This browser cannot use the camera here. Use an up-to-date Chrome, Edge, Firefox or Safari.',
  detector: 'The camera check could not load. Check your connection and try again, or use an up-to-date Chrome or Edge.',
};

export const CAMERA_ISSUE_TEXT: Record<CameraIssue, string> = {
  no_face: 'We cannot see your face. Stay in front of the camera.',
  multiple_faces: 'More than one face is visible. Only you may be on camera.',
  covered: 'Your camera looks covered or too dark.',
  off: 'Your camera turned off. Turn it back on to continue being monitored.',
};
