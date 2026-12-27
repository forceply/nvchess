import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const BOT_USER_AGENT_RE =
  /(bot|spider|crawler|crawl|slurp|fetcher|preview|python-requests|curl|wget|go-http-client|headless)/i;

function looksLikeBlockedBot(userAgent: string) {
  if (!userAgent) return false;
  return BOT_USER_AGENT_RE.test(userAgent);
}

export function proxy(request: NextRequest) {
  const userAgent = request.headers.get("user-agent") || "";

  if (looksLikeBlockedBot(userAgent)) {
    if (request.nextUrl.pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Bots are not allowed" }, { status: 403 });
    }

    return new NextResponse("Bots are not allowed", {
      status: 403,
      headers: {
        "content-type": "text/plain; charset=utf-8",
      },
    });
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/api/broadcasts",
    "/api/broadcasts/:path*",
    "/live/:path*",
  ],
};
