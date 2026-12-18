"use client";
import { useAccount, useChainId } from "wagmi";
import { useLang } from "@/lib/i18n";
import { AUCTION_ADDRESS } from "@/lib/contracts";

const TX = (h: string) => `https://testnet.bscscan.com/tx/${h}`;
const EVIDENCE: [string, string][] = [
  ["Create auction (reserve $1,000 · collateral 0.01 tBNB)", "0x9c9daacefbecfad3bcdbc260f090b6c9254e02cd2ea216d8379834941acaf204"],
  ["Encrypted bid — bidder 1 (ciphertext + input proof)", "0xccc1c9ff4646c8aaf9e6ab99b85de6c26f15b957423c2572c2092245722042cb"],
  ["Encrypted bid — bidder 2 (ciphertext + input proof)", "0x2b8b249c2d5155c13afea30dc65de77d4df47fd431f2a141e180dcae2dafdcb1"],
  ["Close auction — public-decrypt winner only", "0x936bf29e7f7adf02867b5a1e8105e2d12d16d452c0671521cca18c3847eb1ebb"],
  ["Winner settlement — escrow 95/5", "0x2f66881808687f6e80e18ec49bf0231e7765a8b906bb96fdb1908cd65a1276c2"],
  ["Loser collateral refund", "0x79e856e2cff02ff961c14bbf71262fcdf5922e43e4e749e8772319a55f7b141f"],
  ["Winner collateral refund", "0x7816dc538c3aa87555e1c54866a2ba0466e36f1ae46f2a96eca5a80aa9d3595a"],
];

const DATA_ROWS: [string, string][] = [
  ["Public metadata (hook, category, prices)", "Public"],
  ["Idea document", "AES-256-GCM encrypted (browser)"],
  ["Auction bid amount", "Zama FHE encrypted (euint64)"],
  ["Wallet addresses, bid timing, bidder count", "Public — FHE hides amounts, not participation"],
  ["Reserve, collateral, settlement value", "Public"],
  ["Winner + winning price at close", "Public by design"],
  ["Losing bid amounts", "Never decrypted"],
  ["Document decryption key", "Restricted — seller-delivered in MVP; threshold/KMS planned"],
  ["Hash commitment", "Public — proves existence/integrity, not legal authorship"],
];

export function ConfidentialCapital() {
  const { t } = useLang();
  return (
    <section className="mt-16">
      <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#B7A6FF]">{t("final.eyebrow")}</p>
      <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">{t("final.title")}</h2>
      <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[#A5B1C2]">{t("final.sub")}</p>
      <div className="mt-6 grid gap-3 md:grid-cols-3">
        {([["final.p1t", "final.p1b"], ["final.p2t", "final.p2b"], ["final.p3t", "final.p3b"]] as const).map(([a, b]) => (
          <div key={a} className="min-w-0 rounded-2xl border border-[#273247] bg-[#141B2B] p-5 sm:p-6">
            <h3 className="font-semibold text-white">{t(a)}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#A5B1C2]">{t(b)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function FheEvidence() {
  const { t } = useLang();
  return (
    <section className="mt-16 rounded-2xl border border-[#273247] bg-[#141B2B] p-6 sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#B7A6FF]">{t("final.evidenceEyebrow")}</p>
      <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-white">{t("final.evidenceTitle")}</h2>
      <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[#A5B1C2]">{t("final.evidenceSub")}</p>
      <ol className="mt-6 space-y-2.5">
        {EVIDENCE.map(([label, hash], i) => (
          <li key={hash} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-xl border border-[#273247] bg-[#1A2338] px-4 py-3 text-sm">
            <span className="font-mono text-xs text-[#7E8CA3]">{i + 1}</span>
            <span className="min-w-0 flex-1 text-[#D6DEE9]">{label}</span>
            <a href={TX(hash)} target="_blank" rel="noreferrer" className="break-all font-mono text-xs text-[#B7A6FF] hover:underline">
              {hash.slice(0, 10)}…{hash.slice(-6)} ↗
            </a>
          </li>
        ))}
      </ol>
      {AUCTION_ADDRESS && (
        <p className="mt-4 text-xs text-[#7E8CA3]">
          ConfidentialAuction:{" "}
          <a className="break-all font-mono text-[#B7A6FF] hover:underline" href={`https://testnet.bscscan.com/address/${AUCTION_ADDRESS}`} target="_blank" rel="noreferrer">{AUCTION_ADDRESS} ↗</a>
        </p>
      )}
      <div className="mt-6 overflow-x-auto" aria-label="Architecture flow">
        <svg viewBox="0 0 920 64" className="min-w-[720px] w-full" role="img" aria-label="User to frontend to Zama FHE SDK to encrypted input to BNB Smart Chain to FHE contract to settlement">
          {["User", "Frontend", "Zama FHE SDK", "Encrypted input", "BSC Testnet", "FHE contract", "Settlement"].map((s, i) => (
            <g key={s}>
              <rect x={i * 132 + 2} y="14" width="118" height="36" rx="9" fill="#1A2338" stroke="#344158" />
              <text x={i * 132 + 61} y="36" textAnchor="middle" fontSize="12" fill="#F1F5F9">{s}</text>
              {i < 6 && <text x={i * 132 + 126} y="37" fontSize="14" fill="#8B7CF6">→</text>}
            </g>
          ))}
        </svg>
      </div>
    </section>
  );
}

export function Onboarding() {
  const { t } = useLang();
  const { isConnected } = useAccount();
  const chainId = useChainId();
  if (isConnected && chainId === 97) return null;
  return (
    <section className="mt-6 rounded-2xl border border-[#344158] bg-[#141B2B] p-5 sm:p-6" aria-label={t("final.onboardTitle")}>
      <h2 className="font-semibold text-white">{t("final.onboardTitle")}</h2>
      {isConnected && chainId !== 97 && <p className="mt-2 text-sm text-[#EABF62]">{t("final.wrongNetwork")}</p>}
      <ol className="mt-3 grid gap-2 text-sm text-[#A5B1C2] sm:grid-cols-3">
        <li>1. {t("final.onboard1")}</li>
        <li>2. {t("final.onboard2")}{" "}
          <a className="font-semibold text-[#B7A6FF] hover:underline" href="https://www.bnbchain.org/en/testnet-faucet" target="_blank" rel="noreferrer">{t("final.faucet")}</a>
        </li>
        <li>3. {t("final.onboard3")}</li>
      </ol>
    </section>
  );
}

export function DataClassification() {
  const { t } = useLang();
  return (
    <section className="mt-6 rounded-2xl border border-[#273247] bg-[#141B2B] p-5 sm:p-6">
      <h2 className="font-semibold text-white">{t("final.dataTitle")}</h2>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-sm">
          <tbody>
            {DATA_ROWS.map(([a, b]) => (
              <tr key={a} className="border-t border-[#273247]">
                <td className="py-2.5 pr-4 text-[#D6DEE9]">{a}</td>
                <td className="py-2.5 text-[#A5B1C2]">{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
