import net from 'node:net';
import dns from 'node:dns';
import dgram from 'node:dgram';
import {syncBuiltinESMExports} from 'node:module';

// Application policy for the dedicated first-party runtime, not an OS sandbox.
// Inbound HTTP uses accepted sockets and needs no DNS, datagrams or client dialing.
function denied():never{throw new Error('OUTBOUND_DISABLED');}
function deny(obj:object,key:string):void {
  if(key in obj) Object.defineProperty(obj,key,{value:denied,writable:false,configurable:false});
}
deny(net.Socket.prototype,'connect'); deny(dgram,'createSocket');
const dnsOps=['lookup','lookupService','reverse','resolve','resolve4','resolve6','resolveAny','resolveCaa','resolveCname','resolveMx','resolveNaptr','resolveNs','resolvePtr','resolveSoa','resolveSrv','resolveTxt','resolveTlsa'];
// net.Server.listen calls lookup even for a numeric bind address. Only that literal is
// passed to Node's numeric-address fast path (no DNS lookup). All names remain denied.
const lookup=dns.lookup; Object.defineProperty(dns,'lookup',{writable:false,configurable:false,value:(address:unknown,...args:unknown[])=>{if(address!=='127.0.0.1')return denied();return Reflect.apply(lookup,dns,[address,...args]);}});
for(const api of [dns,dns.promises,dns.Resolver.prototype,dns.promises.Resolver.prototype]) for(const key of dnsOps){if(api===dns && key==='lookup')continue;deny(api,key);}
for(const key of ['fetch','WebSocket','EventSource'])deny(globalThis,key);
syncBuiltinESMExports();
