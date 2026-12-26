# Rack configurator (Angular)

The Angular port of the rack configurator in [`../site/`](../site/), step 1 of
[`site/ROADMAP.md`](../site/ROADMAP.md). Same features, same look, same share links (`?c=`).
Built from [angular-21-standalone-template](https://github.com/wolf-361/angular-21-standalone-template):
see [ARCHITECTURE.md](./ARCHITECTURE.md) and [docs/adr/](./docs/adr/).

`site/` stays the published site until the Pages deploy switches to this app.

## Run it

```bash
bun install
bun start            # http://localhost:4200
```

`bun start` and `bun run build` first run `scripts/copy-assets.js`, which copies what the
OpenSCAD worker loads at run time into `public/` (gitignored):

- `hardware/3d-prints/rack-lib.scad` and `rack-frame.scad` → `public/scad/`
- `openscad-wasm`'s `openscad.js` (the WebAssembly is inlined) → `public/openscad/`
- `LiberationSans-Bold.ttf` → `public/fonts/`, from `fonts-liberation` on Debian/Ubuntu,
  `brew install --cask font-liberation` on macOS, or `FONT=/path/to/LiberationSans-Bold.ttf`.
  Without it the 3D preview fails to render; the rest of the page works.

## Commands

```bash
bun start             # dev server
bun run build         # production build into dist/rack-configurator/browser
bun run test          # unit tests (Vitest)
bun run test:ci       # unit tests with coverage
bun run test:e2e      # Playwright smoke test (starts the dev server)
bun run lint          # ESLint (with import boundaries)
bun run check:params  # options, labels and panels exist in the .scad model and match site/app.js
bun run format        # Prettier
```

## Where things are

```
src/app/features/configurator/
├── models/      # the rack, pure: catalogue, schema, rows, share links, validation, parts, edits,
│                # and the adapters' interfaces (ScadRenderer, RackViewer, FileSaver, ShareLocation)
├── services/    # RackStore (state, undo), RenderService (preview), PartsExportService (STL, zip),
│                # adapters: openscad.ts (+ worker), viewer.ts (three.js), download.ts, address-bar.ts
├── components/  # dumb panels: stack, inspector, options, picker, parts, issue-list
└── pages/       # configurator-page: binds the services to the panels, keys, drag and drop
```

See ARCHITECTURE.md for the layer rules. `models/share-link.spec.ts` round-trips links made by
`site/app.js` (`site-links.json`).

`models/site-links.json` comes from running `site/app.js` itself:
`node scripts/site-links.mjs ../site/app.js > src/app/features/configurator/models/site-links.json`.
