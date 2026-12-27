"use client";

import Link from "next/link";
import { useContext, useEffect, useMemo, useState } from "react";
import TournamentsContext from "../context/TournamentsContext";
import { usePathname } from "next/navigation";

function Footer() {
  const pathname = usePathname();
  const { fetchTournaments } = useContext(TournamentsContext);
  const [refreshError, setRefreshError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const refreshIntervalMs = Number(
    process.env.NEXT_PUBLIC_BROADCAST_REFRESH_INTERVAL_MINUTES || "60"
  ) * 60_000;

  const hideFooter = useMemo(() => {
    const parts = pathname.split("/").filter(Boolean);
    if (parts[0] === "live" && parts.length === 4) return true;
    if (parts[0] === "analyze") return true;
    return false;
  }, [pathname]);

  const loadMeta = async () => {
    try {
      const res = await fetch("/api/broadcasts/meta");
      const data = await res.json();
      setLastUpdated(data.lastUpdated || null);
      setLastCheckedAt(data.lastCheckedAt || null);
      const freshnessSource = data.lastCheckedAt || data.lastUpdated;
      return freshnessSource ? new Date(freshnessSource).getTime() : 0;
    } catch {
      setLastUpdated(null);
      setLastCheckedAt(null);
      return 0;
    }
  };

  useEffect(() => {
    let active = true;
    const refreshIfStale = async () => {
      const lastChecked = await loadMeta();
      if (!active || !lastChecked || Date.now() - lastChecked < refreshIntervalMs) return;
      try {
        const res = await fetch("/api/broadcasts/refresh", { method: "POST" });
        const result = await res.json();
        if (active && result.ok) {
          if (result.status === "updated") await fetchTournaments();
          await loadMeta();
        }
      } catch (error) {
        console.warn("Could not check for broadcast updates:", error);
      }
    };
    refreshIfStale();
    return () => { active = false; };
  }, [fetchTournaments, refreshIntervalMs]);

  if (hideFooter) return null;

  const formatted = lastUpdated
    ? new Intl.DateTimeFormat(undefined, {
        year: "numeric",
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(lastUpdated))
    : null;

  const lastCheckedLabel = lastCheckedAt
    ? new Intl.DateTimeFormat(undefined, {
        year: "numeric",
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(lastCheckedAt))
    : null;

  const handleRefresh = async () => {
    setIsRefreshing(true);
    setRefreshError("");
    try {
      const res = await fetch("/api/broadcasts/refresh?force=1", { method: "POST" });
      const result = await res.json();
      if (!result.ok && result.skipped !== "locked") {
        await fetchTournaments(true);
        throw new Error("Broadcast refresh failed");
      }
      if (!await fetchTournaments()) throw new Error("Broadcast list reload failed");
      await loadMeta();
    } catch {
      setRefreshError("Tournament refresh failed. Please try again.");
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <footer className="footer p-6 bg-neutral text-neutral-content footer-center">
      <p>
        Copyright &copy; NV Chess 2026. <Link href="/about">About</Link>{" "}
        &middot;{" "}
        <a
          href="https://github.com/forceply/nvchess"
          className="underline"
          target="_blank"
          rel="noopener noreferrer"
        >
          Source Code (GPL-3.0)
        </a>{" "}
        &middot; Part of the ForcePly ecosystem
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {formatted && <p>Last updated: {formatted}</p>}
        {lastCheckedLabel && <p>Last checked: {lastCheckedLabel}</p>}
        <button
          className="btn btn-sm btn-outline"
          type="button"
          onClick={handleRefresh}
          disabled={isRefreshing}
          aria-label="Refresh tournaments"
        >
          {isRefreshing ? "Refreshing..." : "Refresh"}
        </button>
        {refreshError && <p role="alert">{refreshError}</p>}
      </div>
    </footer>
  );
}

export default Footer;
