# Cloudflare proxies the domain to the VPS

The domain's DNS is on Cloudflare, and its A record is proxied (orange cloud), so visitors reach Cloudflare's edge and never connect to the Hetzner VPS directly. The VPS firewall allows TCP 80 and 443 only from Cloudflare's published IP ranges (SSH stays open). We chose this for security: the server's IP is not published in DNS, Cloudflare absorbs floods before they reach a 4 GB server, and a scan that finds the IP still cannot connect on 80 or 443. Caddy stays the origin's HTTPS terminator (ADR 0001), so the proxy can be turned off by switching the record to DNS only and opening the firewall, with no code change.

## Considered options

- **DNS only (grey cloud)**: simplest, but publishes the server's IP and leaves it open to the whole internet.
- **Cloudflare Tunnel (`cloudflared` instead of Caddy)**: no open web ports at all, but adds a Cloudflare token as a production secret and makes the app unreachable without Cloudflare. Not needed while a firewall rule gives the same effect.
- **Cloudflare Origin CA certificate instead of Let's Encrypt**: works only behind Cloudflare and adds a certificate and key to copy onto the server; Caddy's automatic certificate needs neither.

## Consequences

- SSL/TLS mode must be **Full (strict)**: Cloudflare checks Caddy's Let's Encrypt certificate. Flexible loops, because Caddy redirects HTTP to HTTPS.
- Let's Encrypt validates over HTTP-01 through the proxy, so port 80 must stay open to Cloudflare, and Cloudflare's Always Use HTTPS stays off (Caddy redirects instead).
- SignalR's WebSockets pass through the proxy. Cloudflare may drop them when it restarts edge servers; the frontend's automatic reconnect covers that.
- The backend sees Cloudflare's addresses as the client IP. Nothing uses the client IP today; anything that starts to (rate limiting, logging) must read `CF-Connecting-IP` and trust only Cloudflare's ranges.
- Cloudflare's IP ranges change rarely; when they do, the firewall must be updated from https://www.cloudflare.com/ips/.
