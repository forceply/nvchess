export type CatalogueStatus="unknown"|"fresh"|"cached"|"partial"|"stale"|"unavailable";
export interface CatalogueUiReceipt {observedAt:string|null;lastSuccessfulAt:string|null;refreshAfter:string|null;status:CatalogueStatus;lichessSource:"stored"|"direct-fallback"|"unknown";lichessObservedAt:string|null;chesscomObservedAt:string|null}
export const EMPTY_CATALOGUE_RECEIPT:CatalogueUiReceipt={observedAt:null,lastSuccessfulAt:null,refreshAfter:null,status:"unknown",lichessSource:"unknown",lichessObservedAt:null,chesscomObservedAt:null};
const verifiedTime=(value:string|null,now:number,maxFuture:number)=>{
 if(!value||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(value))return null;
 const epoch=Date.parse(value);return Number.isFinite(epoch)&&epoch>0&&epoch<=now+maxFuture?new Date(epoch).toISOString():null;
};
export function catalogueUiReceipt(headers:Pick<Headers,"get">,previous:CatalogueUiReceipt,now=Date.now()):CatalogueUiReceipt{
 const observed=verifiedTime(headers.get("X-NVChess-Observed-At"),now,5_000),success=verifiedTime(headers.get("X-NVChess-Last-Successful-At"),now,5_000),refresh=verifiedTime(headers.get("X-NVChess-Refresh-After"),now,120_000);
 const source=headers.get("X-NVChess-Lichess-Source"),lichessSource=source==="stored"||source==="direct-fallback"?source:previous.lichessSource;
 const lichessObservedAt=verifiedTime(headers.get("X-NVChess-Lichess-Observed-At"),now,5_000)??(source?null:previous.lichessObservedAt),chesscomObservedAt=verifiedTime(headers.get("X-NVChess-Chesscom-Observed-At"),now,5_000)??previous.chesscomObservedAt;
 const stale=headers.get("X-NVChess-Stale")==="true",cached=headers.get("X-NVChess-Revalidation-Pending")==="true",healthy=lichessSource==="stored"&&headers.get("X-NVChess-Chesscom-Live-Coverage")==="fresh"&&headers.get("X-NVChess-Chesscom-Upcoming-Coverage")==="fresh";
 const admitted=success&&observed&&success<=observed?success:null;
 return {observedAt:observed&&(!previous.observedAt||observed>=previous.observedAt)?observed:previous.observedAt,lastSuccessfulAt:admitted&&(!previous.lastSuccessfulAt||admitted>previous.lastSuccessfulAt)?admitted:previous.lastSuccessfulAt,refreshAfter:refresh??previous.refreshAfter,status:stale?"stale":healthy?cached?"cached":"fresh":"partial",lichessSource,lichessObservedAt,chesscomObservedAt};
}
export function canRefreshCatalogue(receipt:CatalogueUiReceipt,now=Date.now()){return !receipt.refreshAfter||Date.parse(receipt.refreshAfter)<=now}
