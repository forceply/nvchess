import { NextResponse } from "next/server";
import { fetchChesscomRoundPgn } from "@/lib/chesscom";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string[] }> }
) {
  const { slug } = await params;
  if (!slug || slug.length === 0) {
    return new NextResponse("Round slug is required", { status: 400 });
  }

  const rawPath = slug.join("/");
  // Slug can be:
  // 1. "chesscom:2026-us-chess-championships-open:01"
  // 2. "chesscom/2026-us-chess-championships-open/01"
  // 3. "2026-us-chess-championships-open/01"
  // 4. "2026-us-chess-championships-open:01"
  let roomSlug = "";
  let roundSlug = "";

  const clean = decodeURIComponent(rawPath).replace(/\.pgn$/, "");

  if (clean.includes(":")) {
    const parts = clean.split(":").filter(Boolean);
    if (parts[0] === "chesscom") {
      roomSlug = parts[1];
      roundSlug = parts[2];
    } else {
      roomSlug = parts[0];
      roundSlug = parts[1];
    }
  } else if (clean.includes("/")) {
    const parts = clean.split("/").filter(Boolean);
    if (parts[0] === "chesscom") {
      roomSlug = parts[1];
      roundSlug = parts[2];
    } else {
      roomSlug = parts[0];
      roundSlug = parts[1];
    }
  }

  if (!roomSlug || !roundSlug) {
    return new NextResponse("Invalid round slug format", { status: 400 });
  }

  try {
    const pgn = await fetchChesscomRoundPgn(roomSlug, roundSlug);
    if (!pgn) {
      return new NextResponse("No games found for this round", { status: 404 });
    }

    const isOngoing = pgn.includes('[Result "*"]');
    return new NextResponse(pgn, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": isOngoing
          ? "no-cache, no-store, must-revalidate"
          : "public, s-maxage=60, stale-while-revalidate=300",
      },
    });
  } catch (err: any) {
    console.error(`Failed to fetch Chess.com round PGN for ${roomSlug}/${roundSlug}:`, err);
    return new NextResponse("Failed to fetch round PGN", { status: 500 });
  }
}
