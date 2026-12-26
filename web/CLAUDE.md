# CLAUDE.md

## Project

The rack configurator, Angular 21 standalone, ported from `../site/` (see README.md). Folder guide
in `ARCHITECTURE.md`, decisions in `docs/adr/`. Static site: no backend, no router, no auth.

## Commands

```bash
bun start             # copy assets into public/, dev server
bun run build         # copy assets, production build
bun run test          # unit tests via @angular/build:unit-test (vitest)
bun run test:e2e      # Playwright smoke test
bun run lint          # ESLint
bun run check:params  # schema.ts + catalogue.ts vs the .scad model and site/app.js
# devices come from device() in rack-lib.scad: scripts/catalogue.js writes models/devices.json
# (gitignored) on start, build, test and lint; add a device there, not in catalogue.ts
```

## Rules for this app

- Layers per ARCHITECTURE.md, enforced by ESLint: `models/` pure (no DOM, no three.js, no JSZip),
  `services/` state + adapters, `components/` dumb (inputs/outputs, never inject a service),
  `pages/` smart.
- The rack domain lives in `models/` (catalogue, schema, rack, share-link, validation, parts,
  labels, edits). Keep it in step with `hardware/3d-prints/rack-lib.scad` and, while it lives,
  `site/app.js` (`check:params` fails on drift).
- Share links must stay readable: `?c=` is base64 of the UTF-8 JSON of the state, keys in SCHEMA
  order. `share-link.spec.ts` round-trips links made by `site/app.js`.
- State changes go through `RackStore.update(fn)`, `fn` from `models/edits.ts` where it can: it
  clones, normalizes, saves the link, records undo and bumps the revision `RenderService` renders on.
- Browser APIs and libraries sit behind an interface + `InjectionToken` in `models/`, implemented in
  `services/`, provided in `app.config.ts` (or the page). Specs use the fakes in `services/testing.ts`.
- Signals throughout, `computed()` for derived state. No RxJS subscriptions.
- Colours and sizes are tokens in `src/styles/_tokens.scss`; the site's classes are in
  `src/styles/_site.scss` (global, ported as is until the new identity).

## Component selectors

- `app-*`: feature components; `ui-*`: shared components (`ui-seg`).
