"use client";
import Link from "next/link";
import {FaChevronLeft,FaChevronRight} from "react-icons/fa";
import {archiveHref,archivePageTokens,type ArchivePageSize} from "../lib/broadcast/archive-pagination";
export default function ArchivePagination({query,page,total,limit,onNavigate}:{query:string;page:number;total:number;limit:ArchivePageSize;onNavigate:()=>void}){
 if(total<=1)return null;
 const link=(n:number,label:string,child:React.ReactNode)=> <Link prefetch={false} scroll={false} href={archiveHref(query,n,limit)} aria-label={label} onClick={e=>{if(e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey)onNavigate()}}>{child}</Link>;
 const buttons=(compact:boolean)=>archivePageTokens(page,total,compact).map(token=><li key={token}>{typeof token==="string"?<span className="nv-pagination-gap" aria-hidden="true">…</span>:token===page?<span className="nv-pagination-current" aria-current="page" aria-label={`Page ${token}, current page`}>{token}</span>:link(token,`Page ${token}`,token)}</li>);
 return <nav className="nv-archive-pagination" aria-label="Archive pagination">
  {page<=1?<span className="nv-page-boundary" role="link" aria-disabled="true" aria-label="Previous page unavailable"><FaChevronLeft aria-hidden="true"/></span>:link(page-1,"Go to previous page",<FaChevronLeft aria-hidden="true"/>)}
  <ul className="nv-pagination-numbers nv-pagination-wide">{buttons(false)}</ul>
  <ul className="nv-pagination-numbers nv-pagination-compact">{buttons(true)}</ul>
  {page>=total?<span className="nv-page-boundary" role="link" aria-disabled="true" aria-label="Next page unavailable"><FaChevronRight aria-hidden="true"/></span>:link(page+1,"Go to next page",<FaChevronRight aria-hidden="true"/>)}
 </nav>;
}
