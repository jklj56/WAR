// ============================================================
// LAYER 1: DATA SCHEMAS & GAME STATE
// ============================================================
// All core game state types. These are the source-of-truth
// structures that flow through every API endpoint and that the
// logic engine in `engine.ts` mutates.

export type NationId =
  | "iran"
  | "usa"
  | "china"
  | "russia"
  | "israel"
  | "saudi"
  | "turkey";

export type Difficulty = "easy" | "normal" | "hard";

/** A single entry in the diplomatic-relations matrix. 0 = hostile, 100 = allied. */
export interface RelationEntry {
  nation: NationId;
  score: number; // 0..100
}

/** Economic indicators for a nation. */
export interface Economy {
  gdp: number; // billions USD
  gdpGrowth: number; // annual %, can be negative
  inflation: number; // %, 0..100+
  unemployment: number; // %, 0..100
  fxReserves: number; // billions USD
  tradeBalance: number; // billions USD, can be negative
  sanctionIndex: number; // 0..100 (100 = maximum sanctions)
  currencyStability: number; // 0..100 (100 = stable)
}

/** Political / domestic indicators. */
export interface Politics {
  regimeCohesion: number; // 0..100
  publicApproval: number; // 0..100
  unrestIndex: number; // 0..100 (higher = more unrest)
  corruptionIndex: number; // 0..100
  mediaControl: number; // 0..100
}

/** Military indicators. */
export interface Military {
  defenseBudget: number; // billions USD
  powerScore: number; // composite 0..100
  readiness: number; // 0..100
  escalationLevel: number; // 0..5 (5 = total war footing)
  nuclearStatus: "none" | "latent" | "armed";
}

/** A nation-state at a single point in time. */
export interface NationState {
  id: NationId;
  name: string; // localized display name (Persian)
  nameEn: string;
  flag: string; // emoji
  isPlayer: boolean;
  economy: Economy;
  politics: Politics;
  military: Military;
  relations: RelationEntry[]; // length = N-1, excluding self
  traits: string[];
}

/** A complete snapshot of the world for one turn. */
export interface GameState {
  turn: number;
  phase: "player_input" | "processing" | "resolved";
  playerNation: NationId;
  difficulty: Difficulty;
  nations: Record<NationId, NationState>;
  globalTension: number; // 0..100, aggregated escalation
  history: TurnResult[]; // appended each turn
  gameOver?: { outcome: "win" | "lose"; reason: string } | null;
}

// ============================================================
// TurnEvent
// ============================================================

export type EventSeverity = "info" | "minor" | "major" | "critical";
export type EventCategory =
  | "economic"
  | "political"
  | "military"
  | "diplomatic"
  | "intelligence"
  | "media";

export interface TurnEvent {
  id: string;
  category: EventCategory;
  severity: EventSeverity;
  headline: string; // Persian
  body: string; // Persian, 1-3 sentences
  source: string; // Persian, e.g. "خبرگزاری داخلی"
  reliability: number; // 0..100 — applies the Intelligence Noise rule
  affectedNations: NationId[];
  turn: number;
}

// ============================================================
// ActionOption
// ============================================================

export type ActionDomain =
  | "economic"
  | "military"
  | "diplomatic"
  | "domestic"
  | "intelligence";

export interface ResourceCost {
  treasury?: number; // billions USD
  politicalCapital?: number; // 0..100 abstract resource
  readiness?: number; // 0..100
  publicApproval?: number; // 0..100
}

export interface ActionOutcomeDelta {
  economy?: Partial<Economy>;
  politics?: Partial<Politics>;
  military?: Partial<Military>;
  relationsDelta?: Partial<Record<NationId, number>>;
  globalTensionDelta?: number;
}

export interface ActionOption {
  id: string;
  title: string; // Persian
  description: string; // Persian
  domain: ActionDomain;
  targetNation?: NationId;
  cost: ResourceCost;
  baseSuccess: number; // 0..100
  backfireRisk: number; // 0..100
  successDelta: ActionOutcomeDelta;
  failureDelta: ActionOutcomeDelta;
  backfireDelta: ActionOutcomeDelta;
  advisorEstimateLabel: string; // Persian
}

// ============================================================
// TurnResult
// ============================================================

export interface StateChangeRecord {
  path: string; // e.g. "iran.economy.inflation"
  before: number;
  after: number;
  delta: number;
}

export interface TurnResult {
  turn: number;
  actionId: string;
  actionTitle: string;
  success: boolean;
  backfired: boolean;
  narrative: string; // Persian
  changes: StateChangeRecord[];
  aiActions: Array<{
    nation: NationId;
    summary: string; // Persian
  }>;
  events: TurnEvent[];
  intelligenceNoiseApplied: boolean;
}
