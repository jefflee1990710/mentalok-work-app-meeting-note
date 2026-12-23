# Mentalok Meeting Notes

Standalone source for `mentalok.meeting-notes`. Use Node 22.13+, npm 10 and Bun 1.3 for tests. Run `npm ci`, `npm run typecheck`, `npm test`, and `npm run validate`. Tests rebuild the archive; `npm run build` alone produces `dist/app.mentalokapp`. The editor test uses installed Chrome/Chromium or `MENTALOK_BROWSER_EXECUTABLE` and skips when missing.

`npm run dev` starts Vite. Storage, lifecycle and the `current_meeting` and `append_note` tools need a Work host. Tests exercise the editor with a local bridge and the worker with JSON snapshots, not Desktop installation policy. No model or workspace credentials are needed.

Keep both versioned SDK tarballs with the lockfile. Semver dependencies resolve to these local npm packs via SHA-512-pinned lock entries until registry publication. Do not regenerate the lock without the archives. MIT license; third-party packages retain their own terms.
