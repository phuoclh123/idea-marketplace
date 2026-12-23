"use client";
// Track record: real BSC testnet txs from the V3 E2E run. Timestamps and
// block numbers were read from chain RPC (lib/trackRecord.json, generated
// 23/12/2026 from docs/v3-e2e-evidence.json) — nothing here is simulated.
// Testnet only, team-run wallets: proves mechanics, not traction.
import { useLang } from "@/lib/i18n";
import rows from "@/lib/trackRecord.json";

const LABELS: Record<string, string> = {
  "V3 contract deployed": "IdeaMarketplaceV3 deployed (BSC testnet)",
  listIdeaV3: "Seller lists idea #1 — keys FHE-escrowed at listing",
  mintUsdcMock: "Buyer mints mock USDC (free testnet faucet token)",
  approveWrap: "Buyer approves cUSDC wrapper",
  wrapCusdc: "Buyer shields 100 cUSDC (ERC-7984 wrap)",
  setOperator: "Buyer grants v3 escrow a 1-hour operator right",
  openUnlock: "Buyer opens level-2 unlock — amount encrypted",
  finalizeUnlock: "Finalize: KMS proof, ACL key grant, seller offline",
};

export default function TrackRecord() {
  const { t } = useLang();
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
    </div>
  );
}
