"use client";
import { AUCTION_ADDRESS, ESCROW_ADDRESS, REGISTRY_ADDRESS } from "@/lib/contracts";
import { useLang, type Lang } from "@/lib/i18n";
import PrivacyDiagram from "@/components/PrivacyDiagram";
import MainnetReadiness from "@/components/MainnetReadiness";

const SECTIONS: Record<Lang, { title: string; body: string }[]> = {
  en: [
    { title: "Public metadata vs protected data", body: "Public on-chain: category, hook hash, content hash commitment, ciphertext URI, layer prices, seller address, timestamps, access level, auction reserve/collateral/bidder count. Protected: the full idea document, encrypted in the seller's browser with AES-256-GCM before anything is stored. Plaintext never goes on-chain and never reaches this site's servers." },
    { title: "Key management in the current release", body: "A fresh random 256-bit AES key and 96-bit IV are generated per document with WebCrypto. The ciphertext package (document + media, no keys inside — the upload API rejects key material) is stored on IPFS via Pinata (configured on production since 21 Dec 2026; Lighthouse supported as a second provider), addressed by the on-chain ipfs:// URI; the seller's local vault is only a labelled fallback if the provider is unreachable. Keys stay in the seller's browser keystore with passphrase-wrapped backup export/import for recovery. After payment, the seller wraps only the paid levels' keys per-buyer (ECDH P-256 + HKDF + AES-256-GCM) and publishes only the wrapped blob on-chain; the buyer unwraps locally. Threshold/KMS automated release remains roadmap; production-grade key custody is part of the roadmap." },
    { title: "Decryption access after payment", body: "EscrowManager records the buyer's paid access level on-chain (Level 1, 2 or full) and splits payment 95% seller / 5% platform. Key release to the buyer is gated on that on-chain access record; in the MVP the seller delivers the wrapped key to verified buyers, and the roadmap replaces this with automated threshold release verified against the access record." },
    { title: "Commitment salt & verification", body: "The content hash is a salted commitment: keccak256(salt || document) with a 32-byte random salt, so short documents cannot be dictionary-attacked from the on-chain hash. Anyone holding the revealed document plus salt can recompute and compare. A hash proves existence and integrity — not legal ownership." },
    { title: "What auction metadata can leak", body: "Bid amounts are Zama FHE ciphertexts; the contract compares ciphertexts and only the winning amount/winner are decrypted at close. Still public: bidder addresses, bid timing, bidder count, reserve, collateral and settlement value. FHE hides amounts, not participation. Losing bid amounts are never decrypted." },
    { title: "IP licensing terms", body: "Exclusive sale, non-exclusive license, limited license, co-development, revenue share and royalty are distinct deal types chosen at listing. Payment grants the access and commercial rights stated in the deal terms; on-chain payment alone does not transfer intellectual property in every jurisdiction — the written agreement and local law govern." },
    { title: "Disputes & refunds", body: "Unlock payments settle 95/5. Auction settlement is KMS-verified on-chain and payment is bound to the winning bid; if the winner does not settle within 7 days, anyone can cancel — losers refund in full and winner collateral is slashed to the seller, so collateral cannot get stuck. There is no automated dispute court yet. Production terms must add escrow hold periods, evidence submission against the hash commitment, and a defined refund path before mainnet funds are accepted." },
    { title: "Contracts (BSC Testnet, chain 97)", body: "IdeaRegistry, EscrowManager and ConfidentialAuction addresses are listed below and in the footer. Testnet only — no real funds anywhere on this site." },
  ],
  fr: [
    { title: "Métadonnées publiques vs données protégées", body: "Public on-chain : catégorie, hachage d'accroche, engagement de contenu, URI du texte chiffré, prix par niveau, adresse du vendeur, horodatages, niveau d'accès, réserve/garantie/nombre d'enchérisseurs. Protégé : le document complet, chiffré AES-256-GCM dans le navigateur du vendeur. Le texte clair ne va jamais on-chain." },
    { title: "Gestion des clés dans la version actuelle", body: "Une clé AES 256 bits et un IV 96 bits aléatoires sont générés par document via WebCrypto. Le paquet chiffré (sans clés — l'API rejette tout matériel de clé) est stocké sur IPFS via Pinata (configuré en production depuis le 21 déc. 2026 ; Lighthouse pris en charge comme second fournisseur), adressé par l'URI ipfs:// on-chain ; le coffre local du vendeur n'est qu'un repli étiqueté si le fournisseur est injoignable. Les clés restent dans le keystore du vendeur avec sauvegarde protégée par phrase secrète. Après paiement, seuls les niveaux payés sont enveloppés par acheteur (ECDH P-256 + HKDF + AES-256-GCM) et publiés on-chain. La production exigera encore un enveloppement seuil/KMS automatisé. La garde de clés de niveau production fait partie de la feuille de route." },
    { title: "Accès au déchiffrement après paiement", body: "EscrowManager enregistre on-chain le niveau payé (1, 2 ou complet) et partage 95 % vendeur / 5 % plateforme. La remise de la clé est conditionnée à cet enregistrement ; dans le MVP le vendeur la remet aux acheteurs vérifiés, la feuille de route prévoit une remise seuil automatisée." },
    { title: "Sel d'engagement et vérification", body: "Le hachage est keccak256 du texte exact. Qui détient le document révélé peut recalculer et comparer à l'engagement on-chain : preuve d'existence et d'intégrité, pas de propriété juridique. Feuille de route : sel aléatoire dans le document scellé." },
    { title: "Ce que les métadonnées d'enchère peuvent révéler", body: "Les montants sont des textes chiffrés Zama FHE ; seuls le gagnant et son montant sont déchiffrés à la clôture. Restent publics : adresses, horaires, nombre d'enchérisseurs, réserve, garantie, règlement. La FHE cache les montants, pas la participation." },
    { title: "Conditions de licence IP", body: "Vente exclusive, licence non exclusive, licence limitée, co-développement, partage de revenus et redevance sont des types distincts. Le paiement accorde les droits énoncés ; le paiement on-chain seul ne transfère pas la propriété intellectuelle partout — le contrat écrit et la loi locale gouvernent." },
    { title: "Litiges et remboursements", body: "MVP testnet : règlement immédiat 95/5, garantie remboursable aux perdants après règlement, pas encore de tribunal de litige automatisé. Avant mainnet : périodes de séquestre, preuves contre l'engagement, voie de remboursement définie." },
    { title: "Contrats (BSC Testnet, chaîne 97)", body: "Les adresses IdeaRegistry, EscrowManager et ConfidentialAuction sont ci-dessous et dans le pied de page. Testnet uniquement — aucun fonds réel." },
  ],
  zh: [
    { title: "公开元数据与受保护数据", body: "链上公开：类别、钩子哈希、内容哈希承诺、密文 URI、各层价格、卖家地址、时间戳、访问级别、拍卖保留价/抵押金/出价人数。受保护：完整想法文档，在卖家浏览器中以 AES-256-GCM 加密。明文永不上链。" },
    { title: "当前版本的密钥管理", body: "每份文档用 WebCrypto 生成随机 256 位 AES 密钥和 96 位 IV。密文包（不含密钥——上传 API 拒绝任何密钥材料）已存入 Pinata IPFS（生产环境自 2026 年 12 月 21 日起已配置；Lighthouse 为受支持的第二供应商），以链上 ipfs:// URI 寻址；卖家本地保险库仅为供应商不可达时明确标注的回退。密钥保存在卖家浏览器 keystore，可口令备份导出/导入。付款后仅将已付等级密钥按买家封装（ECDH P-256 + HKDF + AES-256-GCM）并发布上链。生产环境仍需自动门限/KMS 包装。生产级密钥托管已纳入产品路线图。" },
    { title: "付款后的解密访问", body: "EscrowManager 在链上记录买家付费级别（1、2 或完整），并按 95% 卖家 / 5% 平台分账。密钥交付以该链上记录为门槛；MVP 中由卖家交付给已验证买家，路线图将改为自动门限释放。" },
    { title: "承诺盐与验证", body: "内容哈希是文档确切文本的 keccak256。持有揭示文档者可重算并与链上承诺比对，证明存在性与完整性——不证明法律所有权。路线图：在密封文档内加入随机盐。" },
    { title: "拍卖元数据可能泄露什么", body: "出价金额是 Zama FHE 密文；关闭时仅解密赢家与中标金额。仍公开：出价者地址、时间、人数、保留价、抵押金、结算额。FHE 隐藏金额，不隐藏参与。" },
    { title: "IP 许可条款", body: "独家出售、非独家许可、有限许可、共同开发、收入分成与版税是不同交易类型。付款授予条款所述权利；仅链上付款并不在所有司法辖区转让知识产权——以书面协议和当地法律为准。" },
    { title: "争议与退款", body: "测试网 MVP：立即 95/5 结算，落败者抵押金结算后可退，尚无自动争议裁决。主网前须加入托管期、基于哈希承诺的证据提交与明确退款路径。" },
    { title: "合约（BSC 测试网，链 97）", body: "IdeaRegistry、EscrowManager 与 ConfidentialAuction 地址见下方与页脚。仅测试网——本站无真实资金。" },
  ],
  vi: [
    { title: "Metadata công khai vs dữ liệu được bảo vệ", body: "Công khai on-chain: danh mục, hash hook, hash cam kết nội dung, URI bản mã, giá từng lớp, địa chỉ người bán, thời gian, cấp truy cập, giá sàn/ký quỹ/số người bid đấu giá. Được bảo vệ: toàn văn ý tưởng, mã hoá AES-256-GCM ngay trong trình duyệt người bán. Plaintext không bao giờ lên chain." },
    { title: "Quản lý khoá trong phiên bản hiện tại", body: "Mỗi tài liệu sinh khoá AES 256-bit và IV 96-bit ngẫu nhiên bằng WebCrypto. Gói bản mã (tài liệu + ảnh/file, không chứa khoá — API upload từ chối mọi key material) được lưu trên IPFS qua Pinata (đã cấu hình production từ 21/12/2026; Lighthouse là nhà cung cấp thứ hai được hỗ trợ), địa chỉ ipfs:// ghi on-chain; kho local của người bán chỉ là fallback có ghi nhãn khi nhà cung cấp không tới được. Khoá nằm trong keystore trình duyệt người bán, có xuất/nhập sao lưu bọc passphrase để khôi phục. Sau thanh toán, người bán chỉ bọc khoá của cấp đã trả theo từng người mua (ECDH P-256 + HKDF + AES-256-GCM) và đăng gói bọc lên chuỗi; người mua tự mở bọc trong trình duyệt. Bản production vẫn cần bọc khoá ngưỡng/KMS tự động. Custody khoá chuẩn production nằm trong lộ trình phát triển." },
    { title: "Cấp quyền giải mã sau thanh toán", body: "EscrowManager ghi cấp truy cập đã trả tiền on-chain (Level 1, 2 hoặc toàn bộ) và chia 95% người bán / 5% nền tảng. Việc giao khoá bị chặn bởi bản ghi truy cập đó; ở MVP người bán giao khoá đã bọc cho người mua đã xác minh, roadmap thay bằng giao ngưỡng tự động đối chiếu bản ghi truy cập." },
    { title: "Salt cam kết & xác minh", body: "Hash nội dung là keccak256 của nguyên văn tài liệu. Ai có tài liệu đã mở đều tính lại hash và so với cam kết on-chain để chứng minh tài liệu tồn tại nguyên dạng lúc niêm yết. Hash chứng minh tồn tại và toàn vẹn — không chứng minh sở hữu pháp lý. Roadmap: thêm salt ngẫu nhiên trong tài liệu niêm phong để tài liệu ngắn không bị đoán từ hash." },
    { title: "Metadata đấu giá có thể lộ gì", body: "Số tiền bid là bản mã Zama FHE; contract so sánh trên bản mã và chỉ giải mã người thắng cùng giá thắng khi đóng phiên. Vẫn công khai: địa chỉ người bid, thời gian bid, số người bid, giá sàn, ký quỹ và giá thanh toán. FHE giấu số tiền, không giấu việc tham gia. Bid thua không bao giờ bị giải mã." },
    { title: "Điều khoản cấp phép IP", body: "Bán độc quyền, cấp phép không độc quyền, cấp phép giới hạn, đồng phát triển, chia doanh thu và royalty là các loại deal khác nhau chọn lúc niêm yết. Thanh toán cấp quyền truy cập và quyền thương mại nêu trong điều khoản; riêng thanh toán on-chain không chuyển giao sở hữu trí tuệ ở mọi quốc gia — thoả thuận văn bản và luật địa phương quyết định." },
    { title: "Tranh chấp & hoàn tiền", body: "MVP testnet: thanh toán mở khoá chốt ngay 95/5, ký quỹ hoàn cho người bid thua sau thanh toán, chưa có cơ chế xử tranh chấp tự động. Điều khoản production phải thêm thời gian giữ escrow, nộp bằng chứng đối chiếu hash cam kết và đường hoàn tiền rõ ràng trước khi nhận tiền mainnet." },
    { title: "Contract (BSC Testnet, chain 97)", body: "Địa chỉ IdeaRegistry, EscrowManager và ConfidentialAuction ở dưới đây và ở footer. Chỉ testnet — không tiền thật ở bất cứ đâu trên site này." },
  ],
};

export default function Trust() {
  const { lang, t } = useLang();
  const rows: [string, string | undefined][] = [
    ["IdeaRegistry", REGISTRY_ADDRESS],
    ["EscrowManager", ESCROW_ADDRESS],
    ["ConfidentialAuction", AUCTION_ADDRESS],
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
