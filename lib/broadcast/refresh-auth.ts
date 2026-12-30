import {timingSafeEqual} from 'node:crypto';
export function authorizedRefresh(request:Request,expected=process.env.CRON_SECRET){if(!expected||expected.length<16)return false;const supplied=request.headers.get('authorization')??'';const required='Bearer '+expected;const a=Buffer.from(supplied),b=Buffer.from(required);return a.length===b.length&&timingSafeEqual(a,b);}
