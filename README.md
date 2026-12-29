# Mentalok Meeting Notes

Standalone source for `mentalok.meeting-notes`. Use Node 22.13+, npm 10 and Bun 1.3 for tests. Run `npm ci`, `npm run typecheck`, `npm test`, and `npm run validate`. Tests rebuild the archive; `npm run build` alone produces `dist/app.mentalokapp`. The editor test uses installed Chrome/Chromium or `MENTALOK_BROWSER_EXECUTABLE` and skips when missing.

`npm run dev` starts Vite. Storage, lifecycle and the `current_meeting` and `append_note` tools need a Work host. Tests exercise the editor with a local bridge and the worker with JSON snapshots, not Desktop installation policy. No model or workspace credentials are needed.

The lockfile pins the vendored `@mentalok.io/app-sdk@0.10.0` archive with a SHA-512 integrity check. This app has no recorder or transcription event feed. Paste the transcript and confirm recording and transcription have finished. Opting in before confirmation queues a meeting reference once; resend is manual. MIT license; third-party packages retain their own terms.

On Linux CI, install Chrome or Chromium and its system libraries. `playwright-core` does not install a browser automatically. Run `export MENTALOK_BROWSER_EXECUTABLE="$(command -v google-chrome || command -v chromium)"` and `test -x "$MENTALOK_BROWSER_EXECUTABLE" && npm test` to fail rather than skip when the browser is missing.
