import {fixtureMode,fixtureArchive} from "@/lib/broadcast/synthetic-ci";
import { NextResponse } from "next/server";
import { getDirectBroadcastsByStatus } from "@/lib/directBroadcasts";
import { pool } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const rawPage = Number.parseInt(params.get("page") || "1", 10);
  const rawLimit = Number.parseInt(params.get("limit") || "20", 10);
  const page = Number.isFinite(rawPage) ? Math.max(1, rawPage) : 1;
  const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, rawLimit)) : 20;
  const term = (params.get("search") || "").trim().toLowerCase();
  const offset = (page - 1) * limit;
  const response = (items: unknown[], totalCount: number, source: string) =>
    NextResponse.json({
      items, page, limit, totalCount, totalPages: Math.max(1, Math.ceil(totalCount / limit)), source,
    }, { headers: { "Cache-Control": "no-store" } });

  if(fixtureMode()){const items=fixtureArchive.tour.name.toLowerCase().includes(term)?[fixtureArchive]:[];return response(items.slice(offset,offset+limit),items.length,"synthetic-fixture")}
  try {
    const where = `WHERE status = 'finished'
      AND ($1 = '' OR strpos(lower(concat_ws(' ', name, tour_slug,
        payload->>'group', tour_info->>'location', tour_info->>'players')), $1) > 0)`;
    const [count, pageResult] = await Promise.all([
      pool.query(`SELECT count(*) AS total FROM broadcasts ${where}`, [term]),
      pool.query(`SELECT id, name, tour_slug, tour_url, tour_tier, tour_image, starts_at,
        ends_at, default_round_id, payload->'tour' AS tour, payload->>'group' AS group
        FROM broadcasts ${where}
        ORDER BY ends_at DESC NULLS LAST, updated_at DESC, id LIMIT $2 OFFSET $3`,
        [term, limit, offset]),
    ]);
    const items = pageResult.rows.map((row) => ({
      status: "finished",
      tour: {
        id: row.id, name: row.name, slug: row.tour_slug, url: row.tour_url,
        tier: row.tour_tier, image: row.tour_image, ...row.tour,
        startsAt: row.starts_at?.getTime() ?? null,
        endsAt: row.ends_at?.getTime() ?? null,
      },
      defaultRoundId: row.default_round_id,
      group: row.group,
    }));
    return response(items, Number(count.rows[0].total), "neon");
  } catch (error) {
    console.warn("[/api/broadcasts/archive] Database lookup failed, using direct feeds:", error);
  }

  try {
    const direct = await getDirectBroadcastsByStatus("finished");
    const matching = direct.filter((item) => {
      if (!term) return true;
      return [
        item.tour.name, item.tour.slug,
        item.tour.info?.location, item.tour.info?.players,
      ].filter(Boolean).join(" ").toLowerCase().includes(term);
    }).sort((a, b) => (b.endsAt ?? 0) - (a.endsAt ?? 0));
    return response(matching.slice(offset, offset + limit), matching.length, "direct");
  } catch (error) {
    console.error("[/api/broadcasts/archive] Direct feeds failed:", error);
    return NextResponse.json({ error: "Upstream broadcasts unavailable" }, { status: 502 });
  }
}
