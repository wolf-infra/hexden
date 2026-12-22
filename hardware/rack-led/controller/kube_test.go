package main

import (
	"encoding/json"
	"io"
	"net/http"
	"strings"
	"testing"
)

const nodesJSON = `{"items":[
  {"metadata":{"name":"ok"},"status":{"conditions":[{"type":"Ready","status":"True"}]}},
  {"metadata":{"name":"notready"},"status":{"conditions":[{"type":"Ready","status":"Unknown"}]}},
  {"metadata":{"name":"pressure"},"status":{"conditions":[{"type":"Ready","status":"True"},{"type":"DiskPressure","status":"True"}]}},
  {"metadata":{"name":"lhbad"},"status":{"conditions":[{"type":"Ready","status":"True"}]}},
  {"metadata":{"name":"locate","labels":{"homelab.io/locate":"true"}},"status":{"conditions":[{"type":"Ready","status":"False"}]}}
]}`

const longhornJSON = `{"items":[
  {"metadata":{"name":"ok"},"status":{"conditions":[{"type":"Ready","status":"True"},{"type":"Schedulable","status":"True"}],
   "diskStatus":{"d1":{"conditions":[{"type":"Ready","status":"True"}]}}}},
  {"metadata":{"name":"lhbad"},"status":{"conditions":[{"type":"Ready","status":"True"},{"type":"Schedulable","status":"True"}],
   "diskStatus":{"d1":{"conditions":[{"type":"Schedulable","status":"False"}]}}}}
]}`

var kubeSlots = []string{"ok", "notready", "pressure", "lhbad", "locate", "-", "gone"}

func TestNodeStates(t *testing.T) {
	var ns struct{ Items []node }
	var ls struct{ Items []lhNode }
	if err := json.Unmarshal([]byte(nodesJSON), &ns); err != nil {
		t.Fatal(err)
	}
	if err := json.Unmarshal([]byte(longhornJSON), &ls); err != nil {
		t.Fatal(err)
	}
	lm := map[string]*lhNode{}
	for i := range ls.Items {
		lm[ls.Items[i].Metadata.Name] = &ls.Items[i]
	}
	got := string(frame(kubeSlots, nodeStates(ns.Items, lm)))
	if want := "SODWWL-D\n"; got != want {
		t.Fatalf("frame = %q, want %q", got, want)
	}
}

type roundTrip func(*http.Request) (*http.Response, error)

func (f roundTrip) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func reply(code int, body string) *http.Response {
	return &http.Response{StatusCode: code, Status: http.StatusText(code), Body: io.NopCloser(strings.NewReader(body)), Header: http.Header{}}
}

// The whole source against a fake API server: token sent, Longhorn snapshot
// kept when its call fails, a failed node list skips the frame.
func TestKubeSource(t *testing.T) {
	longhornUp, nodesUp := true, true
	k := &kube{
		base:  "https://api",
		token: func() ([]byte, error) { return []byte("tok\n"), nil },
		http: &http.Client{Transport: roundTrip(func(r *http.Request) (*http.Response, error) {
			if r.Header.Get("Authorization") != "Bearer tok" {
				return reply(401, ""), nil
			}
			switch {
			case strings.HasPrefix(r.URL.Path, "/api/v1/nodes") && nodesUp:
				return reply(200, nodesJSON), nil
			case strings.HasPrefix(r.URL.Path, "/apis/longhorn.io/") && longhornUp:
				return reply(200, longhornJSON), nil
			}
			return reply(503, ""), nil
		})},
	}
	for _, step := range []string{"both up", "longhorn down: keeps the last snapshot"} {
		st, err := k.States(nil)
		if err != nil {
			t.Fatalf("%s: %v", step, err)
		}
		if got := string(frame(kubeSlots, st)); got != "SODWWL-D\n" {
			t.Errorf("%s: frame = %q", step, got)
		}
		longhornUp = false
	}
	nodesUp = false
	if _, err := k.States(nil); err == nil {
		t.Error("failed node list did not return an error: the frame would claim every U is down")
	}
}

func TestKubeNoLonghorn(t *testing.T) {
	k := &kube{
		base:  "https://api",
		token: func() ([]byte, error) { return []byte("tok"), nil },
		http: &http.Client{Transport: roundTrip(func(r *http.Request) (*http.Response, error) {
			if strings.HasPrefix(r.URL.Path, "/api/v1/nodes") {
				return reply(200, nodesJSON), nil
			}
			return reply(404, ""), nil // CRD not installed
		})},
	}
	st, err := k.States(nil)
	if err != nil {
		t.Fatal(err)
	}
	if st["lhbad"] != 'O' {
		t.Errorf("without Longhorn lhbad = %q, want O", st["lhbad"])
	}
}
