import {jest} from '@jest/globals';
import {readChesscomDetail,type ClassifiedCatalogue} from '../broadcast/chesscom-catalogue-transport';
const observation:ClassifiedCatalogue={provider:'chess_com',kind:'room',scope:'detail',identity:{slug:'r'}};
const encoded=(s:string)=>new TextEncoder().encode(s);
test('native classifier receives exact raw bytes including duplicate field evidence before JS parsing',async()=>{
 const raw=' {"room":{"slug":"r","name":"Zoë","slug":"r"}}\n';const classify=jest.fn((bytes:Uint8Array)=>{expect(new TextDecoder().decode(bytes)).toBe(raw);return observation;});
 const result=await readChesscomDetail(new Response(encoded(raw)),{kind:'room',slug:'r'},classify);expect(classify).toHaveBeenCalledTimes(1);expect(result.observation).toBe(observation);expect(result.payload).toEqual({room:{slug:'r',name:'Zoë'}});
 const reject=jest.fn(()=>{throw Error('duplicate field')});await expect(readChesscomDetail(new Response(encoded(raw)),{kind:'room',slug:'r'},reject)).rejects.toThrow('duplicate field');
});
test('oversized and wrong detail scope/ID cannot reach data consumer',async()=>{
 const classify=jest.fn(()=>observation);await expect(readChesscomDetail(new Response(encoded('123456')),{kind:'room',slug:'r'},classify,5)).rejects.toThrow('exceeds');expect(classify).not.toHaveBeenCalled();
 await expect(readChesscomDetail(new Response('{}'),{kind:'index',slug:'r'},classify)).rejects.toThrow('scope or identity');
 await expect(readChesscomDetail(new Response('{}'),{kind:'room',slug:'other'},classify)).rejects.toThrow('scope or identity');
 await expect(readChesscomDetail(new Response('{}'),{kind:'room',slug:'r'},()=>({...observation,scope:'summary'}))).rejects.toThrow('scope or identity');
});

test('search element byte spans retain nested duplicate fields and multibyte/escaped strings',async()=>{
 const {chesscomSearchEntryBytes}=await import('../broadcast/chesscom-catalogue-transport');const a='{"event":{"name":"Zoë } ] \\\" ","slug":"x","slug":"y"}}',b='{"event":{"name":"Other","embedded":{"results":[1,2]}}}';const raw=' {"ignore":[{"results":["x"]}],"res\\u0075lts":[ '+a+' , '+b+' ],"last":true} ';const {payload,entries}=chesscomSearchEntryBytes(encoded(raw));expect(payload.results).toHaveLength(2);expect(entries.map(x=>new TextDecoder().decode(x))).toEqual([a,b]);expect(()=>chesscomSearchEntryBytes(encoded('{"results":[],"res\\u0075lts":[]}'))).toThrow('Duplicate');expect(()=>chesscomSearchEntryBytes(encoded('{"results":[1]}'))).toThrow('Invalid search entry');expect(()=>chesscomSearchEntryBytes(encoded(raw),1)).toThrow('entry limit');
});
