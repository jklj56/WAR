// GET /api/game/turn/current?sessionId=...
// Returns: { state, actions: ActionOption[] }
//
// The 6 action options are generated per-turn on the server side
// using a seeded RNG so that the same turn always yields the same
// set of choices (until the player submits one).

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { generateActions } from "@/lib/game/actions";
import type { GameState } from "@/lib/game/types";

export async function GET(req: NextRequest) {
  try {
    const sessionId = req.nextUrl.searchParams.get("sessionId");
    if (!sessionId) {
      return NextResponse.json(
        { error: "sessionId الزامی است" },
        { status: 400 },
      );
    }
    const session = await db.gameSession.findUnique({
      where: { id: sessionId },
    });
    if (!session) {
      return NextResponse.json(
        { error: "نشست یافت نشد" },
        { status: 404 },
      );
    }

    const state = JSON.parse(session.stateJson) as GameState;
    if (state.gameOver) {
      return NextResponse.json({
        state,
        actions: [],
        gameOver: state.gameOver,
      });
    }

    // Deterministic-ish: cache the current-turn actions inside the
    // state object so the player sees the same options if they
    // refresh. We store them on the session row.
    let actions = (state as GameState & { _cachedActions?: unknown })._cachedActions as
      | ReturnType<typeof generateActions>
      | undefined;
    if (!actions || actions.length === 0) {
      actions = generateActions(state);
      (state as GameState & { _cachedActions?: unknown })._cachedActions = actions;
      await db.gameSession.update({
        where: { id: sessionId },
        data: { stateJson: JSON.stringify(state) },
      });
    }

    return NextResponse.json({ state, actions });
  } catch (err) {
    console.error("[/api/game/turn/current] error:", err);
    return NextResponse.json(
      { error: "خطا در بازیابی نوبت فعلی" },
      { status: 500 },
    );
  }
}
