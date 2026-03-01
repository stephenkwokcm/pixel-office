# pixel-office

A **read-only**, publicly-safe pixel-art dashboard that shows what your AI agents are doing — in real time, inside a tiny animated office.

Built with Bun + Hono + Phaser 3. Zero write endpoints. Zero authentication needed.

## Security Model

**This server is read-only by design.** There are no POST, PUT, PATCH, or DELETE endpoints. The entire API surface is three GET routes:

| Endpoint | Description |
|----------|-------------|
| `GET /` | Pixel office UI |
| `GET /health` | `{ status: "ok", timestamp }` |
| `GET /agents` | Agent roster (read from `agents.json`) |

Because nothing can be written through HTTP, it is safe to expose publicly with no authentication. The filesystem is the only trust boundary: agent processes write to `agents.json` on the same machine, and the server reads it.

```
[ Agent process ] --writes--> agents.json <--reads-- [ Bun server ] --serves--> [ Browser ]
```

## Quick Start

```bash
bun install
bun run start
# http://localhost:18791
```

## Updating Agent State

Agents update their state by writing directly to `agents.json`. A CLI helper is included:

```bash
# Set main agent to "writing" state
bun run scripts/push-state.ts main writing "Working on the report"

# Set back to idle
bun run scripts/push-state.ts main idle "Standing by"

# Add a guest agent
bun run scripts/push-state.ts agent_helper researching "Investigating issue #42"
```

Any process that can write JSON can update agent state — no HTTP API needed.

## `agents.json` Format

```json
[
  {
    "agentId": "main",
    "name": "Star",
    "isMain": true,
    "state": "writing",
    "detail": "Working on the report",
    "updatedAt": "2026-03-01T10:30:00.000Z",
    "avatar": null
  }
]
```

Valid states: `idle`, `writing`, `researching`, `executing`, `syncing`, `error`

## Configuration

All display text is driven by `office.config.json` — office name, state labels, bubble texts. Swap the file to localize to any language.

## Architecture

```
pixel-office/
  agents.json               # Agent state (written by agents, read by server)
  office.config.json        # Display config (name, labels, bubble texts)
  src/
    index.ts                # Hono app entry point
    config.ts               # Config loader
    lib/
      types.ts              # TypeScript interfaces
      state.ts              # State normalization + area mapping
      agents.ts             # Read agents.json + auto-offline cleanup
    routes/
      health.ts             # GET /health
      agents.ts             # GET /agents
    middleware/
      no-cache.ts           # Cache-Control headers
  public/
    index.html              # UI shell
    game.js                 # Phaser 3 game logic
    layout.js               # Coordinate/depth config
    assets/                 # Sprites + fonts
  scripts/
    push-state.ts           # CLI state updater
```

## Credits

Pixel art and sprite assets from [Star-Office-UI](https://github.com/ringhyacinth/Star-Office-UI). Rebuilt as a read-only Bun + TypeScript server.
