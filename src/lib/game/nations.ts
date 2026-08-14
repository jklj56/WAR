// ============================================================
// Nation starting baselines
// Values are approximations of real-world 2024 figures used as
// game starting points — balanced for gameplay, not as exact
// forecasts. Sanction/economic figures are tuned to produce
// interesting strategy rather than to mirror any single source.
// ============================================================

import type { NationId, NationState } from "./types";

export const NATION_IDS: NationId[] = [
  "iran",
  "usa",
  "china",
  "russia",
  "israel",
  "saudi",
  "turkey",
];

export const NATION_NAMES_FA: Record<NationId, string> = {
  iran: "ایران",
  usa: "آمریکا",
  china: "چین",
  russia: "روسیه",
  israel: "اسرائیل",
  saudi: "عربستان",
  turkey: "ترکیه",
};

export const NATION_FLAGS: Record<NationId, string> = {
  iran: "🇮🇷",
  usa: "🇺🇸",
  china: "🇨🇳",
  russia: "🇷🇺",
  israel: "🇮🇱",
  saudi: "🇸🇦",
  turkey: "🇹🇷",
};

function buildRelations(map: Partial<Record<NationId, number>>): {
  nation: NationId;
  score: number;
}[] {
  return NATION_IDS.filter((n) => map[n] !== undefined).map((n) => ({
    nation: n,
    score: map[n] as number,
  }));
}

/** Returns the initial NationState for every nation (player flag is set later). */
export function createInitialNations(): Record<NationId, NationState> {
  const iran: NationState = {
    id: "iran",
    name: NATION_NAMES_FA.iran,
    nameEn: "Iran",
    flag: NATION_FLAGS.iran,
    isPlayer: false,
    economy: {
      gdp: 410,
      gdpGrowth: 3.2,
      inflation: 42,
      unemployment: 16,
      fxReserves: 90,
      tradeBalance: 12,
      sanctionIndex: 78,
      currencyStability: 28,
    },
    politics: {
      regimeCohesion: 72,
      publicApproval: 48,
      unrestIndex: 38,
      corruptionIndex: 68,
      mediaControl: 85,
    },
    military: {
      defenseBudget: 16,
      powerScore: 38,
      readiness: 70,
      escalationLevel: 2,
      nuclearStatus: "latent",
    },
    relations: buildRelations({
      usa: 10,
      china: 65,
      russia: 72,
      israel: 8,
      saudi: 35,
      turkey: 50,
    }),
    traits: ["under_sanctions", "regional_power", "energy_exporter"],
  };

  const usa: NationState = {
    id: "usa",
    name: NATION_NAMES_FA.usa,
    nameEn: "USA",
    flag: NATION_FLAGS.usa,
    isPlayer: false,
    economy: {
      gdp: 27360,
      gdpGrowth: 2.5,
      inflation: 3.1,
      unemployment: 4.0,
      fxReserves: 240,
      tradeBalance: -780,
      sanctionIndex: 5,
      currencyStability: 95,
    },
    politics: {
      regimeCohesion: 55,
      publicApproval: 42,
      unrestIndex: 35,
      corruptionIndex: 28,
      mediaControl: 35,
    },
    military: {
      defenseBudget: 860,
      powerScore: 95,
      readiness: 90,
      escalationLevel: 1,
      nuclearStatus: "armed",
    },
    relations: buildRelations({
      iran: 10,
      china: 30,
      russia: 15,
      israel: 88,
      saudi: 70,
      turkey: 65,
    }),
    traits: ["global_hegemon", "currency_issuer", "alliance_leader"],
  };

  const china: NationState = {
    id: "china",
    name: NATION_NAMES_FA.china,
    nameEn: "China",
    flag: NATION_FLAGS.china,
    isPlayer: false,
    economy: {
      gdp: 17700,
      gdpGrowth: 5.0,
      inflation: 0.6,
      unemployment: 5.2,
      fxReserves: 3230,
      tradeBalance: 820,
      sanctionIndex: 25,
      currencyStability: 80,
    },
    politics: {
      regimeCohesion: 92,
      publicApproval: 70,
      unrestIndex: 18,
      corruptionIndex: 42,
      mediaControl: 90,
    },
    military: {
      defenseBudget: 296,
      powerScore: 82,
      readiness: 80,
      escalationLevel: 1,
      nuclearStatus: "armed",
    },
    relations: buildRelations({
      iran: 65,
      usa: 30,
      russia: 78,
      israel: 55,
      saudi: 68,
      turkey: 58,
    }),
    traits: ["manufacturing_giant", "creditor_nation", "tech_rival"],
  };

  const russia: NationState = {
    id: "russia",
    name: NATION_NAMES_FA.russia,
    nameEn: "Russia",
    flag: NATION_FLAGS.russia,
    isPlayer: false,
    economy: {
      gdp: 2240,
      gdpGrowth: 1.2,
      inflation: 7.4,
      unemployment: 3.0,
      fxReserves: 410,
      tradeBalance: 120,
      sanctionIndex: 80,
      currencyStability: 45,
    },
    politics: {
      regimeCohesion: 85,
      publicApproval: 65,
      unrestIndex: 28,
      corruptionIndex: 70,
      mediaControl: 88,
    },
    military: {
      defenseBudget: 110,
      powerScore: 78,
      readiness: 88,
      escalationLevel: 3,
      nuclearStatus: "armed",
    },
    relations: buildRelations({
      iran: 72,
      usa: 15,
      china: 78,
      israel: 30,
      saudi: 55,
      turkey: 50,
    }),
    traits: ["under_sanctions", "energy_exporter", "nuclear_armed"],
  };

  const israel: NationState = {
    id: "israel",
    name: NATION_NAMES_FA.israel,
    nameEn: "Israel",
    flag: NATION_FLAGS.israel,
    isPlayer: false,
    economy: {
      gdp: 540,
      gdpGrowth: 1.0,
      inflation: 3.6,
      unemployment: 3.4,
      fxReserves: 210,
      tradeBalance: -15,
      sanctionIndex: 8,
      currencyStability: 88,
    },
    politics: {
      regimeCohesion: 58,
      publicApproval: 38,
      unrestIndex: 55,
      corruptionIndex: 35,
      mediaControl: 55,
    },
    military: {
      defenseBudget: 28,
      powerScore: 72,
      readiness: 95,
      escalationLevel: 3,
      nuclearStatus: "armed",
    },
    relations: buildRelations({
      iran: 8,
      usa: 88,
      china: 55,
      russia: 30,
      saudi: 45,
      turkey: 35,
    }),
    traits: ["tech_advanced", "high_readiness", "regional_rival"],
  };

  const saudi: NationState = {
    id: "saudi",
    name: NATION_NAMES_FA.saudi,
    nameEn: "Saudi Arabia",
    flag: NATION_FLAGS.saudi,
    isPlayer: false,
    economy: {
      gdp: 1100,
      gdpGrowth: 1.5,
      inflation: 1.9,
      unemployment: 4.9,
      fxReserves: 440,
      tradeBalance: 180,
      sanctionIndex: 3,
      currencyStability: 90,
    },
    politics: {
      regimeCohesion: 88,
      publicApproval: 62,
      unrestIndex: 12,
      corruptionIndex: 55,
      mediaControl: 80,
    },
    military: {
      defenseBudget: 75,
      powerScore: 58,
      readiness: 65,
      escalationLevel: 1,
      nuclearStatus: "none",
    },
    relations: buildRelations({
      iran: 35,
      usa: 70,
      china: 68,
      russia: 55,
      israel: 45,
      turkey: 55,
    }),
    traits: ["energy_exporter", "monarchy", "oil_price_sensitive"],
  };

  const turkey: NationState = {
    id: "turkey",
    name: NATION_NAMES_FA.turkey,
    nameEn: "Turkey",
    flag: NATION_FLAGS.turkey,
    isPlayer: false,
    economy: {
      gdp: 1040,
      gdpGrowth: 3.2,
      inflation: 58,
      unemployment: 9.2,
      fxReserves: 145,
      tradeBalance: -65,
      sanctionIndex: 15,
      currencyStability: 35,
    },
    politics: {
      regimeCohesion: 70,
      publicApproval: 48,
      unrestIndex: 40,
      corruptionIndex: 50,
      mediaControl: 72,
    },
    military: {
      defenseBudget: 18,
      powerScore: 60,
      readiness: 78,
      escalationLevel: 1,
      nuclearStatus: "none",
    },
    relations: buildRelations({
      iran: 50,
      usa: 65,
      china: 58,
      russia: 50,
      israel: 35,
      saudi: 55,
    }),
    traits: ["nato_member", "inflation_crisis", "regional_power"],
  };

  return { iran, usa, china, russia, israel, saudi, turkey };
}

/** Difficulty multipliers applied to the engine on game init. */
export const DIFFICULTY_PARAMS = {
  easy: { entropy: 8, aiAggression: 0.6, unrestDrift: 0.4 },
  normal: { entropy: 15, aiAggression: 1.0, unrestDrift: 1.0 },
  hard: { entropy: 22, aiAggression: 1.4, unrestDrift: 1.5 },
} as const;
