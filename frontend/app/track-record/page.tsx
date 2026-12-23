"use client";
// Track record: real BSC testnet txs from the V3 E2E run. Timestamps and
// block numbers were read from chain RPC (lib/trackRecord.json, generated
// 23/12/2026 from docs/v3-e2e-evidence.json) — nothing here is simulated.
// Testnet only, team-run wallets: proves mechanics, not traction.
import { useLang } from "@/lib/i18n";
import rows from "@/lib/trackRecord.json";
import { useListings } from "@/components/useListings";
import Link from "next/link";

const LABELS: Record<string, string> = {
  "V3 contract deployed": "IdeaMarketplaceV3 deployed (BSC testnet)",
  listIdeaV3: "Seller lists idea #1 — keys FHE-escrowed at listing",
  listIdeaV3User: "Real user lists a V3 idea via Submit UI (MetaMask, BSC testnet)",
  mintUsdcMock: "Buyer mints mock USDC (free testnet faucet token)",
  approveWrap: "Buyer approves cUSDC wrapper",
  wrapCusdc: "Buyer shields 100 cUSDC (ERC-7984 wrap)",
  setOperator: "Buyer grants v3 escrow a 1-hour operator right",
  openUnlock: "Buyer opens level-2 unlock — amount encrypted",
  finalizeUnlock: "Finalize: KMS proof, ACL key grant, seller offline",
};

export default function TrackRecord() {
  const { t } = useLang();
  const { listings } = useListings(200);
  const v3 = listings.filter((l) => l.version === "v3");
  return (
    <div className="mx-auto w-full max-w-[1280px] min-w-0">
      <section className="relative overflow-hidden rounded-2xl border border-[#273247] bg-[#111827] px-5 py-9 sm:px-8">
        <div className="grid-pattern absolute inset-0" aria-hidden />
        <div className="relative">
          <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">{t("track.title")}</h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#A5B1C2] sm:text-base">{t("track.body")}</p>
        </div>
      </section>
      <section className="mt-6 overflow-x-auto rounded-2xl border border-[#273247] bg-[#141B2B] p-4 sm:p-6">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="text-xs uppercase tracking-wider text-[#7E8CA3]">
              <th className="px-2 py-2">{t("track.colWhen")}</th>
              <th className="px-2 py-2">{t("track.colWhat")}</th>
              <th className="px-2 py-2">{t("track.colTx")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.hash} className="border-t border-[#273247]">
                <td className="whitespace-nowrap px-2 py-3 font-mono text-[12.5px] text-[#A5B1C2]">
                  {r.timestamp.replace("T", " ").replace(".000Z", " UTC")}
                  <span className="block text-[#7E8CA3]">#{r.block.toLocaleString()}</span>
                </td>
                <td className="px-2 py-3 font-semibold text-white">{LABELS[r.label] ?? r.label}</td>
                <td className="px-2 py-3">
                  <a href={`https://testnet.bscscan.com/tx/${r.hash}`} target="_blank" rel="noreferrer"
                    className="break-all font-mono text-[12.5px] text-[#B7A6FF] underline-offset-4 hover:underline">
                    {r.hash.slice(0, 18)}…
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="mt-6 rounded-2xl border border-[#273247] bg-[#141B2B] p-4 sm:p-6">
        <h2 className="text-lg font-semibold text-white">Live V3 listings · cUSDC · BSC testnet</h2>
        <p className="mt-1 text-sm text-[#A5B1C2]">Read live from IdeaMarketplaceV3 on-chain state. Testnet only, no real funds.</p>
        {v3.length === 0 ? <p className="mt-4 text-sm text-[#7E8CA3]">Loading on-chain V3 listings…</p> : (
          <ul className="mt-4 divide-y divide-[#273247]">
            {v3.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 text-sm">
                <Link href={`/idea/${l.id}?v=3`} className="font-semibold text-white hover:text-[#B7A6FF]">#V3-{l.id} · {l.title ?? l.hook}</Link>
                <span className="rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2 py-0.5 text-[11px] font-bold text-emerald-300">V3 cUSDC</span>
                <span className="text-[#A5B1C2]">{l.priceLabel.l1} / {l.priceLabel.l2} / {l.priceLabel.full}</span>
                <Link href={`/seller/${l.sellerAddress}`} className="font-mono text-[12.5px] text-[#B7A6FF] hover:underline">{l.sellerLabel}</Link>
                {l.createdAt ? <span className="text-[#7E8CA3]">{new Date(l.createdAt * 1000).toISOString().replace("T", " ").slice(0, 16)} UTC</span> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
