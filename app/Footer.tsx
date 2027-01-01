"use client";
import Link from "next/link";
import Image from "next/image";
import {useContext,useEffect,useState} from "react";
import {usePathname} from "next/navigation";
import {FaSyncAlt,FaExclamationCircle} from "react-icons/fa";
import TournamentsContext from "../context/TournamentsContext";
import Logo from "../components/shared/Logo";
import {canRefreshCatalogue,type CatalogueUiReceipt} from "../lib/broadcast/catalogue-receipt";

function CatalogueStatus({receipt,busy,refresh}:{receipt:CatalogueUiReceipt;busy:boolean;refresh:()=>void}){
 const [now,setNow]=useState(Date.now);
 useEffect(()=>{setNow(Date.now());if(!receipt.refreshAfter)return;const delay=Date.parse(receipt.refreshAfter)-Date.now();if(delay>0){const timer=setTimeout(()=>setNow(Date.now()),delay+50);return()=>clearTimeout(timer)}},[receipt.refreshAfter]);
 const stampValue=receipt.lastSuccessfulAt??receipt.observedAt,stamp=stampValue?new Date(stampValue):null;
 const text=stamp?new Intl.DateTimeFormat(undefined,{hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(stamp):"—";
 const timeLabel=stamp?`${receipt.lastSuccessfulAt?"Last successful catalogue check":"Last catalogue observation (complete coverage not confirmed)"}: ${stamp.toLocaleString()}`:"Catalogue observation unavailable";
 const sourceLabel=[receipt.status==="cached"?"Cached catalogue, revalidation pending":null,receipt.lichessSource==="direct-fallback"?"Lichess direct fallback, stored catalogue unavailable":receipt.lichessObservedAt?`Lichess last verified import check: ${new Date(receipt.lichessObservedAt).toLocaleString()}`:receipt.lichessSource==="stored"?"Lichess stored catalogue, import check time unavailable":null,receipt.chesscomObservedAt?`Chess.com last observed: ${new Date(receipt.chesscomObservedAt).toLocaleString()}`:null].filter(Boolean).join(". ");
 const label=[timeLabel,sourceLabel].filter(Boolean).join(". ");
 const problem=receipt.status==="stale"?"Catalogue stale":receipt.status==="partial"?"Catalogue partially available":receipt.status==="unavailable"?"Catalogue unavailable":null;
 const cooldown=!canRefreshCatalogue(receipt,now),disabled=busy||cooldown;
 const refreshLabel=busy?"Refreshing broadcasts":cooldown?"Refresh available after the catalogue cooldown":"Refresh broadcasts";
 return <div className="nv-footer-catalogue" aria-busy={busy}>
  <time dateTime={stampValue??undefined} aria-label={label} title={label}>{text}</time>
  {problem&&<FaExclamationCircle className="nv-footer-problem" aria-label={problem} role="img" title={problem}/>}
  <button className="nv-footer-refresh" data-busy={busy} type="button" aria-label={refreshLabel} title={refreshLabel} disabled={disabled} onClick={refresh}><FaSyncAlt aria-hidden="true"/></button>
  <span className="sr-only" role="status" aria-live="polite">{problem??(busy?"Refreshing broadcasts":label)}</span>
 </div>;
}
export default function Footer(){
 const path=usePathname(),{fetchTournaments,catalogueReceipt,catalogueBusy}=useContext(TournamentsContext);
 const currentCatalogue=path==='/'||path==='/future';if(path.split('/').filter(Boolean).length===4&&path.startsWith('/live/'))return null;
 return <footer className="nv-footer">
  <div className="nv-footer-leading"><Link prefetch={false} href="/" className="nv-footer-nvchess" aria-label="NVChess home"><Logo variant="footer"/></Link><Link prefetch={false} href="/about">About</Link></div>
  {currentCatalogue&&<CatalogueStatus receipt={catalogueReceipt} busy={catalogueBusy} refresh={()=>{void fetchTournaments(true)}}/>}
  <a className="nv-footer-brand" href="https://forceply.com" target="_blank" rel="noopener noreferrer" aria-label="ForcePly" title="ForcePly"><Image unoptimized src="/brand/forceply-light.webp" className="nv-footer-mark-light" alt="" width={36} height={36}/><Image unoptimized src="/brand/forceply-dark.webp" className="nv-footer-mark-dark" alt="" width={36} height={36}/><span className="nv-footer-brand-text" aria-hidden="true">ForcePly</span></a>
 </footer>;
}
