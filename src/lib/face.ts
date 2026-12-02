"use client";
// Browser facial verification using face-api.js (TinyFaceDetector + landmarks + FaceRecognitionNet).
// Models load from local /models (with GitHub jsDelivr CDN fallback).
// Biometric templates are NEVER sent to the browser; only a transient descriptor goes to the backend.

import * as faceapi from "face-api.js";

const LOCAL_MODEL_URL = "/models";
const FALLBACK_MODEL_URL = "https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@master/weights";

let loaded = false;
let loading: Promise<void> | null = null;

async function loadNetsFrom(uri: string): Promise<void> {
  await Promise.all([
    faceapi.nets.tinyFaceDetector.loadFromUri(uri),
    faceapi.nets.faceLandmark68Net.loadFromUri(uri),
    faceapi.nets.faceRecognitionNet.loadFromUri(uri),
  ]);
}

export async function ensureFaceModels(): Promise<void> {
  if (loaded) return;
  if (loading) return loading;
  loading = (async () => {
    try {
      await loadNetsFrom(LOCAL_MODEL_URL);
      loaded = true;
    } catch {
      try {
        await loadNetsFrom(FALLBACK_MODEL_URL);
        loaded = true;
      } catch (err) {
        loading = null;
        throw err;
      }
    }
  })();
  return loading;
}

export interface FaceSample {
  landmarks: { x: number; y: number }[];
  box: { x: number; y: number; width: number; height: number };
  score: number;
  brightness: number;
}

function brightnessOf(video: HTMLVideoElement): number {
  try {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext("2d");
    if (!ctx) return 0;
    ctx.drawImage(video, 0, 0, 64, 64);
    const d = ctx.getImageData(0, 0, 64, 64).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
    return sum / (64 * 64);
  } catch {
    return 0;
  }
}

const DETECTOR_OPTS = () =>
  new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.45 });

/** Fast frame check (detector + 68-point landmarks only, no heavy recognition pass yet). */
export async function detectFaceFrame(video: HTMLVideoElement): Promise<FaceSample | null> {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }
  await ensureFaceModels();
  const det = await faceapi.detectSingleFace(video, DETECTOR_OPTS()).withFaceLandmarks();
  if (!det) return null;
  const box = det.detection.box;
  if (box.width < 55 || box.height < 55) return null;
  const brightness = brightnessOf(video);
  if (brightness < 18 || brightness > 250) return null;
  return {
    landmarks: det.landmarks.positions.map((p) => ({ x: p.x, y: p.y })),
    box: { x: box.x, y: box.y, width: box.width, height: box.height },
    score: det.detection.score,
    brightness,
  };
}

/** Full 128-d descriptor extraction run once after liveness succeeds. */
export async function extractFaceDescriptor(video: HTMLVideoElement): Promise<number[] | null> {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }
  await ensureFaceModels();
  const det = await faceapi
    .detectSingleFace(video, DETECTOR_OPTS())
    .withFaceLandmarks()
    .withFaceDescriptor();
  if (!det) return null;
  return Array.from(det.descriptor);
}

/** Liveness: require natural micro-movement of nose landmarks across frames (defeats static photos). */
export function livenessPassed(samples: FaceSample[]): boolean {
  if (samples.length < 3) return false;
  const noseIdx = [27, 28, 29, 30];
  const xs = samples.map(
    (s) => noseIdx.reduce((a, i) => a + (s.landmarks[i]?.x || 0), 0) / noseIdx.length
  );
  const ys = samples.map(
    (s) => noseIdx.reduce((a, i) => a + (s.landmarks[i]?.y || 0), 0) / noseIdx.length
  );
  const rangeX = Math.max(...xs) - Math.min(...xs);
  const rangeY = Math.max(...ys) - Math.min(...ys);
  return rangeX > 1.2 || rangeY > 1.2;
}

export async function startCamera(video: HTMLVideoElement, deviceId?: string): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new DOMException("Camera API requires HTTPS or localhost.", "SecurityError");
  }
  const videoConstraint: MediaTrackConstraints = deviceId
    ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
    : { facingMode: { ideal: "user" }, width: { ideal: 1280 }, height: { ideal: 720 } };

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
  video.srcObject = stream;
  await video.play();
  return stream;
}

export function stopCamera(stream: MediaStream | null) {
  stream?.getTracks().forEach((t) => t.stop());
}
