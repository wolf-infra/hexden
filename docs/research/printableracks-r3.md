# Competitive research: PrintableRacks R3 and others (2026-12-21)

**R3** = PrintableRacks' 10-inch cabinet frame (https://printableracks.com/racks/printableracks-r3/):
4–10U, 230 mm deep, 12 M6 screws + 84 square nuts + 32 glued magnets; ~1.3 kg / 32.7 h at 6U;
needs a ≥ 256 mm bed; PETG/ASA; marked Draft ("Not printed yet"); CC BY-NC-SA 4.0; print kits
(3MF for Bambu/Orca/Prusa, STL, STEP) behind a free account. One of 17 frames in their builder.

**Their builder:** pick a frame → add parts → print/buy list. ~166 categorised entries in the
bundle (networking 75, compute 30, storage 28, accessories 19, power 8, shelves/panels/cooling);
generic fallbacks ("1-litre mini PC (generic)"); "Submit a part" form; Pro (paid): import your own
STL/3MF/STEP with measurements, made-to-order mounts. Search by name/brand/size; flip front/rear
with a depth-sum check; fit checks (width, U clash, headroom, depth, load) with corner badges;
power and weight totals; undo; 10 starter builds; save to browser/account; share links; CSV/JSON
export. Site: hero "Plan your homelab rack before you print", frame comparison, FAQ, guides,
/sizes/, rack-fit calculator, device database, German version. Money: Amazon affiliate + Pro.
~2 MB React + three.js.

| | PrintableRacks | Geerling Mini Rack | Lab Rax | rackstack | HexDen |
|---|---|---|---|---|---|
| Landing/hero | yes | video + photos | article + video | README render | none (tool only) |
| Real build photos | none for R3 | many | yes | render | none |
| Configurator | 17 frames, ~1k parts | curated lists | MakerWorld | edit OpenSCAD | live OpenSCAD geometry, styles, vents, colours, logo |
| Device library | 160+ in 8 cats | tables | accessories | catalogue | 6–7 + custom size |
| Front/back | flip + depth sum | – | – | – | front/middle/back per U |
| Filament/time | per part + total | – | – | – | no |
| BOM + shop links | yes + CSV | affiliate | partly | table | one text line |
| Exports | 3MF/STL/STEP/CSV/JSON | – | MakerWorld | STL | STL zip + config.json |
| Assembly guide | no | – | video | docs | no |
| Starters/community | 10 starters, submit | build showcase issues | remixes | catalogue | no |

**Top missing features (value ÷ effort):** 1 starter builds (cards = `?c=` links); 2 "show your
build" (GitHub issue template/Discussions); 3 grams + hours per part and total (mesh volume ×
infill × density); 4 hardware BOM table with quantities, specs, buy links, copy/CSV; 5 more
devices + generic fallbacks; 6 print notes per part (material, orientation, supports) in the
table and the zip; 7 exploded view toggle (offset per mesh group); 8 assembly guide page with
renders (fit test first); 9 3MF export (one plate per colour); 10 FR/EN UI.

**Page quick wins:** a hero band or first-visit start card ("Print a mini-PC rack on a 210 mm
bed", 3 bullets, Start building); say the differentiators (210 mm bed vs R3's 256 mm, live
parametric render, GPL vs NC licence); a 4–6 image gallery (real build once printed + style
renders, labelled honestly); numbered assembly steps with images; a print/buy summary (grams,
hours, screw count) above the download button.
