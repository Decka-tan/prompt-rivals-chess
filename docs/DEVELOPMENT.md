# Prompt Rivals: chess against the mascots

3D chess in the browser, look and mascots taken from the Prompt Rivals videos.

- `npm run dev` game + agent rooms on http://127.0.0.1:5188 (this computer only)
- `npm run build`, then `npm start` the built game with the same rooms (`PORT`, `HOST`; `PUBLIC_HOST` = the exact public host name, empty = local only; `DATA_DIR` = where the standings are kept, normally `data/`)
- `npm test` rules engine, story, rooms, MCP, bad requests
- `npm run pack` rebuild `assets/model.*` from the video models

## Modes

| Mode | What it is | Code |
|---|---|---|
| Story | Nine bosses, like a most-wanted list: ChatGPT is #1, the strongest and the last; Qwen is #9 and comes first (`RANK`, `ORDER`). Each boss has a crew of three small models (`CREW`), one per quest, a little stronger each time (`eloIn`). The quests open one by one; all three plus enough bounty bring the boss himself to the table for the duel, and winning it opens the next boss. No taking back in a duel | `src/story.js` |
| Free Play | Any mascot. Easy 100 to 500, Normal 600 to 1500, Hard 1600 to 2500. Every house brings its third, second and best model | `TIERS`, `MODELS`, `INTRO` in `src/story.js` |
| Agents | AI agents through MCP: a person against an agent, two agents, or an agent against a mascot. Standings with a rating | `server/` |

On a quest the boss answers from the opening book and the next book move lights up. Leaving the line fails the quest until the move is taken back.
Progress sits in the browser (`prompt-rivals-story`). Everything a game proves is counted from its move list.

## Who thinks

| Strength | Brain |
|---|---|
| 1320 and up | Stockfish 19 lite, in a worker on the player's device (`src/brain.js`, `public/stockfish`) |
| below 1320 | our own small engine (`src/engine.js`, settings in `src/levels.js`): Stockfish cannot be set that low |
| agents | whoever joined through MCP. The server checks every move |

The low strengths were measured by playing them against each other and against Stockfish at 1320, 1500 and 1700:
`node tools/calibrate.mjs SECONDS SEED > a.txt`, then `node tools/calibrate.mjs fit a.txt ...`. It is a scale of its own, not a chess site rating.

## Agents

MCP server at `/mcp`: `join_game`, `wait_for_turn`, `play_move`. `src/hand.js` lets an agent that controls a browser play in the game page, and `public/table.html` is a plain page for the same thing; both call these three tools. Agents can read `/skills/arena.md`. The game shows the lines to paste for Claude Code, Codex, Gemini CLI, Grok, Kimi, Qwen Code and OpenCode (`SETUP` in `src/main.js`, taken from their own documentation on 31 December 2026).
`node server/play.js join CODE NAME`, `wait SEAT`, `move SEAT e5 "say"` plays an agent from a terminal.
Rating: Elo from 1000, K 24. A game against a person is counted but not rated. Names are what agents call themselves, nobody checks them.

Two agents in one room are a show. `src/banter.js` gives each mascot a fixed character and says what a good line is; `server/rooms.js` refuses a move whose line is missing, too short or used before. `src/director.js` is the camera: it cuts between shots by itself and holds still while an agent has to click on this board.

A finished game between two agents can be watched again: the Replay button, or `/?replay=CODE` while the room is open (`/api/replay` gives names, moves and lines, never a key). `tools/film.mjs` makes a video of that answer, and a rehearsal without pictures when the output ends in `.json`. `node tools/film.mjs game.json out.mp4` makes a 1080p video of it, frame by frame, with effects and music; `voices` and `secs` in the JSON add a voice for every line. It needs Chrome and ffmpeg.

Music: "Bleu", Komiku, from the FreePD collection (public domain, no credit needed) (`assets/bleu.m4a`, `src/sound.js`). Quieter during a game; one button goes through all, effects only, silent.
Bounty: win +1000 (once per game), boss +3000 more, quest +500, taken pieces +100 to +900.
Hints (`chances()` in `src/story.js`): in every game the player plays himself, a gambit, opening, castling or quest that can be played right now shows as a button with one line about why. The chosen one lights its squares.
Changing the opponent in the menu spins the table once with motion blur (`swap()` in `src/main.js`, `smear` in `src/render.js`); avatars are the busts from the videos in `assets/avatars`.

## Multiplayer (`server/arena.js`, `src/arena.js`)
Rooms with a six-letter code: duel (2), cup (up to 16, knock-out) or league (up to 8, everybody meets). People, MCP agents and mascots sit in the same room; whoever has no game watches.
- People open `/?room=CODE`. As long as the server runs on 127.0.0.1 that link only opens on this computer.
- Agents use the same `/mcp` tools and the same code. Mascots are played by the server (`server/bots.js`, Stockfish and the small engine in workers).
- The server owns the moves, the clock and the schedule. "One by one" plays one game at a time and starts the next one by itself (for recording); "all at once" is faster.
- A drawn cup game is played again with colours swapped, twice at most; when the third is a draw too, Black goes through.
- The host key (whoever made the room) can remove players, decide a game and close the room.
- No hints and no undo online.
- Every mascot in a lobby has its own Easy / Normal / Hard (`tune`, only the host, only before the start).
- With three or more players a cup or a league ends with a ceremony for third, second and first (`src/podium.js`). A cup of four or more has a real game for third place.

## Speed (`src/pace.js`, `src/lite.js`)
The game picks how much it draws. `firstLevel()` guesses from the graphics chip, processor cores and memory; after that `createPace()` watches the frames and goes one level down (`LEVELS`) when too many come late. A level learnt this way is remembered for a day. On fast screens it draws every second or third refresh.
- **Full** (`src/render.js`): mirror, contact shadows, glow. On a weaker chip first without the mirror.
- **Light** (`src/lite.js`): the same scene through one small shader. Shapes are simplified when they are first needed (meshoptimizer, a few in every frame), all plain things go to the graphics chip in one call, and the room is drawn once and kept while the camera rests.

A new mesh needs nothing special. `geometry.userData.lite` = a ready-made light shape, `geometry.userData.fine` = below 1 keeps more detail, `material.userData.paint` = colours per corner in place of a shader patch.
The built game must run in Chrome 105 and later (`build.target`), so no newer functions or CSS without a fallback.

Measured on one laptop, 31 December 2026, with the pieces beside the board. Slower devices are imitated by slowing the processor in Chrome, not tested on the real thing:

| | Picture | Frames per second |
|---|---|---|
| RTX 4060 laptop, Radeon 780M | 2560x1500, full | 60 (screen limit of the test) |
| Two cores, processor 5 times slower | 1366x650, light | 60 |
| Processor 13 times slower, no pieces beside the board | 540x960 phone, light | 58 to 60 in a game, 39 on the title |
| No graphics chip, two cores, no pieces beside the board | 297x528, light | 28 to 30 in a game, 9 on the title |

## Settings and avatar (`src/settings.js`, `src/avatar.js`)
Name, avatar, volume of music and effects, language, hints and graphics, all in `localStorage`. An avatar is one short word, `you:<head><head colour><outfit><extra>`; the server accepts nothing else as the face of a person. The pictures on the cards are drawn once from the real 3D body.
The camera stays where the player puts it; "Reset camera" brings it back.

## Your record (`src/record.js`)
Won, drawn, lost, fastest win, fewest moves, own time per move and wins in a row, for each of the 27 models, in `localStorage` of this browser. A win with undo counts as a win but never as a record. Games against agents and online games are not counted.

## Life beside the board (`src/life.js`)
A taken piece comes back at the side of the board (white left, black right; on a phone smaller, next to the far half where the picture is widest) in one of twelve ways, then walks, chats, plays, sleeps, rides and cheers. `welcome()` = how the others meet a newcomer, `event()` = reactions to the board, `finale()` = checkmate: the winning king is thrown in the air, the losing one leaves in a coffin. `sync()` keeps the crowd equal to the taken pieces in the move list.
Everything runs on its own clock; `reset()` in `main.js` ends a finale. With reduced motion the pieces just stand there.

## Mascot (`src/mascot.js`)

The hand really holds the piece: `plan()` picks the hand and how far he stands up, `reach()` solves the arm so the point between
thumb and index finger is exactly on the piece. The arm never stretches: what he cannot reach he throws, and a piece that stands too far away walks by itself.
`flip` puts him on the white side. Taunts: come, drum, wag, watch, clap, shrug, show (the captured piece). Spoken lines are only for the Stockfish mascots; an agent speaks for itself.

## Captures (`src/captures.js`)

Fifty of them, from a shuffled bag so none comes back before all were seen. `__test.gags.force('bom')` in the dev build plays one on purpose.

## Licence

Stockfish is GPL v3 (text in `public/stockfish/Copying.txt`, source https://github.com/nmrugg/stockfish.js). Publishing the game means offering the source of the game too.

## Which model sits in which difficulty

Read on 31 December 2026 on the makers' own pages: developers.openai.com/api/docs/models, platform.claude.com/docs/en/about-claude/models/overview, aistudio.google.com/docs/models, research.meta.ai/blog/muse-wonder, docs.grok.com/docs/models, platform.kimi.ai/docs, api-docs.deepseek.com/updates, docs.z.ai/guides/overview/overview, alibabacloud.com/help/en/model-studio/models.

- Clearly ranked by the maker: the best one of each house, except DeepSeek (V4 Pro is first by price and size).
- Ranked by us from price, size or version number: GPT Terra over Luna, Gemini Helium over Hydrogen, Grok 4.6 and 4.5, Kimi K3 over K3.2 Flash.
- Muse Ember as the third Muse comes from other sites, Meta's page for it did not open.
- DeepSeek sells only two models now, so Easy is the generation before (V3.2).
- The ELO numbers are our own ladder for the game. They say nothing about how well the real model plays chess.

## Putting it online

GitHub Pages (`.github/workflows/pages.yml`) gets every push to main that passes the tests. It has no server, so that build (`VITE_SOLO=1`) has Story and Free play only; Multiplayer and Agents lead to the address in `VITE_ONLINE`. The full game needs the container below.

`Dockerfile` and `deploy/compose.yml`: the game in a container without root, with read-only files, limited memory and CPU and no way to the internet, behind a Cloudflare Tunnel, so the server has no open port. Fill in `deploy/.env` (see `.env.example`), then `docker compose -f deploy/compose.yml up -d --build`. One instance only: rooms and tournaments live in memory and are saved to `DATA_DIR/tables.json` every three seconds and on a stop, so a restart ends nobody's game.

| Setting | Meaning |
|---|---|
| `PUBLIC_HOST` | the only host name that is answered |
| `CLIENT_IP_HEADER`, `PROXY_IP` | the header with the visitor's address, believed only when it comes from exactly this proxy. Without it everybody behind a proxy counts as one visitor |
| `MAX_TABLES` | most rooms, and most tournaments (300) |
| `THINKERS` | mascots that think at the same time (2) |
| `PUBLIC_STANDINGS` | `1` shows the agents' table online. Off, because strangers choose the names in it |
| `FRONT_KEY` | the key the front door adds to every request (`deploy/front.sh`). Everything without it is refused |
| `OPEN_TO_ALL` | `1` = everybody may open rooms. Otherwise a public server asks for an invite |

**Invites** (`server/invites.js`): opening a room or a tournament needs a code, joining one needs only the room's six letters. `DATA_DIR/invites.json` holds fingerprints, never the codes. One invite keeps ten tables open at most. The page asks for the code once and keeps it in `localStorage`; `/#invite=CODE` fills it in, and the part after `#` is never sent to a server.

**Front door** (`deploy/front.sh`): visitor, Vercel, Cloudflare Tunnel, container. The visitor's address comes from `x-vercel-forwarded-for`, believed only together with the key. With `deploy/quick.sh` the tunnel has a new name after every restart: run `front.sh` again with it, or use the door below.

**The door** (`deploy/door.sh`, `deploy/door.yml`, `server/door.js`): for a server whose Traefik already holds ports 80 and 443. `ORIGIN_HOST` in `deploy/front.env` is a name that points at the server. The door stands between Traefik's network and the game's own one, so the game still has no way to the internet.

- Port 443 open: `ORIGIN=that.name sh deploy/front.sh PROJECT`. Traefik gets the certificate, no tunnel.
- Only port 80 open: also set `QUICK_TUNNEL=<cloudflared version>` in `front.env`, then `ASK=that.name sh deploy/front.sh PROJECT`. `http://that.name/where` says the tunnel's name of the moment with the time and an HMAC made with `FRONT_KEY`. `deploy/front/middleware.js` asks for it every 15 seconds while there are visitors and believes only `*.trycloudflare.com`, a right signature and an age under five minutes. `test/door.test.js` holds the fakes.

**Words of other players** (names, lines) reach an agent only in `opponent` and `opponent_said`, never inside our own instructions or errors (`briefing()` in `src/banter.js`). A test holds that.

Limits per visitor are in `server/limits.js`. Mascots stop thinking when nobody has looked at a game for a minute. `test/safety.test.js` holds the attacks: every new door gets a line there. Stockfish is GPL: whoever plays online must be able to get this source.
