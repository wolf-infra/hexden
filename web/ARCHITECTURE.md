# Architecture Guide

The configurator follows the structure of the owner's Angular projects
([wolf-361/portfolio](https://github.com/wolf-361/portfolio), built from the same
[template](https://github.com/wolf-361/angular-21-standalone-template)): **feature first**, code
grouped by business domain, not by technical type. The rules below are the portfolio's, as its
`ARCHITECTURE.md`, `CLAUDE.md`, `eslint.config.js` and ADRs state them; the last section says how a
static page with no backend applies them.

---

## The rules

1. **Three pillars** in `src/app/` ([ADR-0001](./docs/adr/0001-feature-first-architecture.md)):
   `core/` (singletons loaded once: layout, theme, interceptors), `shared/` (reusable, no feature
   affinity), `features/` (one folder per domain).
2. **One layout per feature**: `models/` (types and pure logic), `services/` (data and signal state),
   `guards/` (optional), `components/` (dumb), `pages/` (smart, connected to a route or the root).
3. **Imports** go one way, enforced by `eslint-plugin-boundaries`: features may use `core` and
   `shared`; `shared` uses nothing else; `core` only `shared`; features don't import each other
   (cross-feature types go to `shared/models/`).
4. **Pages are smart, components are dumb.** Pages inject services and pass data down; components
   take `input()`s and emit `output()`s, and never inject a service. `shared/` components are dumb
   too, selector `ui-*`; feature and core components are `app-*`.
5. **Signals are the state primitive** ([ADR-0003](./docs/adr/0003-signals-as-state-primitive.md)):
   `signal()` in a service for state, `computed()` for derived state, no RxJS subscriptions in
   components. Services keep their writable signals private and expose `asReadonly()` views and
   methods.
6. **Contracts are injection tokens.** Where a feature needs something it shouldn't build itself, a
   model file declares an interface and an `InjectionToken`, and `app.config.ts` provides the
   implementation (the portfolio's `PROJECT_TITLE_PROVIDER`).
7. **Standalone only** ([ADR-0002](./docs/adr/0002-standalone-components-only.md)); `app.config.ts`
   is the one place for providers.
8. **File names have no type suffix** ([ADR-0010](./docs/adr/0010-file-naming-conventions.md)):
   `rack-store.ts` holds `RackStore`, `viewer.ts` holds `ViewerService`. Members are ordered private,
   protected, public fields, constructor, then methods (`@typescript-eslint/member-ordering`).
9. **Tests**: Vitest unit tests next to the code (`*.spec.ts`,
   [ADR-0007](./docs/adr/0007-vitest-over-karma.md)), Playwright for the browser
   ([ADR-0008](./docs/adr/0008-playwright-for-e2e.md)).

## Layers in `features/configurator/`

| Layer         | Holds                                                                                                                 | May import                        |
| :------------ | :-------------------------------------------------------------------------------------------------------------------- | :-------------------------------- |
| `models/`     | the rack domain, pure: catalogue, SCHEMA, rows, share-link codec, validation, parts list, edits; adapter interfaces   | `models`, `shared`                |
| `services/`   | state and use cases (`RackStore`, `RenderService`, `PartsExportService`); adapters (OpenSCAD worker, three.js, files) | `models`, `services`, `shared`    |
| `components/` | dumb panels: stack, picker, inspector, options, parts, issue-list                                                     | `models`, `components`, `shared`  |
| `pages/`      | `configurator-page`: provides the services, binds them to the panels, keys, drag state                                | everything in the feature, `core` |

`eslint.config.js` enforces the table (`boundaries/dependencies`, with the TypeScript resolver so
imports actually resolve), and `no-restricted-imports` keeps three.js, JSZip and Angular (other
than `@angular/core` for tokens) out of `models/`.

```text
src/app/
├── app.config.ts                 # providers: the adapters behind their tokens
├── shared/components/seg/        # ui-seg, the segmented control
└── features/configurator/
    ├── models/
    │   ├── catalogue.ts          # devices (from devices.json), their labels, panels, picker categories
    │   ├── devices.json          # written from device() in rack-lib.scad by scripts/catalogue.js (gitignored)
    │   ├── rack.ts               # RackState, rows, derived values, normalize
    │   ├── schema.ts             # SCHEMA (options), presets
    │   ├── share-link.ts         # ?c= codec, untrusted-input loader, initial state
    │   ├── validation.ts         # issues and their fixes
    │   ├── parts.ts              # parts list, filaments, zip paths
    │   ├── labels.ts             # what the panels show
    │   ├── edits.ts              # what a user can do to a rack, drag rules
    │   ├── scad.ts               # OpenSCAD params, worker messages, ScadRenderer + SCAD_RENDERER
    │   ├── rack-viewer.ts        # RackViewer + RACK_VIEWER
    │   ├── file-saver.ts         # FileSaver + FILE_SAVER
    │   └── share-location.ts     # ShareLocation + SHARE_LOCATION
    ├── services/
    │   ├── rack-store.ts         # state, selection, undo/redo, toast, share link
    │   ├── render.ts             # preview pipeline: status, BOM, model errors, blocked
    │   ├── parts-export.ts       # one STL, or every STL in a zip
    │   ├── openscad.ts           # ScadRenderer: job queue on openscad.worker.ts
    │   ├── viewer.ts             # RackViewer: the three.js stage
    │   ├── download.ts           # FileSaver: <a download>, JSZip
    │   ├── address-bar.ts        # ShareLocation: location + history.replaceState
    │   └── testing.ts            # fakes of the four adapters, for the specs
    ├── components/               # stack, picker, inspector, options, parts, issue-list
    └── pages/configurator-page/
```

## Data flow

```
             inputs                                      outputs (edits, selection, drops)
 panels  ◀───────────── configurator-page ◀──────────────────────────────────────── panels
                              │ calls
                              ▼
 RackStore.update(fn): clone → fn (models/edits) → normalize → ShareLocation.replace(?c=)
                       → undo snapshot → revision++
                              │ effect, 400 ms
                              ▼
 RenderService: scadParams per shown group → ScadRenderer (worker) → RackViewer.setMesh
 PartsExportService: ScadRenderer per part → FileSaver.save / saveZip
```

## How a static, backend-less app applies the rules

- **No HTTP layer.** The portfolio's data services read with `httpResource()` through an
  `ApiService`. There is no API here: the "remote" is the OpenSCAD worker, the address bar and the
  user's downloads folder. Each is an adapter in `services/` behind an interface and an
  `InjectionToken` in `models/` (rule 6), provided in `app.config.ts`; the three.js viewer is bound
  in the page (`useExisting: ViewerService`) because it lives and dies with the canvas. Specs swap
  all four for the fakes in `services/testing.ts`.
- **Page-scoped services.** The portfolio's services are `providedIn: 'root'`. `RackStore`,
  `RenderService`, `PartsExportService` and `ViewerService` are provided by the page instead, so
  the state and the WebGL context go with it; the stateless adapters stay in root.
- **Use cases are services.** The portfolio has no use-case or facade classes, and neither does this
  app: the logic that needs no Angular is a pure function in `models/` (`edits.ts`,
  `validation.ts`, `parts.ts`), and the services orchestrate it with signals.
- **Wide panels, still dumb.** The inspector would need a dozen outputs, one per field. It emits one
  `edit` output carrying a function from `models/edits.ts` (`(s) => setMiddle(s, i, 'caddy')`), which
  the page hands to `RackStore.update`. The panel decides nothing about state; the domain function
  is unit tested.
- **No router, no `core/` yet.** One page, mounted by `app.ts`; `?c=` is the only URL state.
  `core/` is empty: there is no global layout, auth or theme service (the theme follows the system).

## Theming

Design tokens live in `src/styles/_tokens.scss` (the site's palette, light and dark); `styles.scss`
emits them as CSS custom properties, dark when the system asks for it (`prefers-color-scheme`, or
`data-theme` on `<html>`). Material's theme follows the same scheme. The site's classes are in
`src/styles/_site.scss`, global, until the new identity replaces them.

## FAQ

| Question                                      | Answer                                                        |
| :-------------------------------------------- | :------------------------------------------------------------ |
| A new option                                  | `models/schema.ts` (and the .scad model: `check:params`)      |
| A new device                                  | `device()` in rack-lib.scad; its name and note in `LABELS`    |
| A new rule on what prints                     | `models/validation.ts`, with a fix if there is an obvious one |
| Something the user does to a U                | a function in `models/edits.ts`, emitted by a panel           |
| State several panels read                     | a signal in a page-provided service, passed down as an input  |
| A browser API or library (storage, clipboard) | an interface + token in `models/`, an adapter in `services/`  |
| A small UI piece for this feature             | `components/`, inputs and outputs only                        |
| A UI piece another feature could use          | `shared/components/`, `ui-*`                                  |
