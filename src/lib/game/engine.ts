// ============================================================
// LAYER 2: GAME MECHANICS & CALCULATIONS (LOGIC ENGINE)
// ============================================================
// Deterministic, software-implementable formulas. The LLM is
// used only for narrative flavor text in `narrative.ts`, never
// for the numeric outcomes themselves.

import type {
  ActionOption,
  Difficulty,
  GameState,
  NationId,
  NationState,
  StateChangeRecord,
  TurnEvent,
  TurnResult,
} from "./types";
import {
  DIFFICULTY_PARAMS,
  NATION_IDS,
  NATION_NAMES_FA,
  createInitialNations,
} from "./nations";

// ============================================================
// Utilities
// ============================================================

const clamp = (v: number, lo = 0, hi = 100) =>
  Math.max(lo, Math.min(hi, v));

const clampUnbounded = (v: number, lo = 0) => Math.max(lo, v);

function rng(): () => number {
  // Simple seeded-LCG wrapper. We use Math.random for now since the
  // engine is single-session; can be swapped for a seeded RNG later.
  return Math.random;
}

function pick<T>(arr: T[], r: () => number): T {
  return arr[Math.floor(r() * arr.length)];
}

function chance(p: number, r: () => number): boolean {
  return r() < p / 100;
}

// ============================================================
// Game initialization
// ============================================================

export function initGameState(
  playerNation: NationId,
  difficulty: Difficulty,
): GameState {
  const nations = createInitialNations();
  nations[playerNation].isPlayer = true;

  return {
    turn: 1,
    phase: "player_input",
    playerNation,
    difficulty,
    nations,
    globalTension: computeGlobalTension(nations),
    history: [],
    gameOver: null,
  };
}

// ============================================================
// Power score & state-derived aggregates
// ============================================================

/** Composite national power used by the success formula. */
export function nationalPower(n: NationState): number {
  const econWeight =
    (n.economy.gdp / 27000) * 25 + (n.economy.currencyStability / 100) * 5;
  const milWeight = (n.military.powerScore / 100) * 35;
  const polWeight =
    (n.politics.regimeCohesion / 100) * 12 +
    (100 - n.politics.unrestIndex) / 100 * 8;
  const diploWeight =
    n.relations.reduce((s, r) => s + r.score, 0) / n.relations.length / 100 * 15;
  return clamp(econWeight + milWeight + polWeight + diploWeight, 0, 100);
}

export function computeGlobalTension(
  nations: Record<NationId, NationState>,
): number {
  // Aggregate of average escalation + average hostility between pairs
  let escalationSum = 0;
  let pairHostility = 0;
  let pairCount = 0;
  for (const id of NATION_IDS) {
    escalationSum += nations[id].military.escalationLevel;
    for (const rel of nations[id].relations) {
      pairHostility += 100 - rel.score;
      pairCount++;
    }
  }
  const escalationAvg = escalationSum / NATION_IDS.length; // 0..5
  const hostilityAvg = pairHostility / pairCount; // 0..100
  return clamp(escalationAvg * 12 + hostilityAvg * 0.4);
}

// ============================================================
// Action success / failure calculation
// ============================================================

/**
 * Success = clamp01( (PlayerPower + ResourceSpent - OpponentCounter - Entropy) / 100 )
 *
 * - PlayerPower: composite national power 0..100
 * - ResourceSpent: normalized commitment 0..40 (treasury / 5, capped)
 * - OpponentCounter: target's relevant defense (power, readiness, FX, etc.)
 * - Entropy: random noise scaled by difficulty
 */
export function computeSuccess(
  state: GameState,
  action: ActionOption,
): { success: boolean; roll: number; threshold: number } {
  const r = rng();
  const player = state.nations[state.playerNation];
  const params = DIFFICULTY_PARAMS[state.difficulty];

  const playerPower = nationalPower(player);

  // Resource commitment: more spending helps, with diminishing returns
  const treasurySpent = action.cost.treasury ?? 0;
  const readinessSpent = action.cost.readiness ?? 0;
  const polCapSpent = action.cost.politicalCapital ?? 0;
  const resourceCommitment = clamp(
    treasurySpent * 0.8 + readinessSpent * 0.3 + polCapSpent * 0.2,
    0,
    40,
  );

  // Opponent counter-capability
  let opponentCounter = 0;
  if (action.targetNation && action.targetNation !== state.playerNation) {
    const target = state.nations[action.targetNation];
    switch (action.domain) {
      case "military":
        opponentCounter =
          (target.military.powerScore + target.military.readiness) / 2;
        break;
      case "economic":
        opponentCounter =
          (target.economy.fxReserves / 50) * 10 + target.economy.currencyStability * 0.3;
        break;
      case "diplomatic":
        opponentCounter = nationalPower(target) * 0.7;
        break;
      case "intelligence":
        opponentCounter = target.politics.mediaControl * 0.5 + 20;
        break;
      case "domestic":
        opponentCounter = 30;
        break;
    }
  } else {
    // Domestic action: opponent counter is internal resistance
    opponentCounter = (100 - player.politics.regimeCohesion) * 0.4 + 20;
  }

  // Difficulty-modulated entropy
  const entropy = (r() - 0.5) * 2 * params.entropy;

  // Final score: baseSuccess (0..100) + playerPower contribution + resource - opponent - entropy
  const score =
    action.baseSuccess +
    playerPower * 0.25 +
    resourceCommitment -
    opponentCounter * 0.4 -
    entropy;

  const threshold = 50;
  const roll = r() * 100;
  const effectiveThreshold = clamp(100 - score + threshold, 5, 95);
  // Roll below threshold => success
  const success = roll < effectiveThreshold;
  return { success, roll: Math.round(roll), threshold: Math.round(effectiveThreshold) };
}

/**
 * Backfire check: even on success, the action may produce unintended
 * negative side-effects. Triggered when backfireRisk% passes a roll
 * that is amplified if global tension is high.
 */
export function computeBackfire(
  state: GameState,
  action: ActionOption,
): boolean {
  const r = rng();
  const tensionBoost = (state.globalTension / 100) * 15;
  const effectiveRisk = clamp(action.backfireRisk + tensionBoost, 0, 95);
  return chance(effectiveRisk, r);
}

// ============================================================
// State mutation helpers
// ============================================================

function applyDelta(
  nation: NationState,
  delta: ActionOption["successDelta"],
): StateChangeRecord[] {
  const changes: StateChangeRecord[] = [];
  const record = (
    path: string,
    before: number,
    after: number,
  ): StateChangeRecord => ({
    path: `${nation.id}.${path}`,
    before,
    after,
    delta: after - before,
  });

  if (delta.economy) {
    for (const k of Object.keys(delta.economy) as (keyof typeof delta.economy)[]) {
      const before = nation.economy[k] as number;
      const dv = delta.economy[k] as number;
      let after = before + dv;
      if (k === "gdp" || k === "fxReserves" || k === "tradeBalance" || k === "defenseBudget") {
        after = clampUnbounded(after);
      } else {
        after = clamp(after);
      }
      (nation.economy[k] as number) = after;
      changes.push(record(`economy.${k}`, before, after));
    }
  }
  if (delta.politics) {
    for (const k of Object.keys(delta.politics) as (keyof typeof delta.politics)[]) {
      const before = nation.politics[k] as number;
      const dv = delta.politics[k] as number;
      const after = clamp(before + dv);
      (nation.politics[k] as number) = after;
      changes.push(record(`politics.${k}`, before, after));
    }
  }
  if (delta.military) {
    for (const k of Object.keys(delta.military) as (keyof typeof delta.military)[]) {
      if (k === "nuclearStatus") continue;
      const before = nation.military[k] as number;
      const dv = delta.military[k] as number;
      const after =
        k === "escalationLevel"
          ? Math.max(0, Math.min(5, before + dv))
          : clamp(before + dv);
      (nation.military[k] as number) = after;
      changes.push(record(`military.${k}`, before, after));
    }
  }
  if (delta.relationsDelta) {
    for (const [targetId, dv] of Object.entries(delta.relationsDelta)) {
      const rel = nation.relations.find((r) => r.nation === (targetId as NationId));
      if (rel) {
        const before = rel.score;
        const after = clamp(before + (dv as number));
        rel.score = after;
        changes.push(record(`relations.${targetId}`, before, after));
      }
    }
  }
  return changes;
}

/** Mirror relations changes symmetrically to both nations. */
export function mirrorRelations(
  state: GameState,
  from: NationId,
  to: NationId,
  delta: number,
) {
  const a = state.nations[from].relations.find((r) => r.nation === to);
  const b = state.nations[to].relations.find((r) => r.nation === from);
  if (a) a.score = clamp(a.score + delta);
  if (b) b.score = clamp(b.score + delta);
}

// ============================================================
// Dynamic event generator (threshold-based)
// ============================================================

const EVENT_TEMPLATES: Array<{
  test: (n: NationState) => boolean;
  build: (n: NationState, turn: number) => TurnEvent;
}> = [
  {
    test: (n) => n.economy.inflation > 50,
    build: (n, turn) => ({
      id: `evt-${n.id}-infl-${turn}`,
      category: "economic",
      severity: "major",
      headline: `تورم در ${n.name} به ${Math.round(n.economy.inflation)}٪ رسید`,
      body: `افزایش شدید قیمت‌ها موجب کاهش قدرت خرید شهروندان و فشار بر دولت ${n.name} شده است. اعتراضات خرد اقتصادی در حال گسترش است.`,
      source: "گزارش بانک مرکزی",
      reliability: 90,
      affectedNations: [n.id],
      turn,
    }),
  },
  {
    test: (n) => n.politics.unrestIndex > 60,
    build: (n, turn) => ({
      id: `evt-${n.id}-unrest-${turn}`,
      category: "political",
      severity: "critical",
      headline: `اعتراضات گسترده در ${n.name}`,
      body: `شاخص نارضایتی عمومی از ${Math.round(n.politics.unrestIndex)} عبور کرد. نیروهای امنیتی در حال آماده‌باش هستند.`,
      source: "خبرگزاری داخلی",
      reliability: 75,
      affectedNations: [n.id],
      turn,
    }),
  },
  {
    test: (n) => n.economy.sanctionIndex > 70,
    build: (n, turn) => ({
      id: `evt-${n.id}-sanc-${turn}`,
      category: "economic",
      severity: "major",
      headline: `تشدید تحریم‌ها علی ${n.name}`,
      body: `شاخص تحریم به ${Math.round(n.economy.sanctionIndex)} رسیده و مبادلات ارزی مختل شده است.`,
      source: "گزارش بین‌المللی",
      reliability: 85,
      affectedNations: [n.id],
      turn,
    }),
  },
  {
    test: (n) => n.military.escalationLevel >= 4,
    build: (n, turn) => ({
      id: `evt-${n.id}-esc-${turn}`,
      category: "military",
      severity: "critical",
      headline: `${n.name} در سطح آماده‌باش نظامی بالا`,
      body: `سطح تشدید نظامی به ${n.military.escalationLevel} از ۵ رسیده است. خطر درگیری مستقیم قابل توجه است.`,
      source: "مرکز اطلاعات نظامی",
      reliability: 80,
      affectedNations: [n.id],
      turn,
    }),
  },
  {
    test: (n) => n.economy.fxReserves < 50,
    build: (n, turn) => ({
      id: `evt-${n.id}-fx-${turn}`,
      category: "economic",
      severity: "major",
      headline: `کاهش ذخایر ارزی ${n.name}`,
      body: `ذخایر ارزی به ${Math.round(n.economy.fxReserves)} میلیارد دلار رسیده است. خطر بحران ارزی وجود دارد.`,
      source: "صندوق بین‌المللی پول",
      reliability: 92,
      affectedNations: [n.id],
      turn,
    }),
  },
];

export function generateDynamicEvents(
  state: GameState,
): TurnEvent[] {
  const events: TurnEvent[] = [];
  for (const id of NATION_IDS) {
    const nation = state.nations[id];
    for (const tpl of EVENT_TEMPLATES) {
      if (tpl.test(nation)) {
        // Only fire with some probability so events don't spam every turn
        if (chance(45, Math.random)) {
          events.push(tpl.build(nation, state.turn));
        }
      }
    }
  }
  // Random media noise event (~30% chance per turn)
  if (chance(30, Math.random)) {
    const randomNation = state.nations[pick(NATION_IDS, Math.random)];
    events.push({
      id: `evt-media-${state.turn}-${randomNation.id}`,
      category: "media",
      severity: "info",
      headline: `اخبار متناقض درباره ${randomNation.name} در رسانه‌ها`,
      body: "رسانه‌های بین‌المللی گزارش‌های متضادی درباره تحولات داخلی منتشر کرده‌اند. میزان اعتبار این گزارش‌ها پایین ارزیابی می‌شود.",
      source: "رسانه‌های بین‌المللی",
      reliability: 35,
      affectedNations: [randomNation.id],
      turn: state.turn,
    });
  }
  return events;
}

// ============================================================
// Third-party AI logic (self-interest scoring)
// ============================================================

/**
 * Non-playable nations decide whether to cooperate based on a
 * self-interest score combining:
 *  - Relation with the requesting player (40%)
 *  - Economic benefit expectation (30%)
 *  - Geopolitical alignment (20%)
 *  - Domestic unrest penalty (10%)
 *
 * Returns true if AI accepts cooperation.
 */
export function aiAcceptsCooperation(
  state: GameState,
  aiNationId: NationId,
  requestingNationId: NationId,
  proposedBenefitToAi: number, // 0..100
): { accepts: boolean; selfInterest: number } {
  const ai = state.nations[aiNationId];
  const rel = ai.relations.find((r) => r.nation === requestingNationId);
  const relationScore = rel ? rel.score : 30;

  const economicGain = clamp(proposedBenefitToAi);
  const geopoliticalAlignment =
    ai.id === "china" || ai.id === "russia"
      ? requestingNationId === "usa" || requestingNationId === "israel"
        ? 20
        : 70
      : ai.id === "usa" || ai.id === "israel"
        ? requestingNationId === "china" || requestingNationId === "russia"
          ? 20
          : 70
        : 50;

  const unrestPenalty = (ai.politics.unrestIndex / 100) * 30;

  const selfInterest =
    relationScore * 0.4 +
    economicGain * 0.3 +
    geopoliticalAlignment * 0.2 -
    unrestPenalty;

  const accepts = selfInterest >= 45;
  return { accepts, selfInterest: clamp(selfInterest) };
}

/**
 * Decide what each non-player nation does on its turn. Returns
 * short Persian summaries for the turn log.
 */
export function runAiTurns(
  state: GameState,
): Array<{ nation: NationId; summary: string; relationsDelta: Partial<Record<NationId, number>> }> {
  const out: Array<{
    nation: NationId;
    summary: string;
    relationsDelta: Partial<Record<NationId, number>>;
  }> = [];
  const params = DIFFICULTY_PARAMS[state.difficulty];

  for (const id of NATION_IDS) {
    if (id === state.playerNation) continue;
    const ai = state.nations[id];
    const r = Math.random;

    // Decide a single AI "move": cooperative / neutral / hostile
    const playerRel = ai.relations.find((r) => r.nation === state.playerNation);
    const playerScore = playerRel ? playerRel.score : 30;
    const aggressionRoll = r() * params.aiAggression;

    if (playerScore < 30 && aggressionRoll > 0.5) {
      // Hostile move
      const delta = -Math.round(2 + r() * 5);
      out.push({
        nation: id,
        summary: `${ai.name} اقدام خصمانه‌ای علیه شما انجام داد و روابط دیپلماتیک کاهش یافت.`,
        relationsDelta: { [state.playerNation]: delta },
      });
    } else if (playerScore > 60 && r() > 0.5) {
      // Cooperative move
      const delta = Math.round(2 + r() * 4);
      out.push({
        nation: id,
        summary: `${ai.name} پیشنهاد همکاری دیپلماتیک به شما ارائه کرد.`,
        relationsDelta: { [state.playerNation]: delta },
      });
    } else {
      // Internal focus
      const drift = (r() - 0.5) * 4;
      out.push({
        nation: id,
        summary: `${ai.name} تمرکز خود را بر مسائل داخلی گذاشت.`,
        relationsDelta: { [state.playerNation]: Math.round(drift) },
      });
    }
  }
  return out;
}

// ============================================================
// Intelligence noise
// ============================================================

/**
 * Apply Intelligence Noise: with 20-30% probability, advisor
 * estimates shown to the player are deliberately distorted.
 * Returns true if noise was applied (the UI uses this to show a
 * "data reliability" warning). The actual numeric outcomes are
 * NOT affected — only the displayed advisor labels are.
 */
export function rollIntelligenceNoise(difficulty: Difficulty): boolean {
  const baseProb = difficulty === "hard" ? 30 : difficulty === "normal" ? 25 : 20;
  return chance(baseProb, Math.random);
}

// ============================================================
// End-of-turn decay & drift
// ============================================================

/** Apply slow background drift to all nations at end of turn. */
export function applyBackgroundDrift(state: GameState) {
  const params = DIFFICULTY_PARAMS[state.difficulty];
  for (const id of NATION_IDS) {
    const n = state.nations[id];
    // Inflation eats at currency stability
    n.economy.currencyStability = clamp(
      n.economy.currencyStability - (n.economy.inflation / 100) * 4,
    );
    // Sanctions depress growth and burn FX reserves
    if (n.economy.sanctionIndex > 50) {
      n.economy.fxReserves = clampUnbounded(
        n.economy.fxReserves - (n.economy.sanctionIndex / 100) * 2.5,
      );
      n.economy.gdpGrowth = n.economy.gdpGrowth - 0.3;
    }
    // Unrest drifts if approval is low
    if (n.politics.publicApproval < 40) {
      n.politics.unrestIndex = clamp(
        n.politics.unrestIndex + 2 * params.unrestDrift,
      );
    } else if (n.politics.publicApproval > 65) {
      n.politics.unrestIndex = clamp(n.politics.unrestIndex - 1.5);
    }
    // Slowly normalize escalation
    if (n.military.escalationLevel > 1) {
      n.military.escalationLevel = Math.max(
        1,
        n.military.escalationLevel - 0.1,
      );
    }
  }
  // Re-aggregate tension
  state.globalTension = computeGlobalTension(state.nations);
}

// ============================================================
// Win / lose conditions
// ============================================================

export function checkGameOver(state: GameState): GameState["gameOver"] {
  const player = state.nations[state.playerNation];
  if (player.politics.unrestIndex >= 90) {
    return {
      outcome: "lose",
      reason: `ناارامی‌های داخلی در ${player.name} از کنترل خارج شد و دولت سرنگون شد.`,
    };
  }
  if (player.economy.fxReserves <= 5 && player.economy.currencyStability < 10) {
    return {
      outcome: "lose",
      reason: `${player.name} با بحران ارزی مواجه شد و اقتصاد فروپاشید.`,
    };
  }
  if (player.politics.regimeCohesion < 15) {
    return {
      outcome: "lose",
      reason: `انسجام رژیم در ${player.name} فروپاشید.`,
    };
  }
  // Victory: survive 20 turns with high approval + power
  if (state.turn > 20) {
    if (
      player.politics.publicApproval > 55 &&
      nationalPower(player) > 55 &&
      state.globalTension < 60
    ) {
      return {
        outcome: "win",
        reason: `${player.name} با ثبات و قدرت، چالش‌های ۲۰ نوبت را پشت سر گذاشت.`,
      };
    }
  }
  return null;
}

// ============================================================
// Turn processing (main entry point)
// ============================================================

export function processTurn(
  prevState: GameState,
  action: ActionOption,
): { state: GameState; result: TurnResult } {
  // Deep clone to keep prevState immutable
  const state: GameState = JSON.parse(JSON.stringify(prevState));
  state.phase = "processing";

  const player = state.nations[state.playerNation];
  const intelligenceNoiseApplied = rollIntelligenceNoise(state.difficulty);

  // 1) Compute success / backfire
  const { success } = computeSuccess(state, action);
  const backfired = success ? computeBackfire(state, action) : false;

  // 2) Apply outcome deltas
  let changes: StateChangeRecord[] = [];
  const deltaToApply = !success
    ? action.failureDelta
    : backfired
      ? mergeDeltas(action.successDelta, action.backfireDelta)
      : action.successDelta;

  changes = applyDelta(player, deltaToApply);

  // Mirror relations changes
  if (deltaToApply.relationsDelta) {
    for (const [targetId, dv] of Object.entries(deltaToApply.relationsDelta)) {
      if (dv) {
        mirrorRelations(state, state.playerNation, targetId as NationId, dv);
      }
    }
  }

  // Apply global tension change
  const tensionBefore = state.globalTension;
  state.globalTension = clamp(
    state.globalTension + (deltaToApply.globalTensionDelta ?? 0),
  );
  changes.push({
    path: "globalTension",
    before: tensionBefore,
    after: state.globalTension,
    delta: state.globalTension - tensionBefore,
  });

  // 3) Run AI turns
  const aiMoves = runAiTurns(state);
  for (const move of aiMoves) {
    if (move.relationsDelta[state.playerNation]) {
      const dv = move.relationsDelta[state.playerNation]!;
      mirrorRelations(state, move.nation, state.playerNation, dv);
    }
  }

  // 4) Background drift
  applyBackgroundDrift(state);

  // 5) Generate dynamic events
  const events = generateDynamicEvents(state);

  // 6) Build narrative (deterministic, rule-based Persian text)
  const narrative = buildNarrative(
    player,
    action,
    success,
    backfired,
    state,
  );

  // 7) Build TurnResult
  const result: TurnResult = {
    turn: state.turn,
    actionId: action.id,
    actionTitle: action.title,
    success,
    backfired,
    narrative,
    changes,
    aiActions: aiMoves.map((m) => ({
      nation: m.nation,
      summary: m.summary,
    })),
    events,
    intelligenceNoiseApplied,
  };

  state.history.push(result);
  state.turn += 1;
  state.phase = "player_input";

  // 8) Win / lose check
  const over = checkGameOver(state);
  if (over) {
    state.gameOver = over;
  }

  return { state, result };
}

function mergeDeltas(
  a: ActionOption["successDelta"],
  b: ActionOption["backfireDelta"],
): ActionOption["successDelta"] {
  const mergeNums = (
    x: Record<string, number | undefined> | undefined,
    y: Record<string, number | undefined> | undefined,
  ) => {
    if (!x && !y) return undefined;
    const keys = new Set([...Object.keys(x ?? {}), ...Object.keys(y ?? {})]);
    const out: Record<string, number> = {};
    for (const k of keys) {
      out[k] = (x?.[k] ?? 0) + (y?.[k] ?? 0);
    }
    return out;
  };
  const relationsDelta = mergeNums(
    a.relationsDelta as Record<string, number | undefined> | undefined,
    b.relationsDelta as Record<string, number | undefined> | undefined,
  );
  return {
    economy: mergeNums(
      a.economy as Record<string, number | undefined> | undefined,
      b.economy as Record<string, number | undefined> | undefined,
    ),
    politics: mergeNums(
      a.politics as Record<string, number | undefined> | undefined,
      b.politics as Record<string, number | undefined> | undefined,
    ),
    military: mergeNums(
      a.military as Record<string, number | undefined> | undefined,
      b.military as Record<string, number | undefined> | undefined,
    ),
    relationsDelta: relationsDelta as Partial<Record<NationId, number>>,
    globalTensionDelta:
      (a.globalTensionDelta ?? 0) + (b.globalTensionDelta ?? 0),
  };
}

function buildNarrative(
  player: NationState,
  action: ActionOption,
  success: boolean,
  backfired: boolean,
  state: GameState,
): string {
  const status = !success
    ? "اقدام با شکست مواجه شد"
    : backfired
      ? "اقدام موفق بود اما پیامدهای ناخواسته‌ای در پی داشت"
      : "اقدام با موفقیت انجام شد";
  const target = action.targetNation
    ? `علیه ${state.nations[action.targetNation].name}`
    : "در داخل کشور";
  return `در نوبت ${state.turn}، ${player.name} «${action.title}» را ${target} اجرا کرد و ${status}.`;
}

export { NATION_NAMES_FA };
