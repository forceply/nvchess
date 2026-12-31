"use client";
import Link from "next/link";
import {useContext,useState} from "react";
import {usePathname} from "next/navigation";
import TournamentsContext from "../context/TournamentsContext";
export default function Footer(){const path=usePathname();const {fetchTournaments}=useContext(TournamentsContext);const [busy,setBusy]=useState(false);const [status,setStatus]=useState('');const currentCatalogue=path==='/'||path==='/future';if(path.split('/').filter(Boolean).length===4&&path.startsWith('/live/'))return null;
 async function refresh(){setBusy(true);setStatus('');const ok=await fetchTournaments();setStatus(ok?'Catalogue checked.':'Catalogue temporarily unavailable.');setBusy(false)}
 return <footer className="nv-footer"><span>NVChess · Accessible chess broadcasts</span><div><Link prefetch={false} href="/about">About</Link><a href="https://github.com/forceply/nvchess" target="_blank" rel="noopener noreferrer">Source (GPL-3.0)</a><a href="https://forceply.com" target="_blank" rel="noopener noreferrer">ForcePly</a>{currentCatalogue&&<button type="button" disabled={busy} onClick={refresh}>{busy?'Checking…':'Refresh'}</button>}</div>{currentCatalogue&&status&&<p role="status">{status}</p>}</footer>}
