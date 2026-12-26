#!/usr/bin/env python3
"""CI: the Angular app's options (models/schema.ts) and the parameters it sends must exist in the
.scad files, like site/check-params.py checks site/app.js. Its devices come from device() in
rack-lib.scad (scripts/catalogue.js), so here only their labels are checked: none for a device the
model doesn't have; a device without one is listed, the app falls back to its model comment.
While site/ lives, both must offer the same options and panels."""
import pathlib, re, sys

root = pathlib.Path(__file__).resolve().parents[2]
scad = (root / "hardware/3d-prints/rack-lib.scad").read_text() + (root / "hardware/3d-prints/rack-frame.scad").read_text()
models = root / "web/src/app/features/configurator/models"
EXTRA = {"layout", "show_sides", "part", "detail", "piece", "right", "base", "grip", "slot", "back", "front", "name", "device", "logo_svg",
         "size", "units", "tray_lip", "keystone_ports", "bay", "cradle", "bricks", "solid", "tie"}

keys = set(re.findall(r"""\{\s*key:\s*["'](\w+)["']""", (models / "schema.ts").read_text())) - {"colors"}
catalogue = (models / "catalogue.ts").read_text()
block = catalogue[catalogue.index("const LABELS"):catalogue.index("};", catalogue.index("const LABELS"))]
labels = set(re.findall(r"""^\s*["']?([a-z][\w-]*)["']?:\s*\[""", block, re.M))
panels = set(re.findall(r"""^\s*\[\s*'([\w-]+)',\s*'""", catalogue[catalogue.index("const PANEL_ITEMS"):], re.M))
device_block = scad[scad.index("function device(name) ="):scad.index('name == "custom"')]
devices = set(re.findall(r'name == "([\w-]+)" \?', device_block))

problems = [f"web option not in the model: {k}" for k in sorted(k for k in keys | EXTRA if not re.search(rf"^\s*{k}\s*=", scad, re.M))]
problems += [f"web label for a device the model doesn't have: {k}" for k in sorted(labels - devices)]
problems += [f"web panel not in the model: {k}" for k in sorted(panels - {"empty"}) if f'"{k}"' not in scad]
for k in sorted(devices - labels): print(f"note: no web label for {k}, it shows its model comment")

site = root / "site/app.js"
if site.exists():
    app = site.read_text()
    site_keys = set(re.findall(r"""\{\s*key:\s*["'](\w+)["']""", app)) - {"colors"}
    site_items = set(re.findall(r'\{ k: "([\w-]+)"', app))
    site_panels = site_items - set(re.findall(r'\{ k: "([\w-]+)"[^\n]*?dims:', app)) - {"custom"}
    problems += [f"option only in {w}: {k}" for w, ks in (("web", keys - site_keys), ("site", site_keys - keys)) for k in sorted(ks)]
    problems += [f"panel only in {w}: {k}" for w, ks in (("web", panels - site_panels), ("site", site_panels - panels)) for k in sorted(ks)]
    problems += [f"site device not in the model: {k}" for k in sorted(site_items - site_panels - {"custom"} - devices)]

for p in problems: print(p)
print(f"{len(keys | EXTRA)} options, {len(devices)} devices from the model, {len(panels)} panels checked"
      + (", same as site/app.js" if site.exists() and not problems else ""))
sys.exit(1 if problems else 0)
