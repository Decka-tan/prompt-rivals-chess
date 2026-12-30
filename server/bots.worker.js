import { parentPort } from 'node:worker_threads';
import { think } from '../src/engine.js';
parentPort.on('message', ({ id, fen, opts }) => parentPort.postMessage({ id, move: think(fen, opts).move }));
