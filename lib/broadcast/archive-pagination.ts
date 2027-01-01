export const ARCHIVE_PAGE_SIZES=[20,50,100] as const;
export type ArchivePageSize=typeof ARCHIVE_PAGE_SIZES[number];
const whole=(value:string|null,fallback:number)=>{
 if(value===null||!/^\d+$/.test(value))return fallback;
 const n=Number(value);return Number.isSafeInteger(n)?n:fallback;
};
export function archiveApiPagination(params:Pick<URLSearchParams,"get">){
 const limit=Math.max(1,Math.min(100,whole(params.get("limit"),20)));
 const page=Math.max(1,Math.min(Math.floor(Number.MAX_SAFE_INTEGER/limit),whole(params.get("page"),1)));
 return {page,limit,offset:(page-1)*limit};
}
export function archiveViewQuery(params:Pick<URLSearchParams,"get">){
 const raw=archiveApiPagination(params);
 const limit=ARCHIVE_PAGE_SIZES.includes(raw.limit as ArchivePageSize)?raw.limit as ArchivePageSize:20;
 const page=Math.min(raw.page,Math.floor(Number.MAX_SAFE_INTEGER/limit));
 return {query:(params.get("search")??"").trim(),page,limit};
}
export function archiveHref(query:string,page:number,limit:ArchivePageSize){
 const p=new URLSearchParams();if(query.trim())p.set("search",query.trim());
 if(page>1)p.set("page",String(page));if(limit!==20)p.set("limit",String(limit));
 return "/archive"+(p.size?"?"+p.toString():"");
}
export type PageToken=number|`gap-${number}`;
export function archivePageTokens(current:number,total:number,compact=false):PageToken[]{
 if(!Number.isSafeInteger(total)||total<1)return [];
 if(compact&&total<=4)return Array.from({length:total},(_,i)=>i+1);
 const page=Math.max(1,Math.min(total,Number.isSafeInteger(current)?current:1));
 const numbers=[...new Set(compact?[1,page,total]:[1,page-1,page,page+1,total])].filter(n=>n>=1&&n<=total).sort((a,b)=>a-b);
 const tokens:PageToken[]=[];
 for(const n of numbers){
  const prev=tokens[tokens.length-1];
  if(typeof prev==="number"&&n-prev>1){if(n-prev===2&&!compact)tokens.push(prev+1);else tokens.push(`gap-${prev}`);}
  tokens.push(n);
 }
 return tokens;
}
