// ============================================================
// Action library
// ============================================================
// Generates exactly 6 mutually exclusive ActionOptions per turn,
// drawn from a pool of templated actions. Each template is
// specialized by domain (economic/military/diplomatic/domestic/
// intelligence) so the player always has a balanced choice set.

import type { ActionOption, GameState, NationId } from "./types";

interface ActionTemplate {
  id: string;
  title: string;
  description: string;
  domain: ActionOption["domain"];
  baseSuccess: number;
  backfireRisk: number;
  cost: ActionOption["cost"];
  successDelta: ActionOption["successDelta"];
  failureDelta: ActionOption["failureDelta"];
  backfireDelta: ActionOption["backfireDelta"];
  advisorEstimateLabel: string;
}

// Pool of templated actions, parameterized by target nation where relevant.
// Each template is rendered into an ActionOption by passing the
// current GameState to fill in target nations and resource costs.
function economicTemplates(state: GameState): ActionTemplate[] {
  const player = state.nations[state.playerNation];
  return [
    {
      id: "raise_interest_rates",
      title: "افزایش نرخ بهره برای مهار تورم",
      description:
        "بانک مرکزی نرخ بهره را افزایش می‌دهد تا تورم مهار شود، اما ممکن است رشد اقتصادی را کاهش دهد.",
      domain: "economic",
      baseSuccess: 65,
      backfireRisk: 20,
      cost: { politicalCapital: 10, publicApproval: 5 },
      successDelta: {
        economy: { inflation: -8, gdpGrowth: -0.5, currencyStability: 8 },
      },
      failureDelta: {
        economy: { inflation: 2, gdpGrowth: -1.2 },
        politics: { publicApproval: -5 },
      },
      backfireDelta: {
        economy: { gdpGrowth: -1.5, unemployment: 2 },
        politics: { unrestIndex: 5 },
      },
      advisorEstimateLabel: "احتمال موفقیت: بالا",
    },
    {
      id: "subsidize_essentials",
      title: "پرداخت یارانه برای کالاهای اساسی",
      description:
        "دولت یارانه‌های essentials را افزایش می‌دهد تا فشار تورمی را از طبقات پایین بردارد. هزینه مالی قابل توجه است.",
      domain: "economic",
      baseSuccess: 70,
      backfireRisk: 15,
      cost: { treasury: Math.min(player.economy.fxReserves * 0.05, 8) },
      successDelta: {
        politics: { publicApproval: 8, unrestIndex: -6 },
        economy: { inflation: 3 },
      },
      failureDelta: {
        economy: { fxReserves: -5, inflation: 4 },
        politics: { publicApproval: -3 },
      },
      backfireDelta: {
        economy: { currencyStability: -8 },
      },
      advisorEstimateLabel: "احتمال موفقیت: متوسط رو به بالا",
    },
    {
      id: "devalue_currency",
      title: "کاهش ارزش پول ملی برای تحریک صادرات",
      description:
        "کاهش ارزی مصنوعی برای تشویق صادرات، اما با خطر تورم بیشتر و نارضایتی عمومی.",
      domain: "economic",
      baseSuccess: 55,
      backfireRisk: 35,
      cost: { politicalCapital: 8, publicApproval: 4 },
      successDelta: {
        economy: { tradeBalance: 15, currencyStability: -10, inflation: 6 },
      },
      failureDelta: {
        economy: { inflation: 12, currencyStability: -15 },
        politics: { publicApproval: -8 },
      },
      backfireDelta: {
        economy: { inflation: 15 },
        politics: { unrestIndex: 8 },
      },
      advisorEstimateLabel: "احتمال موفقیت: متوسط",
    },
  ];
}

function diplomaticTemplates(state: GameState): ActionTemplate[] {
  const targets = Object.keys(state.nations).filter(
    (n) => n !== state.playerNation,
  ) as NationId[];
  const out: ActionTemplate[] = [];

  for (const t of targets.slice(0, 2)) {
    const tName = state.nations[t].name;
    out.push({
      id: `improve_relations_${t}`,
      title: `بهبود روابط دیپلماتیک با ${tName}`,
      description: `آغاز گفتگوهای دیپلماتیک برای بهبود روابط با ${tName}.`,
      domain: "diplomatic",
      baseSuccess: 60,
      backfireRisk: 12,
      cost: { politicalCapital: 6 },
      successDelta: {
        relationsDelta: { [t]: 12 },
        politics: { publicApproval: 2 },
        globalTensionDelta: -3,
      },
      failureDelta: {
        relationsDelta: { [t]: -3 },
      },
      backfireDelta: {
        relationsDelta: { [t]: -5 },
        politics: { publicApproval: -3 },
      },
      advisorEstimateLabel: "احتمال موفقیت: متوسط",
    });
  }

  return out;
}

function militaryTemplates(state: GameState): ActionTemplate[] {
  const player = state.nations[state.playerNation];
  return [
    {
      id: "increase_defense_budget",
      title: "افزایش بودجه دفاعی",
      description:
        "تخصیص منابع بیشتر به نظامیان برای ارتقاء آمادگی رزمی. هزینه مالی سنگین.",
      domain: "military",
      baseSuccess: 75,
      backfireRisk: 18,
      cost: {
        treasury: Math.min(player.economy.fxReserves * 0.08, 12),
        politicalCapital: 5,
      },
      successDelta: {
        military: { defenseBudget: 3, powerScore: 4, readiness: 6 },
      },
      failureDelta: {
        economy: { gdpGrowth: -0.4 },
        politics: { publicApproval: -3 },
      },
      backfireDelta: {
        politics: { unrestIndex: 5 },
        globalTensionDelta: 4,
      },
      advisorEstimateLabel: "احتمال موفقیت: بالا",
    },
    {
      id: "raise_escalation",
      title: "افزایش سطح آماده‌باش نظامی",
      description:
        "ارتقاء سطح تشدید نظامی برای بازدارندگی. خطر واکنش متقابل از سوی رقبا.",
      domain: "military",
      baseSuccess: 60,
      backfireRisk: 40,
      cost: { readiness: 10, politicalCapital: 4 },
      successDelta: {
        military: { escalationLevel: 1, readiness: 4 },
        globalTensionDelta: 6,
      },
      failureDelta: {
        military: { readiness: -6 },
        globalTensionDelta: 4,
      },
      backfireDelta: {
        economy: { currencyStability: -10 },
        politics: { unrestIndex: 4 },
      },
      advisorEstimateLabel: "احتمال موفقیت: متوسط",
    },
  ];
}

function domesticTemplates(): ActionTemplate[] {
  return [
    {
      id: "anti_corruption_campaign",
      title: "اجرای کمپین ضد فساد",
      description:
        "آغاز بازرسی‌های گسترده ضد فساد در نهادهای دولتی. ممکن است با مقاومت درونی مواجه شود.",
      domain: "domestic",
      baseSuccess: 50,
      backfireRisk: 30,
      cost: { politicalCapital: 12 },
      successDelta: {
        politics: { corruptionIndex: -10, publicApproval: 8, regimeCohesion: 3 },
      },
      failureDelta: {
        politics: { regimeCohesion: -5 },
      },
      backfireDelta: {
        politics: { regimeCohesion: -8, unrestIndex: 4 },
      },
      advisorEstimateLabel: "احتمال موفقیت: متوسط",
    },
    {
      id: "media_crackdown",
      title: "افزایش کنترل رسانه‌ای",
      description:
        "سخت‌گیری بیشتر بر رسانه‌ها برای مهار نارضایتی. کوتاه‌مدت ثبات، بلندمدت خطر.",
      domain: "domestic",
      baseSuccess: 70,
      backfireRisk: 25,
      cost: { politicalCapital: 6, publicApproval: 4 },
      successDelta: {
        politics: { mediaControl: 8, unrestIndex: -3 },
      },
      failureDelta: {
        politics: { publicApproval: -6, unrestIndex: 4 },
      },
      backfireDelta: {
        politics: { publicApproval: -10, regimeCohesion: -4 },
      },
      advisorEstimateLabel: "احتمال موفقیت: بالا",
    },
    {
      id: "public_welfare_package",
      title: "بسته رفاه عمومی",
      description:
        "سرمایه‌گذاری در سلامت و آموزش برای افزایش رضایت عمومی. هزینه مالی قابل توجه.",
      domain: "domestic",
      baseSuccess: 80,
      backfireRisk: 8,
      cost: {
        treasury: 6,
        politicalCapital: 4,
      },
      successDelta: {
        politics: { publicApproval: 10, unrestIndex: -5, regimeCohesion: 3 },
      },
      failureDelta: {
        economy: { gdpGrowth: -0.3 },
      },
      backfireDelta: {
        economy: { inflation: 3 },
      },
      advisorEstimateLabel: "احتمال موفقیت: بسیار بالا",
    },
  ];
}

function intelligenceTemplates(state: GameState): ActionTemplate[] {
  const targets = Object.keys(state.nations).filter(
    (n) => n !== state.playerNation,
  ) as NationId[];
  const out: ActionTemplate[] = [];

  if (targets.length > 0) {
    const t = targets[0];
    const tName = state.nations[t].name;
    out.push({
      id: `cyber_op_${t}`,
      title: `عملیات سایبری علیه ${tName}`,
      description: `انجام عملیات سایبری برای جمع‌آوری اطلاعات یا اختلال در زیرساخت‌های ${tName}.`,
      domain: "intelligence",
      baseSuccess: 55,
      backfireRisk: 45,
      cost: { readiness: 4, politicalCapital: 3 },
      successDelta: {
        relationsDelta: { [t]: -8 },
        globalTensionDelta: 3,
        politics: { regimeCohesion: 2 },
      },
      failureDelta: {
        relationsDelta: { [t]: -4 },
        politics: { publicApproval: -2 },
      },
      backfireDelta: {
        relationsDelta: { [t]: -15 },
        globalTensionDelta: 8,
        economy: { sanctionIndex: 5 },
      },
      advisorEstimateLabel: "احتمال موفقیت: متوسط",
    });
  }

  out.push({
    id: "domestic_intel_sweep",
    title: "بازسازی شبکه اطلاعات داخلی",
    description:
      "ارتقاء شبکه اطلاعات داخلی برای بهبود کیفیت داده‌های مشاوران. سرمایه‌گذاری بلندمدت.",
    domain: "intelligence",
    baseSuccess: 75,
    backfireRisk: 10,
    cost: { treasury: 3, politicalCapital: 4 },
    successDelta: {
      politics: { mediaControl: 4, regimeCohesion: 3 },
    },
    failureDelta: {
      politics: { publicApproval: -2 },
    },
    backfireDelta: {
      politics: { unrestIndex: 3 },
    },
    advisorEstimateLabel: "احتمال موفقیت: بالا",
  });

  return out;
}

/**
 * Generates exactly 6 mutually-exclusive ActionOptions for the
 * current turn. We guarantee a mix of domains where possible:
 * at least one economic, one diplomatic, one military, one
 * domestic, one intelligence action, plus one extra drawn from
 * the remaining pool.
 */
export function generateActions(state: GameState): ActionOption[] {
  const pool: ActionTemplate[] = [
    ...economicTemplates(state),
    ...diplomaticTemplates(state),
    ...militaryTemplates(state),
    ...domesticTemplates(),
    ...intelligenceTemplates(state),
  ];

  // Ensure one of each domain in the result
  const domains: ActionOption["domain"][] = [
    "economic",
    "diplomatic",
    "military",
    "domestic",
    "intelligence",
  ];
  const selected: ActionTemplate[] = [];
  const used = new Set<string>();

  for (const d of domains) {
    const candidates = pool.filter(
      (p) => p.domain === d && !used.has(p.id),
    );
    if (candidates.length > 0) {
      const pick =
        candidates[Math.floor(Math.random() * candidates.length)];
      selected.push(pick);
      used.add(pick.id);
    }
  }
  // Fill up to 6 from remaining pool
  while (selected.length < 6) {
    const remaining = pool.filter((p) => !used.has(p.id));
    if (remaining.length === 0) break;
    const pick = remaining[Math.floor(Math.random() * remaining.length)];
    selected.push(pick);
    used.add(pick.id);
  }

  return selected.map((t) => ({ ...t }));
}
