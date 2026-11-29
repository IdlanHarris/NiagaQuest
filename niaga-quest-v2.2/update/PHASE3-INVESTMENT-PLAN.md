# Phase 3 — Investment System

**Status: Implemented in NiagaQuest v2.2.2.**

## Implemented rules

- Exactly 8 investment plots on the 35-space board.
- Randomly assign 8 distinct companies from `data/malaysianCompanies.ts`.
- Assign fictional share prices from RM50 to RM100 per company at game initialization.
- Allow purchases in blocks of 10 or 100 shares.
- Maximum holding: 1,000 shares per company per player.
- Dividend: RM1 per share for each completed game round.
- NPC players automatically attempt to buy 10 shares when they land on an investment plot, provided they can afford it and remain within the holding cap.
- Each player has a portfolio showing holdings and cumulative dividends.

## Main implementation files

- `types/game.ts` — investment holding and market entry types; per-player portfolio state.
- `data/investmentConfig.ts` — investment rules and per-game market creation.
- `data/malaysianCompanies.ts` — Malaysian company seed data and unique random selection.
- `hooks/useGameReducer.ts` — purchase validation, cash deduction and round dividends.
- `app/game/page.tsx` — market assignment, landing flow, NPC purchases, portfolio entry point and restart handling.
- `components/game/InvestmentModal.tsx` — share purchase and player portfolio interface.
- `lib/initialGame.ts` — initial empty portfolio state for each player.

## Behaviour notes

- The human player can purchase shares only in the company assigned to the investment plot they land on. Closing the market completes that player's turn.
- NPCs make one automatic 10-share purchase attempt per investment-plot landing.
- Dividends are paid in the reducer when the existing turn engine advances the round, so each round payout is applied once.
- Restarting the game generates a new random company assignment and new fictional share prices, and resets player portfolios.
- The portfolio selector can inspect the holdings of any player, including NPC players.
