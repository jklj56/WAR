// POST /api/game/init
// Body: { playerNation: NationId, difficulty: Difficulty }
// Returns: { sessionId, state }

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { initGameState } from "@/lib/game/engine";
import type { Difficulty, NationId } from "@/lib/game/types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { playerNation, difficulty } = body as {
      playerNation: NationId;
      difficulty: Difficulty;
    };

    if (
      !playerNation ||
      !["iran", "usa", "china", "russia", "israel", "saudi", "turkey"].includes(
        playerNation,
      )
    ) {
      return NextResponse.json(
        { error: "ملیت بازیکن نامعتبر است" },
        { status: 400 },
      );
    }
    if (!difficulty || !["easy", "normal", "hard"].includes(difficulty)) {
      return NextResponse.json(
        { error: "سطح دشواری نامعتبر است" },
        { status: 400 },
      );
    }

    const state = initGameState(playerNation, difficulty);

    const session = await db.gameSession.create({
      data: {
        playerNation,
        difficulty,
        turnNumber: state.turn,
        stateJson: JSON.stringify(state),
        status: "active",
      },
    });

    return NextResponse.json({
      sessionId: session.id,
      state,
    });
  } catch (err) {
    console.error("[/api/game/init] error:", err);
    return NextResponse.json(
      { error: "خطا در ایجاد نشست بازی" },
      { status: 500 },
    );
  }
}
