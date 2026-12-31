import type { BroadcastStatus } from "../../utils/broadcastStatus";

export type BrowseOrigin = "live" | "upcoming" | "archive";
export function originFromPath(path: string): BrowseOrigin | undefined {
  return path === "/" ? "live" : path === "/future" ? "upcoming" : path === "/archive" ? "archive" : undefined;
}
export function validOrigin(value: string | null | undefined): BrowseOrigin | undefined {
  return value === "live" || value === "upcoming" || value === "archive" ? value : undefined;
}
export function withBrowseOrigin(href: string, origin?: BrowseOrigin, match?: string | null): string {
  if (href === "#") return href;
  const query = new URLSearchParams();
  if (origin) query.set("from", origin);
  if (match && /^\d+$/.test(match)) query.set("match", match);
  return href + (query.size ? "?" + query.toString() : "");
}
export function broadcastParent(path: string, origin?: BrowseOrigin, status?: BroadcastStatus, match?: string | null): { href: string; label: string } | undefined {
  const parts = path.split("/").filter(Boolean);
  if (parts[0] !== "live" || parts.length < 2) return undefined;
  if (parts.length === 2) {
    const category = origin ?? (status === "finished" ? "archive" : status === "upcoming" ? "upcoming" : "live");
    return category === "archive" ? {href: "/archive", label: "Back to archive"}
      : category === "upcoming" ? {href: "/future", label: "Back to upcoming"}
      : {href: "/", label: "Back to broadcasts"};
  }
  const round = "/" + parts.slice(0,3).join("/");
  if (parts.length === 3) return {href: withBrowseOrigin("/" + parts.slice(0,2).join("/"), origin), label:"Back to tournament"};
  if (parts.length === 4 && match && /^\d+$/.test(match)) return {href:withBrowseOrigin(round+"/match/"+match,origin),label:"Back to match"};
  return {href:withBrowseOrigin(round,origin),label:"Back to round"};
}
