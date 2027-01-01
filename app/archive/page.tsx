"use client";
import EmptyState from "../../components/shared/EmptyState";

import {useEffect,useContext,useState,useRef,useCallback,Suspense} from "react";
import {useRouter,useSearchParams} from "next/navigation";
import BrowseSearch from "../../components/BrowseSearch";
import TournamentsList from "../../components/TournamentsList";
import ArchivePagination from "../../components/ArchivePagination";
import TournamentsContext from "../../context/TournamentsContext";
import Spinner from "../../components/shared/Spinner";
import {ARCHIVE_PAGE_SIZES,archiveHref,archiveViewQuery,type ArchivePageSize} from "../../lib/broadcast/archive-pagination";

interface ArchiveResponse {
  items:any[];page:number;limit:number;totalCount:number;totalPages:number;
  coverage?:{lichess:string;chesscom:string;chesscomScope:string};
}

function ArchivePageContent(){
 const {setCurRound,setPageTitle}=useContext(TournamentsContext);
 const params=useSearchParams(),router=useRouter();
 const {query:activeQuery,page,limit}=archiveViewQuery(params);
 const [searchTerm,setSearchTerm]=useState(activeQuery);
 const [data,setData]=useState<ArchiveResponse|null>(null);
 const resultRef=useRef<HTMLDivElement>(null),resultHeight=useRef(0);
 const [loading,setLoading]=useState(true),[error,setError]=useState(false);
 const requestGeneration=useRef(0),request=useRef<AbortController|null>(null);
 const [focusFirstIndex,setFocusFirstIndex]=useState<number|null>(null);
 const shouldFocusFirstResultRef=useRef(false),committedByInput=useRef<string|null>(null);

 useEffect(()=>{setPageTitle("Archive");setCurRound("");},[setCurRound,setPageTitle]);
 // Browser back/forward and direct URL restore the exact filter. A just
 // committed local query must not overwrite a newer draft typed meanwhile.
 useEffect(()=>{
  if(committedByInput.current===activeQuery){committedByInput.current=null;return}
  setSearchTerm(activeQuery);
 },[activeQuery]);

 const fetchArchive=useCallback(async(query:string,pageNum:number,focusFirst=false)=>{
  request.current?.abort();const ctrl=new AbortController();request.current=ctrl;
  const generation=++requestGeneration.current;setLoading(true);setError(false);
  try{
   const url=`/api/broadcasts/archive?search=${encodeURIComponent(query)}&page=${pageNum}&limit=${limit}`;
   const res=await fetch(url,{signal:ctrl.signal});if(!res.ok)throw Error("Archive unavailable");
   const json:ArchiveResponse=await res.json();
   if(ctrl.signal.aborted||generation!==requestGeneration.current)return;
   if(!Array.isArray(json.items)||json.page!==pageNum||json.limit!==limit||!Number.isSafeInteger(json.totalPages)||json.totalPages<1||!Number.isSafeInteger(json.totalCount)||json.totalCount<0)throw Error("Invalid archive response");
   if(pageNum>json.totalPages){
    // An old bookmark may exceed the new count. Fetch only the actual final
    // page via a canonical URL, not a misleading empty current page.
    router.replace(archiveHref(query,json.totalPages,limit),{scroll:false});return;
   }
   setData(json);
   setFocusFirstIndex(focusFirst&&json.items.length>0?Date.now():null);
  }catch{
   if(!ctrl.signal.aborted&&generation===requestGeneration.current){setError(true);setData(null)}
  }finally{if(!ctrl.signal.aborted&&generation===requestGeneration.current)setLoading(false)}
 },[limit,router]);
 useEffect(()=>{
  const focusFirst=shouldFocusFirstResultRef.current;shouldFocusFirstResultRef.current=false;
  void fetchArchive(activeQuery,page,focusFirst);
  return()=>request.current?.abort();
 },[activeQuery,page,fetchArchive]);
 const commitSearch=useCallback((query:string)=>{
  // Native same-route history replacement is synchronous and integrated
  // with Next useSearchParams. A clear cannot race a pending debounced
  // filter navigation or overwrite the current page size.
  const current=archiveViewQuery(new URLSearchParams(window.location.search));
  if(query===current.query)return;
  committedByInput.current=query;
  window.history.replaceState(null,"",archiveHref(query,1,current.limit));
 },[]);
 useEffect(()=>{
  const query=searchTerm.trim();if(query===activeQuery)return;
  const t=setTimeout(()=>commitSearch(query),350);return()=>clearTimeout(t);
 },[searchTerm,activeQuery,commitSearch]);
 const onSize=(size:ArchivePageSize)=>{if(size!==limit){shouldFocusFirstResultRef.current=false;const query=searchTerm.trim();if(query!==activeQuery)committedByInput.current=query;router.push(archiveHref(query,1,size),{scroll:false})}};
 useEffect(()=>{if(loading||!resultRef.current)return;const element=resultRef.current;const observer=new ResizeObserver(()=>{resultHeight.current=element.getBoundingClientRect().height});observer.observe(element);return()=>observer.disconnect()},[loading]);
 const items=(data?.items||[]).map((item,i)=>i===0&&focusFirstIndex!==null?{...item,focus:true}:item);

 return <div className="nv-event-hub">
  <BrowseSearch title="Archive" label="Search archived tournaments" value={searchTerm} onChange={setSearchTerm} onSubmit={()=>commitSearch(searchTerm.trim())} onClear={()=>commitSearch("")}/>
  <div className="nv-archive-toolbar">
   <div className="sr-only" role="status" aria-live="polite">{data?data.totalCount===0?"No tournaments found":`${data.totalCount} archived tournaments. Page ${data.page} of ${data.totalPages}.`:""}</div>
   <label className="nv-page-size"><span>Per page</span><select aria-label="Archived tournaments per page" value={limit} onChange={e=>onSize(Number(e.target.value) as ArchivePageSize)}>{ARCHIVE_PAGE_SIZES.map(n=><option key={n} value={n}>{n}</option>)}</select></label>
  </div>
  <div ref={resultRef} className="nv-archive-results" style={loading&&resultHeight.current?{minHeight:resultHeight.current}:undefined}>{loading?<Spinner label="Loading archive"/>:error?<EmptyState kind="error" label="Archive unavailable" action={<button onClick={()=>fetchArchive(activeQuery,page)}>Try again</button>}/>:<TournamentsList items={items} independent searchActive={Boolean(activeQuery)}/>}</div>
  {!loading&&!error&&data&&<ArchivePagination query={activeQuery} page={data.page} total={data.totalPages} limit={limit} onNavigate={()=>{shouldFocusFirstResultRef.current=true}}/>}
 </div>;
}
export default function ArchivePage(){return <Suspense fallback={<Spinner/>}><ArchivePageContent/></Suspense>}
