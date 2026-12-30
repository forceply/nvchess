import type { StoredBroadcast } from "./broadcasts";

type BroadcastIdentity = Pick<StoredBroadcast, "tour" | "startsAt">;

/**
 * Standard tournament sections that must NEVER be merged together.
 * Even if they share the same event title and dates (e.g. Tata Steel Masters vs Challengers).
 */
export type TournamentSection =
  | "women"
  | "open"
  | "challengers"
  | "masters"
  | "blitz"
  | "rapid"
  | "junior"
  | "senior"
  | "default";

function matchSectionKeyword(text: string): TournamentSection {
  const lower = text.toLowerCase();
  if (/\b(women|womens|women's|fem|femenino|dames|frauen)\b/.test(lower)) {
    return "women";
  }
  if (/\b(challenger|challengers)\b/.test(lower)) {
    return "challengers";
  }
  if (/\b(master|masters)\b/.test(lower)) {
    return "masters";
  }
  if (/\b(blitz|lightning)\b/.test(lower)) {
    return "blitz";
  }
  if (/\b(rapid|rapide|schnellschach)\b/.test(lower)) {
    return "rapid";
  }
  if (/\b(junior|juniors|u\d+|u-\d+|youth|sub-\d+|under\d+)\b/.test(lower)) {
    return "junior";
  }
  if (/\b(senior|seniors|veteran|veterans|50\+|65\+)\b/.test(lower)) {
    return "senior";
  }
  if (/\bopen\b/.test(lower)) {
    return "open";
  }
  return "default";
}

/**
 * Extracts a normalized section category from a tournament name.
 */
export function extractSection(name: string): TournamentSection {
  // If there is an explicit section suffix after a dash or colon, test it first
  const suffixMatch = name.match(/[-–—:]\s*([^–—:-]+)$/);
  if (suffixMatch) {
    const section = matchSectionKeyword(suffixMatch[1]);
    if (section !== "default") {
      return section;
    }
  }

  return matchSectionKeyword(name);
}

/**
 * Extracts the 4-digit calendar year from the tournament name, or falls back to dateMs.
 */
export function extractYear(name: string, dateMs?: number | null): number | null {
  const match = name.match(/\b(20\d\d)\b/);
  if (match) {
    return parseInt(match[1], 10);
  }
  if (typeof dateMs === "number" && dateMs > 0) {
    return new Date(dateMs).getUTCFullYear();
  }
  return null;
}

/**
 * Strips ordinals, Roman numerals, years, and common tournament noise words.
 */
export function normalizeTitle(name: string): string {
  let s = name.toLowerCase();

  // Normalize common prefixes / abbreviations
  s = s.replace(/\bu\.?s\.?\b/g, "us");
  s = s.replace(/\bst\.?\s/g, "saint ");

  // Remove ordinals like 1st, 2nd, 3rd, 88th
  s = s.replace(/\b\d+(?:st|nd|rd|th)\b/gi, " ");

  // Remove Roman numerals (e.g. VII, X, IV)
  s = s.replace(/\b(?:i|ii|iii|iv|v|vi|vii|viii|ix|x|xi|xii|xiii|xiv|xv)\b/gi, " ");

  // Remove 4-digit years
  s = s.replace(/\b20\d\d\b/g, " ");

  // Remove common generic filler words
  const noiseWords = new Set([
    "the",
    "fide",
    "chess",
    "championships",
    "championship",
    "campeonato",
    "campeonatos",
    "torneo",
    "championnat",
    "meisterschaft",
    "tournament",
    "cup",
    "invitational",
    "memorial",
    "international",
    "annual",
    "grand",
    "tour",
    "open",
    "masters",
    "challengers",
    "classic",
    "festival",
    "match",
    "round",
    "blitz",
    "rapid",
    "edition"
  ]);

  const tokens = s
    .replace(/[^a-z0-9]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !noiseWords.has(w));

  return tokens.join(" ");
}

/**
 * Computes word-overlap similarity (Jaccard similarity of token sets).
 */
export function titleSimilarity(a: string, b: string): number {
  const normA = normalizeTitle(a);
  const normB = normalizeTitle(b);

  if (normA === normB && normA.length > 0) return 1.0;
  if (!normA || !normB) return 0.0;

  const tokensA = normA.split(" ").filter(Boolean);
  const tokensB = normB.split(" ").filter(Boolean);
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);

  let intersection = 0;
  for (let i = 0; i < tokensA.length; i++) {
    const token = tokensA[i];
    if (setB.has(token)) {
      intersection++;
    }
  }

  // If there are NO overlapping words at all, they cannot be duplicates!
  if (intersection === 0) return 0.0;

  const union = new Set(tokensA.concat(tokensB)).size;
  if (union === 0) return 0.0;

  const jaccard = intersection / union;

  // Subset bonus: if all tokens of the smaller title are contained in the larger title
  // (e.g. "tata steel" in "tata steel masters festival")
  const minTokens = Math.min(setA.size, setB.size);
  if (intersection === minTokens && minTokens >= 1) {
    // If it was just 1 single short word (like "us"), require at least 2 tokens or exact match
    if (minTokens === 1 && (tokensA[0]?.length <= 3 || tokensB[0]?.length <= 3)) {
      return jaccard;
    }
    return Math.max(jaccard, 0.75);
  }

  return jaccard;
}

/**
 * Checks if two tournaments overlap in date within a tolerance window (default 72 hours).
 */
export function areDatesClose(
  aStart?: number | null,
  bStart?: number | null,
  toleranceHours = 72
): boolean {
  if (aStart == null || bStart == null) {
    // If one platform didn't provide dates, don't reject on date alone
    return true;
  }
  const diffMs = Math.abs(aStart - bStart);
  const maxDiffMs = toleranceHours * 60 * 60 * 1000;
  return diffMs <= maxDiffMs;
}

/**
 * Checks if two tournaments are duplicates.
 */
export function areBroadcastsDuplicate(
  a: BroadcastIdentity,
  b: BroadcastIdentity
): boolean {
  const nameA = a.tour?.name || "";
  const nameB = b.tour?.name || "";

  if (!nameA || !nameB) return false;

  // 1. Section check: "Open" vs "Women" vs "Challengers" must NEVER match
  const sectionA = extractSection(nameA);
  const sectionB = extractSection(nameB);
  if (sectionA !== "default" && sectionB !== "default" && sectionA !== sectionB) {
    return false;
  }

  // 2. Year check: 2025 vs 2026 must NEVER match
  const yearA = extractYear(nameA, a.startsAt);
  const yearB = extractYear(nameB, b.startsAt);
  if (yearA !== null && yearB !== null && yearA !== yearB) {
    return false;
  }

  // 3. Date proximity check
  if (!areDatesClose(a.startsAt, b.startsAt)) {
    return false;
  }

  // 4. Title similarity check
  const sim = titleSimilarity(nameA, nameB);
  return sim >= 0.55;
}

/**
 * Merges and deduplicates broadcasts from Lichess and Chess.com.
 * Precedence Rule: Keeps Lichess broadcasts as primary, adding Chess.com broadcasts
 * only if they are not already present on Lichess.
 */
export function deduplicateBroadcasts(
  lichessList: StoredBroadcast[],
  chesscomList: StoredBroadcast[],
  otherLichessBroadcasts: BroadcastIdentity[] = []
): StoredBroadcast[] {
  // Actual identities are provider scoped. Fuzzy title/date similarity is
  // a discovery hint, never authorization to discard another source/section.
  const result:StoredBroadcast[]=[];const seen=new Set<string>();
  for(const event of [...lichessList,...chesscomList]){const id=event.tour?.id;if(!id||seen.has(id))continue;seen.add(id);result.push(event);}
  return result;
}
