/** Owner-approved original vector lockup, with matching neutral variants. */
export default function Logo({className="",variant="mark"}:{className?:string;variant?:"mark"|"header"|"footer"|"menu"}){
 return <span className={`nv-brand-graphic ${className}`} data-variant={variant} aria-hidden="true">
  <img src="/brand/nvchess-mark-light.svg" className="nv-brand-mark nv-brand-light" alt="" width={46} height={26}/>
  <img src="/brand/nvchess-mark-dark.svg" className="nv-brand-mark nv-brand-dark" alt="" width={46} height={26}/>
  {variant!=="mark"&&<><img src="/brand/nvchess-lockup-light.svg" className="nv-brand-lockup nv-brand-light" alt="" width={922} height={184}/><img src="/brand/nvchess-lockup-dark.svg" className="nv-brand-lockup nv-brand-dark" alt="" width={922} height={184}/></>}
 </span>;
}
