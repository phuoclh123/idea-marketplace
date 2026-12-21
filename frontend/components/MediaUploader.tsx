"use client";
import { useRef, useState } from "react";
import { useLang } from "@/lib/i18n";
import {
  MAX_FILES, MAX_IMAGES, MAX_TOTAL_STORED, formatBytes, levelOfImage,
  processFile, processImage, totalStored, type Attachment,
} from "@/lib/attachments";

const ERR: Record<string, string> = {
  imageType: "media.errImageType", imageSize: "media.errImageSize",
  fileType: "media.errFileType", fileSize: "media.errFileSize",
};

export default function MediaUploader({ images, files, setImages, setFiles }: {
  images: Attachment[]; files: Attachment[];
  setImages: (a: Attachment[]) => void; setFiles: (a: Attachment[]) => void;
}) {
  const { t } = useLang();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState<"image" | "file" | null>(null);
  const imgInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const total = totalStored([...images, ...files]);

  async function add(kind: "image" | "file", list: FileList | File[]) {
    const incoming = Array.from(list);
    if (!incoming.length) return;
    const max = kind === "image" ? MAX_IMAGES : MAX_FILES;
    const current = kind === "image" ? images : files;
    if (current.length + incoming.length > max) {
      setError(t(kind === "image" ? "media.errTooManyImages" : "media.errTooManyFiles"));
      return;
    }
    setBusy(true); setError(null);
    try {
      const processed: Attachment[] = [];
      for (const f of incoming) processed.push(kind === "image" ? await processImage(f) : await processFile(f));
      const nextImages = kind === "image" ? [...images, ...processed] : images;
      const nextFiles = kind === "file" ? [...files, ...processed] : files;
      if (totalStored([...nextImages, ...nextFiles]) > MAX_TOTAL_STORED) {
        setError(t("media.errTotal", { max: formatBytes(MAX_TOTAL_STORED) }));
        return;
      }
      if (kind === "image") setImages(nextImages); else setFiles(nextFiles);
    } catch (e) {
      setError(t(ERR[e instanceof Error ? e.message : ""] ?? "media.errFileType"));
    } finally { setBusy(false); }
  }

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= images.length) return;
    const next = [...images];
    [next[i], next[j]] = [next[j], next[i]];
    setImages(next);
  };

  const dropZone = (kind: "image" | "file") => ({
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); setDrag(kind); },
    onDragLeave: () => setDrag(null),
    onDrop: (e: React.DragEvent) => { e.preventDefault(); setDrag(null); void add(kind, e.dataTransfer.files); },
  });

  return (
    <section className="mt-8 rounded-2xl border border-white/[.09] bg-ink/40 p-5" aria-label={t("media.title")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-base font-extrabold text-white">
            <svg viewBox="0 0 24 24" className="h-5 w-5 text-accent" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8.5" cy="10" r="1.6" /><path d="m5 19 5-5 3 3 3-3 3 3" /></svg>
            {t("media.title")}
          </h3>
          <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-slate-400">{t("media.sub")}</p>
        </div>
        <span className={`shrink-0 rounded-full border px-2.5 py-1 font-mono text-[12.5px] font-bold ${total > MAX_TOTAL_STORED ? "border-rose2/50 text-rose2" : "border-white/12 text-slate-300"}`}>
          {t("media.total", { size: formatBytes(total), max: formatBytes(MAX_TOTAL_STORED) })}
        </span>
      </div>

      {/* images */}
      <div className="mt-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="text-sm font-bold text-slate-100">{t("media.imagesTitle")}</h4>
          <span className="text-[12.5px] font-semibold text-slate-500">{t("media.count", { count: images.length, max: MAX_IMAGES })}</span>
        </div>
        <p className="mt-0.5 text-[12.5px] text-slate-500">{t("media.imagesRule")}</p>
        {images.length > 0 && (
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {images.map((a, i) => (
              <li key={a.id} className="group relative overflow-hidden rounded-2xl border border-white/10 bg-ink/60">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`data:${a.mime};base64,${a.dataB64}`} alt={a.name} className="h-28 w-full object-cover" />
                <span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[12.5px] font-extrabold uppercase tracking-wider text-white ${levelOfImage(i) === 2 ? "bg-gold/90 text-ink" : "bg-accent"}`}>
                  {t(levelOfImage(i) === 2 ? "media.level2" : "media.level3")}
                </span>
                <span className="absolute right-2 top-2 rounded-full bg-ink/75 px-2 py-0.5 font-mono text-[12.5px] font-bold text-slate-200">#{i + 1}</span>
                <div className="flex items-center gap-1 px-2 py-2">
                  <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-slate-300" title={a.name}>{a.name}</span>
                  <span className="shrink-0 font-mono text-[12.5px] text-slate-500">{formatBytes(a.size)}</span>
                </div>
                <div className="flex gap-1 border-t border-white/[.07] px-2 py-1.5">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={t("media.moveLeft")} className="flex-1 rounded-2xl bg-white/[.05] py-1 text-xs font-bold text-slate-300 transition hover:bg-white/10 disabled:opacity-30">←</button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === images.length - 1} aria-label={t("media.moveRight")} className="flex-1 rounded-2xl bg-white/[.05] py-1 text-xs font-bold text-slate-300 transition hover:bg-white/10 disabled:opacity-30">→</button>
                  <button type="button" onClick={() => setImages(images.filter((x) => x.id !== a.id))} aria-label={t("media.remove")} className="flex-1 rounded-2xl bg-rose2/10 py-1 text-xs font-bold text-rose2 transition hover:bg-rose2/20">✕</button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {images.length < MAX_IMAGES && (
          <button type="button" {...dropZone("image")} onClick={() => imgInput.current?.click()} disabled={busy}
            className={`mt-3 flex w-full flex-col items-center gap-1 rounded-2xl border border-dashed px-4 py-6 text-center transition ${drag === "image" ? "border-accent bg-accent/[.1]" : "border-white/15 bg-white/[.02] hover:border-accent/50"}`}>
            <span className="text-sm font-bold text-slate-100">{busy ? "…" : t("media.dropImages")}</span>
            <span className="text-[12.5px] text-slate-500">{t("media.imageHint")}</span>
          </button>
        )}
        <input ref={imgInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden
          onChange={(e) => { if (e.target.files) void add("image", e.target.files); e.target.value = ""; }} />
      </div>

      {/* files */}
      <div className="mt-6 border-t border-white/[.07] pt-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="text-sm font-bold text-slate-100">{t("media.filesTitle")}</h4>
          <span className="text-[12.5px] font-semibold text-slate-500">{t("media.count", { count: files.length, max: MAX_FILES })}</span>
        </div>
        <p className="mt-0.5 text-[12.5px] text-slate-500">{t("media.filesRule")}</p>
        {files.length > 0 && (
          <ul className="mt-3 space-y-2">
            {files.map((a) => (
              <li key={a.id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-ink/60 px-3.5 py-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-accent/30 bg-accent/10 font-mono text-[12.5px] font-extrabold uppercase text-accent">
                  {(a.name.split(".").pop() ?? "file").slice(0, 4)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-slate-100" title={a.name}>{a.name}</span>
                  <span className="block font-mono text-[12.5px] text-slate-500">{formatBytes(a.size)}</span>
                </span>
                <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[12.5px] font-extrabold uppercase tracking-wider text-white">{t("media.level3")}</span>
                <button type="button" onClick={() => setFiles(files.filter((x) => x.id !== a.id))} aria-label={t("media.remove")}
                  className="shrink-0 rounded-2xl bg-rose2/10 px-2.5 py-1.5 text-xs font-bold text-rose2 transition hover:bg-rose2/20">✕</button>
              </li>
            ))}
          </ul>
        )}
        {files.length < MAX_FILES && (
          <button type="button" {...dropZone("file")} onClick={() => fileInput.current?.click()} disabled={busy}
            className={`mt-3 flex w-full flex-col items-center gap-1 rounded-2xl border border-dashed px-4 py-6 text-center transition ${drag === "file" ? "border-accent bg-accent/[.1]" : "border-white/15 bg-white/[.02] hover:border-accent/50"}`}>
            <span className="text-sm font-bold text-slate-100">{busy ? "…" : t("media.dropFiles")}</span>
            <span className="text-[12.5px] text-slate-500">{t("media.fileHint")}</span>
          </button>
        )}
        <input ref={fileInput} type="file" accept=".pdf,.txt,.md,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.json,.zip" multiple hidden
          onChange={(e) => { if (e.target.files) void add("file", e.target.files); e.target.value = ""; }} />
      </div>

      {error && <p className="mt-4 rounded-2xl border border-rose2/40 bg-rose2/[.08] px-3.5 py-2.5 text-[13px] font-semibold text-rose-200" role="alert">{error}</p>}
    </section>
  );
}
