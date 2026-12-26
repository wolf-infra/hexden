// rack-led asks a status source (Kubernetes, ping or HTTP) about the device in
// each U and writes one status frame per tick to the rack LED microcontroller
// over serial.
//
// Frame: "S" + one byte per slot + "\n", e.g. "SOOWD\n".
//
//	O ok (dim emerald)  W warn (amber)  D down (red)  L locate (purple blink)  - empty
//
// Every frame doubles as the heartbeat: the firmware falls back to slow amber
// blinking if frames stop, so a dead controller is visible on the rack.
package main

import (
	"fmt"
	"log"
	"os"
	"strings"
	"time"

	"gopkg.in/yaml.v3"
)

const tick = 2 * time.Second

// Source reports the state of each target: 'O', 'W', 'D' or 'L'. A target it
// leaves out shows red. An error skips the frame, so a source that stays broken
// trips the firmware watchdog (slow amber on every U).
type Source interface {
	States(targets []string) (map[string]byte, error)
}

type config struct {
	Source string   // kubernetes (default) | ping | http
	Device string   // serial port, default /dev/rack-led
	Slots  []string // one per U, top to bottom: a node name, host[:port] or URL; "-" for nothing
}

// loadConfig reads the YAML file named by CONFIG (if set), then lets the
// SOURCE, DEVICE and SLOTS (comma-separated) environment variables override it.
func loadConfig(getenv func(string) string, readFile func(string) ([]byte, error)) (config, error) {
	var c config
	if path := getenv("CONFIG"); path != "" {
		b, err := readFile(path)
		if err != nil {
			return c, err
		}
		var f struct {
			Source, Device string
			Slots          []*string // pointers: yaml.v3 drops null items from a []string, shifting every U below
		}
		if err := yaml.Unmarshal(b, &f); err != nil {
			return c, fmt.Errorf("%s: %w", path, err)
		}
		c.Source, c.Device = f.Source, f.Device
		for _, s := range f.Slots {
			if s == nil {
				s = new(string)
			}
			c.Slots = append(c.Slots, *s)
		}
	}
	if v := getenv("SOURCE"); v != "" {
		c.Source = v
	}
	if v := getenv("DEVICE"); v != "" {
		c.Device = v
	}
	if v := getenv("SLOTS"); v != "" {
		c.Slots = strings.Split(v, ",")
	}
	if c.Source == "" {
		c.Source = "kubernetes"
	}
	if c.Device == "" {
		c.Device = "/dev/rack-led"
	}
	var err error
	c.Slots, err = normSlots(c.Slots)
	return c, err
}

// normSlots trims every entry and turns blanks into "-" (a U with nothing to show).
func normSlots(slots []string) ([]string, error) {
	named := 0
	for i := range slots {
		slots[i] = strings.TrimSpace(slots[i])
		if slots[i] == "" {
			slots[i] = "-"
		}
		if slots[i] != "-" {
			named++
		}
	}
	if named == 0 {
		return nil, fmt.Errorf("no slot names a device: set SLOTS or slots in the CONFIG file (%q)", slots)
	}
	return slots, nil
}

// targets lists the slots that name something, once each.
func targets(slots []string) []string {
	var out []string
	seen := map[string]bool{}
	for _, s := range slots {
		if s != "-" && !seen[s] {
			seen[s] = true
			out = append(out, s)
		}
	}
	return out
}

func frame(slots []string, states map[string]byte) []byte {
	b := []byte{'S'}
	for _, s := range slots {
		st, ok := states[s]
		switch {
		case s == "-":
			st = '-'
		case !ok:
			st = 'D'
		}
		b = append(b, st)
	}
	return append(b, '\n')
}

func newSource(name string, slots []string) (Source, error) {
	switch name {
	case "kubernetes":
		return newKube()
	case "ping":
		return newPing(), nil
	case "http":
		return newHTTP(slots)
	}
	return nil, fmt.Errorf("unknown source %q (kubernetes, ping or http)", name)
}

func main() {
	cfg, err := loadConfig(os.Getenv, os.ReadFile)
	if err != nil {
		log.Fatal(err)
	}
	src, err := newSource(cfg.Source, cfg.Slots)
	if err != nil {
		log.Fatalf("%s source: %v", cfg.Source, err)
	}
	port, err := openSerial(cfg.Device)
	if err != nil {
		log.Fatalf("open %s: %v", cfg.Device, err)
	}
	log.Printf("driving %d slots on %s from %s", len(cfg.Slots), cfg.Device, cfg.Source)

	ts := targets(cfg.Slots)
	for ; ; time.Sleep(tick) {
		states, err := src.States(ts)
		if err != nil {
			// Skip the frame: the firmware watchdog turns the rack amber if this persists.
			log.Printf("%s: %v", cfg.Source, err)
			continue
		}
		port.SetWriteDeadline(time.Now().Add(2 * time.Second)) // a hung board must not stall the loop
		if _, err := port.Write(frame(cfg.Slots, states)); err != nil {
			log.Fatalf("write %s: %v", cfg.Device, err) // unplugged or stuck: let systemd/Kubernetes restart us
		}
	}
}
