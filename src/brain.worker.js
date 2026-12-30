import { think } from './engine.js';
onmessage = e => { const { id, fen, opts } = e.data; postMessage({ id, result: think(fen, opts) }); };
