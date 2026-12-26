package main

import (
	"context"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"sync"
	"sync/atomic"
	"time"

	"golang.org/x/net/icmp"
	"golang.org/x/net/ipv4"
)

// The ping and http sources need no cluster: every tick they probe each target
// at once, each probe bounded by probeTimeout so a frame always goes out well
// inside the firmware's 10 s watchdog.
const probeTimeout = 2 * time.Second

// probeAll runs check on every target concurrently and collects the results.
func probeAll(targets []string, check func(ctx context.Context, target string) byte) map[string]byte {
	out := make(map[string]byte, len(targets))
	var mu sync.Mutex
	var wg sync.WaitGroup
	for _, t := range targets {
		wg.Go(func() {
			ctx, cancel := context.WithTimeout(context.Background(), probeTimeout)
			defer cancel()
			st := check(ctx, t)
			mu.Lock()
			out[t] = st
			mu.Unlock()
		})
	}
	wg.Wait()
	return out
}

func okOrDown(err error) byte {
	if err != nil {
		return 'D'
	}
	return 'O'
}

// ping: "host:port" is up when a TCP connect succeeds, a bare "host" when it
// answers an ICMP echo. Green or red, nothing in between.
type ping struct {
	dial func(ctx context.Context, network, addr string) (net.Conn, error)
	echo func(ctx context.Context, host string) error
}

func newPing() ping { return ping{dial: (&net.Dialer{}).DialContext, echo: icmpEcho} }

func (p ping) States(targets []string) (map[string]byte, error) {
	return probeAll(targets, func(ctx context.Context, t string) byte {
		if _, _, err := net.SplitHostPort(t); err != nil {
			return okOrDown(p.echo(ctx, t))
		}
		c, err := p.dial(ctx, "tcp", t)
		if err == nil {
			c.Close()
		}
		return okOrDown(err)
	}), nil
}

var echoSeq atomic.Uint32

// icmpEcho sends one echo request and waits for its reply. It tries an
// unprivileged ICMP socket first (Linux: the group must be in
// net.ipv4.ping_group_range, the default on systemd distros and in Docker),
// then a raw socket (root or CAP_NET_RAW).
// ponytail: IPv4 only; add an ip6:ipv6-icmp path when a rack needs it.
func icmpEcho(ctx context.Context, host string) error {
	ips, err := net.DefaultResolver.LookupIP(ctx, "ip4", host)
	if err != nil {
		return err
	}
	ip := ips[0]
	var dst net.Addr = &net.UDPAddr{IP: ip}
	c, err := icmp.ListenPacket("udp4", "0.0.0.0")
	if err != nil {
		if c, err = icmp.ListenPacket("ip4:icmp", "0.0.0.0"); err != nil {
			return fmt.Errorf("no ICMP socket (allow it in net.ipv4.ping_group_range or grant CAP_NET_RAW, or ping host:port over TCP): %w", err)
		}
		dst = &net.IPAddr{IP: ip}
	}
	defer c.Close()
	if dl, ok := ctx.Deadline(); ok {
		c.SetDeadline(dl)
	}
	seq := int(echoSeq.Add(1) & 0xffff)
	req, _ := (&icmp.Message{Type: ipv4.ICMPTypeEcho, Body: &icmp.Echo{ID: seq, Seq: seq, Data: []byte("rack-led")}}).Marshal(nil)
	if _, err := c.WriteTo(req, dst); err != nil {
		return err
	}
	buf := make([]byte, 1500)
	for {
		n, peer, err := c.ReadFrom(buf)
		if err != nil {
			return err
		}
		m, err := icmp.ParseMessage(1, buf[:n])
		if err != nil || m.Type != ipv4.ICMPTypeEchoReply {
			continue
		}
		// The ID is rewritten by the kernel on unprivileged sockets and a raw socket
		// sees every reply on the host: match on sequence number and sender.
		if e, ok := m.Body.(*icmp.Echo); ok && e.Seq == seq && peerIP(peer).Equal(ip) {
			return nil
		}
	}
}

func peerIP(a net.Addr) net.IP {
	switch a := a.(type) {
	case *net.UDPAddr:
		return a.IP
	case *net.IPAddr:
		return a.IP
	}
	return nil
}

// httpSource: each slot is a URL. A 2xx answer is green, any other answer
// amber (up but unhappy), no answer red. Redirects are followed.
type httpSource struct{ client *http.Client }

func newHTTP(slots []string) (httpSource, error) {
	for _, t := range targets(slots) {
		if u, err := url.Parse(t); err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
			return httpSource{}, fmt.Errorf("slot %q is not an http(s) URL", t)
		}
	}
	return httpSource{client: &http.Client{}}, nil
}

func (h httpSource) States(targets []string) (map[string]byte, error) {
	return probeAll(targets, func(ctx context.Context, t string) byte {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, t, nil)
		if err != nil {
			return 'D'
		}
		resp, err := h.client.Do(req)
		if err != nil {
			return 'D'
		}
		io.Copy(io.Discard, io.LimitReader(resp.Body, 64<<10)) // lets the connection be reused
		resp.Body.Close()
		if resp.StatusCode/100 == 2 {
			return 'O'
		}
		return 'W'
	}), nil
}
