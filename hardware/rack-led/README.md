# Rack status LED

One microcontroller drives a single **4 mm 5 V WS2812B/SK6812-2020 strip** (120 LED/m or more).
It slides into a printed carrier that drops into a slot on the inner face of the front-left
post, LEDs facing forward. Each server's bezel carries a white light bar that glows the colour
of the pixels behind it, so a plate or server comes out without unplugging anything. The
firmware works out which pixels sit behind each U's light bar (4–5 per U at 120 LED/m) and keeps
the ones under the plate seams dark. A small controller on any Linux machine tells it what
each U should show: Kubernetes node health, a ping, or an HTTP health check (see [Controller](#controller)).

```
status source ──► rack-led controller (any Linux box, a Pi, or a pod) ──USB serial──► RP2040 (Zero/Pico) ──DIN──► pixel 1 ─► pixel 2 ─► …
```

| Colour | State | `kubernetes` | `ping` | `http` |
|---|---|---|---|---|
| Dim emerald | OK | Node `Ready`, no pressure, Longhorn node and disks healthy | Answers | 2xx |
| Amber | WARN | Disk/memory/PID pressure, or a Longhorn node or disk that isn't ready or schedulable | | Any other status |
| Solid red | DOWN | Node `NotReady`, or missing from the API | No answer in 2 s | No answer in 2 s |
| Blinking purple | LOCATE | `kubectl label node <name> homelab.io/locate=true` (remove with `homelab.io/locate-`) | | |

**Slow amber blink on every pixel (WATCHDOG):** no valid frame for 10 s. The controller, its
host or the USB link is down, the Kubernetes API or its RBAC is broken, or the slot list doesn't
have one entry per U.

**Power.** The simplest setup powers everything from the controller host's USB port (data and
power in one cable): about 75 mA all green, under 300 mA with every U blinking locate. If that
host loses power the strip goes dark, which is still a signal.
With a **Pico / Pico 2** you can add a second power source so red stays visible: another machine's USB
port (or a USB charger on the power bar) into VSYS through a 1N5817 Schottky; the Pico's own
diode on VBUS makes it an OR. The **RP2040-Zero** has no VSYS pin: keep it on one source.

## Zero-RF

- **An RP2040 board is recommended:** the RP2040-Zero (smallest, cheapest) or a Pico / Pico 2
  (not the W). No radio hardware at all.
- An ESP32 works too. TinyGo includes no Wi-Fi or Bluetooth stack for it, so the radios are never initialized.
- Either way, the only link is wired USB serial.

## Wiring

| From | To |
|---|---|
| MCU 5 V (Zero) or VSYS (Pico) | strip 5 V |
| GND | strip GND **and** MCU GND (common ground) |
| MCU GPIO15 → 74AHCT125 level shifter → | strip DIN (3-pin JST at the top of the post) |
| MCU USB | the machine running the controller |

A 330 Ω resistor in series on DIN and a 47–100 µF capacitor across 5 V/GND at the strip are
cheap insurance (more capacitance can trip a host USB port at plug-in). Skipping the
74AHCT125? The strip wants 3.5 V on DIN at 5 V; power it through a 1N4001 (about 4.2 V) so the
3.3 V signal is in spec. Tie the unused 74AHCT125 inputs to GND.

## Firmware

```sh
cd firmware
tinygo flash -target=pico .                  # Pico 2: -target=pico2, RP2040-Zero: -target=waveshare-rp2040-zero
go test ./layout                             # the pixel-to-U map, on the host
```

Set `rackU`, `ledsPerM` and `ledPin` at the top of `main.go` (GPIO15 by default: on the
RP2040-Zero GPIO16 is the onboard LED; on an ESP32 use GPIO16, 15 is a strapping pin). A hardware
watchdog reboots the board if the loop ever hangs, and frames of the wrong length are ignored.
If the bars look unevenly lit, nudge `offsetMM` (where the first pixel starts below the top U).

The serial protocol is one line per frame: `S` + one byte per U, top to bottom (`O` `W` `D` `L` `-`) + `\n`.

## Controller

A small Go binary (`controller/`): every 2 s it asks a **source** about each U and writes one
frame to the board. Pick the source in the config:

| `source` | Each slot is | Needs |
|---|---|---|
| `kubernetes` (default) | a node name | to run in-cluster, with a service account that can list nodes (and Longhorn nodes) |
| `ping` | `host` (ICMP echo) or `host:port` (TCP connect) | nothing: works on any LAN |
| `http` | a URL (GET, redirects followed) | nothing |

Slots run top to bottom, one per U the strip covers (`rackU` in the firmware); `-` (or an empty
entry) is a U with nothing to show, such as the keystone panel. Probes run in parallel and time
out after 2 s, so one dead box never delays the others.

**Config** comes from a YAML file named by `CONFIG`, and the environment overrides it:

```yaml
# /etc/rack-led.yaml
source: ping
device: /dev/rack-led      # the default
slots:
  - "-"                    # U1 keystones (quote the dash)
  - 192.168.1.2:443        # U2 switch: TCP connect to its web UI
  - nas.lan                # U3 ICMP
  - nuc-01.lan
  - nuc-02.lan
  - nuc-03.lan
```

| Variable | Meaning |
|---|---|
| `CONFIG` | path to the YAML file (optional) |
| `SOURCE` | `kubernetes`, `ping` or `http` |
| `SLOTS` | comma-separated slots, e.g. `-,192.168.1.2:443,nas.lan` |
| `DEVICE` | serial port (default `/dev/rack-led`) |

ICMP: the controller first tries an unprivileged ICMP socket (allowed by
`net.ipv4.ping_group_range`, the default on systemd distros, Raspberry Pi OS and inside Docker
containers), then a raw one (root or `CAP_NET_RAW`). If neither works, ping a TCP port instead.

### On any Linux box or a Pi

Plug the board in, then give it a stable name and let the `dialout` group use it:

```sh
sudo cp udev/99-rack-led.rules /etc/udev/rules.d/ && sudo udevadm control --reload && sudo udevadm trigger
ls -l /dev/rack-led          # check; IDs for other boards: udevadm info -a /dev/ttyACM0
```

The rule covers an RP2040 under TinyGo (`2e8a:000a` Pico/Pico 2, `2e8a:0003` RP2040-Zero) and
tells ModemManager to leave the port alone; ESP32 bridges are commented in it.

**Docker** (amd64 and arm64 image):

```sh
docker run -d --name rack-led --restart unless-stopped \
  --device /dev/rack-led --group-add "$(getent group dialout | cut -d: -f3)" \
  -v /etc/rack-led.yaml:/rack-led.yaml:ro -e CONFIG=/rack-led.yaml \
  ghcr.io/wolf-infra/printable-mini-rack/rack-led-controller:latest
```

**Or the bare binary** with systemd (Go 1.26+, no cgo; cross-compile from any machine):

```sh
cd controller && GOOS=linux GOARCH=arm64 CGO_ENABLED=0 go build -o rack-led .   # amd64 for a PC
sudo install rack-led /usr/local/bin/
sudo tee /etc/systemd/system/rack-led.service >/dev/null <<'EOF'
[Unit]
Description=Rack status LED
After=network-online.target
Wants=network-online.target

[Service]
Environment=CONFIG=/etc/rack-led.yaml
ExecStart=/usr/local/bin/rack-led
Restart=always
RestartSec=5
DynamicUser=yes
SupplementaryGroups=dialout
AmbientCapabilities=CAP_NET_RAW

[Install]
WantedBy=multi-user.target
EOF
sudo systemctl enable --now rack-led && journalctl -u rack-led -f
```

If the board is unplugged the controller exits and systemd (or Docker, or Kubernetes) restarts it.

### In Kubernetes

The `kubernetes` source runs as a pod pinned to the node the board is plugged into. A ready-made
deployment with its RBAC, and the Ansible that installs the udev rule, live in
[homelab-k3s-template](https://github.com/wolf-infra/homelab-k3s-template)
(`kubernetes/apps/rack-led.yaml`, vars `rack_led_host`, `rack_led_slots`, `rack_led_image`).
It only sets `SLOTS` and `DEVICE`, so it keeps the default source. In your own cluster, copy that
manifest: the pod needs `/dev/rack-led` mounted, the `dialout` group, and list on `nodes` (plus
`longhorn.io` `nodes` in `longhorn-system` if you run Longhorn).

### Image and tests

- `rack-led-image` publishes `ghcr.io/<owner>/<repo>/rack-led-controller` (a `FROM scratch`
  image, runs as UID 65534) on every push to `main` touching `controller/`, and a `:vX.Y.Z` tag
  for each release tag: pin that rather than `:latest`. The package must be **public** (it holds
  no secrets) for pulls without a pull secret.
- `go vet ./... && go test ./...` in `controller/` covers the config, the slot mapping, the frame,
  and every source against fakes (no network). CI runs it with the firmware tests and builds.
