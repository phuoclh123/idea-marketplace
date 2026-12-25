"use client";
import { AUCTION_ADDRESS, AUCTION_V3_ADDRESS, CUSDC_ADDRESS, ESCROW_ADDRESS, REGISTRY_ADDRESS, V3_ADDRESS } from "@/lib/contracts";
import { useLang, type Lang } from "@/lib/i18n";
import PrivacyDiagram from "@/components/PrivacyDiagram";
import MainnetReadiness from "@/components/MainnetReadiness";

const SECTIONS: Record<Lang, { title: string; body: string }[]> = {
  en: [
    { title: "Public metadata vs protected data", body: "Public on-chain: category, hook hash, content hash commitment, ciphertext URI, layer prices, seller address, timestamps, access level, auction reserve/collateral/bidder count. Protected: the full idea document, encrypted in the seller's browser with AES-256-GCM before anything is stored. Plaintext never goes on-chain and never reaches this site's servers." },
    { title: "Key management in the current release", body: "A fresh random 256-bit AES key and 96-bit IV are generated per document with WebCrypto. The ciphertext package (document + media, no keys inside — the upload API rejects key material) is stored on IPFS via Pinata (configured on production since 21 Dec 2026; Lighthouse supported as a second provider), addressed by the on-chain ipfs:// URI; the seller's local vault is only a labelled fallback if the provider is unreachable. Keys stay in the seller's browser keystore with passphrase-wrapped backup export/import for recovery. In current V3 listings, document/media keys are escrowed under FHE at listing time and ACL-granted after cUSDC payment, so content opens immediately with the seller offline. Legacy V2 listings used per-buyer wrapped-key delivery. Production-grade custody/threshold hardening remains roadmap." },
    { title: "Decryption access after payment", body: "Current V3 records paid access on-chain, settles cUSDC 95/5 with a seller-share holdback, and ACL-grants only the paid levels immediately after payment. Refreshing the page re-reads access/keys; the seller does not need to be online. Legacy V2 used EscrowManager/tBNB." },
    { title: "Commitment salt & verification", body: "The content hash is a salted commitment: keccak256(salt || document) with a 32-byte random salt, so short documents cannot be dictionary-attacked from the on-chain hash. Anyone holding the revealed document plus salt can recompute and compare. A hash proves existence and integrity — not legal ownership." },
    { title: "What auction metadata can leak", body: "Current V3 bid amounts are Zama FHE ciphertexts. At close only winner index and meets-reserve boolean are revealed; after settlement only paid-enough boolean is revealed. Winning and losing amounts are never publicly decrypted. Still public: bidder addresses, timing, bidder count, reserve and collateral amount. Historical V2 revealed its winning amount." },
    { title: "IP licensing terms", body: "Full access with seller-promised exclusivity, non-exclusive license, limited license, co-development, revenue share and royalty are distinct deal types chosen at listing. Payment grants the access and commercial rights stated in the deal terms; on-chain payment alone does not transfer intellectual property in every jurisdiction — the written agreement and local law govern. Exclusivity is a seller promise enforced by holdback/dispute/reputation, not a cross-contract lock between layer sale and auction; a hash proves existence, not ownership or uniqueness." },
    { title: "Disputes & refunds", body: "Current V3 unlock/auction settlement is cUSDC, 95/5 with 20% seller-share holdback, dispute freeze, reveal/payment timeouts, short-pay retry/refund, collateral refunds and winner-default slash — branch-tested on BSC testnet. This is not an independent legal dispute court; licence evidence, identity/KYC for high-value deals and enforceable terms remain production work." },
    { title: "Contracts (BSC Testnet, chain 97)", body: "Current V3 contracts are listed first below and in the footer; V2 contracts are labelled legacy/history. Testnet only — no real funds anywhere on this site." },
  ],
  fr: [
    { title: "Métadonnées publiques vs données protégées", body: "Public on-chain : catégorie, hachage d'accroche, engagement de contenu, URI du texte chiffré, prix par niveau, adresse du vendeur, horodatages, niveau d'accès, réserve/garantie/nombre d'enchérisseurs. Protégé : le document complet, chiffré AES-256-GCM dans le navigateur du vendeur. Le texte clair ne va jamais on-chain." },
    { title: "Gestion des clés dans la version actuelle", body: "Une clé AES 256 bits et un IV 96 bits aléatoires sont générés par document via WebCrypto. Le paquet chiffré (sans clés — l'API rejette tout matériel de clé) est stocké sur IPFS via Pinata (configuré en production depuis le 21 déc. 2026 ; Lighthouse pris en charge comme second fournisseur), adressé par l'URI ipfs:// on-chain ; le coffre local du vendeur n'est qu'un repli étiqueté si le fournisseur est injoignable. Les clés restent dans le keystore du vendeur avec sauvegarde protégée par phrase secrète. En V3 actuel, les clés sont séquestrées sous FHE dès l'annonce et accordées par ACL après paiement cUSDC : ouverture immédiate, vendeur hors ligne. V2 historique utilisait l'enveloppement par acheteur. La garde de clés de niveau production fait partie de la feuille de route." },
    { title: "Accès au déchiffrement après paiement", body: "V3 enregistre l'accès payé, règle en cUSDC 95/5 avec retenue et accorde immédiatement les niveaux payés. Actualiser relit l'accès ; vendeur hors ligne. V2 historique : EscrowManager/tBNB." },
    { title: "Sel d'engagement et vérification", body: "Le hachage est keccak256 du texte exact. Qui détient le document révélé peut recalculer et comparer à l'engagement on-chain : preuve d'existence et d'intégrité, pas de propriété juridique. Feuille de route : sel aléatoire dans le document scellé." },
    { title: "Ce que les métadonnées d'enchère peuvent révéler", body: "En V3, seuls le gagnant et les booléens réserve/paiement sont révélés ; montants gagnant et perdants jamais déchiffrés publiquement. Adresses, horaires, nombre, réserve et garantie restent publics. V2 historique révélait son montant gagnant." },
    { title: "Conditions de licence IP", body: "Accès complet avec exclusivité promise par le vendeur, licence non exclusive, licence limitée, co-développement, partage de revenus et redevance sont des types distincts. Le paiement accorde les droits énoncés ; le paiement on-chain seul ne transfère pas la propriété intellectuelle partout — le contrat écrit et la loi locale gouvernent. L'exclusivité est une promesse du vendeur appliquée par retenue/litige/réputation, pas un verrou inter-contrats entre vente par couches et enchère ; un hash prouve l'existence, pas la propriété ni l'unicité." },
    { title: "Litiges et remboursements", body: "MVP testnet : règlement immédiat 95/5, garantie remboursable aux perdants après règlement, pas encore de tribunal de litige automatisé. Avant mainnet : périodes de séquestre, preuves contre l'engagement, voie de remboursement définie." },
    { title: "Contrats (BSC Testnet, chaîne 97)", body: "Les adresses IdeaRegistry, EscrowManager et ConfidentialAuction sont ci-dessous et dans le pied de page. Testnet uniquement — aucun fonds réel." },
  ],
  zh: [
    { title: "公开元数据与受保护数据", body: "链上公开：类别、钩子哈希、内容哈希承诺、密文 URI、各层价格、卖家地址、时间戳、访问级别、拍卖保留价/抵押金/出价人数。受保护：完整想法文档，在卖家浏览器中以 AES-256-GCM 加密。明文永不上链。" },
    { title: "当前版本的密钥管理", body: "每份文档用 WebCrypto 生成随机 256 位 AES 密钥和 96 位 IV。密文包（不含密钥——上传 API 拒绝任何密钥材料）已存入 Pinata IPFS（生产环境自 2026 年 12 月 21 日起已配置；Lighthouse 为受支持的第二供应商），以链上 ipfs:// URI 寻址；卖家本地保险库仅为供应商不可达时明确标注的回退。密钥保存在卖家浏览器 keystore，可口令备份导出/导入。当前 V3 在上架时以 FHE 托管密钥，cUSDC 付款后通过 ACL 授予，立即打开且卖家离线。历史 V2 使用按买家封装。生产级密钥托管已纳入产品路线图。" },
    { title: "付款后的解密访问", body: "当前 V3 记录付费访问、以 cUSDC 按 95/5 结算并保留保证金，付款后立即授予已付等级。刷新可重新读取，卖家无需在线。历史 V2 使用 EscrowManager/tBNB。" },
    { title: "承诺盐与验证", body: "内容哈希是文档确切文本的 keccak256。持有揭示文档者可重算并与链上承诺比对，证明存在性与完整性——不证明法律所有权。路线图：在密封文档内加入随机盐。" },
    { title: "拍卖元数据可能泄露什么", body: "当前 V3 仅公开赢家及保留价/付款布尔值；中标与落败金额永不公开解密。地址、时间、人数、保留价与抵押仍公开。历史 V2 曾公开中标金额。" },
    { title: "IP 许可条款", body: "卖家承诺独家的完整访问、非独家许可、有限许可、共同开发、收入分成与版税是不同交易类型。付款授予条款所述权利；仅链上付款并不在所有司法辖区转让知识产权——以书面协议和当地法律为准。独家性是卖家承诺，由保留款/争议/信誉执行，并非分层出售与拍卖之间的跨合约锁定；哈希仅证明存在，不证明所有权或唯一性。" },
    { title: "争议与退款", body: "测试网 MVP：立即 95/5 结算，落败者抵押金结算后可退，尚无自动争议裁决。主网前须加入托管期、基于哈希承诺的证据提交与明确退款路径。" },
    { title: "合约（BSC 测试网，链 97）", body: "IdeaRegistry、EscrowManager 与 ConfidentialAuction 地址见下方与页脚。仅测试网——本站无真实资金。" },
  ],
  vi: [
    { title: "Metadata công khai vs dữ liệu được bảo vệ", body: "Công khai on-chain: danh mục, hash hook, hash cam kết nội dung, URI bản mã, giá từng lớp, địa chỉ người bán, thời gian, cấp truy cập, giá sàn/ký quỹ/số người bid đấu giá. Được bảo vệ: toàn văn ý tưởng, mã hoá AES-256-GCM ngay trong trình duyệt người bán. Plaintext không bao giờ lên chain." },
    { title: "Quản lý khoá trong phiên bản hiện tại", body: "Mỗi tài liệu sinh khoá AES 256-bit và IV 96-bit ngẫu nhiên bằng WebCrypto. Gói bản mã (tài liệu + ảnh/file, không chứa khoá — API upload từ chối mọi key material) được lưu trên IPFS qua Pinata (đã cấu hình production từ 21/12/2026; Lighthouse là nhà cung cấp thứ hai được hỗ trợ), địa chỉ ipfs:// ghi on-chain; kho local của người bán chỉ là fallback có ghi nhãn khi nhà cung cấp không tới được. Khoá nằm trong keystore trình duyệt người bán, có xuất/nhập sao lưu bọc passphrase để khôi phục. Ở V3 hiện tại, khoá ký gửi dưới FHE lúc đăng bán và cấp ACL sau thanh toán cUSDC nên mở ngay, người bán offline. V2 lịch sử dùng bọc khoá theo từng người mua. Custody khoá chuẩn production nằm trong lộ trình phát triển." },
    { title: "Cấp quyền giải mã sau thanh toán", body: "V3 hiện tại ghi quyền truy cập đã trả, settle cUSDC 95/5 kèm holdback và cấp ACL đúng cấp ngay sau thanh toán. F5 đọc lại quyền/khoá; người bán không cần online. V2 lịch sử dùng EscrowManager/tBNB." },
    { title: "Salt cam kết & xác minh", body: "Hash nội dung là keccak256 của nguyên văn tài liệu. Ai có tài liệu đã mở đều tính lại hash và so với cam kết on-chain để chứng minh tài liệu tồn tại nguyên dạng lúc niêm yết. Hash chứng minh tồn tại và toàn vẹn — không chứng minh sở hữu pháp lý. Roadmap: thêm salt ngẫu nhiên trong tài liệu niêm phong để tài liệu ngắn không bị đoán từ hash." },
    { title: "Metadata đấu giá có thể lộ gì", body: "Ở V3 hiện tại chỉ lộ người thắng cùng boolean đạt reserve/đủ tiền; giá thắng và bid thua không bao giờ giải mã công khai. Địa chỉ, thời gian, số người bid, reserve và collateral vẫn công khai. V2 lịch sử từng lộ giá thắng." },
    { title: "Điều khoản cấp phép IP", body: "Toàn quyền truy cập với cam kết độc quyền của người bán, cấp phép không độc quyền, cấp phép giới hạn, đồng phát triển, chia doanh thu và royalty là các loại deal khác nhau chọn lúc niêm yết. Thanh toán cấp quyền truy cập và quyền thương mại nêu trong điều khoản; riêng thanh toán on-chain không chuyển giao sở hữu trí tuệ ở mọi quốc gia — thoả thuận văn bản và luật địa phương quyết định. Độc quyền là cam kết của người bán, thực thi bằng holdback/tranh chấp/uy tín, không phải khóa liên hợp đồng giữa bán theo lớp và đấu giá; hash chỉ chứng minh tồn tại, không chứng minh sở hữu hay duy nhất." },
    { title: "Tranh chấp & hoàn tiền", body: "MVP testnet: thanh toán mở khoá chốt ngay 95/5, ký quỹ hoàn cho người bid thua sau thanh toán, chưa có cơ chế xử tranh chấp tự động. Điều khoản production phải thêm thời gian giữ escrow, nộp bằng chứng đối chiếu hash cam kết và đường hoàn tiền rõ ràng trước khi nhận tiền mainnet." },
    { title: "Contract (BSC Testnet, chain 97)", body: "Địa chỉ IdeaRegistry, EscrowManager và ConfidentialAuction ở dưới đây và ở footer. Chỉ testnet — không tiền thật ở bất cứ đâu trên site này." },
  ],
};

export default function Trust() {
  const { lang, t } = useLang();
  const rows: [string, string | undefined][] = [
    ["IdeaMarketplaceV3 (current)", V3_ADDRESS],
    ["ConfidentialAuctionV3 (current)", AUCTION_V3_ADDRESS],
    ["cUSDC", CUSDC_ADDRESS],
    ["IdeaRegistry (legacy V2)", REGISTRY_ADDRESS],
    ["EscrowManager (legacy V2)", ESCROW_ADDRESS],
    ["ConfidentialAuction (legacy V2)", AUCTION_ADDRESS],
  ];
  return (
    <div>
      <section className="relative overflow-hidden rounded-2xl border border-[#273247] bg-[#111827] px-5 py-9 shadow-card sm:px-8">
        <div className="grid-pattern absolute inset-0" />
        <div className="relative">
          <p className="text-xs font-bold uppercase tracking-[.22em] text-accent">{t("trust.nav")}</p>
          <h1 className="mt-1.5 text-3xl font-extrabold text-white sm:text-4xl">{t("trust.title")}</h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">{t("trust.sub")}</p>
        </div>
      </section>
      <section className="glass card mt-6 rounded-2xl p-5 sm:p-6">
        <PrivacyDiagram compact />
      </section>
      <div className="mt-6 grid items-start gap-4 md:grid-cols-2">
        <section className="glass card rounded-2xl p-5 sm:p-6">
          <h2 className="text-base font-extrabold text-white">{t("trust.embeddedTitle")}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">{t("trust.embeddedBody")}</p>
        </section>
        <section className="glass card rounded-2xl p-5 sm:p-6">
          <h2 className="text-base font-extrabold text-white">{t("cusdc.scopeTitle")}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">{t("cusdc.scopeBody")}</p>
        </section>
        {SECTIONS[lang].map((s) => (
          <section key={s.title} className="glass card rounded-2xl p-5 sm:p-6">
            <h2 className="text-base font-extrabold text-white">{s.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">{s.body}</p>
          </section>
        ))}
      </div>
      <section className="glass card mt-4 rounded-2xl p-5 sm:p-6">
        <MainnetReadiness />
      </section>
      <section className="glass card mt-4 rounded-2xl p-5 sm:p-6">
        <ul className="space-y-2 font-mono text-[13px] text-slate-300">
          {rows.map(([name, addr]) => (
            <li key={name} className="flex flex-wrap gap-x-3">
              <span className="font-sans font-bold text-white">{name}</span>
              {addr ? (
                <a className="break-all text-accent hover:underline" href={`https://testnet.bscscan.com/address/${addr}`} target="_blank" rel="noreferrer">{addr} ↗</a>
              ) : (
                <span>{t("footer.notDeployed")}</span>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
