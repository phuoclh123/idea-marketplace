// Canonical English category names — used for on-chain indices and logic.
// Display names are localised via categoryName(index, lang) below.
export const CATEGORIES = [
  "AI & Emerging Technology","Blockchain & Web3","Gaming & Entertainment","Space & Deep Science",
  "Healthcare & Biotechnology","Industry & Manufacturing","Agriculture & Ocean Economy","Finance & Banking",
  "Creator Economy & Media","Education & Knowledge","Smart City & Infrastructure","Consumer Products & Lifestyle",
  "Cybersecurity & Privacy","Aerospace & Defense","Crazy Ideas & Unexplored Concepts",
] as const;

export type CategoryLang = "en" | "fr" | "zh" | "vi";

export const CATEGORY_NAMES: Record<CategoryLang, readonly string[]> = {
  en: CATEGORIES,
  fr: [
    "IA et technologies émergentes",
    "Blockchain et Web3",
    "Jeux et divertissement",
    "Espace et sciences profondes",
    "Santé et biotechnologies",
    "Industrie et fabrication",
    "Agriculture et économie océanique",
    "Finance et banque",
    "Économie des créateurs et médias",
    "Éducation et savoir",
    "Ville intelligente et infrastructures",
    "Produits de consommation et mode de vie",
    "Cybersécurité et confidentialité",
    "Aérospatiale et défense",
    "Idées folles et concepts inexplorés",
  ],
  zh: [
    "人工智能与新兴技术",
    "区块链与 Web3",
    "游戏与娱乐",
    "太空与深层科学",
    "医疗健康与生物技术",
    "工业与制造",
    "农业与海洋经济",
    "金融与银行",
    "创作者经济与媒体",
    "教育与知识",
    "智慧城市与基础设施",
    "消费产品与生活方式",
    "网络安全与隐私",
    "航空航天与国防",
    "疯狂想法与未探索概念",
  ],
  vi: [
    "AI & Công nghệ mới nổi",
    "Blockchain & Web3",
    "Game & Giải trí",
    "Vũ trụ & Khoa học chuyên sâu",
    "Y tế & Công nghệ sinh học",
    "Công nghiệp & Sản xuất",
    "Nông nghiệp & Kinh tế đại dương",
    "Tài chính & Ngân hàng",
    "Kinh tế sáng tạo & Truyền thông",
    "Giáo dục & Kiến thức",
    "Thành phố thông minh & Hạ tầng",
    "Sản phẩm tiêu dùng & Phong cách sống",
    "An ninh mạng & Quyền riêng tư",
    "Hàng không vũ trụ & Quốc phòng",
    "Ý tưởng điên rồ & Khái niệm chưa khám phá",
  ],
};

const CATEGORY_FALLBACK: Record<CategoryLang, string> = {
  en: "Idea",
  fr: "Idée",
  zh: "创意",
  vi: "Ý tưởng",
};

/** Localised display name for a category index (falls back to English). */
export function categoryName(index: number, lang: CategoryLang = "en"): string {
  return CATEGORY_NAMES[lang]?.[index] ?? CATEGORIES[index] ?? CATEGORY_FALLBACK[lang] ?? "Idea";
}
