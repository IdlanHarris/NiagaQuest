# NiagaQuest v2.2 – Dedicated Admin Page

## Changes in this update
- Added a dedicated `/admin` route with Overview, Player Management and Game Testing sections.
- Removed the in-game Admin popup and its `AdminController` component.
- Replaced the in-game popup button with an Admin Dashboard link.
- Added a browser-local bridge that publishes the active game snapshot and receives player movement, player reset, scenario retry, retry-clear and microphone commands.

## How to test
1. Run `npm install` if dependencies are not installed, then `npm run dev`.
2. Open `/game` in one tab.
3. Open `/admin` in another tab in the same browser and on the same device.
4. Use the Admin Console to inspect players and run the available test controls.

## Limitations
- The admin controls affect only the game session open in another tab in the same browser/device.
- This is not a server-backed multi-user admin system and does not include authentication.
- The uploaded source archive's `PHASE1-CHANGES.md` states that share purchasing, ownership tracking and dividend distribution were not yet included. This merge preserves the uploaded source as provided; it does not add those investment mechanics or a content editor.

## Validation
- Source files were merged into the uploaded project. Run `npx tsc --noEmit`, `npm run lint` and `npm run build` in the local development environment to validate against your installed platform dependencies.
