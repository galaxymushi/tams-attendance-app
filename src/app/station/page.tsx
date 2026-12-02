"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { QrCode, ScanFace, X, CheckCircle2, XCircle, Loader2, GraduationCap, RefreshCw, ArrowLeft, Clock, Maximize2, Minimize2 } from "lucide-react";
import QrScanner from "@/components/QrScanner";
import FaceCapture from "@/components/FaceCapture";
import { announceCheckIn, announceCheckOut, announceError, beep } from "@/lib/voice";

type Phase = "home" | "qr" | "face" | "processing" | "result";
interface Result {
  ok: boolean;
  action?: string;
  status?: string;
  late?: boolean;
  error?: string;
  teacher?: { fullName: string; systemId: string; photoUrl: string | null; department: string };
  voiceLanguage?: "en" | "sw";
  voiceVolume?: number;
  stationTimeoutSeconds?: number;
}

export default function StationPage() {
  const [phase, setPhase] = useState<Phase>("home");
  const [result, setResult] = useState<Result | null>(null);
  const [faceStatus, setFaceStatus] = useState("");
  const [nowText, setNowText] = useState("");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const busyRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      /* browser blocked fullscreen */
    }
  }

  useEffect(() => {
    const updateClock = () => {
      try {
        setNowText(
          new Intl.DateTimeFormat("en-GB", {
            timeZone: "Africa/Dar_es_Salaam",
            weekday: "short",
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: false,
          }).format(new Date())
        );
      } catch {
        setNowText(new Date().toLocaleTimeString());
      }
    };
    updateClock();
    const id = setInterval(updateClock, 1000);
    return () => clearInterval(id);
  }, []);

  const reset = useCallback(() => {
    setPhase("home");
    setResult(null);
    setFaceStatus("");
    busyRef.current = false;
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && (phase === "qr" || phase === "face")) reset();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, reset]);

  const submit = useCallback(
    async (payload: Record<string, unknown>) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setPhase("processing");
      let timeoutSecs = 6;
      try {
        const res = await fetch("/api/attendance/checkin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (data.stationTimeoutSeconds) timeoutSecs = Number(data.stationTimeoutSeconds) || 6;
        if (data.ok) {
          beep(true);
          const lang = (data.voiceLanguage || "en") as "en" | "sw";
          const vol = (data.voiceVolume ?? 80) / 100;
          if (data.action === "CHECK_IN") announceCheckIn(data.teacher.fullName, lang, vol);
          else announceCheckOut(data.teacher.fullName, lang, vol);
          setResult({
            ok: true,
            action: data.action,
            status: data.status,
            late: data.late,
            teacher: data.teacher,
            voiceLanguage: lang,
            voiceVolume: data.voiceVolume,
            stationTimeoutSeconds: data.stationTimeoutSeconds,
          });
        } else {
          beep(false);
          announceError("en", 0.8);
          const msg =
            data.code === "FACE_UNKNOWN"
              ? "Face not recognized. Make sure your face is registered by an admin under Teachers, or use your QR card instead."
              : data.error || `Verification failed (HTTP ${res.status}).`;
          setResult({ ok: false, error: msg });
        }
      } catch {
        beep(false);
        setResult({ ok: false, error: "Network error. Check your connection and try again." });
      }
      setPhase("result");
      timerRef.current = setTimeout(reset, timeoutSecs * 1000);
    },
    [reset]
  );

  const onQr = useCallback((code: string) => { void submit({ method: "QR", qrText: code }); }, [submit]);
  const onFace = useCallback((descriptor: number[]) => { void submit({ method: "FACE", descriptor }); }, [submit]);

  return (
    <main className="bg-grid-dark flex min-h-screen flex-col bg-[#070D19] text-white">
      <header className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-5">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            aria-label="Back to home"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-slate-200 transition hover:bg-white/20"
          >
            <ArrowLeft size={18} />
          </Link>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-600/30">
            <GraduationCap size={22} />
          </div>
          <div>
            <p className="font-display text-lg font-bold leading-none">TAMS Station</p>
            <p className="mt-0.5 text-[11px] font-medium tracking-wider text-slate-400 uppercase">
              Teacher Attendance Kiosk
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-slate-200 backdrop-blur">
            <Clock size={14} className="text-blue-400" />
            <span className="font-mono tabular-nums">{nowText || "Africa/Dar_es_Salaam"}</span>
          </div>
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? "Exit kiosk fullscreen" : "Enter kiosk fullscreen"}
            aria-label={isFullscreen ? "Exit kiosk fullscreen" : "Enter kiosk fullscreen"}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-slate-200 transition hover:bg-white/15"
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
        </div>
      </header>

      <section className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-6 py-8">
        {phase === "home" && (
          <>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-400">
              Self Check-In & Check-Out
            </p>
            <h1 className="font-display mt-3 text-center text-3xl font-bold tracking-tight sm:text-5xl">
              Identify yourself to record attendance
            </h1>
            <p className="mt-3 max-w-lg text-center text-sm text-slate-300 sm:text-base">
              Choose your verification method below. Your first scan records check-in; your second scan records check-out.
            </p>

            <div className="mt-10 grid w-full max-w-3xl gap-5 sm:grid-cols-2">
              <button
                onClick={() => setPhase("qr")}
                className="group rounded-3xl bg-white p-8 text-left text-slate-900 shadow-2xl transition duration-200 hover:-translate-y-1 hover:shadow-blue-500/15 active:scale-[0.99]"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-blue-700">
                    Option A
                  </span>
                  <QrCode size={40} className="text-blue-600 transition-transform group-hover:scale-105" />
                </div>
                <p className="font-display mt-6 text-2xl font-bold text-slate-900">Scan QR Card</p>
                <p className="mt-1.5 text-sm text-slate-600">
                  Hold your personal printed or digital QR card in front of the camera.
                </p>
              </button>

              <button
                onClick={() => setPhase("face")}
                className="group rounded-3xl border border-white/15 bg-gradient-to-br from-blue-600/30 to-indigo-600/25 p-8 text-left text-white shadow-2xl backdrop-blur-md transition duration-200 hover:-translate-y-1 hover:border-blue-400/40 active:scale-[0.99]"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-blue-200">
                    Option B
                  </span>
                  <ScanFace size={40} className="text-blue-300 transition-transform group-hover:scale-105" />
                </div>
                <p className="font-display mt-6 text-2xl font-bold">Face Recognition</p>
                <p className="mt-1.5 text-sm text-slate-200">
                  Look into the camera and follow the oval guide with subtle movement.
                </p>
              </button>
            </div>

            <p className="mt-8 text-center text-xs text-slate-400">
              Face not registered yet? Your QR card always works as a secure fallback.
            </p>
          </>
        )}

        {(phase === "qr" || phase === "face") && (
          <div className="w-full max-w-lg">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold">
                  {phase === "qr" ? "Scan your QR card" : "Face recognition"}
                </h2>
                <p className="text-xs text-slate-400">
                  {phase === "qr" ? "Align the QR square inside the brackets" : "Keep your face well-lit and move slightly"}
                </p>
              </div>
              <button
                onClick={reset}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
              >
                <X size={15} /> Cancel
              </button>
            </div>
            {phase === "qr" ? (
              <QrScanner active={phase === "qr"} onCode={onQr} />
            ) : (
              <FaceCapture active={phase === "face"} onDescriptor={onFace} onStatus={setFaceStatus} />
            )}
            {phase === "face" && faceStatus && (
              <p className="mt-3 text-center text-xs font-medium text-blue-300">{faceStatus}</p>
            )}
          </div>
        )}

        {phase === "processing" && (
          <div className="flex flex-col items-center gap-4 py-20">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-500/20 text-blue-400 ring-1 ring-blue-400/30">
              <Loader2 size={36} className="animate-spin" />
            </div>
            <p className="font-display text-xl font-bold">Verifying your identity…</p>
            <p className="text-xs text-slate-400">Matching credentials on server</p>
          </div>
        )}

        {phase === "result" && result && (
          <div className="w-full max-w-md rounded-3xl bg-white p-8 text-center text-slate-900 shadow-2xl">
            {result.ok && result.teacher ? (
              <>
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
                  <CheckCircle2 size={36} />
                </div>
                {result.teacher.photoUrl && (
                  <img
                    src={result.teacher.photoUrl}
                    alt={result.teacher.fullName}
                    className="mx-auto mt-5 h-24 w-24 rounded-full object-cover ring-4 ring-emerald-100"
                  />
                )}
                <h2 className="font-display mt-4 text-2xl font-bold text-slate-900">
                  {result.teacher.fullName}
                </h2>
                <p className="mt-1 font-mono text-xs font-medium text-slate-500">
                  {result.teacher.systemId} · {result.teacher.department}
                </p>
                <div className="mt-5">
                  <span
                    className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-bold ${
                      result.late
                        ? "bg-amber-100 text-amber-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {result.action === "CHECK_IN" ? "Check-in recorded" : "Check-out recorded"}
                    {result.late ? " · LATE" : ""}
                  </span>
                </div>
                <p className="mt-4 text-xs text-slate-500">Returning to station home shortly…</p>
                <button
                  onClick={reset}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Done now
                </button>
              </>
            ) : (
              <>
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-200">
                  <XCircle size={36} />
                </div>
                <h2 className="font-display mt-4 text-2xl font-bold text-slate-900">Not verified</h2>
                <p className="mt-2 text-sm text-slate-600">{result.error}</p>
                <button
                  onClick={reset}
                  className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
                >
                  <RefreshCw size={16} /> Try again
                </button>
              </>
            )}
          </div>
        )}
      </section>

      <footer className="pb-6 text-center text-xs text-slate-500">
        TAMS · Server-verified attendance · Biometric templates never leave the server unencrypted
      </footer>
    </main>
  );
}
