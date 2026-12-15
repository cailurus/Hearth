<p align="center">
  <img src="https://raw.githubusercontent.com/cailurus/Hearth/main/web/public/campfire.png" alt="Hearth" width="80" height="80">
</p>

<h1 align="center">Hearth</h1>

<p align="center">
  A lightweight, self-hosted home dashboard for your services.
</p>

<p align="center">
  <a href="./README_CN.md">中文文档</a>
</p>

<p align="center">
  <a href="https://github.com/cailurus/Hearth/actions"><img src="https://img.shields.io/github/actions/workflow/status/cailurus/Hearth/dockerhub.yml?branch=main&style=flat-square" alt="Build Status"></a>
  <a href="https://hub.docker.com/r/cailurus/hearth"><img src="https://img.shields.io/docker/pulls/cailurus/hearth?style=flat-square" alt="Docker Pulls"></a>
  <a href="https://hub.docker.com/r/cailurus/hearth"><img src="https://img.shields.io/docker/image-size/cailurus/hearth/latest?style=flat-square" alt="Docker Image Size"></a>
  <a href="https://github.com/cailurus/Hearth/blob/main/LICENSE"><img src="https://img.shields.io/github/license/cailurus/Hearth?style=flat-square" alt="License"></a>
  <a href="https://github.com/cailurus/Hearth/releases"><img src="https://img.shields.io/github/v/release/cailurus/Hearth?style=flat-square" alt="Release"></a>
  <a href="https://github.com/cailurus/Hearth"><img src="https://img.shields.io/github/stars/cailurus/Hearth?style=flat-square" alt="Stars"></a>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/cailurus/Hearth/main/screenshot.png" alt="Screenshot" width="800">
</p>

## ✨ Features

### Navigation & Layout
- 🏠 **Grouped App Links** - Organize your services into custom groups
- 🔖 **Bookmarks** - Compact pill-style link groups for quick access
- 🔍 **Quick Launch** - `Cmd/Ctrl+K` to search apps instantly, with pinyin support
- 🟢 **Service Status** - Live health-check indicators (supports HTTPS with self-signed certs)
- 🖱️ **Drag & Drop** - Reorder groups and items freely
- 🎨 **Frosted Glass UI** - Borderless glassmorphism card design with backdrop blur

### Widgets

Open a widget’s gear menu to choose **1×1**, **1×2** or **2×2** (rows × columns). All eight widgets adapt their contents to the selected footprint. The grid switches between two and four columns as space allows. Long lists scroll inside their cards. Existing RSS heights map to 1×2 for `normal` and 2×2 for `tall`.

- 🌤️ **Weather** - Current weather with a 5-day forecast (Open-Meteo, no API key needed)
- 💱 **Currency Exchange** - Up to 4 currency pairs with 30-day history sparklines and flag emojis (Frankfurter API)
- 📰 **RSS Feed** - Aggregate up to 10 RSS/Atom feeds with manual refresh
- 🕐 **World Clock** - Up to 4 configurable timezone clocks
- 📊 **System Metrics** - CPU, memory, disk, and network monitoring with historical charts (7-day retention)
- 🐳 **Docker Monitoring** - Container status, resource usage, start/stop/restart actions
- 🗓️ **Holidays** - Upcoming holidays for selected countries
- 📝 **Notes** - Quick notes and memos

### Personalization
- 👋 **Greeting & Daily Quote** - Time-based greeting with daily quotes (Hitokoto in Chinese, ZenQuotes in English)
- 🗓️ **Solar Terms** - Optional Chinese 24 solar terms display next to date (toggleable)
- 🎨 **Dynamic Backgrounds** - Bing daily, random, Picsum, or video backgrounds
- 🌓 **Bilingual UI** - Chinese and English with full i18n
- 📱 **Mobile Friendly** - Responsive design for all devices
- ✨ **Easter Eggs** - 5 hidden particle effects (snow, rain, sakura, firefly, shooting stars)

## 🚀 Quick Start

### Docker (Recommended)

```bash
docker run -d \
  --name hearth \
  -p 8787:8787 \
  -v hearth-data:/data \
  -v /var/run/docker.sock:/var/run/docker.sock \
  --restart unless-stopped \
  cailurus/hearth:latest
```

Open `http://localhost:8787` and log in as `admin`. Use `HEARTH_INITIAL_PASSWORD` if configured; otherwise find the generated first-run password in `docker logs hearth`.

> The Docker socket mount (`-v /var/run/docker.sock:...`) is **optional** — it enables the Docker monitoring widget. Without it, all other features work normally.

### Docker Compose

```yaml
services:
  hearth:
    image: cailurus/hearth:latest
    ports:
      - "8787:8787"
    volumes:
      - hearth-data:/data
      - /var/run/docker.sock:/var/run/docker.sock  # Optional: enables Docker monitoring
    restart: unless-stopped

volumes:
  hearth-data:
```

## 🔐 Security

| Item | Details |
|------|---------|
| First-run username | `admin` |
| First-run password | If `HEARTH_INITIAL_PASSWORD` is set, that value is used. Otherwise Hearth generates a 16-char random password, prints it once to stdout as a banner, and forces a password change on first login. The password is never written to disk and never re-emitted via the structured logger. |
| Rate Limiting | 5 attempts per 15 min, then 5 min lockout |
| Password Reset | `docker exec -it hearth /hearth/reset-password -db /data/hearth.db -password NEW` |

To retrieve the generated password from a running container:

```bash
docker logs hearth | head -20
```

## ⚙️ Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `HEARTH_ADDR` | `:8787` | Listen address |
| `HEARTH_DATA_DIR` | `/data` | Data directory |
| `HEARTH_SESSION_TTL` | `168h` | Session expiration |
| `HEARTH_COOKIE_SECURE` | `auto` | Secure cookie flag (`auto` / `true` / `false`) |
| `HEARTH_DOCKER_SOCKET` | auto-detect | Docker socket path (auto-detects common paths) |
| `HEARTH_INITIAL_PASSWORD` | _(unset)_ | Initial admin password. If unset, a 16-char random password is generated and printed to stdout (visible via `docker logs`). |
| `HEARTH_CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed cross-origin URLs. The default permits the bundled Vite dev server only; production deployments serve the frontend from the same origin and need no override unless using a separate domain. |
| `HEARTH_DOCKER_ALLOW_PATTERNS` | _(unset)_ | Comma-separated regex allowlist for container names that may receive `start`/`stop`/`restart` actions. Empty = allow any container the daemon exposes. Example: `^(jellyfin|sonarr|radarr)$`. Mismatches are denied with 403 and recorded to the audit log. |
| `HEARTH_DOCKER_LABEL_INTERVAL` | `30s` | Poll interval for `hearth.*`/`homepage.*` label discovery. `0s` (or `0`) disables the loop entirely. |
| `HEARTH_TRUSTED_PROXY_HEADER` | _(unset)_ | Name of the header carrying the authenticated username when Hearth sits behind a forward-auth proxy (Authelia / Authentik / oauth2-proxy / Caddy `forward_auth` / Traefik `forwardAuth`). Common values: `X-Remote-User`, `Remote-User`. Requires `HEARTH_TRUSTED_PROXY_NETWORKS` to also be set; Hearth refuses to start otherwise. |
| `HEARTH_TRUSTED_PROXY_NETWORKS` | _(unset)_ | Comma-separated CIDR list naming the proxy's source IPs. The proxy header is honored only when the request arrives from one of these networks — bypassing the proxy and hitting Hearth directly cannot forge the header. Example: `10.0.0.0/8,172.20.0.0/16`. |

### Widget data and offline behavior

- Widgets load independently. A failed refresh retains usable previous data and displays a warning instead of turning a provider failure into a zero price or an endless loading placeholder.
- Weather, resolved locations, reference exchange rates, RSS metadata, annual holiday data and quotes use bounded snapshots under `$HEARTH_DATA_DIR/widget-cache`. The existing Docker data volume preserves them across restarts. Expired but usable snapshots are displayed while one background refresh runs; data beyond the retention limit is not presented as current.
- A first visit without any usable snapshot still needs a successful provider response. Timeouts, partial results, pending refreshes and source timestamps are shown explicitly. Manual RSS refresh bypasses the fresh cache.
- City search and forecasts use [Open-Meteo](https://open-meteo.com/). The weather card reuses the selected coordinates and world clocks reuse the time zone. Hearth resolves and caches older city-only entries on demand.
- [Frankfurter v1](https://frankfurter.dev/) provides reference rates. Refreshes follow the European Central Bank's weekday publication schedule.
- The 2026 and 2027 Chinese holiday calendars work offline. Each break shows its date range, duration and surrounding make-up workdays. Other countries use nationwide holidays from [Nager.Date v4](https://nagerholidays.com/). US dates follow the Monday–Friday federal schedule and include the original date when observance shifts. Countdowns use the browser's time zone.
- New RSS cards start with SSPAI and Hacker News in Chinese, or Hacker News in English. The list reserves space for one story from each available feed when possible.
- System metrics refresh every 5 seconds and Docker every 10 seconds by default. Polling pauses on hidden pages and concurrent screens share samples. Lucide icons and their search index ship with the image for offline use.
- Chinese daily quotes use Hitokoto; English quotes use ZenQuotes. Provider attribution remains visible. No paid provider or shared API credential is enabled automatically.

<details>
<summary><b>NAS Docker Monitoring Setup</b> (fnOS, Synology, etc.)</summary>

NAS Docker UIs typically only allow **directory** mounts, not individual files. To enable Docker monitoring:

1. Add a **directory mount** in your NAS Docker settings:

   | Host Path | Container Path |
   |-----------|---------------|
   | `/var/run` | `/host-run` |

2. Add an **environment variable**:

   | Variable | Value |
   |----------|-------|
   | `HEARTH_DOCKER_SOCKET` | `/host-run/docker.sock` |

If your NAS restricts access to `/var/run`, SSH into the NAS and run:
```bash
mkdir -p /vol2/1000/ServiceStore/docker-sock
mount --bind /var/run /vol2/1000/ServiceStore/docker-sock
```
Then mount `/vol2/1000/ServiceStore/docker-sock` → `/host-run` instead.

</details>

## 🔍 Comparison

The self-hosted dashboard space has several mature options. Hearth is built for Chinese-speaking home users on NAS platforms (fnOS / Synology / ZSpace) who want a personal launcher with a sense of warmth — pinyin Cmd+K search, glassmorphism UI, 24 solar terms, particle Easter eggs. The table below is a reference, not a ranking.

| Dimension          | Hearth              | homepage            | glance              | homarr              |
| ------------------ | ------------------- | ------------------- | ------------------- | ------------------- |
| Best for           | CN home NAS users   | Power users, labels | News + aesthetics   | Teams, multi-user   |
| Tech               | Go + React 19       | Next.js             | Pure Go             | Next.js + tRPC      |
| Config             | UI + JSON           | YAML files          | YAML files          | UI drag-and-drop    |
| Widgets            | Curated set         | 100+ integrations   | RSS / HN / Reddit   | Plugin marketplace  |
| Service discovery  | Manual              | Docker labels       | Manual              | Docker + Kubernetes |
| Multi-user         | Single user         | None                | None                | OIDC + RBAC         |
| Bundle size        | Single Go binary    | Node runtime        | ~25MB binary        | Node runtime        |

**Choosing the right tool.** If you run dozens of services and want auto-discovery via Docker labels, pick **homepage**. If you want the prettiest news-reader-style aggregator with the smallest footprint, pick **glance**. If you need shared dashboards with SSO and RBAC for a team, pick **homarr**. If you are a Chinese-speaking home user who wants pinyin search, seasonal touches, and a single-binary backend, Hearth is built for that taste.

## 🐳 Docker Labels (auto-discovery)

Hearth can pick apps up from the labels on your running Docker
containers and add them to the dashboard automatically — no UI clicks
per service. Add a few labels to any container's `docker-compose.yml`
to enable discovery:

```yaml
services:
  jellyfin:
    image: jellyfin/jellyfin
    labels:
      - "hearth.name=Jellyfin"
      - "hearth.group=Media"
      - "hearth.href=http://nas.lan:8096/"
      - "hearth.icon=lucide:film"
      - "hearth.description=Movie & TV server"
```

| Label | Required | Purpose |
|---|---|---|
| `hearth.name` | yes | Display name |
| `hearth.href` | yes | Where the card links to |
| `hearth.group` | no | Falls into a same-named user group (case-insensitive) or a virtual "Docker" group |
| `hearth.icon` | no | URL or `lucide:icon-name` |
| `hearth.description` | no | Subtitle text |

**Already on gethomepage / homepage?** Hearth also reads `homepage.*`
labels with the same field names, so you can keep your existing
docker-compose unchanged. When both prefixes are set on the same
container, `hearth.*` wins per-field.

**Lifecycle:** Containers must be in `state="running"` to appear.
The server checks labels every 30 seconds by default. Visible dashboards
refresh the list every 30 seconds and on return to the tab. Additions and
removals can take two polling cycles to appear. Docker-discovered apps are read-only in
the UI (the backend refuses `PUT` / `DELETE` on them) — labels are the
source of truth.

**Toggling discovery off:** Set `HEARTH_DOCKER_LABEL_INTERVAL=0` to
disable the polling loop entirely.

## 🛠️ Development

```bash
# Prerequisites: Go 1.25+, Node.js 26 (see web/.nvmrc)

git clone https://github.com/cailurus/Hearth
cd Hearth

# Dev mode (backend + frontend with hot reload)
make dev

# Build production
make build
./dist/hearth
```

## 📁 Data Storage & Persistence

All data (including user credentials, app links, settings) is stored in `/data`:

```
data/
├── hearth.db    # SQLite database (users, apps, settings)
├── icons/       # Cached app icons
└── cache/       # Background images
```

### Upgrading from v0.8.1 to v0.9.0

Stop the old container, copy the entire `/data` volume for rollback, then recreate the container with the same mount. Hearth migrates SQLite on startup. The runtime image serves the built web assets directly. Node.js and npm are build tools only.

**Settings → Data** accepts v1 and v2 JSON backups up to 64 MiB. Both modes preview the resulting group, app and note counts. **Merge** is the default. It updates matching IDs and setting keys, keeps local additions and maps imported system widgets into the local system group. **Replace** clears groups, apps, notes and settings before restoring the backup in a single transaction. A backup without notes clears notes in this mode. Accounts, icon files and caches live outside the JSON backup. Keep the volume copy for a full restore.

The original Shanghai weather card follows the site city when Hearth recognizes it by its original name, configuration and companion cards. To pin a city, select it in the widget editor. Clear the field to follow the site city again. Background images use a new per-source cache and may download again after upgrading.

- The original 1-second system card moves to 5 seconds. Hearth preserves edited intervals and custom feeds. RSS cards matching the exact old preset switch to the language-specific defaults and drop GitHub Blog.
- Upgrades remove the retired Markets card, which covered both stocks and cryptocurrencies. Restores skip this card. Export a backup before upgrading to keep a copy of your watchlist. The separate currency card remains available.
- Legacy Unsplash Source backgrounds use a cached image when available and fall back to the built-in background. To play a local video offline, mount a directory containing `rain.mp4` with `-v /path/to/videos:/hearth/web/dist/assets/videos:ro` and select the default video background.

### Persisting Data Across Container Updates

To ensure your data survives container updates, mount a volume or host directory:

**Using Docker named volume (recommended):**
```bash
docker run -d -v hearth-data:/data cailurus/hearth:latest
```

**Using host directory:**
```bash
docker run -d -v /path/to/my/data:/data cailurus/hearth:latest
```

When updating the container, your data remains intact:
```bash
docker pull cailurus/hearth:latest
docker stop hearth && docker rm hearth
docker run -d --name hearth -p 8787:8787 \
  -v hearth-data:/data \
  -v /var/run/docker.sock:/var/run/docker.sock \
  cailurus/hearth:latest
```

## 📄 License

[MIT](LICENSE)
