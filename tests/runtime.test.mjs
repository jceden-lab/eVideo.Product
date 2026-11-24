import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {randomBytes} from 'node:crypto';
import {request} from 'node:http';
import {networkInterfaces} from 'node:os';
import {fileURLToPath} from 'node:url';
const entry=fileURLToPath(new URL('../dist/runtime.mts',import.meta.url));
const key=()=>randomBytes(32).toString('base64');
async function boot(t){
 const child=spawn(process.execPath,['--permission','--allow-fs-read='+entry,'--allow-fs-read='+fileURLToPath(new URL('../dist/offline.mts',import.meta.url)),entry],{stdio:'pipe',windowsHide:true,env:{SystemRoot:process.env.SystemRoot}});
 const exit=once(child,'exit'); t.after(async()=>{if(child.exitCode===null && child.signalCode===null){child.stdin.end(); let timer=setTimeout(()=>child.kill(),2000);try{await exit;}finally{clearTimeout(timer);}}});
 const session=key(),csrf=key();let out='',err='';child.stderr.setEncoding('utf8').on('data',s=>err+=s);child.stdout.setEncoding('utf8');
 const ready=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('readiness deadline')),4500);child.on('exit',()=>{clearTimeout(timer);reject(Error('early exit'));});child.stdout.on('data',s=>{out+=s;if(out.includes('\n')){clearTimeout(timer);try{resolve(JSON.parse(out.split('\n')[0]));}catch{reject(Error('bad handshake'));}}});});
 child.stdin.write(JSON.stringify({v:1,session,csrf})+'\n');const info=await ready;assert.equal(info.pid,child.pid);
 function call(route,options={}){const {hostname='127.0.0.1',method='GET',headers={}}=options;return new Promise((resolve,reject)=>{
   const r=request({hostname,port:info.port,path:route,method,agent:false,headers:{origin:'evideo://desktop',authorization:'Bearer '+session,...headers}},s=>{let b='';s.setEncoding('utf8').on('data',x=>b+=x).on('end',()=>{try{resolve({status:s.statusCode,...JSON.parse(b)});}catch{reject(Error('invalid envelope'));}});}); r.setTimeout(1400,()=>r.destroy(Error('deadline')));r.on('error',reject);r.end();});}
 return {session,csrf,info,call,exit,child,noLeak(){for(const s of [session,csrf])assert.ok(!out.includes(s)&&!err.includes(s),'pipe output must not expose credentials');}};
}
test('A03/A04/A06/A07: real runtime enforces session, authority, Origin and CSRF',async t=>{
 const r=await boot(t);assert.equal((await r.call('/v1/health')).data.instance,r.info.instance);assert.equal((await r.call('/v1/diagnostics')).data.state,'ready');
 for(const [headers,status,code] of [[{authorization:''},401,'SESSION_DENIED'],[{authorization:'Bearer synthetic-denied'},401,'SESSION_DENIED'],[{origin:'null'},403,'ORIGIN_DENIED'],[{origin:''},403,'ORIGIN_DENIED'],[{origin:'https://invalid.test'},403,'ORIGIN_DENIED'],[{'sec-fetch-site':'cross-site'},403,'ORIGIN_DENIED'],[{host:'invalid.test'},403,'SOURCE_DENIED']]){const x=await r.call('/v1/health',{headers});assert.equal(x.status,status);assert.equal(x.code,code);}
 for(const token of ['',key()])assert.equal((await r.call('/v1/session/stop',{method:'POST',headers:{'x-evideo-csrf':token}})).code,'CSRF_DENIED');
 assert.equal((await r.call('/v1/health')).data.state,'ready');assert.equal((await r.call('/v1/session/stop',{method:'POST',headers:{'x-evideo-csrf':r.csrf}})).data.state,'stopping');assert.equal((await r.exit)[0],0);r.noLeak();
});
test('A05/A08: non-loopback host interface cannot connect; no file or URL capability',async t=>{
 const r=await boot(t);const addresses=[...new Set(Object.values(networkInterfaces()).flat().filter(x=>x && !x.internal && x.family==='IPv4').map(x=>x.address))];assert.ok(addresses.length,'non-loopback host interface required');
 for(const hostname of addresses)await assert.rejects(r.call('/v1/health',{hostname}),e=>['ECONNREFUSED','EHOSTUNREACH','ETIMEDOUT','ENETUNREACH','EACCES'].includes(e.code)||e.message==='deadline');
 for(const route of ['/v1/files','/v1/health?file=synthetic','/v1/diagnostics/unlisted'])assert.equal((await r.call(route)).code,'NO_ROUTE');
 t.diagnostic('Rejected on '+addresses.length+' non-loopback host IPv4 address(es)');
});
test('A09/A11/A12: fresh session, stale credentials denied, EOF releases old port',async t=>{
 const a=await boot(t);a.child.stdin.end();assert.equal((await a.exit)[0],0);await assert.rejects(a.call('/v1/health'));
 const b=await boot(t);assert.notEqual(b.info.instance,a.info.instance);assert.notEqual(b.session,a.session);assert.notEqual(b.csrf,a.csrf);
 assert.equal((await b.call('/v1/health',{headers:{authorization:'Bearer '+a.session}})).code,'SESSION_DENIED');assert.equal((await b.call('/v1/session/stop',{method:'POST',headers:{'x-evideo-csrf':a.csrf}})).code,'CSRF_DENIED');a.noLeak();b.noLeak();
});
