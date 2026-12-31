# Hearth guide

[Back to the README](../README.md) · [中文](guide-cn.md)

## Docker Compose

Save [docker-compose.yml](https://raw.githubusercontent.com/cailurus/Hearth/main/docker-compose.yml) in a new directory and run these commands there.

```bash
docker compose up -d
docker compose logs hearth
```

Open `http://localhost:8787`. From another device, replace `localhost` with the LAN IP of your NAS or server. Click the user icon in the top right, sign in as `admin` with the initial password from the logs, and choose a new password.

Compose creates a project-scoped `hearth-data` volume. Reuse the same project and volume for updates. When switching from `docker run`, point the top-level `volumes` section at your existing volume by name.

```yaml
volumes:
  hearth-data:
    external: true
    name: hearth-data
```

To reset a forgotten password, replace `NEW_PASSWORD` in `docker compose exec hearth /hearth/reset-password -db /data/hearth.db -password NEW_PASSWORD`. For a container started with the README command, use `docker exec` in place of `docker compose exec`.

## Customize the dashboard

Sign in to add services and drag group headings to reorder groups. Press `Ctrl+K` or `⌘K` to search.

Drag a custom link to reorder it or move it to another app group. Other cards make room as you drag. When you release the link, it slides into the dashed outline. Once it settles, all cards stay still. Empty groups accept links, even after you move the last one out. Press `Esc` to cancel. On touchscreens, drag the handle on the left, tap the link to open it, or swipe the card to scroll. The outline stays visible when you turn on reduced motion.

Widgets stay in the single system group. Upgrading or restoring a backup returns misplaced widgets to that group. Saved gaps and layouts at each screen width are preserved. Returning cards with conflicting positions use automatic placement.

Choose a size (rows × columns) when adding a widget. For widgets with two sizes, use the gear button to switch later.

- Weather and World Clock use 2×2. Weather compares seven days of highs and lows. World Clock shows four cities.
- System Status, Holidays, Currency and RSS offer 1×2 and 2×2. Larger cards show hardware details, a featured countdown, rate trends or more stories.
- Docker and Notes offer 1×1 and 1×2. Wide cards show the container list or when each note was updated.

After an upgrade, widgets with unsupported sizes use their default layout and keep their saved content and settings.

## Updates and backups

Back up the Compose file and the entire `/data` volume before updating. With the supplied Compose file, run `docker compose pull` and `docker compose stop` from the original directory. After the backup, run `docker compose up -d`.

### Upgrading from v0.8.1 to v0.9.0

**Export your watchlist before upgrading.** The first start of v0.9.0 migrates SQLite and removes the Markets card for stocks and cryptocurrencies. Restores skip this card. The separate currency card remains available.

**Settings → Data** accepts v1 and v2 JSON backups up to 64 MiB. Both modes preview the resulting group, app and note counts. **Merge** is the default. It updates matching IDs and setting keys, keeps local additions and maps imported system widgets into the local system group. **Replace** clears groups, apps, notes and settings before restoring the backup in a single transaction. A backup without notes clears notes in this mode. Accounts, icon files and caches live outside the JSON backup. Keep the volume copy for a full restore.

The original Shanghai weather card follows the site city when Hearth recognizes it by its original name, configuration and companion cards. To pin a city, select it in the widget editor. Clear the field to follow the site city again. Background images use a new per-source cache and may download again after upgrading.

- The original 1-second system card moves to 5 seconds. Hearth preserves edited intervals and custom feeds. RSS cards matching the exact old preset switch to the language-specific defaults and drop GitHub Blog.
- Legacy Unsplash Source backgrounds use a cached image when available and fall back to the built-in background. To play a local video offline, mount a directory containing `rain.mp4` with `-v /path/to/videos:/hearth/web/dist/assets/videos:ro` and select the default video background.

## Docker monitoring and discovery

To monitor and manage containers or discover services automatically, add the following line under `services.hearth.volumes` alongside the existing data volume, then run `docker compose up -d`.

```yaml
      - /var/run/docker.sock:/var/run/docker.sock
```

This mount gives Hearth access to the Docker daemon. On a NAS whose UI only accepts directories, use Compose to mount the socket file directly. Set `HEARTH_DOCKER_SOCKET` if the path inside the container differs.

Add labels to the service you want to display. Replace the example URL with the address you use to reach it.

```yaml
services:
  jellyfin:
    image: jellyfin/jellyfin
    labels:
      - "hearth.name=Jellyfin"
      - "hearth.group=Media"
      - "hearth.href=http://nas.lan:8096/"
      - "hearth.icon=lucide:film"
      - "hearth.description=Movies and TV"
```

| Label | Required | Purpose |
|---|---|---|
| `hearth.name` | yes | Display name |
| `hearth.href` | yes | Where the card links to |
| `hearth.group` | no | Falls into a same-named app or bookmark group (case-insensitive) or a virtual "Docker" group |
| `hearth.icon` | no | URL or `lucide:icon-name` |
| `hearth.description` | no | Subtitle text |

Hearth also reads `homepage.*` labels and gives `hearth.*` priority per field. Only running containers appear. The server and visible dashboard each refresh every 30 seconds by default, so changes can take two cycles. Edit these cards through their Docker labels.

## Environment variables

| Variable | Default | Description |
|----------|---------|-------------|
| `HEARTH_ADDR` | `:8787` | Listen address |
| `HEARTH_DATA_DIR` | `/data` | Data directory |
| `HEARTH_DB_DSN` | `/data/hearth.db` | SQLite database path in the Docker image |
| `HEARTH_SESSION_TTL` | `168h` | Session expiration |
| `HEARTH_COOKIE_SECURE` | `auto` | Secure cookie flag (`auto` / `true` / `false`) |
| `HEARTH_DOCKER_SOCKET` | auto-detect | Docker socket path (auto-detects common paths) |
| `HEARTH_INITIAL_PASSWORD` | _(unset)_ | Initial admin password. If unset, a 16-char random password is generated and printed to stdout (visible via `docker logs`). |
| `HEARTH_CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed cross-origin URLs. The default permits the bundled Vite dev server only; production deployments serve the frontend from the same origin and need no override unless using a separate domain. |
| `HEARTH_DOCKER_ALLOW_PATTERNS` | _(unset)_ | Comma-separated regex allowlist for container names that may receive `start`/`stop`/`restart` actions. Empty = allow any container the daemon exposes. Example: `^(jellyfin\|sonarr\|radarr)$`. Mismatches are denied with 403 and recorded to the audit log. |
| `HEARTH_DOCKER_LABEL_INTERVAL` | `30s` | Poll interval for `hearth.*`/`homepage.*` label discovery. `0s` (or `0`) disables the loop entirely. |
| `HEARTH_TRUSTED_PROXY_HEADER` | _(unset)_ | Name of the header carrying the authenticated username when Hearth sits behind a forward-auth proxy (Authelia / Authentik / oauth2-proxy / Caddy `forward_auth` / Traefik `forwardAuth`). Common values: `X-Remote-User`, `Remote-User`. Requires `HEARTH_TRUSTED_PROXY_NETWORKS` to also be set; Hearth refuses to start otherwise. |
| `HEARTH_TRUSTED_PROXY_NETWORKS` | _(unset)_ | Comma-separated CIDR list naming the proxy's source IPs. The proxy header is honored only when the request arrives from one of these networks — bypassing the proxy and hitting Hearth directly cannot forge the header. Example: `10.0.0.0/8,172.20.0.0/16`. |

## Widget data and offline behavior

- Widgets load independently. A failed refresh retains usable previous data and displays a warning instead of turning a provider failure into a zero price or an endless loading placeholder.
- Weather, resolved locations, reference exchange rates, RSS metadata, annual holiday data and quotes use bounded snapshots under `$HEARTH_DATA_DIR/widget-cache`. The existing Docker data volume preserves them across restarts. Expired but usable snapshots are displayed while one background refresh runs; data beyond the retention limit is not presented as current.
- A first visit without any usable snapshot still needs a successful provider response. Timeouts, partial results, pending refreshes and source timestamps are shown explicitly. Manual RSS refresh bypasses the fresh cache.
- City search and forecasts use [Open-Meteo](https://open-meteo.com/). The weather card reuses the selected coordinates and world clocks reuse the time zone. Hearth resolves and caches older city-only entries on demand.
- [Frankfurter v1](https://frankfurter.dev/) provides reference rates. Refreshes follow the European Central Bank's weekday publication schedule.
- The 2026 and 2027 Chinese holiday calendars work offline. Each break shows its date range, duration and surrounding make-up workdays. Other countries use nationwide holidays from [Nager.Date v4](https://nagerholidays.com/). US dates follow the Monday–Friday federal schedule and include the original date when observance shifts. Countdowns use the browser's time zone.
- New RSS cards start with SSPAI and Hacker News in Chinese, or Hacker News in English. The list reserves space for one story from each available feed when possible.
- System metrics refresh every 5 seconds and Docker every 10 seconds by default. Polling pauses on hidden pages and concurrent screens share samples. Lucide icons and their search index ship with the image for offline use.
- Chinese daily quotes use Hitokoto; English quotes use ZenQuotes. Provider attribution remains visible. No paid provider or shared API credential is enabled automatically.

## Local development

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
