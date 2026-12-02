"use client";
import { useEffect, useRef, useState } from "react";
import { Loader2, AlertTriangle, ScanFace, CheckCircle2, Camera } from "lucide-react";
import {
  ensureFaceModels,
  detectFaceFrame,
  extractFaceDescriptor,
  livenessPassed,
  startCamera,
  stopCamera,
  type FaceSample,
} from "@/lib/face";

function describeCameraError(e: unknown): string {
  if (e instanceof DOMException) {
    if (e.name === "NotAllowedError" || e.name === "PermissionDeniedError") {
      return "Camera permission denied. Allow camera access in your browser and try again.";
    }
    if (e.name === "NotFoundError" || e.name === "DevicesNotFoundError") {
      return "No camera found on this device. Connect a webcam or use QR code instead.";
    }
    if (e.name === "NotReadableError" || e.name === "TrackStartError") {
      return "Camera is already in use by another app or tab. Close it and try again.";
    }
    if (e.name === "SecurityError") {
      return "Camera requires HTTPS or localhost.";
    }
  }
  const detail = e instanceof Error ? e.message : "";
  return detail
    ? `Could not initialize face recognition (${detail}). Use QR instead.`
    : "Face models failed to load. Use QR instead.";
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function FaceCapture({
  active,
  onDescriptor,
  onStatus,
}: {
  active: boolean;
  onDescriptor: (d: number[]) => void;
  onStatus?: (s: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [msg, setMsg] = useState("Loading face models…");
  const [err, setErr] = useState<string | null>(null);
  const [faceFound, setFaceFound] = useState(false);
  const [done, setDone] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState<string>("");
  const [activeLabel, setActiveLabel] = useState<string>("");
  const cbRef = useRef(onDescriptor);
  const statusRef = useRef(onStatus);
  useEffect(() => {
    cbRef.current = onDescriptor;
    statusRef.current = onStatus;
  }, [onDescriptor, onStatus]);

  useEffect(() => {
    if (!active) {
      stopCamera(streamRef.current);
      streamRef.current = null;
      return;
    }
    let cancelled = false;
    const samples: FaceSample[] = [];

    (async () => {
      try {
        setErr(null);
        setDone(false);
        setFaceFound(false);
        setMsg("Loading face models…");
        await ensureFaceModels();
        if (cancelled || !videoRef.current) return;

        setMsg("Starting camera…");
        const stream = await startCamera(videoRef.current, deviceId || undefined);
        if (cancelled) {
          stopCamera(stream);
          return;
        }
        streamRef.current = stream;
        const track = stream.getVideoTracks()[0];
        if (track?.label) setActiveLabel(track.label);

        if (navigator.mediaDevices?.enumerateDevices) {
          const all = await navigator.mediaDevices.enumerateDevices().catch(() => []);
          if (!cancelled) setDevices(all.filter((d) => d.kind === "videoinput"));
        }

        setMsg("Center your face in the oval and move slightly.");

        while (!cancelled && videoRef.current) {
          try {
            const s = await detectFaceFrame(videoRef.current);
            if (cancelled || !videoRef.current) break;

            if (!s) {
              setFaceFound(false);
              const hint = "No face detected — face the camera with good lighting.";
              setMsg(hint);
              statusRef.current?.(hint);
            } else {
              setFaceFound(true);
              samples.push(s);
              if (samples.length > 8) samples.shift();
              const count = Math.min(samples.length, 4);
              const hint = `Face detected (${count}/4). Slightly nod or turn your head…`;
              setMsg(hint);
              statusRef.current?.(hint);

              if (samples.length >= 4 && livenessPassed(samples)) {
                setMsg("Liveness verified. Capturing face print…");
                const descriptor = await extractFaceDescriptor(videoRef.current);
                if (!cancelled && descriptor) {
                  setDone(true);
                  setMsg("Face captured!");
                  cbRef.current(descriptor);
                  break;
                }
              }
            }
          } catch {
            /* transient frame error */
          }
          await sleep(180);
        }
      } catch (e) {
        if (cancelled) return;
        const m = describeCameraError(e);
        setErr(m);
        statusRef.current?.(m);
      }
    })();

    return () => {
      cancelled = true;
      stopCamera(streamRef.current);
      streamRef.current = null;
    };
  }, [active, deviceId]);

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-slate-950 shadow-2xl">
        <video ref={videoRef} playsInline muted className="aspect-[4/3] w-full scale-x-[-1] object-cover" />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div
            className={`h-64 w-48 rounded-[50%] border-[3px] transition-colors duration-300 ${
              done
                ? "border-emerald-400"
                : faceFound
                  ? "border-blue-400"
                  : "border-white/75"
            } shadow-[0_0_0_9999px_rgba(2,6,23,0.58)]`}
          />
        </div>
        <div className="absolute right-0 bottom-3.5 left-0 flex items-center justify-center px-4 text-center text-xs font-semibold text-white">
          {err ? (
            <span className="flex items-center gap-2 rounded-full bg-rose-600/95 px-4 py-2 shadow-lg backdrop-blur">
              <AlertTriangle size={15} /> {err}
            </span>
          ) : done ? (
            <span className="flex items-center gap-2 rounded-full bg-emerald-600/95 px-4 py-2 shadow-lg backdrop-blur">
              <CheckCircle2 size={15} /> {msg}
            </span>
          ) : (
            <span className="flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/75 px-4 py-2 backdrop-blur">
              {faceFound ? (
                <Loader2 size={15} className="animate-spin text-blue-400" />
              ) : (
                <ScanFace size={15} className="text-blue-400" />
              )}{" "}
              {msg}
            </span>
          )}
        </div>
      </div>

      {(activeLabel || devices.length > 1) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/20 bg-slate-900/60 px-3.5 py-2.5 text-xs text-slate-300">
          <span className="flex items-center gap-1.5 truncate">
            <Camera size={14} className="shrink-0 text-blue-400" />
            <span className="truncate">{activeLabel || "Default camera"}</span>
          </span>
          {devices.length > 1 && (
            <select
              aria-label="Select camera"
              value={deviceId}
              onChange={(e) => setDeviceId(e.target.value)}
              className="max-w-[200px] rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1 text-xs text-white outline-none"
            >
              <option value="">Auto camera</option>
              {devices.map((d, idx) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || `Camera ${idx + 1}`}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
    </div>
  );
}
