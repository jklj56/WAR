// POST /api/game/turn/process
// Body: { sessionId, actionId }
// Returns: { state, result, nextActions }
//
// Looks up the cached ActionOption by id from the stored state,
// runs the engine, persists the new state, and returns a fresh
// batch of 6 action options for the next turn.

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { generateActions } from "@/lib/game/actions";
import { processTurn } from "@/lib/game/engine";
import type { ActionOption, GameState } from "@/lib/game/types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { sessionId, actionId } = body as {
      sessionId: string;
      actionId: string;
    };

    if (!sessionId || !actionId) {
      return NextResponse.json(
        { error: "sessionId و actionId الزامی هستند" },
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

    const state = JSON.parse(session.stateJson) as GameState &
      { _cachedActions?: ActionOption[] };

    if (state.gameOver) {
      return NextResponse.json({
        state,
        result: null,
        nextActions: [],
        gameOver: state.gameOver,
      });
    }

    const action = (state._cachedActions ?? []).find(
      (a) => a.id === actionId,
    );
    if (!action) {
      return NextResponse.json(
        { error: "اقدام انتخابی یافت نشد" },
        { status: 400 },
      );
    }

    // Run the engine
    const { state: newState, result } = processTurn(state, action);

    // Clear cached actions and generate fresh ones for next turn
    const nextActions = newState.gameOver ? [] : generateActions(newState);
    (newState as GameState & { _cachedActions?: ActionOption[] })._cachedActions =
      nextActions;

    // Persist
    await db.gameSession.update({
      where: { id: sessionId },
      data: {
        turnNumber: newState.turn,
        stateJson: JSON.stringify(newState),
        status: newState.gameOver
          ? newState.gameOver.outcome === "win"
            ? "won"
            : "lost"
          : "active",
      },
    });

    return NextResponse.json({
      state: newState,
      result,
      nextActions,
      gameOver: newState.gameOver,
    });
  } catch (err) {
    console.error("[/api/game/turn/process] error:", err);
    return NextResponse.json(
      { error: "خطا در پردازش نوبت" },
      { status: 500 },
    );
  }
}
