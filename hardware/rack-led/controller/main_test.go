package main

import (
	"errors"
	"strings"
	"testing"
)

func env(m map[string]string) func(string) string { return func(k string) string { return m[k] } }

func files(m map[string]string) func(string) ([]byte, error) {
	return func(p string) ([]byte, error) {
		if s, ok := m[p]; ok {
			return []byte(s), nil
		}
		return nil, errors.New("no such file")
	}
}

func TestLoadConfigEnvDefaults(t *testing.T) {
	// The Kubernetes deployment only sets SLOTS and DEVICE: it must keep working unchanged.
	c, err := loadConfig(env(map[string]string{"SLOTS": " -, -,srv-01 ,,srv-02"}), files(nil))
	if err != nil {
		t.Fatal(err)
	}
	if c.Source != "kubernetes" || c.Device != "/dev/rack-led" || strings.Join(c.Slots, ",") != "-,-,srv-01,-,srv-02" {
		t.Errorf("config = %+v", c)
	}
}

func TestLoadConfigFile(t *testing.T) {
	yml := `
source: ping
device: /dev/ttyACM0
slots:
  - "-"      # keystones
  - 192.168.1.2:443
  -          # empty U
  - nas.lan
`
	c, err := loadConfig(env(map[string]string{"CONFIG": "/etc/rack-led.yaml"}), files(map[string]string{"/etc/rack-led.yaml": yml}))
	if err != nil {
		t.Fatal(err)
	}
	if c.Source != "ping" || c.Device != "/dev/ttyACM0" || strings.Join(c.Slots, ",") != "-,192.168.1.2:443,-,nas.lan" {
		t.Errorf("config = %+v", c)
	}

	// Environment wins over the file.
	c, err = loadConfig(env(map[string]string{"CONFIG": "/etc/rack-led.yaml", "SOURCE": "http", "SLOTS": "http://a/"}),
		files(map[string]string{"/etc/rack-led.yaml": yml}))
	if err != nil || c.Source != "http" || c.Device != "/dev/ttyACM0" || strings.Join(c.Slots, ",") != "http://a/" {
		t.Errorf("env override: %+v, %v", c, err)
	}
}

func TestLoadConfigErrors(t *testing.T) {
	for name, e := range map[string]map[string]string{
		"no slots":     {},
		"only empties": {"SLOTS": "-,,-"},
		"missing file": {"CONFIG": "/nope"},
		"bad yaml":     {"CONFIG": "/bad"},
	} {
		if _, err := loadConfig(env(e), files(map[string]string{"/bad": "slots: [unclosed"})); err == nil {
			t.Errorf("%s: accepted, the rack would stay dark with no error", name)
		}
	}
}

func TestFrame(t *testing.T) {
	slots := []string{"-", "a", "b", "a", "missing", "-"}
	got := string(frame(slots, map[string]byte{"a": 'O', "b": 'W', "unused": 'L'}))
	if want := "S-OWOD-\n"; got != want {
		t.Errorf("frame = %q, want %q", got, want)
	}
	if got := strings.Join(targets(slots), ","); got != "a,b,missing" {
		t.Errorf("targets = %q", got)
	}
}

func TestNewSource(t *testing.T) {
	if _, err := newSource("snmp", []string{"x"}); err == nil {
		t.Error("unknown source accepted")
	}
	if _, err := newSource("http", []string{"-", "nas.lan"}); err == nil {
		t.Error("http source accepted a slot that is not a URL")
	}
	if _, err := newSource("http", []string{"-", "https://nas.lan/health"}); err != nil {
		t.Error(err)
	}
	if _, err := newSource("ping", []string{"nas.lan"}); err != nil {
		t.Error(err)
	}
}
