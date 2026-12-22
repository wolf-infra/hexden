package main

import (
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"strings"
	"time"
)

// The kubernetes source: slots name nodes. It runs in-cluster with a service
// account allowed to list nodes (and Longhorn nodes, if Longhorn is installed).

const (
	saDir       = "/var/run/secrets/kubernetes.io/serviceaccount"
	locateLabel = "homelab.io/locate"
)

type condition struct{ Type, Status string }

type node struct {
	Metadata struct {
		Name   string
		Labels map[string]string
	}
	Status struct{ Conditions []condition }
}

type lhNode struct {
	Metadata struct{ Name string }
	Status   struct {
		Conditions []condition
		DiskStatus map[string]struct{ Conditions []condition }
	}
}

func status(cs []condition, t string) string {
	for _, c := range cs {
		if c.Type == t {
			return c.Status
		}
	}
	return ""
}

// nodeState decides one LED. Locate wins over everything so you can find a dead node.
func nodeState(n *node, lh *lhNode) byte {
	if n.Metadata.Labels[locateLabel] == "true" {
		return 'L'
	}
	if status(n.Status.Conditions, "Ready") != "True" {
		return 'D'
	}
	for _, p := range []string{"DiskPressure", "MemoryPressure", "PIDPressure"} {
		if status(n.Status.Conditions, p) == "True" {
			return 'W'
		}
	}
	if lh != nil {
		for _, t := range []string{"Ready", "Schedulable"} {
			if status(lh.Status.Conditions, t) != "True" {
				return 'W'
			}
		}
		for _, d := range lh.Status.DiskStatus {
			for _, c := range d.Conditions {
				if c.Status != "True" {
					return 'W'
				}
			}
		}
	}
	return 'O'
}

// nodeStates maps every node to its state; a node missing from the API is
// missing from the map, so its U shows red.
func nodeStates(nodes []node, lhs map[string]*lhNode) map[string]byte {
	out := map[string]byte{}
	for i := range nodes {
		out[nodes[i].Metadata.Name] = nodeState(&nodes[i], lhs[nodes[i].Metadata.Name])
	}
	return out
}

type kube struct {
	base     string
	http     *http.Client
	token    func() ([]byte, error)
	longhorn map[string]*lhNode // last good Longhorn snapshot: a failed call keeps it
}

func newKube() (*kube, error) {
	ca, err := os.ReadFile(saDir + "/ca.crt")
	if err != nil {
		return nil, fmt.Errorf("%w (not in a cluster? set SOURCE to ping or http)", err)
	}
	pool := x509.NewCertPool()
	if !pool.AppendCertsFromPEM(ca) {
		return nil, fmt.Errorf("no certificates in %s/ca.crt", saDir)
	}
	// 3 s per call: two calls plus the 2 s tick stay inside the firmware's 10 s watchdog
	return &kube{
		base:  "https://" + net.JoinHostPort(os.Getenv("KUBERNETES_SERVICE_HOST"), os.Getenv("KUBERNETES_SERVICE_PORT")),
		http:  &http.Client{Timeout: 3 * time.Second, Transport: &http.Transport{TLSClientConfig: &tls.Config{RootCAs: pool}}},
		token: func() ([]byte, error) { return os.ReadFile(saDir + "/token") }, // re-read: projected tokens rotate
	}, nil
}

// list GETs a collection; a 404 (e.g. Longhorn not installed) yields no items.
func list[T any](k *kube, path string) ([]T, error) {
	token, err := k.token()
	if err != nil {
		return nil, err
	}
	req, _ := http.NewRequest(http.MethodGet, k.base+path, nil)
	req.Header.Set("Authorization", "Bearer "+strings.TrimSpace(string(token)))
	resp, err := k.http.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusNotFound {
		return nil, nil
	}
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("GET %s: %s", path, resp.Status)
	}
	var out struct{ Items []T }
	err = json.NewDecoder(resp.Body).Decode(&out)
	return out.Items, err
}

func (k *kube) States([]string) (map[string]byte, error) {
	nodes, err := list[node](k, "/api/v1/nodes?resourceVersion=0") // served from the API server cache
	if err != nil {
		return nil, fmt.Errorf("list nodes: %w", err)
	}
	if lhs, err := list[lhNode](k, "/apis/longhorn.io/v1beta2/namespaces/longhorn-system/nodes?resourceVersion=0"); err != nil {
		log.Printf("list longhorn nodes (keeping the last state): %v", err)
	} else {
		k.longhorn = map[string]*lhNode{}
		for i := range lhs {
			k.longhorn[lhs[i].Metadata.Name] = &lhs[i]
		}
	}
	return nodeStates(nodes, k.longhorn), nil
}
