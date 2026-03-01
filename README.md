# pixel-office

An [OpenClaw](https://github.com/anthropics/openclaw) plugin that provides a **read-only**, publicly-safe pixel-art dashboard showing what your OpenClaw agents are doing — in real time, inside a tiny animated office.

Built with Bun + Hono + Phaser 3. Zero write endpoints. Zero authentication needed.

## OpenClaw Integration

pixel-office is powered by an **OpenClaw hook** that automatically writes agent state to `agents.json`. The hook fires on every agent lifecycle event from the OpenClaw gateway — no polling, no manual setup per provider.

```
[ OpenClaw gateway ] --hook events--> [ pixel-office hook ] --writes--> agents.json <--reads-- [ pixel-office server ] --serves--> [ Browser ]
```

This works with **any provider** behind OpenClaw (Claude Code, Codex, Gemini CLI, etc.) because the gateway emits the same events regardless of the underlying AI agent.

### Setup

1. The hook is installed at `~/.openclaw/hooks/pixel-office/`
2. Enable it in `~/.openclaw/openclaw.json`:
   ```json
   "hooks": {
     "internal": {
       "entries": {
         "pixel-office": { "enabled": true }
       }
     }
   }
   ```
3. Restart the gateway: `openclaw gateway restart`
4. Start pixel-office: `bun run start`

### Event → State Mapping

| OpenClaw Event | pixel-office State | Meaning |
|---|---|---|
| `agent:bootstrap` | `idle` | New agent session started |
| `message:received` | `researching` | Agent received a new prompt/task |
| `message:sent` | `writing` | Agent is responding/working |
| `command:stop` | *(removed)* | Agent stopped |
| `command:reset/new` | `idle` | Session reset |
| *(2 min no activity)* | `idle` | Auto-idle timeout |
| *(5 min no activity)* | *(removed)* | Auto-cleanup |

### Multi-Agent Support

Each OpenClaw session key becomes a separate agent in `agents.json`. Main sessions get `isMain: true`, while ACP/subagent sessions get `isMain: false` — so you see all concurrent agents in the office at once.

### Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PIXEL_OFFICE_DIR` | `~/Documents/pixel-office` | Directory containing `agents.json` |

## Security Model

**This server is read-only by design.** There are no POST, PUT, PATCH, or DELETE endpoints. The entire API surface is three GET routes:

| Endpoint | Description |
|----------|-------------|
| `GET /` | Pixel office UI |
| `GET /health` | `{ status: "ok", timestamp }` |
| `GET /agents` | Agent roster (read from `agents.json`) |

Because nothing can be written through HTTP, it is safe to expose publicly with no authentication. The filesystem is the only trust boundary.

## Quick Start

```bash
bun install
bun run start
# http://localhost:18791
```

## Manual Testing

With the hook installed, agents appear automatically. For manual testing, a CLI helper is included:

```bash
# Set main agent to "writing" state
bun run scripts/push-state.ts main writing "Working on the report"

# Set back to idle
bun run scripts/push-state.ts main idle "Standing by"

# Add a guest agent
bun run scripts/push-state.ts agent_helper researching "Investigating issue #42"
```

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
  agents.json               # Agent state (written by OpenClaw, read by server)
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

Pixel art and sprite assets from [Star-Office-UI](https://github.com/ringhyacinth/Star-Office-UI). Rebuilt as a read-only Bun + TypeScript server for the OpenClaw ecosystem.
