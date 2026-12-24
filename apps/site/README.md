# PROTOTYPE: visual direction for the kemptlint site

Throwaway. Never merge this into `main`.

**Question:** what should the kemptlint site look like?

**Verdict (2026-12-24):** variant A, the manual, in black and white with one red. Gaps are shown in the docs, not on the landing page. The logo is still to do.

- `/a`: Manual. The winner.
- `/b`: Source file. Not chosen.
- `/c`: Inspection sheet. The runner-up.

Run it:

    pnpm install && pnpm build
    pnpm --filter site-prototype prototype   # builds, then serves http://localhost:4321

The bar at the bottom, or the left and right arrow keys, switches between A and C and keeps the page type.
Convention pages are real Starlight pages, generated from `packages/kemptlint/src/conventions.ts`.
Only `no-any` and `no-enum` have a rationale, a good example and tool output. Both rationales are drafts.
