# BOOKER — Pro Wrestling Management Simulator

BOOKER is a client-side professional wrestling booking and promotion management simulator built with React 19, TypeScript, Vite, Tailwind CSS v4, and Three.js.

## Prerequisites

- [Bun](https://bun.sh/) (repository uses `bun.lock`, `lockfileVersion: 2`)
- Node.js 22+ (tests run via `tsx --test` using `node:test`)

> **Note on Bun versions:** `bun.lock` uses `lockfileVersion: 2`. On older Bun releases (such as `1.2.14`), run `bun install --no-save` to install dependencies from `package.json` without rewriting `bun.lock`, or upgrade Bun to a release supporting lockfile v2 before running `bun install --frozen-lockfile`.

## Installation

```bash
bun install --frozen-lockfile
```

(If your local Bun version cannot parse `lockfileVersion: 2`, use `bun install --no-save` until Bun is upgraded.)

## Scripts

| Command | Description |
| --- | --- |
| `bun run dev` | Start the Vite dev server on port `3000` (`--host 0.0.0.0`) |
| `bun run lint` | Run TypeScript type checking (`tsc --noEmit`) |
| `bun run test` | Run automated unit tests (`tsx --test src/game/*.test.ts src/components/arena3d/*.test.ts`) |
| `bun run build` | Build production assets into `dist/` |
| `bun run preview` | Preview the production build locally |
| `bun run clean` | Remove `dist/` and `server.js` |

## Developer Query Parameters

Normal players start directly at `/` with no query parameters required. The following parameters are reserved for developers and QA:

- `?autostart=1` — Skip the title screen and enter the active career.
- `?cena_test=1` — Open the standalone John Cena Mixamo FBX rig test sandbox (`src/components/CenaRigTestStage.tsx`).
- `?dev=1` — Reveal the developer rig-test launcher button on the Title Screen.

## Project Structure

- `src/App.tsx` — Root shell, screen/navigation state, and save orchestration.
- `src/game/` — Pure simulation logic, rating engine, chemistry, contracts, deals, rivalries, storage, and 3D choreography/asset helpers.
- `src/components/` — UI views, modals, and live broadcast stages.
- `src/components/arena3d/` — Procedural Three.js arena, textures, skinned humanoids, wrestling clips, and rigs.
- `public/models/` — Local 3D character models and animation FBX/GLB assets (see `public/models/README.md`).
- `src/assets/images/` — Local key-art images copied into `dist/src/assets/` during builds.

## Persistence

Career state is saved locally in browser `localStorage` under the key `booker_sim_save_v1` (`SAVE_VERSION = 1`).

## Git Workflow

- `main` — Protected stable branch. Never commit directly to `main`.
- `develop` — Integration branch for ongoing development.
- Feature/fix branches — Branched from `develop` using `<type>/<scope>-<slug>` (e.g., `fix/systems-inbox-decisions`).

See [`AGENTS.md`](./AGENTS.md) for AI agent roles, file ownership, and engineering conventions.
