import type { WrappedReport } from "../types/report";

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export interface EncryptedEnvelope {
  v: string;
  alg: string;
  iv: string;
  ct: string;
}

/** Encrypt report purely inside browser using WebCrypto AES-256-GCM. Key never leaves client unless placed in #fragment. */
export async function encryptReportInBrowser(
  report: WrappedReport
): Promise<{ envelope: EncryptedEnvelope; keyB64Url: string }> {
  const keyBytes = crypto.getRandomValues(new Uint8Array(32));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cryptoKey = await crypto.subtle.importKey("raw", keyBytes, { name: "AES-GCM" }, false, ["encrypt"]);
  const plain = new TextEncoder().encode(JSON.stringify(report));
  const ctBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, cryptoKey, plain);
  return {
    envelope: {
      v: "1",
      alg: "A256GCM",
      iv: toBase64Url(iv),
      ct: toBase64Url(new Uint8Array(ctBuf)),
    },
    keyB64Url: toBase64Url(keyBytes),
  };
}

export async function decryptReportInBrowser(
  envelope: EncryptedEnvelope,
  keyB64Url: string
): Promise<WrappedReport> {
  const keyBytes = fromBase64Url(keyB64Url);
  const iv = fromBase64Url(envelope.iv);
  const ct = fromBase64Url(envelope.ct);
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyBytes.buffer as ArrayBuffer,
    { name: "AES-GCM" },
    false,
    ["decrypt"]
  );
  const plainBuf = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: iv.buffer as ArrayBuffer },
    cryptoKey,
    ct.buffer as ArrayBuffer
  );
  const jsonText = new TextDecoder().decode(plainBuf);
  return JSON.parse(jsonText) as WrappedReport;
}
