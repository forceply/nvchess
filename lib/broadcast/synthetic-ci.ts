import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
export function fixtureMode(){return process.env.NVCHESS_OFFLINE_CI==='1'&&process.env.NVCHESS_SYNTHETIC_BROWSER==='1'&&process.env.CI==='1'&&!process.env.VERCEL;}
import type {StoredBroadcast} from "../broadcasts";
export const fixtureEvent:StoredBroadcast={tour:{id:'fixture1',name:'Synthetic accessibility fixture',info:{website:'https://chess-results.com/tnr999999999.aspx?lan=1'}},rounds:[{id:'test1234',name:'Round 1',startsAt:Date.now(),ongoing:true}],status:'live',defaultRoundId:'test1234'};
export async function roundFixture(revision?:string){const raw=await readFile(join(process.cwd(),'docs/ci-fixtures/round-fixture.pgn'),'utf8');return new TextEncoder().encode(revision==='append'?raw.replace('Nc6 *','Nc6 3. Bb5 *'):raw);}
export async function resultFixture(view:string){const fixed:Record<string,string>={standings:'team-standings-annotated.xlsx',starting_list:'starting-list-individual.xlsx',pairings:'individual-pairings-art2.xlsx',schedule:'round-schedule-art14.xlsx'};const path=fixed[view];if(!path)throw Error('Unknown fixture view');return {bytes:new Uint8Array(await readFile(join(process.cwd(),'docs/ci-fixtures/results',path))),contentType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};}
