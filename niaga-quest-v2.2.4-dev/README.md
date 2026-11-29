# NiagaQuest

**Project version: v2.2.3 (Part 5 checkpoint)**

NiagaQuest is a browser-based business learning board game built with Next.js, React and TypeScript.

## Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Available routes

- `/` — project landing page
- `/lobby` — game lobby
- `/game` — main board game
- `/admin` — Admin Controller dashboard

## Current project state — v2.2.3 Part 5

- Existing game flow, player turns, scenario handling, rewards, penalties, investment system and Admin Controller retained.
- Board allocation updated to 13 Scenario, 8 Investment, 6 Business Opportunity, 4 Reward and 4 Penalty plots.
- Normal plot category removed.
- Two new unique scenarios added to support the 13 scenario spaces.
- Business Opportunity plots support player ownership, recurring net income, NPC purchasing and an ownership portfolio (Part 4).
- Plot colours have been differentiated with high-contrast foreground text while retaining the existing indigo/purple visual direction.
- Each new game randomly assigns 13 unique scenarios to the 13 scenario plots.
- Each new game randomly assigns 8 unique Malaysian companies to the 8 investment plots; company assignment and fictional share prices remain fixed during that game.
- Scenario and company assignments are regenerated when the game is restarted.
- Runtime scenario assignments are passed to both the board display and landing-resolution logic, so the displayed plot and opened scenario always match.

## Current board allocation

| Plot type | Count |
|---|---:|
| Scenario | 13 |
| Investment | 8 |
| Business Opportunity | 6 |
| Reward | 4 |
| Penalty | 4 |
| **Total** | **35** |

## Versioning

Patch-level development updates increment the final version number: v2.2.1, v2.2.2, v2.2.3, and so on. v2.2.3 is being delivered in tested development checkpoints.

## v2.2.3 Part 3 — Custom Share Purchasing
- Human players can enter any positive whole-number share quantity.
- The investment modal previews the total purchase cost and remaining cash before confirmation.
- Purchases are limited by available cash and the 1,000-share per-company cap.
- Players can confirm or cancel before the turn proceeds.
- The reducer validates quantity, price, cash and the holding cap; NPC automatic purchases remain unchanged.

## v2.2.3 Part 4 — Business Opportunity System

- Added six configurable business assets with purchase prices and net income per completed round.
- Players can purchase an unowned business when landing on its plot, provided they have enough cash.
- Each business can have one owner; players may own multiple different businesses.
- Business income is automatically paid when the game advances to the next round.
- Business ownership and cumulative income are available from the Businesses portfolio.
- Owned business plots display the owner's name on the board.
- NPCs automatically purchase an available business only when they can pay and retain at least RM200 cash.
- Restarting the game clears all business ownership and income history.

Business income values are net of routine operating costs. No rent is charged when another player lands on an owned business.


## v2.2.3 Part 5 — Game Balance and Final Scoring

- Integrated final standings across achievement points, cash, investment holdings and business ownership.
- Final net worth is remaining cash plus current market value of investment shares plus the purchase value of owned businesses.
- Every RM100 of final net worth contributes 1 financial point.
- Finish bonuses reward race progress without overriding the strategy/economy: 1st +10, 2nd +8, 3rd +6, 4th +4, 5th +2.
- Final ranking uses total score; ties are broken by higher net worth, then earlier finish order.
- The results screen shows the champion, score breakdown, final net worth and remaining cash.


## v2.2.3 Part 6 — Readability and NPC Evaluation

- Removed the remaining starter-template dark-mode inversion classes from the landing page; NiagaQuest continues with one fixed colour palette.
- Brightened the primary scenario/presentation action buttons and adjusted their label colours for stronger contrast.
- Improved the NPC vote prompt and final-result confirmation panels with brighter surfaces and light text.
- Replaced basic NPC vote keyword counting with role-aware evaluation across business relevance, practical actions, reasoning, detail, measurability and risk planning. This remains a deterministic heuristic, not an AI language model.
- QR review: the current lobby supports a local room code and local player list, but no QR join flow. The Phase 2 change log records removal of a hard-coded Christy Ng test QR from the generic scenario popup; it does not document a completed player-scanning feature. A real QR join flow requires a shareable room URL and multiplayer room/session backend.

## Part 6 — Readability and Business References
- Primary scenario and presentation actions use white text on a saturated orchid button.
- NPC voting prompt and result confirmation surfaces have brighter indigo backgrounds.
- Scenario Business Insight includes a link to the intentionally empty Business References page at `/references`. No QR code or player-joining workflow is included.
- NPC evaluation is role-aware and rule-based.

## Part 7 — Admin content editor
The Admin Console now includes a Plot & Content Editor for all 35 board plots and the scenario bank. Plot titles/descriptions and reward/penalty effects can be edited; scenario titles, descriptions, questions and NPC sample answers can also be edited. Save Content stores the configuration in this browser's local storage. Refresh or start the game page to apply saved content. This remains a local prototype feature and does not synchronize across devices.

### Part 9 — Expanded Investment Market

Each existing Investment plot offers three randomly selected local companies. Players choose one company and purchase any valid whole-share quantity. The company catalogue includes additional Malaysian brands, with distinct monogram-based visual identities. All share prices and dividends are fictional gameplay values, not real securities or financial advice. See `V2.2.3-PART9-UPDATE.md`.


## Part 10 update

See `V2.2.3-PART10-UPDATE.md` for improved plot text readability, NPC proposal evaluation, and NPC investment/business decision rules.


## v2.2.4 Multiplayer development update

This development package includes the Supabase-backed lobby and the first shared gameplay-state layer.

### Included
- Anonymous Supabase player sessions.
- Room creation and joining through `create_game_room` and `join_game_room`.
- NPC add/remove through `add_room_npc` and `remove_room_npc`.
- Host-controlled room start through `start_game_room`.
- Lobby Realtime updates for player membership and room status.
- Automatic navigation of room members to `/game?room=<room-id>` after the host starts.
- Host-authoritative persistence of the runtime game snapshot (`players`, `currentPlayerIndex`, `turnSequence`, `round`, and `businessOwnerships`) in `game_states`.
- Realtime delivery of host game snapshots to other room members.

### Important limitation in this checkpoint
Multiplayer gameplay is currently host-authoritative: the host's browser runs the game logic and publishes shared runtime snapshots. Other room members see the shared board/runtime state in spectator mode. Per-player controls, synchronized scenario dialogs/voting, dice animation events, and cross-device admin editing are not yet implemented. This is a foundation checkpoint, not a claim that every gameplay interaction is fully multiplayer.

### Database setup
After the existing lobby SQL functions are installed, run:
`database/v2.2.4-multiplayer-game-state.sql`

This creates the host-only `save_room_game_state` RPC and adds `game_states` to the Supabase Realtime publication. Do not disable RLS.

### Run locally
1. Keep your existing `.env.local` with the Supabase URL and anon key.
2. Run `npm install`.
3. Run `npm run dev`.
4. Create a room, join from another browser, add/remove NPCs, then start the game.
5. Confirm both browsers navigate to the game page and that the non-host sees the host's board/runtime updates.

Keep this development branch separate from production `main` until the complete test pass.
