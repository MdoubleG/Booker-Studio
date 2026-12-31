# AGENTS.md — Booker Development Conventions & Multi-Agent Architecture

## Core Principles

1. **Preserve existing systems & assets:** Do not delete, replace, or introduce duplicate databases/systems without explicit approval.
2. **No paid services:** Do not add paid APIs, cloud services, or subscriptions without approval.
3. **Save compatibility:** Do not make breaking changes to `GameState` (`src/game/types.ts`) or `SAVE_VERSION` without approval and migration coverage in `src/game/storage.ts`.
4. **Minimal, focused changes:** One task per branch; keep bug fixes separate from refactors.
5. **Test-first bug fixes:** Before fixing a bug, inspect the implementation, add/update a regression test, implement the smallest safe fix, and run the verification suite.
6. **Never commit directly to `main`.**

## Verification Requirements

Every branch merged into `develop` must pass all three commands:

```bash
bun run lint
bun run test
bun run build
```

Never claim a check passed unless you actually executed it in the current state.

## Package Manager

- Use **Bun** (`bun.lock`).
- If the local Bun version cannot parse `bun.lock` (`lockfileVersion: 2`), use `bun install --no-save` to avoid rewriting the lockfile until Bun is upgraded.

## Specialist Roles & File Ownership

| Role | Exclusive Write Scope | Read-Only Dependencies | Responsibilities |
| --- | --- | --- | --- |
| **Game Systems Agent** | `src/game/engine.ts`, `rating.ts`, `chemistry.ts`, `deals.ts`, `factions.ts`, `history.ts`, `negotiation.ts`, `reactions.ts` | `types.ts`, `catalog.ts`, `seed.ts` | Simulation logic, booking, economy, contracts, championships, rivalries, progression. |
| **Database Agent** | `src/game/seed.ts`, `catalog.ts`, `portraits.ts`, `storage.ts` | `types.ts` | Wrestler database, roster structure, portrait links, save/load integrity, migrations. |
| **3D Development Agent** | `src/game/assetLoader.ts`, `mixamoClipAdapter.ts`, `arena3dDirector.ts`, `src/components/arena3d/*`, `Arena3DStage.tsx`, `ArenaStageCanvas.tsx`, `CenaRigTestStage.tsx`, `public/models/*` | `types.ts`, `catalog.ts` | Three.js renderer, GLB/FBX loading, Mixamo retargeting, Cena/CM Punk integration, arena presentation. |
| **UI/UX Agent** | `src/App.tsx`, `src/index.css`, `src/game/brandThemes.ts`, `src/game/format.ts`, `src/components/*.tsx` (excluding 3D stages) | `types.ts`, game engine exports | Views, navigation, dashboards, modals, responsive layout, accessibility. |
| **QA Agent** | `**/*.test.ts`, `package.json` test scripts, CI config | Entire codebase | Automated tests, regression checks, bug reproduction, build/typecheck verification. |
| **Lead Coordinator** | `README.md`, `AGENTS.md`, `package.json`, `vite.config.ts`, `tsconfig.json`, branch integration | Entire codebase | Task allocation, schema coordination (`types.ts`), conflict resolution, PR review, merging into `develop`. |

### Execution Mode

- When genuinely isolated workspaces (e.g., separate git worktrees/clones) are available, specialist agents with non-overlapping file ownership may run in parallel.
- In shared single-workspace environments where switching Git branches would collide, run Git-modifying specialist workstreams **sequentially** while reserving parallel delegation for read-only research/audits.

## Schema & Interface Contract

- Changes to `src/game/types.ts` must be coordinated by the **Lead Coordinator** before dependent workstreams start.
- `src/game/` simulation modules must remain pure and free of React/Three.js UI imports.
- 3D modules consume `ChoreographyFrame` and wrestler data without mutating `GameState` or accessing `localStorage`.

## Git Workflow

- `main`: Stable release snapshot. **Never commit directly.**
- `develop`: Active integration branch.
- Task branches: `<type>/<scope>-<slug>` created from `develop`.
  - Examples: `fix/systems-inbox-ledger`, `fix/systems-release-cleanup`, `fix/systems-card-validation`, `fix/systems-main-event-weight`, `chore/db-portraits-audit`.
- Merge completed, verified branches back into `develop` with `--no-ff` (or via PR on GitHub) so workstream history remains auditable.

## Stop-and-Ask Triggers

Request explicit user approval before:
- Destructive deletions (models, images, legacy dependencies, branches).
- Major architectural rewrites or replacing working gameplay systems.
- Save-breaking database/schema migrations (`SAVE_VERSION` bumps affecting existing saves).
- Introducing paid services, external APIs, or subscriptions.
- Merging `develop` into `main`.
