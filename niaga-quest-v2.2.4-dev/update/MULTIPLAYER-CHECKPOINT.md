# NiagaQuest v2.2.4 — Multiplayer checkpoint

## Included in this package

- Supabase-backed room create/join and NPC management (the lobby functions already installed in your project).
- Lobby Realtime subscription for player changes and room status.
- Starting a room now navigates the host and other connected members to `/game?room=<room-id>`.
- First shared gameplay snapshot: player data, positions, money, scores, investments, current player index, turn sequence, round, and business ownerships are stored in `game_states`.
- Host is authoritative in this checkpoint. Other members see a live spectator view; their local controls are blocked to prevent conflicting writes.

## Required one-time database step

Run `database/v2.2.4-multiplayer-game-state.sql` in Supabase SQL Editor. It installs `save_room_game_state` and adds `game_states` to Realtime.

## Important scope boundary

This is not yet full per-player multiplayer. Scenario/voting modal state, dice animation, random board assignments, and admin changes are not yet persisted. The host currently operates gameplay; other players watch the synchronized runtime state. These are the next development tasks.

## Local setup

- Keep `.env.local` from your existing v2.2.4 folder; it is intentionally not included.
- Extract this ZIP into a new folder or replace the project files after backing up your current folder.
- Run `npm install`, then `npm run dev`.
- Test room creation/join, NPC add/remove, start game, and host movement updates in two browser sessions.
- Keep changes on `v2.2.4`; do not merge to `main` until testing is complete.
