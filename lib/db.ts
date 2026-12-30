import {Pool} from 'pg';
declare global {var __nvchess_pool__:Pool|undefined;}
const value=process.env.DATABASE_URL||process.env.NEON_DATABASE_URL||'';
let connectionString=value,local=false;
if(value){const url=new URL(value);local=['localhost','127.0.0.1','[::1]'].includes(url.hostname);for(const key of ['sslmode','sslcert','sslkey','sslrootcert','uselibpqcompat'])url.searchParams.delete(key);connectionString=url.toString();}
// Explicit TLS verification for remote Neon; no permissive fallback. The
// loopback synthetic/local DB exception is not available for remote hosts.
export const pool=global.__nvchess_pool__??new Pool({connectionString,ssl:local?false:{rejectUnauthorized:true},connectionTimeoutMillis:5000,query_timeout:8000,idleTimeoutMillis:10000,max:3});
global.__nvchess_pool__=pool;
