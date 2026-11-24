import './offline.mts';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createInterface } from 'node:readline';
import { randomUUID, timingSafeEqual } from 'node:crypto';
const host = '127.0.0.1', origin = 'evideo://desktop', instance = randomUUID();
let session = '', csrf = '', port = 0, stopping = false;
function matches(raw: unknown, secret: string): boolean {
  if (typeof raw !== 'string' || raw.length !== secret.length) return false;
  const b = Buffer.from(raw), expected = Buffer.from(secret);
  return b.length === expected.length && timingSafeEqual(b, expected);
}
function reply(res: ServerResponse, status: number, code: string, state?: string): void {
  res.writeHead(status, {'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Connection':'close'});
  res.end(JSON.stringify({v:1,ok:status===200,code,data:state ? {state,instance}:null}));
}
function handle(req: IncomingMessage,res: ServerResponse): void {
  if (req.socket.localAddress!==host || req.socket.remoteAddress!==host || req.headers.host!==host+':'+port) return reply(res,403,'SOURCE_DENIED');
  if (req.headers.origin!==origin || req.headers['sec-fetch-site']==='cross-site') return reply(res,403,'ORIGIN_DENIED');
  if (!matches(req.headers.authorization,'Bearer '+session)) return reply(res,401,'SESSION_DENIED');
  if (req.headers['transfer-encoding']!==undefined || (req.headers['content-length']??'0')!=='0') return reply(res,400,'BODY_DENIED');
  if (req.method==='GET' && (req.url==='/v1/health' || req.url==='/v1/diagnostics')) return reply(res,200,'OK',stopping?'stopping':'ready');
  if (req.method==='POST' && req.url==='/v1/session/stop') {
    if (!matches(req.headers['x-evideo-csrf'],csrf)) return reply(res,403,'CSRF_DENIED');
    res.once('finish',stop); return reply(res,200,'OK','stopping');
  }
  return reply(res,404,'NO_ROUTE'); // Never interprets paths or forwards requests.
}
const server=createServer({maxHeaderSize:8192,requestTimeout:4000,headersTimeout:3000,keepAliveTimeout:1000},handle);
server.maxConnections=16; server.setTimeout(4000,s=>s.destroy()); server.on('clientError',(_e,s)=>s.destroy());
server.on('error',()=>process.exit(3));
function stop(): void {
  if(stopping)return; stopping=true; session='';csrf='';
  const deadline=setTimeout(()=>process.exit(0),800);deadline.unref();
  if(!server.listening)return process.exit(0);
  server.close(()=>process.exit(0));server.closeIdleConnections();
}
const bootDeadline=setTimeout(()=>process.exit(2),5000);
if(process.stdin.isTTY||process.stdout.isTTY)process.exit(2);
const lines=createInterface({input:process.stdin,crlfDelay:Infinity});
lines.on('line',(line:string)=>{
  if(session || line.length>512)return process.exit(2);
  try {
    const b=JSON.parse(line);
    if(b.v!==1 || ![b.session,b.csrf].every(x=>typeof x==='string' && /^[A-Za-z0-9+/]{43}=$/.test(x)) || b.session===b.csrf)return process.exit(2);
    session=b.session;csrf=b.csrf;
  }catch{return process.exit(2);}
  server.listen({host,port:0,exclusive:true},()=>{
    const addr=server.address(); if(!addr || typeof addr==='string' || addr.address!==host)return process.exit(3);
    port=addr.port; clearTimeout(bootDeadline);
    process.stdout.write(JSON.stringify({v:1,pid:process.pid,port,instance})+'\n');
  });
});
// The parent owns the private pipe for its whole lifetime. No stdin -> no orphan listener.
lines.on('close',stop);process.on('SIGTERM',stop);process.on('SIGINT',stop);
