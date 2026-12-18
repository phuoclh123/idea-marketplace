// DEMO seed listings for the hackathon demo only — clearly labelled in the UI.
// On-chain entries (ids 1–6 on BSC testnet) store only hash commitments;
// the readable text below is public demo content, not a real seller's secret.
export type DemoIdea = {
  id: number;
  category: string;
  categoryIndex: number;
  hook: string;
  quality: number;
  seller: string;
  deals: number;
  level2Usd: number;
  reserveUsd: number;
  title: string;
  preview: string;
  sections: {
    situation: string;
    consequences: string;
    rootCause: string;
    solution: string;
    vision: string;
  };
  // --- Demo content below: illustrative seller-style fields written for the
  // hackathon demo seed only. Not verified market data, not a real seller. ---
  problem: string;
  targetMarket: string;
  businessModel: string;
  keywords: string[];
  dealType: "exclusive" | "license" | "auction";
  readiness: string;
  feasibility: {
    complexity: "Low" | "Medium" | "High";
    mvpTime: string;
    capital: string;
    skills: string;
    risks: string;
  };
  competitive: string;
  commercial: string;
  /** Demo-only 0-100 estimate so scoring/UI have a value to display. */
  commercialPotential: number;
};

export const DEMO_IDEAS: DemoIdea[] = [
  {
    id: 1,
    category: "Gaming & Entertainment",
    categoryIndex: 2,
    hook: "An AI game where the boss learns each player's habits between sessions — sealed mechanics inside.",
    quality: 92,
    seller: "demo-creator",
    deals: 0,
    level2Usd: 5,
    reserveUsd: 1000,
    problem:
      "Scripted bosses are memorised within days, so difficulty and replay value collapse while studios keep paying for hand-authored phases.",
    targetMarket: "Indie and AA action-game studios, live-service and roguelike developers",
    businessModel: "Licensed SDK per title plus revenue share on season-pass boss packs",
    keywords: ["adaptive AI", "boss design", "player modelling", "retention", "procedural counters"],
    dealType: "license",
    readiness: "Concept with full mechanics spec (demo); no playable prototype yet",
    feasibility: {
      complexity: "Medium",
      mvpTime: "8-12 weeks",
      capital: "Lean prototype budget: one gameplay-AI engineer plus playtesting",
      skills: "Gameplay AI, telemetry, game balancing",
      risks: "Player frustration if counters feel unfair; tuning the fairness caps is the hard part",
    },
    competitive:
      "Static boss phases and rubber-band dynamic difficulty; neither models the individual player's habits between sessions.",
    commercial:
      "Season passes for new boss 'minds', cosmetic taunts, and SDK licensing to other studios. Demo estimate only.",
    commercialPotential: 78,
    title: "Adaptive Boss: the enemy that studies you while you sleep",
    preview:
      "A session-based action game whose boss AI builds a private habit profile per player (dodge timing, favourite combos, panic buttons) and returns each session with counters. Monetisation: season pass for new boss 'minds', cosmetic taunts generated from your own playstyle. Retention hook: players come back to outsmart a boss that visibly remembers them.",
    sections: {
      situation:
        "Single-player bosses are scripted; once players memorise patterns, difficulty collapses and content is consumed in days. Studios burn budget hand-crafting more phases that are memorised just as fast.",
      consequences:
        "Short playtime, weak word-of-mouth after launch week, and expensive live-ops content treadmills that small teams cannot sustain.",
      rootCause:
        "Difficulty is authored, not adaptive: the game never models the individual player, so mastery is a one-way ratchet against a static opponent.",
      solution:
        "A lightweight on-device habit model tracks timing, spacing and move frequency; between sessions a generator composes boss counters (feints against early dodges, punish windows for spammed combos) inside designer-set fairness bounds. The full mechanics, fairness caps and anti-frustration rules are the sealed Level-3 document.",
      vision:
        "Every player faces a personal nemesis; streamers get unique boss stories no viewer has seen, turning retention into shareable narrative instead of content volume.",
    },
  },
  {
    id: 2,
    category: "Agriculture & Ocean Economy",
    categoryIndex: 6,
    hook: "Seafood traceability that proves cold-chain integrity without exposing supplier margins.",
    quality: 87,
    seller: "demo-creator",
    deals: 0,
    level2Usd: 3,
    reserveUsd: 500,
    problem:
      "Seafood exporters cannot prove an unbroken cold chain without exposing routes, volumes and supplier margins to competitors.",
    targetMarket: "Shrimp and seafood export processors, EU/US importers, certification bodies",
    businessModel: "Per-shipment verification fee plus SaaS dashboard for processors and buyers",
    keywords: ["cold chain", "ZK proofs", "traceability", "temperature sensors", "seafood export"],
    dealType: "license",
    readiness: "Pilot-ready concept (demo); needs a sensor hardware partner and one exporter pilot",
    feasibility: {
      complexity: "High",
      mvpTime: "3-5 months",
      capital: "Moderate: temperature loggers, pilot shipments, audit/certification work",
      skills: "IoT sensors, zero-knowledge proofs, supply-chain compliance",
      risks: "Sensor tampering, slow supplier adoption, and buyer acceptance of a new proof format",
    },
    competitive:
      "Paper certificates (forgeable) and full-disclosure traceability platforms that leak commercial data to the whole chain.",
    commercial:
      "Premium pricing for provably unbroken cold chains and fewer discounted or rejected shipments. Demo estimate only.",
    commercialPotential: 72,
    title: "Cold-chain proofs buyers can verify, margins suppliers never reveal",
    preview:
      "Temperature loggers sign readings; buyers verify an unbroken cold chain via zero-knowledge range proofs while supplier pricing stays private. Pilot wedge: export shrimp processors selling to EU/US buyers.",
    sections: {
      situation: "Export buyers demand cold-chain evidence; suppliers fear leaking routes, volumes and margins to competitors.",
      consequences: "Paper certificates are forged or rejected, shipments get discounted, honest suppliers lose premium pricing.",
      rootCause: "Existing traceability shares raw data with everyone in the chain instead of proving only the claim that matters.",
      solution: "Signed sensor readings plus ZK proofs that temperature stayed in range, with commercial fields encrypted per counterparty.",
      vision: "Premium pricing for provably unbroken cold chains, without turning supplier operations into public data.",
    },
  },
  {
    id: 3,
    category: "Finance & Banking",
    categoryIndex: 7,
    hook: "Confidential payroll for DAOs: salaries stay sealed, totals stay auditable.",
    quality: 89,
    seller: "demo-creator",
    deals: 0,
    level2Usd: 5,
    reserveUsd: 800,
    problem:
      "On-chain DAO payroll exposes every contributor's salary publicly, causing poaching and internal friction while totals still need auditing.",
    targetMarket: "DAOs, crypto-native companies and remote Web3 teams paying contributors on-chain",
    businessModel: "SaaS subscription per contributor per month, plus onboarding/setup fee",
    keywords: ["FHE", "confidential payroll", "DAO treasury", "auditable totals", "salary privacy"],
    dealType: "license",
    readiness: "Design complete (demo); needs FHE integration and a first DAO pilot",
    feasibility: {
      complexity: "High",
      mvpTime: "3-4 months",
      capital: "Moderate: FHE engineering, security audit, pilot support",
      skills: "FHE cryptography, smart contracts, payroll/tax compliance",
      risks: "FHE performance and cost, key management for selective auditor decryption, tax/KYC obligations",
    },
    competitive:
      "Multisig spreadsheets (fully public) and shielded payment tools that hide amounts but break aggregate auditability.",
    commercial:
      "Recurring per-contributor SaaS; expands to grants, bonuses and confidential vendor payments. Demo estimate only.",
    commercialPotential: 80,
    title: "Sealed salaries, public totals: DAO payroll without the gossip",
    preview:
      "FHE-encrypted salary amounts with homomorphic totals: the DAO treasury proves total monthly burn while individual pay stays private. Auditors get selective decryption rights.",
    sections: {
      situation: "On-chain DAO payroll exposes every contributor's salary to the whole internet.",
      consequences: "Poaching, internal friction, and contributors refusing on-chain pay or demanding off-chain opacity.",
      rootCause: "Public ledgers reveal amounts by default; privacy tools break aggregate auditability.",
      solution: "Encrypted amounts computed homomorphically: totals and budget checks run on ciphertext, individual salaries never decrypt publicly.",
      vision: "Transparent treasuries with private people — the default for on-chain organisations.",
    },
  },
  {
    id: 4,
    category: "Education & Knowledge",
    categoryIndex: 9,
    hook: "Exam questions sealed until the bell: leak-proof tests with public fairness proofs.",
    quality: 84,
    seller: "demo-creator",
    deals: 0,
    level2Usd: 2,
    reserveUsd: 300,
    problem:
      "Exam questions exist in plaintext in human hands days before the test, so leaks destroy fairness and force costly re-tests.",
    targetMarket: "Schools, exam boards, professional certification bodies and online course platforms",
    businessModel: "Per-exam / per-candidate fee with institutional annual licenses",
    keywords: ["exam security", "threshold decryption", "hash commitment", "fairness proof", "leak prevention"],
    dealType: "license",
    readiness: "Concept (demo); needs one institution pilot and legal acceptance review",
    feasibility: {
      complexity: "Medium",
      mvpTime: "6-10 weeks",
      capital: "Lean to moderate: cryptography build plus LMS integration",
      skills: "Applied cryptography, LMS/identity integration, education procurement",
      risks: "Key-holder collusion, accessibility requirements, and institutions resisting new exam workflows",
    },
    competitive:
      "Proctoring and locked browsers watch students but do nothing about questions leaking before the exam starts.",
    commercial:
      "Recurring revenue every exam cycle; trust/fairness proof is a differentiator for certification bodies. Demo estimate only.",
    commercialPotential: 68,
    title: "Sealed exams: questions nobody can leak before the bell",
    preview:
      "Question banks are hash-committed and encrypted; decryption keys release at exam start. Students can verify afterwards that questions were fixed in advance and not swapped.",
    sections: {
      situation: "Exam leaks destroy fairness and force costly re-tests; question setters are single points of failure.",
      consequences: "Honest students are punished, institutions lose credibility, leak markets thrive.",
      rootCause: "Plaintext questions exist in human hands days before the exam.",
      solution: "Commit-and-encrypt question sets on-chain, threshold key release at start time, public verification after.",
      vision: "Leaks become technically impossible instead of merely punishable.",
    },
  },
  {
    id: 5,
    category: "Creator Economy & Media",
    categoryIndex: 8,
    hook: "Sell the ending before you film it: fans bid sealed for unreleased creator content.",
    quality: 81,
    seller: "demo-creator",
    deals: 0,
    level2Usd: 3,
    reserveUsd: 400,
    problem:
      "Creators price unreleased work blind, while public auctions leak demand signals and embarrass low bidders before monetisation.",
    targetMarket: "Independent creators, music labels, indie filmmakers and their superfans",
    businessModel: "Commission on winning sealed bids plus a small listing fee per premiere",
    keywords: ["sealed auction", "creator economy", "early access", "FHE bidding", "price discovery"],
    dealType: "auction",
    readiness: "Concept (demo); needs a first creator pilot to prove bidder liquidity",
    feasibility: {
      complexity: "Medium",
      mvpTime: "8-12 weeks",
      capital: "Lean: auction/escrow build plus creator acquisition for the pilot",
      skills: "FHE sealed-bid auctions, escrow settlement, media delivery/DRM",
      risks: "Piracy after the reveal, thin bidder liquidity, and rights disputes over unreleased work",
    },
    competitive:
      "Patreon-style fixed tiers (no price discovery) and public NFT auctions (bids and demand fully visible).",
    commercial:
      "Take-rate scales with every premiere drop; early-access windows repeat per release. Demo estimate only.",
    commercialPotential: 70,
    title: "Sealed premieres: auction the first look, keep the secret",
    preview:
      "Creators list encrypted unreleased work; superfans bid in sealed auctions for early access windows. Losing bids stay private, creators learn demand without public price theatre.",
    sections: {
      situation: "Creators price unreleased work blind; public auctions leak demand signals and embarrass low bidders.",
      consequences: "Underpriced drops, piracy before monetisation, fans anchoring on visible bids.",
      rootCause: "No confidential price-discovery mechanism exists for digital premieres.",
      solution: "Encrypted listings plus FHE sealed-bid auctions for access windows, escrowed settlement.",
      vision: "A primary market for secrets: premieres, endings and unreleased cuts priced confidentially.",
    },
  },
  {
    id: 6,
    category: "Crazy Ideas & Unexplored Concepts",
    categoryIndex: 14,
    hook: "Rent unused rooftop silence: a marketplace for quiet hours in dense cities.",
    quality: 74,
    seller: "demo-creator",
    deals: 0,
    level2Usd: 1,
    reserveUsd: 200,
    problem:
      "In dense cities noise is free to produce and expensive to escape; people who value quiet cannot pay those who could provide it.",
    targetMarket: "Dense-city residents, recording/meditation studios, venues and landlords",
    businessModel: "Commission per traded quiet window, plus building-level subscriptions",
    keywords: ["noise market", "quiet hours", "urban living", "noise sensors", "sealed bids"],
    dealType: "auction",
    readiness: "Speculative concept (demo); needs a city pilot and legal review of quiet covenants",
    feasibility: {
      complexity: "High",
      mvpTime: "4-6 months",
      capital: "Moderate to high: sensor network, marketplace build, city-by-city rollout",
      skills: "Marketplace design, IoT noise sensing, local regulation/legal",
      risks: "Enforceability of quiet covenants, measurement disputes, and thin liquidity per neighbourhood",
    },
    competitive:
      "Noise ordinances, soundproofing and complaint systems — none creates a price signal or a tradable right to quiet.",
    commercial:
      "Niche premium pricing in dense districts; rollout is city-by-city, so scale is slow. Demo estimate only.",
    commercialPotential: 45,
    title: "Quiet hours: trade silence like a commodity",
    preview:
      "Buildings auction guaranteed quiet windows (no construction, no events) to neighbours who value silence for sleep, recording or meditation studios. Sealed bids hide how much quiet is worth to you.",
    sections: {
      situation: "Dense cities treat noise as free to produce and expensive to escape.",
      consequences: "Sleep loss, conflict between venues and residents, no price signal for quiet.",
      rootCause: "Silence has no market: those who value it cannot pay those who can provide it.",
      solution: "Time-boxed quiet covenants auctioned with sealed bids, verified by cheap noise sensors.",
      vision: "Cities where quiet is a tradable, schedulable resource instead of luck.",
    },
  },
];

export const demoById = (id: number) => DEMO_IDEAS.find((i) => i.id === id);
