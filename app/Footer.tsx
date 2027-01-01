"use client";
import Link from "next/link";
import Image from "next/image";
import {useContext,useState} from "react";
import {usePathname} from "next/navigation";
import TournamentsContext from "../context/TournamentsContext";
export default function Footer(){const path=usePathname();const {fetchTournaments}=useContext(TournamentsContext);const [busy,setBusy]=useState(false);const [status,setStatus]=useState('');const currentCatalogue=path==='/'||path==='/future';if(path.split('/').filter(Boolean).length===4&&path.startsWith('/live/'))return null;
 async function refresh(){setBusy(true);setStatus('');const ok=await fetchTournaments();setStatus(ok?'Catalogue checked.':'Catalogue temporarily unavailable.');setBusy(false)}
 return <footer className="nv-footer"><div><Link prefetch={false} href="/about">About</Link><a className="nv-footer-brand" href="https://forceply.com" target="_blank" rel="noopener noreferrer" aria-label="ForcePly" title="ForcePly"><Image unoptimized src="/brand/forceply-light.webp" className="nv-footer-mark-light" alt="" width={36} height={36}/><Image unoptimized src="/brand/forceply-dark.webp" className="nv-footer-mark-dark" alt="" width={36} height={36}/><span className="nv-footer-brand-text" aria-hidden="true">ForcePly</span></a></div>{currentCatalogue&&<button type="button" disabled={busy} onClick={refresh}>{busy?'Checking…':'Refresh'}</button>}{currentCatalogue&&status&&<p role="status">{status}</p>}</footer>}
