import type {Workspace,WorkspaceNode} from './workspace';

export type MovePair={number:number;white?:WorkspaceNode;black?:WorkspaceNode};
export type NotationLine={rows:MovePair[];rootAlternatives:string[]};
export const moveNumber=(n:WorkspaceNode)=>Math.max(1,Math.ceil(n.ply/2));
export const playedWhite=(n:WorkspaceNode)=>n.turn==='black';
export const moveLabel=(n:WorkspaceNode)=>`${moveNumber(n)}${playedWhite(n)?'.':'...'} ${n.san}`;
export const moveAlternatives=(state:Workspace,id:string)=>{const n=state.nodes[id];const children=(state.order[id]??[]).filter(k=>!!state.nodes[k]);const next=children.find(k=>state.nodes[k].kind===n?.kind);return {next,alternatives:children.filter(k=>k!==next)};};
export function pairLine(state:Workspace,first:string):MovePair[]{
 const rows:MovePair[]=[];let id:string|undefined=first;const seen=new Set<string>();
 while(id&&!seen.has(id)){seen.add(id);const n:WorkspaceNode|undefined=state.nodes[id];if(!n)break;if(n.uci){const number=moveNumber(n),white=playedWhite(n),last=rows.at(-1);
  if(!white&&last?.number===number&&last.white&&!last.black)last.black=n;
  else rows.push({number,[white?'white':'black']:n});}
  id=moveAlternatives(state,id).next;
 }
 return rows;
}
export function isAncestor(state:Workspace,ancestor:string,current:string){let id:string|null=current;const seen=new Set<string>();while(id&&!seen.has(id)){if(id===ancestor)return true;seen.add(id);id=state.nodes[id]?.parent??null;}return false;}
export function rootLine(state:Workspace,root:string):NotationLine{const {next,alternatives}=moveAlternatives(state,root);return {rows:next?pairLine(state,next):[],rootAlternatives:alternatives};}
