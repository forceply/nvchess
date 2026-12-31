import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

// WCAG relative luminance and 100% severity linear-RGB CVD matrices from
// Machado, Oliveira & Fernandes (2009), https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html
// Simulations are an engineering check, not clinical or physical AT evidence.
const matrices = {
  normal:[[1,0,0],[0,1,0],[0,0,1]],
  protanopia:[[.152286,1.052583,-.204868],[.114503,.786281,.099216],[-.003882,-.048116,1.051998]],
  deuteranopia:[[.367322,.860646,-.227968],[.280085,.672501,.047413],[-.011820,.042940,.968881]],
  tritanopia:[[1.255528,-.076749,-.178779],[-.078411,.930809,.147602],[.004733,.691367,.303900]],
  monochrome:Array.from({length:3},()=>[.2126,.7152,.0722]),
};
const luminanceWeights=[.2126,.7152,.0722];
const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0);
function luminance(hex,matrix){
  assert.match(hex,/^(?:[0-9a-f]{3}|[0-9a-f]{6})$/i);
  if(hex.length===3)hex=[...hex].map(x=>x+x).join("");
  const linear=hex.match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return dot(luminanceWeights,matrix.map(row=>Math.max(0,Math.min(1,dot(row,linear)))));
}
function contrast(a,b,matrix){
  const values=[luminance(a,matrix),luminance(b,matrix)].sort((a,b)=>a-b);
  return (values[1]+.05)/(values[0]+.05);
}
const css=await readFile(new URL("../../app/globals.css",import.meta.url),"utf8");
const palettes=[
  ["light",/:root\{([^}]*)\}/s],
  ["dark",/:root\[data-theme=black\]\{([^}]*)\}/],
  ["high-light",/:root\[data-contrast=high\]\{([^}]*)\}/],
  ["high-dark",/:root\[data-theme=black\]\[data-contrast=high\]\{([^}]*)\}/],
];
const backgrounds=["bg","surface","elevated","selected"];
const textPairs=["text","muted","accent","live"].flatMap(f=>backgrounds.map(b=>[f,b])).concat([["on","accent"]]);
const indicatorPairs=["border","focus"].flatMap(f=>backgrounds.map(b=>[f,b]));
for(const [name,pattern] of palettes){
  const {1:block}=css.match(pattern);
  const tokens=Object.fromEntries([...block.matchAll(/--nv-([\w-]+):#([0-9a-f]+)/gi)].map(m=>[m[1],m[2]]));
  for(const [simulation,matrix] of Object.entries(matrices)){
    const values=pairGroup=>pairGroup.map(([f,b])=>({pair:f+"/"+b,value:contrast(tokens[f],tokens[b],matrix)})).sort((a,b)=>a.value-b.value);
    const [text]=values(textPairs),[indicator]=values(indicatorPairs);
    // A strong accessibility-first objective above normal WCAG AA text
    // contrast; decorative dividers and artwork are not UI indicators.
    assert(text.value>=7,`${name} ${simulation}: ${text.pair} contrast ${text.value}`);
    assert(indicator.value>=3,`${name} ${simulation}: ${indicator.pair} contrast ${indicator.value}`);
    console.log(`${name} ${simulation}: text >= ${text.value.toFixed(2)}:1 (${text.pair}); indicator >= ${indicator.value.toFixed(2)}:1 (${indicator.pair})`);
  }
}
