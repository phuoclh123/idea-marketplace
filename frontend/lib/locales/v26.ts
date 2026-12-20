// V2.6: privacy architecture labels + cUSDC scope clarity. EN/FR/ZH/VI parity.
export const v26 = {
  en: {
    "privacy.archTitle": "Privacy architecture — AES vs FHE vs public",
    "privacy.archSub": "AES-256-GCM protects document content. Zama FHE computes on encrypted bid amounts. Metadata below stays public by design. The three layers complement each other; none replaces another.",
    "privacy.colMethod": "Method",
    "cusdc.scopeTitle": "cUSDC scope in this release",
    "cusdc.scopeBody": "Mint + shield of Zama's official cUSDCMock (ERC-7984) works today in the account menu, with an encrypted balance. Marketplace unlock and auction settlement still pay in tBNB in this release — confidential-stablecoin settlement is the next step (v3 migration), not yet live. Having cUSDC in your wallet does not mean the marketplace settles in it yet.",
  },
  fr: {
    "privacy.archTitle": "Architecture de confidentialité — AES vs FHE vs public",
    "privacy.archSub": "AES-256-GCM protège le contenu des documents. La FHE Zama calcule sur les montants d'offres chiffrés. Les métadonnées ci-dessous restent publiques par conception. Les trois couches se complètent ; aucune ne remplace l'autre.",
    "privacy.colMethod": "Méthode",
    "cusdc.scopeTitle": "Périmètre cUSDC dans cette version",
    "cusdc.scopeBody": "Le mint + shield du cUSDCMock officiel de Zama (ERC-7984) fonctionne déjà dans le menu du compte, solde chiffré. Le déblocage et le règlement des enchères restent en tBNB dans cette version — le règlement en stablecoin confidentiel est l'étape suivante (migration v3), pas encore actif.",
  },
  zh: {
    "privacy.archTitle": "隐私架构——AES 与 FHE 与公开数据",
    "privacy.archSub": "AES-256-GCM 保护文档内容。Zama FHE 在加密出价金额上计算。以下元数据按设计保持公开。三层互补，互不替代。",
    "privacy.colMethod": "方法",
    "cusdc.scopeTitle": "本版本 cUSDC 的范围",
    "cusdc.scopeBody": "账户菜单中已可真实 mint + shield Zama 官方 cUSDCMock（ERC-7984），余额加密。本版本市场解锁与拍卖结算仍以 tBNB 支付——机密稳定币结算是下一步（v3 迁移），尚未上线。",
  },
  vi: {
    "privacy.archTitle": "Kiến trúc bảo mật — AES vs FHE vs công khai",
    "privacy.archSub": "AES-256-GCM bảo vệ nội dung tài liệu. Zama FHE tính toán trên số tiền bid đã mã hoá. Metadata dưới đây công khai theo thiết kế. Ba lớp bổ sung cho nhau, không lớp nào thay thế lớp nào.",
    "privacy.colMethod": "Phương pháp",
    "cusdc.scopeTitle": "Phạm vi cUSDC trong bản này",
    "cusdc.scopeBody": "Mint + shield cUSDCMock chính thức của Zama (ERC-7984) đã hoạt động thật trong menu tài khoản, số dư mã hoá. Mở khoá và thanh toán đấu giá trong bản này vẫn bằng tBNB — thanh toán stablecoin bảo mật là bước tiếp theo (migration v3), chưa live. Có cUSDC trong ví không có nghĩa sàn đã thanh toán bằng cUSDC.",
  },
} as const;
