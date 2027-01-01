import {describe,expect,it} from '@jest/globals';
import {archiveApiPagination,archiveViewQuery,archivePageTokens,archiveHref} from '../broadcast/archive-pagination';
describe('archive pagination and query contract',()=>{
 it('bounds exact numeric API parameters and supported client sizes',()=>{
  expect(archiveApiPagination(new URLSearchParams('page=3&limit=50'))).toEqual({page:3,limit:50,offset:100});
  expect(archiveApiPagination(new URLSearchParams('page=0&limit=999'))).toEqual({page:1,limit:100,offset:0});
  expect(archiveApiPagination(new URLSearchParams('page=2x&limit=50x'))).toEqual({page:1,limit:20,offset:0});
  const overflow=archiveApiPagination(new URLSearchParams('page=9007199254740991&limit=100'));expect(Number.isSafeInteger(overflow.offset)).toBe(true);
  expect(archiveViewQuery(new URLSearchParams('search=%20Name%20&page=2&limit=50'))).toEqual({query:'Name',page:2,limit:50});
  expect(archiveViewQuery(new URLSearchParams('limit=12'))).toEqual({query:'',page:1,limit:20});
 });
 it('preserves search and size in real internal hrefs, with canonical defaults',()=>{
  expect(archiveHref(' ',1,20)).toBe('/archive');
  expect(archiveHref('A & B',4,50)).toBe('/archive?search=A+%26+B&page=4&limit=50');
  expect(archiveHref('A & B',1,100)).toBe('/archive?search=A+%26+B&limit=100');
 });
 it('keeps current, first and last, with bounded gaps and a compact subset',()=>{
  expect(archivePageTokens(5,20)).toEqual([1,'gap-1',4,5,6,'gap-6',20]);
  expect(archivePageTokens(5,20,true)).toEqual([1,'gap-1',5,'gap-5',20]);
  expect(archivePageTokens(1,4)).toEqual([1,2,3,4]);
  expect(archivePageTokens(20,20)).toEqual([1,'gap-1',19,20]);
  expect(archivePageTokens(90,3,true)).toEqual([1,2,3]);
  expect(archivePageTokens(1,0)).toEqual([]);
 });
});
