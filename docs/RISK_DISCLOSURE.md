# NetDetect — Technical & Measurement Risk Disclosure (`RISK_DISCLOSURE.md`)

**Status:** Public Draft Pending Legal Review

---

## 1. Browser-Based Measurement Limitations

NetDetect runs inside a standard web browser sandbox and **cannot** perform raw OS-level socket operations:
- **HTTP RTT vs. ICMP Ping:** NetDetect measures application-layer HTTP Round-Trip Time (`Origin HTTP RTT`) to `/health`, which includes TCP/TLS/HTTP overhead. It is **not** ICMP ping.
- **WebRTC DataChannel Delay Variation vs. RTP Jitter:** NetDetect measures interarrival delay variation across unordered, zero-retransmit (`maxRetransmits: 0`) WebRTC DataChannel probes using an RFC 3550-style filter. It is not raw network-layer RTP/ICMP jitter.
- **Application Message Sequence Loss vs. IP Packet Loss:** Loss percentages reflect gaps in application-level DataChannel probe sequence numbers, not raw router/ISP packet drop counters.
- **Browser & Device Limits:** Browser tab backgrounding, CPU throttling, power-saving modes, and browser API support (`navigator.connection` is Chromium-only) directly affect measurement accuracy and availability.

---

## 2. Network & Infrastructure Variability

- **Wi-Fi & Local Interference:** Wireless congestion, signal attenuation, and competing LAN traffic can cause latency spikes and throughput drops unrelated to your ISP.
- **VPNs, Proxies & TURN Relays:** VPN tunnels, corporate proxies, or WebRTC `TURN` relays add routing hops, encryption overhead, and latency.
- **ISP Routing & Peering:** Throughput and latency to a single measurement node reflect the path to that specific node, not all destinations on the internet.

---

## 3. Diagnostic, Troubleshooting & Equipment Advisor Limitations

- **Deterministic Heuristics, Not Guarantees:** The 12 troubleshooting profiles and Smart Equipment Advisor use deterministic rules and verified hardware specifications (`equipment.json`). They cannot detect physical cable damage, ISP-side line faults, or unlisted firmware bugs.
- **No Performance or Compatibility Guarantee:** Purchasing recommended hardware or applying checklist steps does not guarantee improved ISP speeds, lower ping, or compatibility with every ISP modem/ONT or regional band plan.
- **No Automatic LAN Discovery:** NetDetect cannot automatically discover all devices on your home network. The *Network Monitor Preview* is an explicitly labeled simulated UI prototype.
