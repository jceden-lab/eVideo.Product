import {test} from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';import dns from 'node:dns';import dgram from 'node:dgram';
import '../dist/offline.mts';
// Separate test process. Loopback/reserved names only; rejection is synchronous before I/O.
test('A10 production offline policy rejects TCP dialing, DNS, UDP, fetch and WebSocket',()=>{
 for(const attempt of [()=>net.connect(1,'127.0.0.1'),()=>dns.lookup('localhost',()=>{}),()=>dns.promises.resolve4('localhost'),()=>new dns.Resolver().resolve4('localhost',()=>{}),()=>dgram.createSocket('udp4'),()=>fetch('http://127.0.0.1:1'),()=>new WebSocket('ws://127.0.0.1:1')])assert.throws(attempt,{message:'OUTBOUND_DISABLED'});
});
