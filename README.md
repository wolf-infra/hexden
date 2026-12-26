# HexDen

**Prints on your bed. Runs your lab.**

HexDen is a parametric, 3D-printable rack for mini PCs (HP / Lenovo / Dell minis, NUCs, Beelink,
Minisforum, GMKtec), Raspberry Pis and other boards, small switches and routers, drives, and keystone,
brush, fan, shelf and drawer panels, sized for ordinary 210 mm beds. Steel M6 hardware, flush frame
joints, magnetic side panels, and an optional status light strip.

- **Configure it in the browser:** pick your printer and devices, preview the rack in 3D and
  download every STL: the configurator in [`site/`](site/), live at https://wolf-infra.github.io/hexden/.
- **Model:** OpenSCAD sources, fit checks and print notes in [`hardware/3d-prints/`](hardware/3d-prints/).
- **HexDen Light:** the status light, a WS2812B strip behind the bezels, one colour per U,
  driven by an RP2040 over USB from any Linux box: Kubernetes node health, ping or HTTP checks.
  Firmware, controller and wiring in [`hardware/rack-led/`](hardware/rack-led/).
- **Checks:** `cd hardware/3d-prints && ./check.sh` renders every part and runs every fit check
  (OpenSCAD from PATH, or Docker). CI runs the same script.

Split out of [homelab-k3s-template](https://github.com/wolf-infra/homelab-k3s-template), which
builds a K3s homelab on top of this rack and runs the HexDen Light controller in the cluster.
