import type {ReactNode} from "react";
import {FaChessBoard,FaSearch,FaCalendarAlt,FaListUl,FaInfoCircle,FaExclamationCircle} from "react-icons/fa";
const icons={broadcasts:FaCalendarAlt,games:FaChessBoard,rounds:FaCalendarAlt,search:FaSearch,entries:FaListUl,info:FaInfoCircle,error:FaExclamationCircle};
export default function EmptyState({kind,label,action,fill=false}:{kind:keyof typeof icons;label:string;action?:ReactNode;fill?:boolean}){
 const Icon=icons[kind];return <div className="nv-empty-state" data-fill={fill} data-kind={kind}><div role="status"><Icon aria-hidden="true"/><p>{label}</p></div>{action&&<div className="nv-empty-action">{action}</div>}</div>;
}
