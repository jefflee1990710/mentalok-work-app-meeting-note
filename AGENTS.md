# Meeting Notes

Project-scoped meetings, decisions and action items backed by the SDK database. Vite alone lacks host storage and lifecycle. Built with React, strict TypeScript, Vite and the Mentalok App SDK.

## Commands (Node 22.13+, npm 10 and Bun 1.3)

- Install `npm ci` from this root; retain the lockfile's SDK tarball in `vendor/`. Start Vite with `npm run dev`.
- Check `npm run typecheck`; build and pack with `npm run build`. Check the package with `npm run validate`.
- Suite: `npm test`. Single file: `bun test tests/commands.test.ts`.

## Source and conventions

- Start at `src/main.tsx`. Follow existing `@module` headers and `.js` suffixes on relative imports in `src/`. Keep `mentalok.json` capabilities aligned with `public/automation.json` and `public/automation.js`; edit sources, never `dist/`.
- `src/main.tsx` wires host services. `src/App.tsx` coordinates `src/MeetingEditor.tsx` and the meeting list. Keep note logic in `src/notes.ts` and translations in `src/i18n.ts`.
- Only the owning editor executes database commands via `src/commands.ts`. Preserve the shared durable receipt in `src/inbox.ts` so legacy and revision-bound deliveries cannot apply twice.
- Keep `src/meeting-items.ts` addresses aligned with checkboxes: a missing sequence denotes a Markdown task. `npm test` builds via `scripts/pack.mjs` before Bun; UI tests need Chrome or Chromium.
