"use client";
import { useState } from "react";
import { FaChessKnight } from "react-icons/fa";

export default function TournamentArtwork({src, provider, large=false}:{
  src?:string; provider:"Lichess"|"Chess.com"; large?:boolean
}){
  const [failed,setFailed]=useState<string|undefined>();
  const [loaded,setLoaded]=useState<string|undefined>();
  const visible=Boolean(src&&failed!==src);
  return (
    <div className={large?"nv-tournament-art nv-tournament-art-large":"nv-tournament-art"} data-provider={provider} aria-hidden="true">
      <span className="nv-tournament-art-fallback"><FaChessKnight /></span>
      {visible&&<img
        className="nv-tournament-art-image"
        data-loaded={loaded===src}
        src={src}
        alt=""
        width={large?800:272}
        height={large?400:152}
        loading={large?"eager":"lazy"}
        decoding="async"
        referrerPolicy="no-referrer"
        crossOrigin="anonymous"
        onLoad={()=>setLoaded(src)}
        onError={()=>setFailed(src)}
      />}
    </div>
  );
}
