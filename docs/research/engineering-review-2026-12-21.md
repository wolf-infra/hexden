# Engineering review, 2026-12-21 (main 8116f10, PRs #1, #2, #7)

check.sh quick passes on main, #1, #2, #7. Owner's 6U (magnets 5x2, slots6 layout): 33 distinct
parts render clean; BOM 64 M6x12 + 64 square nuts + 32 5x2 magnets. #7 = #1 + #2 combined
correctly (identical volumes to main for narrow + square): merge #7, close #1 and #2.

## Top issues
1. Should fix: rack-frame.scad:62 exports `hp-front` standing on edge (222x11x43.7): add
   `rotate([90,0,0])`. README :95 and check.sh:42 point at it; `device-front` is fine.
2. Should fix: base fan (plates(), rack-lib.scad:1254, z 0-25) hits a PC in U1 (87 cm3), no fit
   check covers devices vs plates: `assert(fan!="base" || is_undef(row_dev(rows[0])), ...)`.
3. Should fix: no depth check on 1U bezel devices (only in window_front, :676); a 240 mm custom
   device is accepted and hits the rear covers; shelf devices deeper than ~196 mm print fins in
   mid-air past the rails (:764). Move the depth assert to row_front/device_set; clamp fins to rail_y1.
4. Should fix: cassette channel clearance fixed at 0.2 mm (:420, :443, :472); a 177-191 mm stick in
   a closed 5.4 mm tunnel jams with elephant foot or bridge sag; fit test only covers 15-46 mm.
   Add `cas_gap` (default 0.3), lead-in chamfers on channel mouths and cassette tips, test one
   full-length cassette in the first post.
5. Should fix: rear-cover vents ~15 cm2 per U (:1209: px+30, plate_w-60, h-16), the only exhaust
   per Mini: margins ~18 mm and h-10 (+~40%), or leave U1-U4 rear open.
6. Should fix: base vents useless with feet_h=0 (:145): use feet_h=10 for this build.
7. Should fix: magnet_d exactly 5.0 (:72), press-fit only (README:122); paired magnets pull out:
   fit-test variants 5.0/5.1/5.2 + a drop of CA glue.
8. Should fix: top/base plates 197.6x193.6 on a 210 bed (~3 mm margin): README:75 say skirt off, no
   brim. (Reviewer also suggested glue stick as a release layer; the owner decided no glue on the
   Ultrabase.)
9. Nice: for a 16-port switch the strip-carrier assert (:1064) fires before "too wide" (:675): swap.
10. Nice: front_screws="middle" adds no racking stiffness; fine at 6U, recommend outer from 8U.

## Notes
- Structural: rails ~0.15 mm flange + 0.6 mm torsional sag, x3 creep at 40 C, OK in PETG (never
  PLA); 6U racking fine (splice at mid-height); nut pull-out ~2 kN, clamp relaxation is the risk
  (re-tighten after a week, no threadlocker on PETG; ISO 7380-2 flanged heads on faceplates); 1.2 mm
  wall splice socket vs back channel (:457); tipping needs ~34 N at the top, sliding a PC out is safe.
- Print: 81 parts, ~2.4 kg PETG (~1.3 kg frame colour), est. 130-180 h on a Mega Pro, no supports,
  all fit the bed; fragile: 1 mm cassette rails (:60), 0.8 mm stencil bridges; tune with the fit
  test: cas_pocket, nut_w, bolt_hole, magnet_d, insert_fit.
- Thermal/assembly: bezels open for intake, 55 mm plenum, ~61 cm2 rear vents total; 4 HP bricks in
  the U6 caddy + U5 bay (warmest air); cables up a 30x192 mm chase; switch mounted backwards (LEDs
  hidden, strip compensates); swap a PC = 2 front + 2 rear-cover screws; fit rails before PCs (4 mm
  key gets ~70 degrees per stroke); power strip outside the rack (not modelled); #2 leaves a 0.8 mm
  floor under the side-beam head window (sb_floor).

## Unsupported cases
Lenovo Tiny OK 1U; Dell Micro 2U, rejected with the LED strip ("widen opening"); NUC/Pi OK on a
shelf; deeper than ~196 mm silently accepted (collides, #3); custom 2U/3U OK; UPS/heavy: no load
check; power strip inside: not modelled; 16-port switch rejected with the wrong message (#9);
10-inch needs a >= 256 mm bed (#7 makes it build); seg_max 5 on 210 rejected cleanly; base fan +
PC in U1 silent collision (#2).

## Go/no-go
GO for the fit test and one post piece now. Hold the full print until: rack_u=6, magnets="5x2",
feet_h=10, faceplates from device-front (not hp-front), and a full-length cassette proven to slide.
