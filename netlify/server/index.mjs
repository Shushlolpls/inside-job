import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import { attach } from '../../game/engine.mjs';

const server = createServer((req, res) => { res.writeHead(404); res.end('Not found'); });
attach(new WebSocketServer({ server, maxPayload: 16384 }));
export default server;
// One small instance, so every phone in a room reaches the same memory.
export const config = { path: '/ws', scale: { min: 0, max: 1 } };
