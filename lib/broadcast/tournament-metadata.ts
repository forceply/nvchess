import type { StoredBroadcast } from "../broadcasts";

type Tournament = Omit<StoredBroadcast, "rounds"> & { rounds?: StoredBroadcast["rounds"] };
type Provider = "Lichess" | "Chess.com";
type Fact = { label: string; value: string };
type SourceLink = { label: string; href: string };

const MAX_TEXT_LENGTH = 2000;
function plain(value: unknown): string | undefined {
  if (typeof value !== "string") return;
  const text = value.trim();
  if (!text || text.length > MAX_TEXT_LENGTH || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) return;
  return text;
}
function count(value: unknown): number | undefined {
  const n=typeof value==="string"&&/^[0-9]+$/.test(value)?Number(value):value;
  return typeof n==="number"&&Number.isSafeInteger(n)&&n>0?n:undefined;
}
function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
}
function https(value: unknown): URL | undefined {
  if (typeof value !== "string" || value.length > 2000 || /\s|[\u0000-\u001f\u007f]/.test(value)) return;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return;
    return url;
  } catch { return; }
}
/** No URL guessing, external image proxy, arbitrary hosts, or locally copied artwork. */
export function providerArtwork(provider: Provider, value: unknown): string | undefined {
  const url = https(value);
  if (!url || url.hash) return;
  if (provider === "Lichess" && ["image.lichess.org", "image.lichess1.org"].includes(url.hostname)) {
    if (url.pathname !== "/display" || url.searchParams.get("op") !== "thumbnail") return;
    const path = url.searchParams.get("path");
    if (!path || !/^[A-Za-z0-9_-]+\.(?:webp|png|jpe?g)$/i.test(path)) return;
    if ([...url.searchParams.keys()].some(k => !["fmt", "h", "op", "path", "w", "sig"].includes(k))) return;
    return url.href;
  }
  if (provider === "Chess.com" && url.hostname === "images.chesscomfiles.com" &&
      /^\/uploads\/v1\/event_index\/[A-Za-z0-9_.-]+\.(?:png|webp|jpe?g)$/i.test(url.pathname) &&
      !url.search) return url.href;
}
/** These are navigational links, never fetched by the NVChess server. Reject
 * insecure, placeholder, local and IP-address links; show only a single URL. */
export function tournamentExternalLink(value: unknown): string | undefined {
  const url = https(value);
  if (!url || !/^(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,63}$/.test(url.hostname) ||
      /(?:^|\.)(?:localhost|local|invalid|test|example|internal)$/.test(url.hostname) ||
      url.hostname === "dummy.url" || /^(?:example\.(?:com|net|org))$/.test(url.hostname)) return;
  return url.href;
}
function broadcastLink(provider: Provider, value: unknown) {
  const url = https(value);
  if (!url) return;
  return provider === "Lichess"
    ? url.hostname === "lichess.org" && url.pathname.startsWith("/broadcast/") ? url.href : undefined
    : ["chess.com", "www.chess.com"].includes(url.hostname) && url.pathname.startsWith("/events/") ? url.href : undefined;
}
function positiveDate(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 && value < 8640000000000000;
}
function schedule(item: Tournament, info: Record<string, unknown>) {
  // Lichess dates describe scheduled round dates, not actual event completion.
  // Never use an archive ordering timestamp as proof of an exact end date.
  const dates = Array.isArray(item.tour.dates) ? item.tour.dates.filter(positiveDate) : [];
  const roundStarts = (item.rounds ?? []).map(r => r.startsAt).filter(positiveDate);
  const first = dates[0] ?? (positiveDate(item.tour.startsAt) ? item.tour.startsAt : undefined)
    ?? (positiveDate(item.startsAt) ? item.startsAt : undefined) ?? (roundStarts.length ? Math.min(...roundStarts) : undefined);
  const last = dates.length > 1 ? dates[dates.length - 1]
    : item.tour.id.startsWith("chesscom:") && positiveDate(item.tour.endsAt) ? item.tour.endsAt
    : roundStarts.length > 1 ? Math.max(...roundStarts) : undefined;
  if (!first) return;
  let zone = "UTC";
  const supplied = plain(info.timeZone);
  if (supplied) {
    try { new Intl.DateTimeFormat("en", { timeZone: supplied }); zone = supplied; } catch {}
  }
  const fmt = new Intl.DateTimeFormat("en", { year: "numeric", month: "short", day: "numeric", timeZone: zone });
  const start = fmt.format(first);
  const end = last && last >= first ? fmt.format(last) : undefined;
  return { value: end && start !== end ? fmt.formatRange(first, last!) : start, zone };
}

export function tournamentPresentation(item: Tournament) {
  const provider: Provider = item.tour.id.startsWith("chesscom:") ? "Chess.com" : "Lichess";
  const info = asRecord(item.tour.info);
  const location = plain(info.location);
  const format = plain(info.format);
  const clock = asRecord(info.timeControl);
  const canonicalClock = provider === "Chess.com" && clock.state === "value" ? plain(asRecord(clock.value).compact) : undefined;
  const timeControl = canonicalClock ?? plain(info.tc) ?? ({standard:"Classical",rapid:"Rapid",blitz:"Blitz"} as Record<string,string>)[plain(info.fideTC ?? info.fideTc) ?? ""];
  const participants = count(info.playerCount);
  // The top-feed preview can contain only one round of a larger event.
  // Prefer an explicit source count; omit a potentially incomplete single preview.
  const rounds = count(info.roundCount) ?? (item.rounds&&item.rounds.length>1?item.rounds.length:undefined);
  // Suppress only a confirmed repetition, not a distinct/ambiguous provider count.
  const formatCounts = [...(format ?? "").matchAll(/\b(\d+)\s*[- ]?\s*rounds?\b/gi)];
  const displayRounds = rounds && formatCounts.length === 1 && Number(formatCounts[0][1]) === rounds
    ? undefined : rounds;
  const dates = schedule(item, info);
  const facts: Fact[] = [
    ...(location ? [{label:"Location", value:location}] : []),
    ...(dates ? [{label:dates.zone==="UTC"?"Scheduled dates (UTC)":"Scheduled dates",value:dates.value}] : []),
    ...(format ? [{label:"Format",value:format}] : []),
    ...(timeControl ? [{label:"Time control",value:timeControl}] : []),
    ...(participants ? [{label:"Players",value:String(participants)}] : []),
    ...(displayRounds ? [{label:count(info.roundCount)?"Rounds":"Published rounds", value:String(displayRounds)}] : []),
  ];
  const links: SourceLink[] = [];
  const seen = new Set<string>();
  for (const [label, href] of [
    ["Tournament website", tournamentExternalLink(info.website??info.officialWebsite)],
    ["Official standings", tournamentExternalLink(info.standings)],
    ["Regulations", tournamentExternalLink(info.regulations)],
    [`Broadcast on ${provider}`, broadcastLink(provider,item.tour.url)],
  ] as const) {
    if (href && !seen.has(href)) { links.push({label, href}); seen.add(href); }
  }
  return { provider, artwork: providerArtwork(provider,item.tour.image), location, format, timeControl,
    dates: dates?.value, dateZone: dates?.zone, facts, links, featuredPlayers:plain(info.players), rounds, displayRounds };
}

/** Chess.com catalogue images and room facts are explicitly supplied fields.
 * An optional parent is admitted only after the caller verifies membership. */
export function chesscomTournamentMetadata(data: unknown, verifiedParent?: unknown) {
  const room=asRecord(data),parent=asRecord(verifiedParent);
  const image = [room.mainV2ImageUrl, room.imageUrl, room.bannerImageUrl,
    parent.mainV2ImageUrl, parent.imageUrl, parent.bannerImageUrl]
    .map(x=>providerArtwork("Chess.com",x)).find(Boolean);
  const rawFormat = plain(room.eventType);
  const format = rawFormat ? ({
    swiss:"Swiss",knockout:"Knockout",round_robin:"Round robin",roundRobin:"Round robin",
    match:"Match",double_round_robin:"Double round robin"
  } as Record<string,string>)[rawFormat] : undefined;
  const info: Record<string,unknown> = {};
  const put=(key:string,value:unknown)=>{if(value!==undefined)info[key]=value;};
  put("format",format);
  put("tc",plain(room.timeControl)??plain(room.timeControls));
  const alternate=plain(room.timeControls);
  if(plain(room.timeControl)&&alternate&&alternate!==plain(room.timeControl))put("tcAlternate",alternate);
  put("location",plain(room.location));
  // Keep display-only website metadata separate from the results adapter's
  // established website/standings admission keys.
  put("officialWebsite",tournamentExternalLink(room.officialUrl));
  // Keep the result adapter's existing single-URL admission contract.
  put("standings",typeof room.chessResultsUrls==="string"&&/^https:\/\/[^\s,;]+$/.test(room.chessResultsUrls)?room.chessResultsUrls:undefined);
  put("playerCount",count(room.playerCount));
  put("roundCount",count(room.roundCount));
  return { ...(image ? {image} : {}), ...(Object.keys(info).length ? {info} : {}) };
}

/** Hydration replaces rounds/status but preserves previously observed optional
 * display facts that the detail endpoint omitted. Never merge across IDs. */
export function mergeTournamentMetadata<T extends Tournament>(previous: Tournament|undefined, next:T):T {
  if (!previous || previous.tour.id!==next.tour.id) return next;
  const info={...asRecord(previous.tour.info)};
  const nextInfo=asRecord(next.tour.info);
  if(plain(nextInfo.tc)){delete info.tcAlternate;delete info.timeControl;}
  for(const [key,value] of Object.entries(nextInfo)){
    if(value!==undefined && value!==null && value!=="")info[key]=value;
  }
  return {
    ...next,
    tour:{...next.tour,
      ...(next.tour.image || previous.tour.image ? {image:next.tour.image||previous.tour.image} : {}),
      ...(Object.keys(info).length?{info}:{})
    }
  };
}
