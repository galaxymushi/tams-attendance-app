import crypto from "crypto";
import QRCode from "qrcode";

export function generateRawToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

export function qrPayload(raw: string): string {
  return `TAMS-V1:${raw}`;
}

export function parseQrPayload(text: string): string | null {
  const t = text.trim();
  if (t.startsWith("TAMS-V1:")) return t.slice("TAMS-V1:".length);
  return null;
}

export async function qrDataUrl(raw: string): Promise<string> {
  return QRCode.toDataURL(qrPayload(raw), { width: 420, margin: 2, errorCorrectionLevel: "M" });
}
