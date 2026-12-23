// Sealed media attachments for idea listings.
// 1-5 concept images: image #1 unlocks at Level 2, images #2-5 at Level 3.
// 0-3 work-in-progress files: all unlock at Level 3.
// Each level bundle is encrypted separately (AES-256-GCM via crypto.ts) so a
// Level 2 buyer never receives the Level 3 ciphertext key material.
export type Attachment = {
  id: string;
  kind: "image" | "file";
  name: string;
  mime: string;
  size: number; // stored (post-compression for images) bytes, approx from b64
  dataB64: string;
  width?: number;
  height?: number;
};

export const MAX_IMAGES = 5;
export const MAX_FILES = 3;
export const MAX_IMAGE_INPUT = 8 * 1024 * 1024;
export const MAX_FILE_SIZE = 1024 * 1024;
export const MAX_TOTAL_STORED = 3_200_000; // local-vault (localStorage) MVP ceiling
export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
export const FILE_EXTS = ["pdf", "txt", "md", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "csv", "json", "zip"];

export const levelOfImage = (index: number): 2 | 3 => (index === 0 ? 2 : 3);

/** Split attachments into the sealed per-level bundles: image #1 -> L2,
 *  images #2-5 + all files -> L3. Single source of truth for submit + tests. */
export function splitAttachments(images: Attachment[], files: Attachment[]) {
  return {
    l2: images.length ? [images[0]] : [],
    l3: [...images.slice(1), ...files],
    manifest: { images: images.length, files: files.length },
  };
}
export const storedBytes = (a: Attachment) =>
  Math.floor((a.dataB64.length * 3) / 4) - (a.dataB64.endsWith("==") ? 2 : a.dataB64.endsWith("=") ? 1 : 0);
export const totalStored = (list: Attachment[]) => list.reduce((s, a) => s + storedBytes(a), 0);
export const formatBytes = (n: number) =>
  n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

function fileToB64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(new Error("read"));
    r.readAsDataURL(file);
  });
}

/** Downscale to max 1600px and re-encode WebP/JPEG so sealed bundles stay
 *  small enough for the local-vault MVP. GIFs are kept as-is (animation). */
export async function processImage(file: File): Promise<Attachment> {
  if (!IMAGE_TYPES.includes(file.type)) throw new Error("imageType");
  if (file.size > MAX_IMAGE_INPUT) throw new Error("imageSize");
  if (file.type === "image/gif") {
    if (file.size > 900_000) throw new Error("imageSize");
    const dataB64 = await fileToB64(file);
    return { id: uid(), kind: "image", name: file.name, mime: file.type, size: file.size, dataB64 };
  }
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error("imageType"); });
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#0b1020"; ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  let quality = 0.85;
  let blob: Blob | null = null;
  for (let i = 0; i < 4; i++) {
    blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", quality));
    if (!blob) blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", quality));
    if (blob && blob.size <= 480_000) break;
    quality -= 0.15;
  }
  if (!blob) throw new Error("imageType");
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return {
    id: uid(), kind: "image", name: file.name.replace(/\.[^.]+$/, "") + (blob.type === "image/webp" ? ".webp" : ".jpg"),
    mime: blob.type, size: blob.size, dataB64: btoa(s), width: w, height: h,
  };
}

export async function processFile(file: File): Promise<Attachment> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!FILE_EXTS.includes(ext)) throw new Error("fileType");
  if (file.size > MAX_FILE_SIZE) throw new Error("fileSize");
  if (file.size === 0) throw new Error("fileType");
  const dataB64 = await fileToB64(file);
  return { id: uid(), kind: "file", name: file.name, mime: file.type || "application/octet-stream", size: file.size, dataB64 };
}

export type VaultV2 = {
  v: 2;
  doc: unknown;
  media: {
    manifest: { images: number; files: number };
    l2: unknown | null;
    l3: unknown | null;
  };
};

export function parseVault(raw: string | null): VaultV2 | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    return v && v.v === 2 && v.media ? (v as VaultV2) : null;
  } catch { return null; }
}
