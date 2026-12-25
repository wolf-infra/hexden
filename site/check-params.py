#!/usr/bin/env python3
"""CI: every option the website sends to OpenSCAD must exist in the .scad files, and every
device it offers must be in the device library with the same dimensions. Keeps the site and
the model in step."""
import re, sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
app = (root / "site/app.js").read_text()
scad = (root / "hardware/3d-prints/rack-lib.scad").read_text() + (root / "hardware/3d-prints/rack-frame.scad").read_text()
keys = set(re.findall(r'\{ key: "(\w+)"', app)) - {"colors"}
keys |= {"layout", "show_sides", "part", "detail", "piece", "right", "base", "grip", "slot", "back", "front", "name", "device", "logo_svg",
         "size", "units", "tray_lip", "keystone_ports", "bay", "cradle", "bricks", "solid", "tie"}
missing = sorted(k for k in keys if not re.search(rf"^\s*{k}\s*=", scad, re.M))
nums = lambda t: [float(x) for x in t.split(",")]
site = {k: nums(d) for k, d in re.findall(r'\{ k: "([\w-]+)"[^\n]*?dims: \[([^\]]*)\]', app)}
model = {k: nums(d) for k, d in re.findall(r'name == "([\w-]+)" \? \[([\d., ]+)\]', scad)}
problems = [f"site option not in the model: {k}" for k in missing]
problems += [f"site device not in the model: {k}" for k in site if k not in model]
problems += [f"{k}: site {site[k]} but the model has {model[k]}" for k in site if k in model and site[k] != model[k]]
problems += [f"model device not on the site: {k}" for k in model if k not in site]
panels = set(re.findall(r'\{ k: "([\w-]+)"', app)) - set(site) - {"custom", "empty"}
problems += [f"site panel not in the model: {k}" for k in panels if f'"{k}"' not in scad]
print("\n".join(problems))
print(f"{len(keys)} options, {len(site)} devices, {len(panels)} panels checked")
sys.exit(1 if problems else 0)
