import {admitChesscomHistory} from '../broadcast/chesscom-history-admission';
const request={room:'r',round:'one',game:'g',gameId:'10'};
const moves=[{gameId:10,ply:0,cbn:'e2e4_e4'},{gameId:10,ply:1,cbn:'e7e5_e5'}];
test('full original contiguous histories require exact source identity',()=>{
 expect(admitChesscomHistory({moves},request)).toEqual(moves);
 expect(admitChesscomHistory({gameSlug:'g',moves:[]},request)).toEqual([]);
 expect(admitChesscomHistory({gameId:10,moves:[]},request)).toEqual([]);
 expect(admitChesscomHistory({moves:[]},request)).toBeUndefined();
 for(const state of [{roomSlug:'other',moves},{roundSlug:'two',moves},{gameSlug:'other',moves},{gameId:11,moves},{moves:[{...moves[0],gameId:11}]},{moves:[moves[1]]},{moves:[moves[0],moves[0]]},{moves:[{...moves[0],cbn:''}]},{moves:[{ply:0,cbn:'e2e4_e4'}]}])expect(admitChesscomHistory(state,request)).toBeUndefined();
});
