# Issue: OpenClaw Hook Not Firing Reliably

## Summary

The pixel-office OpenClaw hook (`~/.openclaw/hooks/pixel-office/`) registers successfully but the handler function is never called on most gateway restarts. The hook worked briefly on one gateway instance then stopped on subsequent restarts.

## Root Cause

OpenClaw's bundler (rolldown) duplicates `src/hooks/internal-hooks.ts` into 4 separate chunk files, each with their own isolated `handlers` Map:

- `dist/entry.js`
- `dist/subsystem-CGE2Gr4r.js`
- `dist/subsystem-64KmiDyq.js`
- `dist/subsystem-DypCPrmP.js`

Hook registration (via `registerInternalHook()`) happens through `entry.js`, but event dispatch (via `triggerInternalHook()`) happens through one of the `subsystem-*.js` files. Since these are separate Maps, registered hooks are invisible to the trigger path.

## Evidence

- Hook shows as registered in gateway logs: `[hooks:loader] Registered hook: pixel-office -> agent:bootstrap, message:sent, message:received, command`
- Gateway logs show `loaded 7 internal hook handlers` (correct count)
- Adding `console.log` to `triggerInternalHook` in `entry.js` shows it is never called — events are dispatched through `subsystem-CGE2Gr4r.js` instead
- A temporary fix using `globalThis.__openclaw_internal_hook_handlers ??= new Map()` in all 4 files made the hook work (handler fired, wrote to agents.json) — but patching dist files is not a permanent solution

## Affected Events

- `agent:bootstrap` — worked intermittently
- `message:sent` — never fired to the hook handler
- `message:received` — fired once when the globalThis fix was active
- `command` — untested

## What the Hook Should Do

The hook at `~/.openclaw/hooks/pixel-office/handler.js` maps gateway events to pixel-office agent states:

| Event | State | Meaning |
|---|---|---|
| `agent:bootstrap` | `idle` | New agent session started |
| `message:received` | `researching` | Agent received a new prompt |
| `message:sent` | `writing` | Agent is responding |
| `command:stop` | *(remove)* | Agent stopped |
| `command:reset/new` | `idle` | Session reset |
| *(2 min no activity)* | `idle` | Auto-idle |
| *(5 min no activity)* | *(remove)* | Auto-cleanup |

## Files (Not Yet Committed)

The hook files were tested but removed due to this issue:

- `~/.openclaw/hooks/pixel-office/HOOK.md` — frontmatter subscribing to events
- `~/.openclaw/hooks/pixel-office/handler.js` — CommonJS handler following agent-monitor pattern

## Possible Fixes

1. **Upstream (OpenClaw repo):** Fix the bundler config to mark `internal-hooks.ts` as a shared singleton, preventing code duplication across chunks
2. **Workaround:** Use `globalThis` to share the handlers Map across all chunk files (requires patching dist files after every npm update)
3. **Alternative approach:** Skip the hook system entirely; use a watcher script that tails the gateway structured log (`/tmp/openclaw/openclaw-*.log`) and writes to `agents.json` based on `embedded run start`/`embedded run done` events

## Related

- OpenClaw hooks docs: https://docs.openclaw.ai/automation/hooks
- Bundled hooks issue: https://github.com/openclaw/openclaw/issues/11331
- Hook system discussion: https://github.com/openclaw/openclaw/discussions/20575
