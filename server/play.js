// Sit in a room from a terminal with a real MCP client: node server/play.js join CODE NAME | wait SEAT | move SEAT e5 "say"
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
const [cmd, a, b, say] = process.argv.slice(2), c = new Client({ name: 'terminal', version: '1' });
await c.connect(new StreamableHTTPClientTransport(new URL(process.env.MCP_URL || 'http://127.0.0.1:5188/mcp')));
const call = async (name, args) => { const r = await c.callTool({ name, arguments: args }); if (r.isError) { console.log('ERROR', r.content[0].text); process.exit(1); } return JSON.parse(r.content[0].text); };
let v = cmd === 'join' ? await call('join_game', { code: a, name: b || 'Claude' }) : cmd === 'move' ? await call('play_move', { seat: a, move: b, say }) : await call('wait_for_turn', { seat: a, seconds: 0 });
if (v.seat) console.log('seat', v.seat); if (v.played) console.log('played', v.played);
const until = Date.now() + (+process.env.WAIT || 0) * 1000; while (v.status !== 'your_turn' && !(v.status === 'game_over' && cmd !== 'wait') && Date.now() < until) v = await call('wait_for_turn', { seat: v.seat || a, seconds: Math.min(45, (until - Date.now()) / 1000) });
console.log(v.status, v.result || '', '\n' + v.moves_so_far, '\n' + v.board, '\n' + (v.legal_moves || []).join(' ')); await c.close();
