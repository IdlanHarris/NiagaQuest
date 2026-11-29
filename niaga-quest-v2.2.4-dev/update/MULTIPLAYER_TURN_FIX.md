# NiagaQuest v2.2.4 — Per-player turn control hotfix

## What changed
- The Roll Dice control is enabled only for the authenticated human who owns the active room-player record.
- The host browser runs NPC turns; non-host browsers do not run duplicate NPC turns.
- A player submits the game-state snapshot for their own turn through `save_room_game_state`.
- The database function verifies the acting room-player belongs to the caller, or that the caller is the host for an NPC turn.
- Realtime hydration is not echoed back as a second write.
- The full-screen spectator overlay was replaced with a non-interactive status indicator so it no longer blocks the active player's controls.

## Apply the update
1. Keep the current project as a backup.
2. Extract this ZIP into a new folder.
3. Copy your existing `.env.local` into the new project root. Do not share or commit it.
4. In Supabase SQL Editor, run `database/v2.2.4-multiplayer-game-state.sql` once. It replaces the previous two-argument host-only `save_room_game_state` function with the three-argument per-player version.
5. Run `npm install`, then `npm run dev`.
6. Test with two separate browser sessions:
   - When player A is active, only A's browser should have an enabled Roll Dice button.
   - After A completes their turn, player B's browser should receive the new state and enable its button.
   - When an NPC is active, only the host browser should run the automatic NPC turn.

## Scope and known limitations
This hotfix addresses turn ownership, dice-button availability, host-only NPC automation, and state persistence authorization. It does not yet synchronize every transient UI state (scenario popup, presentation, voting, modal open/close, dice animation) as a dedicated event stream. Test a full scenario turn before treating the multiplayer game as production-ready.

The database function checks which authenticated player is submitting a turn. It is a useful application-level guard for this development milestone, not a complete anti-cheat system for a public competitive game.
