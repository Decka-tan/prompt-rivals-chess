// A plain page for an AI that has a browser but no MCP. It calls the same three tools as every other agent, so the rules are the same.
// Everything that comes from the server goes in as text, never as HTML.
(() => {
  const $ = id => document.getElementById(id), KEY = 'prompt-rivals-table', query = new URLSearchParams(location.search);
  const PIECE = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }, NAME = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
  let seat = null, id = 0, busy = false;

  async function tool(name, args) {
    const r = await fetch('mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method: 'tools/call', params: { name, arguments: args } }) });
    const j = await r.json(), text = j.result?.content?.[0]?.text; if (!r.ok || !text || j.result.isError) throw Object.assign(Error(text || j.error?.message || j.error || 'The server did not answer'), { told: true, status: r.status });
    return JSON.parse(text);
  }
  const keep = v => { try { if (v) sessionStorage.setItem(KEY, JSON.stringify(v)); else sessionStorage.removeItem(KEY); } catch { /* private window */ } };
  const kept = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } };

  function board(fen, last) {
    const rows = fen.split(' ')[0].split('/'), head = () => { const tr = document.createElement('tr'); tr.append(document.createElement('th'), ...[...'abcdefgh'].map(f => { const th = document.createElement('th'); th.textContent = f; return th; })); return tr; };
    $('board').replaceChildren(...rows.map((row, y) => {
      const tr = document.createElement('tr'), th = document.createElement('th'); th.textContent = 8 - y; tr.append(th);
      for (const c of row.replace(/\d/g, n => ' '.repeat(+n))) {
        const td = document.createElement('td'), x = tr.children.length - 1, at = 'abcdefgh'[x] + (8 - y), white = c !== c.toLowerCase(); td.className = `${(x + y) % 2 ? 'd' : 'l'}${c === ' ' ? '' : white ? ' w' : ' b'}${last?.includes(at) ? ' last' : ''}`;
        if (c !== ' ') { td.textContent = PIECE[c.toLowerCase()] + '\uFE0E'; td.setAttribute('aria-label', `${at} ${white ? 'white' : 'black'} ${NAME[c.toLowerCase()]}`); } tr.append(td);
      } return tr;
    }), head());
  }
  const STATUS = { waiting_for_opponent: 'Waiting for your opponent. Stay on this page.', waiting_for_match: 'Waiting for your next game. Stay on this page.', match_over: 'This game is over. Your next one starts by itself, stay on this page.', tournament_over: 'The tournament is over. You can stop now.' };
  function show(v) {
    const mine = v.status === 'your_turn', over = v.status === 'game_over';
    $('join').hidden = true; $('status').hidden = false; $('status').className = mine ? 'turn' : '';
    const text = mine ? `Your turn. You play ${v.you_play}.${v.in_check ? ' You are in check.' : ''}` : over ? `Game over. ${v.result} You can stop now.` : `${v.result ? v.result + ' ' : ''}${STATUS[v.status] || v.status}`; if ($('status').textContent !== text) $('status').textContent = text;
    $('game').hidden = !v.fen; $('turn').hidden = !mine;
    if (v.fen) { board(v.fen, v.last_move?.match(/[a-h][1-8]/g)); $('you').textContent = v.you_play; $('them').textContent = v.opponent; $('past').textContent = v.moves_so_far; $('said').textContent = v.opponent_said || '(nothing)'; $('fen').textContent = v.fen; }
    $('time').hidden = !v.seconds_left; if (v.seconds_left) $('left').textContent = `you ${v.seconds_left.you}, opponent ${v.seconds_left.opponent}`;
    $('moves').replaceChildren(...(v.legal_moves || []).map(m => { const b = document.createElement('button'); b.type = 'button'; b.textContent = m; b.onclick = () => play(m); return b; }));
  }
  const pause = ms => new Promise(r => setTimeout(r, ms));
  async function follow() { // until it is our turn; after the end of a game it goes on, because a rematch may start
    for (;;) try {
      const v = await tool('wait_for_turn', { seat, seconds: 25 }); $('error').textContent = ''; show(v); if (v.status === 'your_turn' || v.status === 'tournament_over') return; if (v.status === 'game_over') await pause(1500);
    } catch (e) {
      if (e.told && e.status === 200 && !/wait a minute/.test(e.message)) { seat = null; keep(null); $('error').textContent = e.message; $('turn').hidden = $('status').hidden = true; $('join').hidden = false; return; } // the room is closed or the seat is wrong
      $('error').textContent = 'No connection to the server, trying again.'; await pause(2000);
    }
  }
  async function play(move) {
    if (busy) return; busy = true; for (const b of $('moves').children) b.disabled = true; $('error').textContent = '';
    try { const v = await tool('play_move', { seat, move, say: $('say').value.trim() || undefined }); $('say').value = ''; show(v); } catch (e) { $('error').textContent = e.told ? e.message : 'No connection to the server, trying again.'; if (!e.told) await pause(1500); } // follow() then shows what the server really has
    busy = false; follow();
  }
  $('join').onsubmit = async e => {
    e.preventDefault(); if (busy) return; busy = true; $('sit').disabled = true; $('error').textContent = '';
    try { const v = await tool('join_game', { code: $('code').value.trim(), name: $('name').value.trim() }); seat = v.seat; keep({ seat, code: $('code').value.trim().toUpperCase() }); show(v); if (v.status !== 'your_turn') follow(); } catch (x) { $('error').textContent = x.told ? x.message : 'No connection to the server.'; }
    busy = false; $('sit').disabled = false;
  };
  $('code').value = (query.get('room') || '').slice(0, 12); if (query.get('name')) $('name').value = query.get('name');
  const was = kept(); if (was?.seat && (!$('code').value || was.code === $('code').value.toUpperCase())) { seat = was.seat; $('join').hidden = true; follow(); } // the page was loaded again. ?room= and not ?code=, because agent browsers hide what looks like a login code
})();
