"use client";
import { useEffect, useState } from "react";
import { useLang } from "@/lib/i18n";
import { formatBytes, type Attachment } from "@/lib/attachments";
import {
  fetchCiphertextPackage, loadBuyerKeys, loadSellerKeys, openMediaBundle,
} from "@/lib/keystore";

/** Sealed media on Idea Detail. The ciphertext package is fetched from its
 *  on-chain URI (IPFS/object storage or legacy local vault); bundles decrypt
 *  only with keys this browser legitimately holds: seller keys, unwrapped
 *  buyer keys for the paid level, or legacy same-browser keys. */
export default function AttachmentGallery({ ideaId, contentHash, ciphertextURI, myLevel, isSeller }: {
  ideaId: string; contentHash: string; ciphertextURI: string; myLevel: number; isSeller: boolean;
}) {
  const { t } = useLang();
  const [state, setState] = useState<"loading" | "absent" | "ready">("loading");
  const [manifest, setManifest] = useState<{ images: number; files: number } | null>(null);
  const [l2, setL2] = useState<Attachment[]>([]);
  const [l3, setL3] = useState<Attachment[]>([]);
  const [waitingKeys, setWaitingKeys] = useState(false);
  const canL2 = isSeller || myLevel >= 2;
  const canL3 = isSeller || myLevel >= 3;

  useEffect(() => {
    let alive = true;
    (async () => {
      const fetched = await fetchCiphertextPackage(ciphertextURI);
      if (!fetched) { if (alive) setState("absent"); return; }
      const { pkg, legacyKeys } = fetched;
      if (alive) setManifest(pkg.manifest);
      const sellerKeys = isSeller ? loadSellerKeys(contentHash) : null;
      const buyerKeys = !isSeller ? loadBuyerKeys(ideaId) : null;
      const l2Key = sellerKeys?.l2 ?? buyerKeys?.l2 ?? legacyKeys?.l2;
      const l3Key = sellerKeys?.l3 ?? buyerKeys?.l3 ?? legacyKeys?.l3;
      const [a, b] = await Promise.all([
        canL2 ? openMediaBundle(pkg.media.l2, l2Key).catch(() => []) : Promise.resolve([]),
        canL3 ? openMediaBundle(pkg.media.l3, l3Key).catch(() => []) : Promise.resolve([]),
      ]);
      if (!alive) return;
      setL2(a); setL3(b);
      setWaitingKeys(
        (canL2 && pkg.manifest.images > 0 && a.length === 0) ||
        (canL3 && Math.max(0, pkg.manifest.images - 1) + pkg.manifest.files > 0 && b.length === 0),
      );
      setState("ready");
    })();
    return () => { alive = false; };
  }, [ideaId, contentHash, ciphertextURI, canL2, canL3, isSeller]);

  if (state === "loading") return null;
  const images = manifest?.images ?? 0;
  const files = manifest?.files ?? 0;
  const l3Count = Math.max(0, images - 1) + files;
  const l3Images = l3.filter((a) => a.kind === "image");
  const l3Files = l3.filter((a) => a.kind === "file");

  const locked = (label: string) => (
    <div className="flex items-center gap-3 rounded-2xl border border-dashed border-white/15 bg-ink/50 px-4 py-4">
      <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-gold" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
      <div className="min-w-0">
        <p className="text-sm font-bold text-slate-100">{label}</p>
        <p className="text-[12.5px] text-slate-500">{t("media.unlockToView")}</p>
      </div>
      <span className="ml-auto shrink-0 font-mono text-[12.5px] text-slate-600">••••••</span>
    </div>
  );

  return (
    <section className="glass mt-6 rounded-2xl p-6 sm:p-7" aria-label={t("media.detailTitle")}>
      <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-accent" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8.5" cy="10" r="1.6" /><path d="m5 19 5-5 3 3 3-3 3 3" /></svg>
        {t("media.detailTitle")}
      </h2>
      <p className="mt-1 text-[13px] leading-relaxed text-slate-400">{t("media.detailSub")}</p>
      {isSeller && state === "ready" && (images > 0 || files > 0) && (
        <p className="mt-2 text-[12.5px] font-semibold text-mint">{t("media.sellerView")}</p>
      )}

      {state === "absent" ? (
        <p className="mt-4 rounded-2xl border border-amber-300/25 bg-amber-400/[.06] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-amber-200/90">{t("media.notInVault")}</p>
      ) : images === 0 && files === 0 ? (
        <p className="mt-4 text-sm italic text-slate-500">{t("media.none")}</p>
      ) : waitingKeys && l2.length === 0 && l3.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-accent/30 bg-accent/[.07] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-slate-200">{t("media.waitingKeys")}</p>
      ) : (
        <div className="mt-5 space-y-4">
          {images > 0 && (canL2 && l2.length > 0 ? (
            <figure className="relative overflow-hidden rounded-2xl border border-white/10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`data:${l2[0].mime};base64,${l2[0].dataB64}`} alt={l2[0].name} className="max-h-96 w-full object-cover" />
              <span className="absolute left-3 top-3 rounded-full bg-gold/90 px-2.5 py-0.5 text-[12.5px] font-extrabold uppercase tracking-wider text-ink">{t("media.level2")}</span>
              <a href={`data:${l2[0].mime};base64,${l2[0].dataB64}`} target="_blank" rel="noreferrer"
                className="absolute bottom-3 right-3 rounded-full bg-ink/75 px-3 py-1.5 text-[12.5px] font-bold text-white backdrop-blur transition hover:bg-ink">{t("media.openImage")} ↗</a>
            </figure>
          ) : locked(t("media.lockedL2")))}

          {l3Count > 0 && (canL3 ? (
            <>
              {l3Images.length > 0 && (
                <div className="grid grid-cols-2 gap-3">
                  {l3Images.map((a) => (
                    <figure key={a.id} className="relative overflow-hidden rounded-2xl border border-white/10">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`data:${a.mime};base64,${a.dataB64}`} alt={a.name} className="h-40 w-full object-cover" />
                      <span className="absolute left-2 top-2 rounded-full bg-accent px-2 py-0.5 text-[12.5px] font-extrabold uppercase tracking-wider text-white">{t("media.level3")}</span>
                      <a href={`data:${a.mime};base64,${a.dataB64}`} target="_blank" rel="noreferrer" aria-label={t("media.openImage")}
                        className="absolute bottom-2 right-2 rounded-full bg-ink/75 px-2.5 py-1 text-[12.5px] font-bold text-white backdrop-blur transition hover:bg-ink">↗</a>
                    </figure>
                  ))}
                </div>
              )}
              {l3Files.length > 0 && (
                <ul className="space-y-2">
                  {l3Files.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-ink/60 px-3.5 py-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-accent/30 bg-accent/10 font-mono text-[12.5px] font-extrabold uppercase text-accent">
                        {(a.name.split(".").pop() ?? "file").slice(0, 4)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-slate-100" title={a.name}>{a.name}</span>
                        <span className="block font-mono text-[12.5px] text-slate-500">{formatBytes(a.size)}</span>
                      </span>
                      <a href={`data:${a.mime};base64,${a.dataB64}`} download={a.name}
                        className="btn-ghost shrink-0 px-3.5 py-2 text-[12.5px]">{t("media.download")}</a>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : locked(t("media.lockedL3", { count: l3Count })))}
        </div>
      )}
    </section>
  );
}
