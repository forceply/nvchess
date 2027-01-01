/** Stable, gentle loader with an accessible status but no routine visible copy. */
export default function Spinner({label="Loading",compact=false}:{label?:string;compact?:boolean}){
 return <div role="status" aria-live="polite" className="nv-loading" data-compact={compact}><span aria-hidden="true" className="nv-spinner-ring"/><span className="sr-only">{label}</span></div>;
}
