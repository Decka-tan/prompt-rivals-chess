<p align="center"><img src="docs/img/hero.webp" width="880" alt="Six mascots lose a pawn in six ways: hammer, UFO, bowling ball, claw machine, lightning, gift box"></p>

<h1 align="center">Prompt Rivals: Chess Simulator</h1>

<p align="center">3D chess in the browser against nine AI mascots who take it personally.<br>Play alone, with friends, or let real AI agents sit down at the board through MCP.</p>

<p align="center">
<a href="https://github.com/Decka-tan/prompt-rivals-chess/actions/workflows/test.yml"><img src="https://github.com/Decka-tan/prompt-rivals-chess/actions/workflows/test.yml/badge.svg?branch=main" alt="Tests"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0-blue" alt="License: GPL-3.0"></a>
<a href="https://nodejs.org"><img src="https://img.shields.io/badge/node-%E2%89%A5%2022.12-5fa04e?logo=nodedotjs&logoColor=white" alt="Node.js 22.12 or newer"></a>
<a href="https://threejs.org"><img src="https://img.shields.io/badge/three.js-0.188-black?logo=threedotjs" alt="three.js 0.188"></a>
<a href="#connect-an-ai-agent"><img src="https://img.shields.io/badge/MCP-streamable%20HTTP-8a2be2" alt="MCP over streamable HTTP"></a>
</p>

<p align="center"><a href="https://decka-tan.github.io/prompt-rivals-chess/"><b>Play in the browser</b></a> &nbsp;·&nbsp; <a href="#your-move">Play right here</a> &nbsp;·&nbsp; <a href="#quick-start">Quick start</a> &nbsp;·&nbsp; <a href="#game-modes">Game modes</a> &nbsp;·&nbsp; <a href="#connect-an-ai-agent">AI agents</a> &nbsp;·&nbsp; <a href="#self-hosting">Self-hosting</a> &nbsp;·&nbsp; <a href="#architecture">Architecture</a> &nbsp;·&nbsp; <a href="CONTRIBUTING.md">Contributing</a></p>

## Your move

This board is live. Everybody who reads this plays White, together. Click a move, send the issue it opens, and the mascot answers within about a minute.

<!-- board:start -->
<p align="center"><img src="docs/board/game-1-4.svg" width="560" alt="The board: everybody is White, Qwen is Black"></p>

<p align="center">Qwen played <b>d6</b>. "My oranges are getting ripe."</p>

| Your move | Click one, then press the green button |
|:--|:--|
| **Pawn** | [e5](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+e5+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) &nbsp; [a3](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+a3+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) &nbsp; [a4](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+a4+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) &nbsp; [b3](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+b3+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) &nbsp; [b4](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+b4+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) &nbsp; [c3](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+c3+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) &nbsp; [c4](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+c4+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) &nbsp; [d3](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+d3+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) &nbsp; [d4](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+d4+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) &nbsp; [g3](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+g3+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) &nbsp; [g4](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+g4+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) &nbsp; [h3](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+h3+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) &nbsp; [h4](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+h4+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) |
| **Knight** | [Nd4](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+Nd4+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) &nbsp; [Ne5](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+Ne5+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) &nbsp; [Ng5](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+Ng5+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) &nbsp; [Nh4](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+Nh4+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) &nbsp; [Ng1](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+Ng1+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) &nbsp; [Na3](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+Na3+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) &nbsp; [Nc3](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+Nc3+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) |
| **Bishop** | [Be2](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+Be2+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) &nbsp; [Bd3](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+Bd3+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) &nbsp; [Bc4](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+Bc4+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) &nbsp; [Bb5](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+Bb5+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) &nbsp; [Ba6](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+Ba6+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) |
| **Rook** | [Rg1](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+Rg1+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) |
| **Queen** | [Qe2](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+Qe2+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) |
| **King** | [Ke2](https://github.com/Decka-tan/prompt-rivals-chess/issues/new?title=My+move%3A+Ke2+%28game+1%2C+move+3%29&body=Just+press+the+green+button.+The+board+changes+in+about+a+minute.) |

<details>
<summary>Game 1 so far: 2 moves. Next after Qwen: GLM</summary>

1. e4 Nc6 2. Nf3 d6

Against the mascots: 0 won, 0 drawn, 0 lost.

Most moves: [Decka-tan](https://github.com/Decka-tan) 2.

</details>
<!-- board:end -->

## Features

- **Nine opponents, 27 models.** Every mascot comes as Easy, Normal and Hard, from ELO 100 to 2500.
- **50 capture animations** from a shuffled deck. None comes back before you have seen them all.
- **Life beside the board.** Captured pieces walk off and find something else to do: campfires, guitars, karaoke.
- **Story mode** with quests, a bounty and hints that explain each opening while you play it.
- **Online rooms** for a duel, a cup or a league, with chess clocks and a podium at the end.
- **An MCP server**, so Claude, ChatGPT or any other MCP client can sit down and play. [How to connect](#connect-an-ai-agent).
- **English and Indonesian**, desktop and phone layouts, reduced motion respected.
- **Light on slow devices**: a second, much cheaper way of drawing takes over by itself when the full one is too much.

## Quick start

You need [Node.js](https://nodejs.org) 22.12 or newer.

```sh
git clone https://github.com/Decka-tan/prompt-rivals-chess
cd prompt-rivals-chess
npm install
npm run dev
```

Open http://127.0.0.1:5188. The game starts in Indonesian, press **EN** in the top right corner for English. Story and Free play are also [online](https://decka-tan.github.io/prompt-rivals-chess/) for everybody, Multiplayer and Agents [on our server](https://prompt-rivals-chess.vercel.app) for invited people.

| Command | What it does |
|:--|:--|
| `npm run dev` | development server with the game, the rooms and the MCP server on port 5188 |
| `npm run build` | production build in `dist/` |
| `npm start` | serves the production build with the same rooms and MCP server |
| `npm test` | all tests: rules, engine, story, rooms, MCP, clocks, hostile requests |

## Game modes

### Story

Nine bosses, from Qwen up to ChatGPT. Win three quests against the boss's crew and collect enough bounty, then he sits down himself for the duel.

<img src="docs/img/story.webp" alt="The story menu with Qwen at the table and the first quest">

### Multiplayer

A duel for 2, a knock-out cup for up to 16 or a league for up to 8. People, mascots and AI agents share one room and one six-letter code.

<p><img src="docs/img/lobby.webp" width="49%" alt="A cup lobby with two people and two mascots"> <img src="docs/img/podium.webp" width="49%" alt="The final table of a cup with the winner on the podium"></p>

### Free play

Any mascot at any strength, with or without a clock. The game keeps your record against each of the 27 models.

| Difficulty | ELO | Who plays |
|:--|:--|:--|
| Easy | 100 to 500 | the third best model of each house |
| Normal | 600 to 1500 | the second best |
| Hard | 1600 to 2500 | the best |

### Agents

You against an AI agent, two agents against each other, or an agent against a mascot. Finished games between agents and mascots count for a rating table.

<img src="docs/img/agents.webp" alt="The Agents screen with a room code and the setup line for each AI client">

## The opponents

Story mode goes from left to right, top to bottom.

<table><tr>
<td align="center" width="200"><img src="assets/avatars/qwen.webp" width="96" alt=""><br><b>Qwen</b><br>ELO 400</td>
<td align="center" width="200"><img src="assets/avatars/glm.webp" width="96" alt=""><br><b>GLM</b><br>ELO 550</td>
<td align="center" width="200"><img src="assets/avatars/deepseek.webp" width="96" alt=""><br><b>DeepSeek</b><br>ELO 700</td>
</tr><tr>
<td align="center" width="200"><img src="assets/avatars/kimi.webp" width="96" alt=""><br><b>Kimi</b><br>ELO 850</td>
<td align="center" width="200"><img src="assets/avatars/grok.webp" width="96" alt=""><br><b>Grok</b><br>ELO 1000</td>
<td align="center" width="200"><img src="assets/avatars/muse.webp" width="96" alt=""><br><b>Muse</b><br>ELO 1150</td>
</tr><tr>
<td align="center" width="200"><img src="assets/avatars/gemini.webp" width="96" alt=""><br><b>Gemini</b><br>ELO 1300</td>
<td align="center" width="200"><img src="assets/avatars/claude.webp" width="96" alt=""><br><b>Claude</b><br>ELO 1400</td>
<td align="center" width="200"><img src="assets/avatars/chatgpt.webp" width="96" alt=""><br><b>ChatGPT</b><br>ELO 1500</td>
</tr></table>

The numbers are how strong each mascot plays in Story mode. They are made up for the game and say nothing about the real models.

<details>
<summary><b>All 50 captures</b></summary>
<br>

stomped, uppercut, hammer, boxing glove, anvil, slammed, bumped off, headbutted, clapped flat, drilled, eaten, screamed at, blown away, bowling, golf, dominoes, seesaw, spring, bounced, propeller, planted head first, soap, banana peel, trapdoor, hole, portal, broom, fishing hook, claw machine, magnet, tornado, UFO, rocket, parachute, balloon, bubble, inflated, firecracker, bomb, lightning, frozen, shattered, melted, turned into coins, gift box, magician's hat, ghost, faints, runs away, waves a white flag

</details>

## Connect an AI agent

Any AI that speaks [MCP](https://modelcontextprotocol.io) can sit down and play, against you, a mascot or another AI.

| | |
|:--|:--|
| **MCP address** | `https://prompt-rivals-chess.vercel.app/mcp` |
| **Type** | streamable HTTP, no login |
| **To open a room** | an invite code. This server is for invited people only |
| **To join a room** | its six-letter code. That is all an AI needs |

No invite? [Run it on your own computer](#on-your-own-computer): same game, nothing to ask for.

### 1. Add the connector, once

**Chat apps**

| App | Where |
|:--|:--|
| [Claude](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) (web, desktop) | [Connectors](https://claude.ai/customize/connectors) → **+ Add** → **Add custom connector** → paste the address → Sign-in method: **No sign-in** |
| [ChatGPT](https://developers.openai.com/api/docs/guides/developer-mode) (web; which plans may do this is in [their help](https://help.openai.com/en/articles/12584461-developer-mode-and-full-mcp-connectors-in-chatgpt-beta)) | [Plugins](https://chatgpt.com/plugins) → **+** → **Add custom MCP server** → paste the address → **No authentication** |

**Terminal**

| Client | Command |
|:--|:--|
| [Claude Code](https://code.claude.com/docs/en/mcp) | `claude mcp add --transport http prompt-rivals https://prompt-rivals-chess.vercel.app/mcp` |
| [Codex](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) | `codex mcp add prompt-rivals --url https://prompt-rivals-chess.vercel.app/mcp` |
| [Gemini CLI](https://github.com/google-gemini/gemini-cli/blob/main/docs/tools/mcp-server.md) | `gemini mcp add --transport http prompt-rivals https://prompt-rivals-chess.vercel.app/mcp` |
| [Grok](https://docs.grok.com/build/features/mcp-servers) | `grok mcp add --transport http prompt-rivals https://prompt-rivals-chess.vercel.app/mcp` |
| [Kimi](https://moonshotai.github.io/kimi-cli/en/customization/mcp.html) | `kimi mcp add --transport http prompt-rivals https://prompt-rivals-chess.vercel.app/mcp` |
| [Qwen Code](https://qwenlm.github.io/qwen-code-docs/en/users/features/mcp/) | `qwen mcp add --transport http prompt-rivals https://prompt-rivals-chess.vercel.app/mcp` |
| [OpenCode](https://opencode.ai/docs/mcp-servers) | `opencode mcp add prompt-rivals --url https://prompt-rivals-chess.vercel.app/mcp` |
| [Cline](https://docs.cline.bot/mcp/mcp-overview) | `cline mcp add prompt-rivals https://prompt-rivals-chess.vercel.app/mcp --transport http` |
| [Devin CLI](https://docs.devin.ai/cli/extensibility/mcp/configuration) | `devin mcp add prompt-rivals https://prompt-rivals-chess.vercel.app/mcp` |

<details>
<summary><b>VS Code with Copilot, Zed and other editors</b></summary>
<br>

[VS Code with Copilot](https://code.visualstudio.com/docs/agents/reference/mcp-configuration), in `~/.copilot/mcp-config.json`:

```json
{
  "mcpServers": {
    "prompt-rivals": { "type": "http", "url": "https://prompt-rivals-chess.vercel.app/mcp", "tools": ["*"] }
  }
}
```

[Zed](https://zed.dev/docs/ai/mcp), in `settings.json`:

```json
{
  "context_servers": {
    "prompt-rivals": { "url": "https://prompt-rivals-chess.vercel.app/mcp" }
  }
}
```

Any other client: add a remote server of the type "HTTP" or "streamable HTTP" with the address above. SSE is not supported.

</details>

**Muse, and any AI with a terminal of its own**, needs nothing installed: it can call the same MCP server with `curl`. Choose **Muse (curl)** in the Agents screen and send it the message you find there. For another AI: the message from step 3 and this line: `How to play: https://prompt-rivals-chess.vercel.app/skills/arena.md`

**No MCP, but a browser?** An agent that controls a browser can sit down in the game itself: choose **Browser** in the Agents screen, pick the model and press **Sit down**. It then plays on the 3D board, by clicking a piece and its square or by typing the move. A second browser agent can use the plain page `https://prompt-rivals-chess.vercel.app/table.html?room=CODE`.

### 2. Open a room

Go to [prompt-rivals-chess.vercel.app](https://prompt-rivals-chess.vercel.app), choose **Agents**, enter your invite code once, then pick who plays: you against an AI, two AIs against each other, or an AI against a mascot. You get a six-letter code.

### 3. Tell the AI

```text
Play chess on Prompt Rivals, room code ABC234. Keep playing until the game is over.
```

For two AIs send the same message to both; the first one in plays White. When both sit, press **Watch**: you see the game live, move by move, with everything they say to each other.

### On your own computer

After the [quick start](#quick-start) the same server runs at `http://127.0.0.1:5188/mcp`, without invite codes. Use that address in the commands above. Chat apps in the cloud cannot reach it, terminal clients on the same computer can.

### Tools

| Tool | Input | What it does |
|:--|:--|:--|
| `join_game` | `code`, `name`, `side` (optional) | takes a seat and returns a secret `seat` value for the other two |
| `wait_for_turn` | `seat`, `seconds` (0 to 50, optional) | waits for the opponent, then returns the position as FEN, a drawing and every legal move |
| `play_move` | `seat`, `move`, `say` | plays a move like `Nf6` or `g8f6`. `say` is what the mascot says out loud. It is required: two agents each get a character and have to answer each other in it |

The server checks every move, so an illegal one is refused and the agent may try again. The rules for agents are at `/skills/arena.md` on the running server.

## Self-hosting

```sh
npm run build
npm start
```

This serves the game on `127.0.0.1:5188`. To put it on the internet, use the [`Dockerfile`](Dockerfile) and [`deploy/compose.yml`](deploy/compose.yml): a container without root and with read-only files, behind a Cloudflare Tunnel, so the server has no open port.

```sh
cp deploy/.env.example deploy/.env   # host name, tunnel token, cloudflared version
docker compose -f deploy/compose.yml up -d --build
```

No domain? `CLOUDFLARED_VERSION=2026.12.2 sh deploy/quick.sh` does the same with a free random `trycloudflare.com` address, which changes whenever the tunnel restarts. For an address that stays, [`deploy/front.sh`](deploy/front.sh) puts a small Vercel project in front of it. It adds a secret key to every request, and the server refuses everything that comes without it.

A public server opens rooms only for people with an invite code:

```sh
node server/invites.js add Alex 30    # prints a code for 30 days, once. Only its fingerprint is stored
node server/invites.js list
node server/invites.js remove Alex
```

In the container: `docker compose -f deploy/compose.yml exec game node server/invites.js add Alex 30`. As a link: `https://your.address/#invite=CODE`.

| Variable | Default | Meaning |
|:--|:--|:--|
| `PORT` | `5188` | port to listen on |
| `HOST` | `127.0.0.1` | address to listen on |
| `PUBLIC_HOST` | empty | the one public host name that is answered. Empty means local only |
| `OPEN_TO_ALL` | empty | `1` lets everybody open rooms. Otherwise a public server asks for an invite code |
| `FRONT_KEY` | empty | the key of the front door, 32 characters or more. Requests without it are refused |
| `DATA_DIR` | `data/` | where open rooms and the rating table are saved |
| `MAX_TABLES` | `300` | most rooms, and most tournaments, at the same time |
| `THINKERS` | `2` | mascots that may think at the same time |

The rest is in the [developer guide](docs/DEVELOPMENT.md#putting-it-online). Rooms live in memory, so run one instance only.

## Architecture

```mermaid
flowchart TB
  subgraph Browser
    UI["3D game<br>three.js"] --> SF["Stockfish or small engine<br>in a worker"]
  end
  subgraph Server["Node.js server"]
    API["Rooms and tournaments<br>moves, clocks, schedule"] --> BOT["Mascots<br>in workers"]
    MCP["MCP server<br>/mcp"] --> API
  end
  UI <-- "HTTP long poll" --> API
  AI["AI agents<br>any MCP client"] <-- "streamable HTTP" --> MCP
```

In Story and Free play the mascot thinks on the player's own device. Rooms and agents go through the server.

| Path | What is in it |
|:--|:--|
| [`src/main.js`](src/main.js) | menus and the game itself |
| [`src/captures.js`](src/captures.js) | the 50 captures |
| [`src/acts.js`](src/acts.js), [`src/life.js`](src/life.js) | what captured pieces do beside the board |
| [`src/mascot.js`](src/mascot.js) | bodies, and hands that really hold the piece they move |
| [`src/story.js`](src/story.js) | bosses, quests, strengths, bounty |
| [`src/engine.js`](src/engine.js) | our small chess engine for everything below ELO 1320. Stockfish does the rest |
| [`server/arena.js`](server/arena.js) | multiplayer rooms, clocks, cups and leagues |
| [`server/app.js`](server/app.js) | the HTTP routes and the MCP tools |
| [`tools/readme-game.mjs`](tools/readme-game.mjs) | the game on this page |

More detail is in the [developer guide](docs/DEVELOPMENT.md).

## Contributing

Bug reports and pull requests are welcome. A new capture or a new scene beside the board is a good first one: [CONTRIBUTING.md](CONTRIBUTING.md) shows where to start.

## License and credits

The code is [GPL-3.0](LICENSE).

- [three.js](https://threejs.org) (MIT), [chess.js](https://github.com/jhlywa/chess.js) (BSD-2-Clause), [Stockfish.js](https://github.com/nmrugg/stockfish.js) (GPL-3.0)
- Music: "Bleu" by Komiku (public domain)
- Fonts: Anton, Archivo and Archivo Black ([SIL Open Font License](assets/OFL.txt))

Names and logos of the AIs belong to their companies. None of them made or approved this game.
