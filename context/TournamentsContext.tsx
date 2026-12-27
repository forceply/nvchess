"use client";
import { createContext, useState, useEffect, useCallback } from "react";
import { splitPGN, updatePGN } from "../utils/parsePGN";
import { isBroadcastRoundLive } from "../utils/broadcastStatus";

const TournamentsContext = createContext(null);

export const TournamentsProvider = ({ children, initialTournaments = [] }) => {
  // variables for managing focus in lists
  const [gameIndex, setGameIndex] = useState(0);
  // selected team match (index into the grouped matches of the round);
  // null = none selected yet. Survives SPA navigation for Back focus restore.
  const [curMatch, setCurMatch] = useState<number | null>(null);

  // page Title management
  const [pageTitle, setPageTitle] = useState("");

  // isLoadingTour starts false when server provided data exists
  const [isLoadingTour, setIsLoadingTour] = useState(
    !initialTournaments || initialTournaments.length === 0
  );
  const [isLoadingRnd, setIsLoadingRnd] = useState(false);
  const [tournaments, setTournaments] = useState(initialTournaments);
  const [curTournament, setCurTournament] = useState("");
  const [rounds, setRounds] = useState([]);
  const [curRound, setCurRound] = useState("");
  const [gamesPGN, setGamesPGN] = useState([]);
  const [streaming, setStreaming] = useState(false);
  const [curGameUpdated, setCurGameUpdated] = useState(false);
  const [RENDER_DEBUG] = useState(false);

  useEffect(() => {
    // we need to turn it true for streaming
    setCurGameUpdated(true);
  }, [gameIndex]);

  const updateGamesPGN = useCallback((update: string) => {
    setGamesPGN((prev) => {
      const newPGN = updatePGN(prev, update);
      if (streaming) {
        setCurGameUpdated(!prev || prev[gameIndex] !== newPGN[gameIndex]);
      }
      return newPGN;
    });
  }, [gameIndex, streaming]);

  const fetchTournaments = useCallback(async (force = false) => {
    if (RENDER_DEBUG) console.log("fetching tournaments");

    try {
      const url = force ? "/api/broadcasts?scope=current&force=1" : "/api/broadcasts?scope=current";
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const tournamentsData = await response.json();

      if (Array.isArray(tournamentsData)) {
        if (RENDER_DEBUG)
          console.log("updating tournaments with downloaded data");
        setTournaments(tournamentsData);
        setIsLoadingTour(false);
        return true;
      }
      throw new Error("Invalid broadcast list from /api/broadcasts");
    } catch (error) {
      if (RENDER_DEBUG) console.log("failed to fetch /api/broadcasts, trying direct Lichess API fallback", error);
      try {
        const fallbackRes = await fetch("https://lichess.org/api/broadcast?nb=100");
        if (fallbackRes.ok) {
          const text = await fallbackRes.text();
          const items = text
            .trim()
            .split("\n")
            .filter(Boolean)
            .map((line: string) => JSON.parse(line));
          if (items.length) {
            setTournaments(items);
            return true;
          }
        }
      } catch (fallbackErr) {
        console.error("Direct Lichess fallback fetch failed:", fallbackErr);
      } finally {
        setIsLoadingTour(false);
      }
      return false;
    }
  }, [RENDER_DEBUG]);

  useEffect(() => {
    fetchTournaments();
  }, [fetchTournaments]);

  const getRoundTitle = useCallback((rawId: string) => {
    if (!rawId) return "";
    const id = decodeURIComponent(rawId);
    if (rounds && rounds.length > 0) {
      const foundRound = rounds.find((item: any) =>
        item.id === id || decodeURIComponent(item.id || "") === id
      );
      if (foundRound) return foundRound.name;
    }
    for (const tour of tournaments || []) {
      if (tour?.rounds) {
        const found = tour.rounds.find((item: any) =>
          item.id === id || decodeURIComponent(item.id || "") === id
        );
        if (found) return found.name;
      }
    }
    return "";
  }, [rounds, tournaments]);

  const getTournamentTitle = useCallback((rawId: string) => {
    if (!tournaments || tournaments.length === 0 || !rawId) {
      return "";
    }
    const id = decodeURIComponent(rawId);
    const foundTour = tournaments.find((item: any) =>
      item?.tour?.id === id || decodeURIComponent(item?.tour?.id || "") === id
    );
    return foundTour ? foundTour.tour.name : "";
  }, [tournaments]);

  const checkStreaming = useCallback((round_id: string, roundsOverride?: any[]) => {
    if (RENDER_DEBUG)
      console.log("checkStreaming is called on round ", round_id);
    const effectiveRounds = roundsOverride ?? rounds;
    if (!effectiveRounds || effectiveRounds.length === 0 || !round_id) {
      if (RENDER_DEBUG) console.log("rounds are not yet downloaded");
      return false;
    }

    const round_item = effectiveRounds.find((item: any) => item.id === round_id);
    return Boolean(round_item && isBroadcastRoundLive(round_item));
  }, [rounds, RENDER_DEBUG]);

  const selectTournament = useCallback(async (rawId: string) => {
    if (!rawId) return null;
    const id = decodeURIComponent(rawId);
    setCurTournament(id);

    let tour = (tournaments || []).find((item: any) =>
      item?.tour?.id === id || decodeURIComponent(item?.tour?.id || "") === id
    );

    // Hydrate full tournament data (with rounds) if missing
    if (!tour || !Array.isArray(tour.rounds) || tour.rounds.length === 0 ||
        (!id.startsWith("chesscom:") && tour.rounds.length === 1)) {
      setIsLoadingRnd(true);
      try {
        const res = await fetch(`/api/broadcasts/${encodeURIComponent(id)}`);
        if (res.ok) {
          const fullData = await res.json();
          if (fullData && Array.isArray(fullData.rounds)) {
            tour = fullData;
            setTournaments((prev: any) => {
              const existingIndex = (prev || []).findIndex((item: any) =>
                item?.tour?.id === id || decodeURIComponent(item?.tour?.id || "") === id
              );
              if (existingIndex >= 0) {
                const next = [...prev];
                next[existingIndex] = fullData;
                return next;
              } else {
                return [...(prev || []), fullData];
              }
            });
          }
        }
      } catch (err) {
        console.error("Failed to hydrate tournament payload:", err);
      } finally {
        setIsLoadingRnd(false);
      }
    }

    // Client-side Lichess fallback: survives Vercel/Neon quota outages
    // where /api/broadcasts/[id] returns 404/503.
    if ((!tour || !Array.isArray(tour.rounds) || tour.rounds.length === 0) && !id.startsWith("chesscom:")) {
      try {
        const fallbackRes = await fetch(
          "https://lichess.org/api/broadcast?nb=500"
        );
        if (fallbackRes.ok) {
          const text = await fallbackRes.text();
          const found = text
            .trim()
            .split("\n")
            .filter(Boolean)
            .map((line: string) => {
              try {
                return JSON.parse(line);
              } catch {
                return null;
              }
            })
            .find((item: any) => item?.tour?.id === id);
          if (found && Array.isArray(found.rounds)) {
            tour = found;
            setTournaments((prev: any) => {
              const existingIndex = (prev || []).findIndex(
                (item: any) => item?.tour?.id === id
              );
              if (existingIndex >= 0) {
                const next = [...prev];
                next[existingIndex] = found;
                return next;
              } else {
                return [...(prev || []), found];
              }
            });
          }
        }
      } catch (fallbackErr) {
        console.error("Direct Lichess tournament fallback failed:", fallbackErr);
      }
    }

    if (!tour || !Array.isArray(tour.rounds)) {
      setRounds([]);
      return null;
    }
    setRounds(
      [...tour.rounds].sort((x: any, y: any) => {
        if (x.slug && y.slug && !isNaN(Number(x.slug)) && !isNaN(Number(y.slug))) {
          return Number(x.slug) - Number(y.slug);
        }
        if (!x.startsAt) return 1;
        if (!y.startsAt) return -1;
        return x.startsAt - y.startsAt;
      })
    );
    return tour;
  }, [tournaments]);

  const fetchRoundGames = useCallback(async (rawId: string, rawTourId?: string) => {
    if (!rawId) return;
    const id = decodeURIComponent(rawId);
    const tour_id = rawTourId ? decodeURIComponent(rawTourId) : undefined;
    if (RENDER_DEBUG) console.log("fetchRoundGames is called for round", id);

    // Don't reload same round data twice if games are already loaded,
    // but still re-evaluate streaming (first load may have run with empty rounds
    // while Neon/Vercel was down).
    if (id === curRound && gamesPGN && gamesPGN.length > 0) {
      if (RENDER_DEBUG) console.log("same round with games -> no loading");
      if (!streaming) {
        const hasLiveCached = gamesPGN.some((g: string) =>
          /\[Result\s+"\*"\]/.test(g)
        );
        if (checkStreaming(id) || hasLiveCached) {
          if (RENDER_DEBUG) console.log("enabling streaming on cached round: ", id);
          setStreaming(true);
        }
      }
      return;
    }

    if (RENDER_DEBUG) console.log("updating isLoadingRnd to true");
    setIsLoadingRnd(true);

    let freshRounds: any[] | null = null;
    if (tour_id && (!rounds || rounds.length === 0)) {
      const freshTour = await selectTournament(tour_id);
      if (freshTour && Array.isArray(freshTour.rounds)) {
        freshRounds = freshTour.rounds;
      }
    }

    if (RENDER_DEBUG) console.log("updating curRound to ", id);
    setCurRound(id);

    try {
      const isChesscom = id.startsWith("chesscom:");
      const url = isChesscom
        ? `/api/broadcasts/round/${encodeURIComponent(id)}`
        : `https://lichess.org/api/broadcast/round/${id}.pgn`;
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Round fetch failed with status ${response.status}`);
      }
      const gamesData = await response.text();

      if (RENDER_DEBUG) console.log("updating gamesData to downloaded data");
      setGamesPGN(splitPGN(gamesData));

      // Streaming decision must not depend solely on Neon-backed rounds.
      // When DB/quota is down, rounds can be empty -> previously forced false.
      // Fallback: Lichess PGN with [Result "*"] means live games -> stream.
      const hasLiveGames = /\[Result\s+"\*"\]/.test(gamesData);
      const isOngoing = checkStreaming(id, freshRounds ?? undefined);

      const shouldStream = isOngoing || hasLiveGames;
      if (shouldStream) {
        if (RENDER_DEBUG) console.log("Round is streaming: ", id, { isOngoing, hasLiveGames });
        setStreaming(true);
      } else if (streaming) {
        if (RENDER_DEBUG) console.log("setting isStreaming to false for: ", id);
        setStreaming(false);
      }
    } catch (err) {
      console.error("Failed to fetch round games from Lichess:", err);
    } finally {
      if (RENDER_DEBUG) console.log("updating isLoadingRnd to false");
      setIsLoadingRnd(false);
    }
  }, [curRound, gamesPGN, rounds, selectTournament, checkStreaming, streaming, RENDER_DEBUG]);

  return (
    <TournamentsContext.Provider
      value={{
        tournaments,
        fetchTournaments,
        rounds,
        isLoadingTour,
        setIsLoadingTour,
        isLoadingRnd,
        setIsLoadingRnd,
        selectTournament,
        fetchRoundGames,
        gamesPGN,
        setGamesPGN,
        updateGamesPGN,
        curTournament,
        curRound,
        setCurRound,
        streaming,
        setStreaming,
        curGameUpdated,
        setCurGameUpdated,
        gameIndex,
        setGameIndex,
        curMatch,
        setCurMatch,
        pageTitle,
        setPageTitle,
        getTournamentTitle,
        getRoundTitle,
        RENDER_DEBUG,
      }}
    >
      {children}
    </TournamentsContext.Provider>
  );
};

export default TournamentsContext;
