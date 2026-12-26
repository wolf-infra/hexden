package main

import (
	"context"
	"errors"
	"net"
	"net/http"
	"testing"
	"time"
)

func TestPing(t *testing.T) {
	var dialed, echoed []string
	p := ping{
		dial: func(_ context.Context, network, addr string) (net.Conn, error) {
			dialed = append(dialed, network+" "+addr)
			if addr == "10.0.0.1:22" {
				c, s := net.Pipe()
				s.Close()
				return c, nil
			}
			return nil, errors.New("connection refused")
		},
		echo: func(_ context.Context, host string) error {
			echoed = append(echoed, host)
			if host == "nas.lan" {
				return nil
			}
			return errors.New("timeout")
		},
	}
	// The fakes append without a lock: run them one at a time by probing targets separately.
	got := map[string]byte{}
	for _, tg := range []string{"10.0.0.1:22", "10.0.0.1:80", "nas.lan", "gone.lan"} {
		st, err := p.States([]string{tg})
		if err != nil {
			t.Fatal(err)
		}
		got[tg] = st[tg]
	}
	want := map[string]byte{"10.0.0.1:22": 'O', "10.0.0.1:80": 'D', "nas.lan": 'O', "gone.lan": 'D'}
	for k, v := range want {
		if got[k] != v {
			t.Errorf("%s = %q, want %q", k, got[k], v)
		}
	}
	if len(dialed) != 2 || dialed[0] != "tcp 10.0.0.1:22" || len(echoed) != 2 {
		t.Errorf("host:port must dial TCP, bare hosts ICMP: dialed %q, echoed %q", dialed, echoed)
	}
}

func TestHTTP(t *testing.T) {
	h := httpSource{client: &http.Client{Transport: roundTrip(func(r *http.Request) (*http.Response, error) {
		switch r.URL.Host {
		case "ok":
			return reply(204, ""), nil
		case "sad":
			return reply(500, "boom"), nil
		}
		return nil, errors.New("no route to host")
	})}}
	st, err := h.States([]string{"http://ok/", "https://sad/health", "http://gone/"})
	if err != nil {
		t.Fatal(err)
	}
	if st["http://ok/"] != 'O' || st["https://sad/health"] != 'W' || st["http://gone/"] != 'D' {
		t.Errorf("states = %q", st)
	}
}

// Probes run at once and each is cut off by its deadline: one dead host must
// not hold the frame past the firmware watchdog.
func TestProbeAllConcurrentAndBounded(t *testing.T) {
	start := time.Now()
	st := probeAll([]string{"a", "b", "c"}, func(ctx context.Context, tg string) byte {
		if tg == "c" {
			<-ctx.Done() // hangs until the probe deadline
			return 'D'
		}
		time.Sleep(50 * time.Millisecond)
		return 'O'
	})
	if took := time.Since(start); took > probeTimeout+time.Second {
		t.Errorf("took %v", took)
	}
	if st["a"] != 'O' || st["b"] != 'O' || st["c"] != 'D' {
		t.Errorf("states = %q", st)
	}
}
