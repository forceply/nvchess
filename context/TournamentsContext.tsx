"use client";
import { createContext, useState, useEffect, useCallback, useRef } from "react";
import {usePathname} from "next/navigation";
import {stableRoundSnapshot} from '../lib/broadcast/game-navigation';
import type {RoundSnapshot} from "../lib/broadcast/round-contract";
import { mergeTournamentMetadata } from "../lib/broadcast/tournament-metadata";
import { isBroadcastRoundLive } from "../utils/broadcastStatus";
import {catalogueUiReceipt,canRefreshCatalogue,EMPTY_CATALOGUE_RECEIPT,type CatalogueUiReceipt} from "../lib/broadcast/catalogue-receipt";

const TournamentsContext = createContext(null);

export const TournamentsProvider = ({ children, initialTournaments = [] }) => {
  const pathname=usePathname();
  const currentCatalogueStarted=useRef(false);
  // variables for managing focus in lists
  const [gameIndex, setGameIndex] = useState(-1);
  // selected team match (index into the grouped matches of the round);
  // null = none selected yet. Survives SPA navigation for Back focus restore.
  const [curMatch, setCurMatch] = useState<number | null>(null);

  // page Title management
  const [pageTitle, setPageTitle] = useState("");
  const [resultDetailTitle,setResultDetailTitle]=useState<{tourId:string;view:string;key:string;title:string}|null>(null);

  // isLoadingTour starts false when server provided data exists
  const [isLoadingTour, setIsLoadingTour] = useState(
    !initialTournaments || initialTournaments.length === 0
  );
  const [isLoadingRnd, setIsLoadingRnd] = useState(false);
  const [tournaments, setTournaments] = useState(initialTournaments);
  const [curTournament, setCurTournament] = useState("");
  const [rounds, setRounds] = useState([]);
  const [curRound, updateCurRound] = useState("");
  const [gamesPGN, setGamesPGN] = useState([]);
  const [gameIds,setGameIds]=useState<string[]>([]);
  const [roundSnapshot,setRoundSnapshot]=useState<RoundSnapshot|null>(null);
  const [roundError,setRoundError]=useState<string|null>(null);
  const [catalogueError,setCatalogueError]=useState<string|null>(null);
  const [catalogueReceipt,setCatalogueReceipt]=useState<CatalogueUiReceipt>(EMPTY_CATALOGUE_RECEIPT);
  const catalogueReceiptRef=useRef<CatalogueUiReceipt>(EMPTY_CATALOGUE_RECEIPT),cataloguePending=useRef<Promise<boolean>|null>(null);
  const [catalogueBusy,setCatalogueBusy]=useState(false);
  const [chesscomCoverageByStatus,setChesscomCoverageByStatus]=useState<{live:string|null;upcoming:string|null;finished:string|null}|null>(null);
  const tournamentGeneration=useRef(0);
  const selectedTournamentId=useRef("");
  const generation=useRef(0), roundRequest=useRef<AbortController|null>(null), activeRound=useRef("");
  const [streaming, setStreaming] = useState(false);
  const [documentVisible,setDocumentVisible]=useState(true),roundPollingPaused=useRef(false);
  useEffect(()=>{const update=()=>setDocumentVisible(document.visibilityState!=="hidden");update();document.addEventListener("visibilitychange",update);return()=>document.removeEventListener("visibilitychange",update)},[]);
  const pathParts=pathname.split('/').filter(Boolean),focusedGamePath=pathParts[0]==='live'&&pathParts.length===4&&pathParts[3]!=='match'?decodeURIComponent(pathParts[3]):undefined,focusedRef=useRef<string|undefined>(undefined);focusedRef.current=focusedGamePath;const roundPath=pathParts[0]==='live'&&pathParts.length>=3&&decodeURIComponent(pathParts[2])===curRound;
  const [curGameUpdated, setCurGameUpdated] = useState(false);
  const [RENDER_DEBUG] = useState(false);

  useEffect(() => {
    // we need to turn it true for streaming
    setCurGameUpdated(true);
  }, [gameIndex]);

  const fetchTournaments = useCallback((force=false):Promise<boolean>=>{
    if(cataloguePending.current)return cataloguePending.current;
    if(force&&!canRefreshCatalogue(catalogueReceiptRef.current))return Promise.resolve(false);
    setCatalogueBusy(true);
    const run=async()=>{
      const prior=catalogueReceiptRef.current.observedAt;
      const attempt=async()=>{
        const url="/api/broadcasts?scope=current"+(force?"&refresh=1":"");
        const response=await fetch(url,{cache:"no-store"});
        if(!response.ok){const receipt={...catalogueUiReceipt(response.headers,catalogueReceiptRef.current),status:"unavailable" as const};catalogueReceiptRef.current=receipt;setCatalogueReceipt(receipt);throw Error(`HTTP ${response.status}`)}
        const tournamentsData=await response.json();if(!Array.isArray(tournamentsData))throw Error("Invalid broadcast list");
        const receipt=catalogueUiReceipt(response.headers,catalogueReceiptRef.current);catalogueReceiptRef.current=receipt;setCatalogueReceipt(receipt);
        setCatalogueError(response.headers.get("X-NVChess-Stale")==="true"?"Showing the last verified catalogue. Source unavailable.":null);
        setChesscomCoverageByStatus({live:response.headers.get("X-NVChess-Chesscom-Live-Coverage"),upcoming:response.headers.get("X-NVChess-Chesscom-Upcoming-Coverage"),finished:response.headers.get("X-NVChess-Chesscom-Finished-Coverage")});
        setTournaments((prev:any[])=>{const selected=(prev||[]).find(item=>item?.tour?.id===selectedTournamentId.current);const incoming=tournamentsData.map(item=>mergeTournamentMetadata(selected,item));return selected&&!incoming.some(item=>item?.tour?.id===selected.tour.id)?[...incoming,selected]:incoming});
        setIsLoadingTour(false);return receipt;
      };
      try{
        let receipt=await attempt();
        // Bounded reads of the same shared cache while its SWR refresh completes.
        if(force&&prior&&receipt.observedAt===prior&&receipt.refreshAfter&&canRefreshCatalogue(receipt)){
          for(const delay of [900,1800,3000]){await new Promise(resolve=>setTimeout(resolve,delay));receipt=await attempt();if(receipt.observedAt!==prior||!canRefreshCatalogue(receipt))break}
        }
        return receipt.status==="fresh";
      }catch{const receipt={...catalogueReceiptRef.current,status:"unavailable" as const};catalogueReceiptRef.current=receipt;setCatalogueReceipt(receipt);setCatalogueError("Broadcast catalogue unavailable. Try again later.");setIsLoadingTour(false);return false}
      finally{cataloguePending.current=null;setCatalogueBusy(false)}
    };
    const promise=run();cataloguePending.current=promise;return promise;
  },[]);

  useEffect(() => {
    const archivedDetail=pathname.startsWith("/live/")&&new URLSearchParams(window.location.search).get("from")==="archive";
    const needsCurrent=pathname==="/"||pathname==="/future"||(pathname.startsWith("/live/")&&!archivedDetail);
    // Archive, its deep links and non-catalogue pages have their own data.
    // Do not start the current provider catalogue just for their global shell.
    if(!needsCurrent){if(!currentCatalogueStarted.current)setIsLoadingTour(false);return;}
    if(!initialTournaments.length&&!currentCatalogueStarted.current){
      currentCatalogueStarted.current=true;setIsLoadingTour(true);void fetchTournaments();
    }
  }, [fetchTournaments,pathname]);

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

  const selectTournament = useCallback(async (rawId: string, options?:{archiveMetadataOnly?:boolean;archiveDetail?:boolean;directory?:boolean}) => {
    if (!rawId) return null;
    const id = decodeURIComponent(rawId);
    const selection=++tournamentGeneration.current;
    selectedTournamentId.current=id;
    setCurTournament(id);

    let tour = (tournaments || []).find((item: any) =>
      item?.tour?.id === id || decodeURIComponent(item?.tour?.id || "") === id
    );

    // Hydrate full tournament data (with rounds) if missing
    if (options?.archiveMetadataOnly ? !tour : (!tour || !Array.isArray(tour.rounds) || tour.rounds.length === 0 ||
        (!id.startsWith("chesscom:") && tour.rounds.length === 1))) {
      setIsLoadingRnd(true);
      try {
        const res = await fetch(`/api/broadcasts/${encodeURIComponent(id)}${options?.archiveMetadataOnly?"?catalogue=archive":options?.archiveDetail?"?catalogue=archive-detail":options?.directory||tour?.directory?.kind==="index"?"?catalogue=index":""}`);
        if (res.ok) {
          const fullData = await res.json();
          if (selection!==tournamentGeneration.current)return null;
          if (fullData && Array.isArray(fullData.rounds)) {
            tour = mergeTournamentMetadata(tour, fullData);
            setTournaments((prev: any) => {
              const existingIndex = (prev || []).findIndex((item: any) =>
                item?.tour?.id === id || decodeURIComponent(item?.tour?.id || "") === id
              );
              if (existingIndex >= 0) {
                const next = [...prev];
                next[existingIndex] = mergeTournamentMetadata(prev[existingIndex],fullData);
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
        if(selection===tournamentGeneration.current&&!activeRound.current)setIsLoadingRnd(false);
      }
    }

    if(selection!==tournamentGeneration.current)return null;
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

  const loadRound=useCallback(async(id:string,serial:number,signal:AbortSignal)=>{
    try{
      const focus=id.startsWith("chesscom:")&&/^game-[a-f0-9]{32}$/.test(focusedRef.current??"")?focusedRef.current:undefined;const response=await fetch(`/api/broadcasts/round-data/${encodeURIComponent(id)}${focus?"?focus="+encodeURIComponent(focus):""}`,{signal});if(!response.ok)throw Error('Round source unavailable');
      const next:RoundSnapshot=await response.json();if(next.roundId!==id||!Array.isArray(next.games)||new Set(next.games.map(g=>g.id)).size!==next.games.length)throw Error('Invalid round snapshot');
      if(signal.aborted||serial!==generation.current||activeRound.current!==id)return;
      setRoundSnapshot(prev=>stableRoundSnapshot(prev,next));
      setRoundError(next.stale?"Showing last verified games. Live source unavailable.":null);
    }catch(err){if(!signal.aborted&&serial===generation.current)setRoundError("Round source unavailable. Try again shortly.");}
    finally{if(!signal.aborted&&serial===generation.current)setIsLoadingRnd(false);}
  },[]);
  const fetchRoundGames=useCallback(async(rawId:string,rawTourId?:string)=>{
    if(!rawId)return;const id=decodeURIComponent(rawId);
    if(activeRound.current===id&&roundSnapshot?.roundId===id)return;
    roundRequest.current?.abort();roundPollingPaused.current=false;const ctl=new AbortController();roundRequest.current=ctl;const serial=++generation.current;activeRound.current=id;
    updateCurRound(id);setRoundSnapshot(null);setGamesPGN([]);setGameIds([]);setRoundError(null);setStreaming(false);setIsLoadingRnd(true);
    void loadRound(id,serial,ctl.signal);
    if(rawTourId)void selectTournament(rawTourId);
  },[roundSnapshot,loadRound,selectTournament]);
  useEffect(()=>{if(!curRound?.startsWith("chesscom:")||activeRound.current!==curRound||!focusedGamePath||!roundSnapshot||roundSnapshot.roundId!==curRound)return;const game=roundSnapshot.games.find(g=>g.id===focusedGamePath);if(!game||game.history==="verified-full")return;const ctl=new AbortController();void loadRound(curRound,generation.current,ctl.signal);return ()=>ctl.abort();},[curRound,focusedGamePath]);
  useEffect(()=>{
    if(!roundSnapshot||roundSnapshot.roundId!==activeRound.current)return;
    const pgn=roundSnapshot.games.map(g=>g.pgn),ids=roundSnapshot.games.map(g=>g.id);
    setGamesPGN(prev=>prev.length===pgn.length&&prev.every((v,i)=>v===pgn[i])?prev:pgn);
    setGameIds(prev=>prev.length===ids.length&&prev.every((v,i)=>v===ids[i])?prev:ids);setCurGameUpdated(true);
    setStreaming(roundSnapshot.games.some(g=>g.result==='*')||checkStreaming(roundSnapshot.roundId));
  },[roundSnapshot,checkStreaming]);
  useEffect(()=>{
    if(!curRound||!streaming||activeRound.current!==curRound)return;
    if(!roundPath||!documentVisible){roundPollingPaused.current=true;return;}const resume=roundPollingPaused.current;roundPollingPaused.current=false;const ctl=new AbortController();const serial=generation.current;
    let timer:ReturnType<typeof setTimeout>;const run=async()=>{await loadRound(curRound,serial,ctl.signal);if(!ctl.signal.aborted)timer=setTimeout(run,curRound.startsWith('chesscom:')?30000:10000);};
    if(resume)void run();else timer=setTimeout(run,curRound.startsWith('chesscom:')?30000:10000);
    return ()=>{ctl.abort();clearTimeout(timer);};
  },[curRound,streaming,loadRound,roundPath,documentVisible]);
  // Explicit navigation clears the request synchronously. An initial render's
  // stale curRound effect must never cancel a newly requested deep link.
  const setCurRound=useCallback((id:string)=>{
    if(id===activeRound.current)return;
    roundRequest.current?.abort();generation.current++;activeRound.current=id;
    updateCurRound(id);setStreaming(false);setRoundSnapshot(null);setGamesPGN([]);setGameIds([]);setRoundError(null);setIsLoadingRnd(false);
  },[]);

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
        gameIds, roundSnapshot, roundError, catalogueError, chesscomCoverageByStatus,catalogueReceipt,catalogueBusy,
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
        pageTitle,resultDetailTitle,setResultDetailTitle,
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
