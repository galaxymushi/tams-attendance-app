"use client";
import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { Camera, Loader2, AlertTriangle, Upload } from "lucide-react";

function describeQrCameraError(e: unknown): string {
  if (e instanceof DOMException) {
    if (e.name === "NotAllowedError" || e.name === "PermissionDeniedError") {
      return "Camera permission denied. Allow camera access or upload your QR image below.";
    }
    if (e.name === "NotFoundError" || e.name === "DevicesNotFoundError") {
      return "No camera detected. Upload your QR image below.";
    }
    if (e.name === "NotReadableError" || e.name === "TrackStartError") {
      return "Camera is in use by another app. Close it or upload your QR image below.";
    }
    if (e.name === "SecurityError") {
      return "Camera requires HTTPS or localhost. Upload your QR image below.";
    }
  }
  return "Could not start camera. Upload your QR image below.";
}

export default function QrScanner({ onCode, active }: { onCode: (code: string) => void; active: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState<string>("");
  const [activeLabel, setActiveLabel] = useState<string>("");
  const cbRef = useRef(onCode);
  useEffect(() => {
    cbRef.current = onCode;
  }, [onCode]);

  useEffect(() => {
    if (!active) {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (timerRef.current) clearTimeout(timerRef.current);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        setError(null);
        setUploadErr(null);
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new DOMException("Camera API requires HTTPS or localhost.", "SecurityError");
        }
        const videoConstraint: MediaTrackConstraints = deviceId
          ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } };

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraint, audio: false });
        } catch (err) {
          if (err instanceof DOMException && (err.name === "OverconstrainedError" || err.name === "ConstraintNotSatisfiedError")) {
            stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          } else {
            throw err;
          }
        }
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const track = stream.getVideoTracks()[0];
        if (track?.label) setActiveLabel(track.label);
        if (navigator.mediaDevices?.enumerateDevices) {
          const all = await navigator.mediaDevices.enumerateDevices().catch(() => []);
          if (!cancelled) setDevices(all.filter((d) => d.kind === "videoinput"));
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setScanning(true);

        const tick = () => {
          if (cancelled) return;
          const v = videoRef.current;
          const c = canvasRef.current;
          if (v && c && v.readyState >= 2 && v.videoWidth > 0) {
            const scale = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
            c.width = Math.round(v.videoWidth * scale);
            c.height = Math.round(v.videoHeight * scale);
            const ctx = c.getContext("2d", { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(v, 0, 0, c.width, c.height);
              const img = ctx.getImageData(0, 0, c.width, c.height);
              const code = jsQR(img.data, img.width, img.height, { inversionAttempts: "attemptBoth" });
              if (code?.data) {
                cbRef.current(code.data);
                return;
              }
            }
          }
          timerRef.current = setTimeout(tick, 140);
        };
        tick();
      } catch (e) {
        if (!cancelled) setError(describeQrCameraError(e));
      }
    })();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [active, deviceId]);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadErr(null);
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement("canvas");
      const maxDim = 1000;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      c.width = Math.max(1, Math.round(img.width * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
      const ctx = c.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const data = ctx.getImageData(0, 0, c.width, c.height);
        const code = jsQR(data.data, data.width, data.height, { inversionAttempts: "attemptBoth" });
        if (code?.data) {
          URL.revokeObjectURL(url);
          cbRef.current(code.data);
          return;
        }
      }
      URL.revokeObjectURL(url);
      setUploadErr("No QR code could be decoded from that image. Upload the PNG downloaded from TAMS.");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setUploadErr("Could not read image file.");
    };
    img.src = url;
    e.target.value = "";
  }

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-slate-950 shadow-2xl">
        <video ref={videoRef} playsInline muted className="aspect-[4/3] w-full object-cover" />
        <canvas ref={canvasRef} className="hidden" />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="relative h-56 w-56 rounded-2xl border border-white/25 shadow-[0_0_0_9999px_rgba(2,6,23,0.58)]">
            <span className="absolute -top-1 -left-1 h-7 w-7 rounded-tl-xl border-t-4 border-l-4 border-blue-400" />
            <span className="absolute -top-1 -right-1 h-7 w-7 rounded-tr-xl border-t-4 border-r-4 border-blue-400" />
            <span className="absolute -bottom-1 -left-1 h-7 w-7 rounded-bl-xl border-b-4 border-l-4 border-blue-400" />
            <span className="absolute -bottom-1 -right-1 h-7 w-7 rounded-br-xl border-b-4 border-r-4 border-blue-400" />
          </div>
        </div>
        <div className="absolute right-0 bottom-3.5 left-0 flex items-center justify-center px-4 text-center text-xs font-semibold text-white">
          {error ? (
            <span className="flex items-center gap-2 rounded-full bg-rose-600/95 px-4 py-2 shadow-lg backdrop-blur">
              <AlertTriangle size={15} /> {error}
            </span>
          ) : active && scanning ? (
            <span className="flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/75 px-4 py-2 backdrop-blur">
              <Loader2 size={15} className="animate-spin text-blue-400" /> Point camera at your QR card…
            </span>
          ) : (
            <span className="flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/75 px-4 py-2 backdrop-blur">
              <Camera size={15} className="text-blue-400" /> Starting camera…
            </span>
          )}
        </div>
      </div>

      {(activeLabel || devices.length > 1) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-xs text-slate-300">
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

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3 text-xs text-slate-300">
        <span>Having trouble with the camera?</span>
        <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 font-semibold text-white transition hover:bg-white/20"
        >
          <Upload size={14} /> Upload QR image
        </button>
      </div>

      {uploadErr && (
        <p className="rounded-xl bg-rose-500/20 px-3 py-2 text-center text-xs font-medium text-rose-200">
          {uploadErr}
        </p>
      )}
    </div>
  );
}
