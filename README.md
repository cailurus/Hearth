# Hearth

Hearth is a self-hosted dashboard for your NAS or home server. Launch apps, check which services are online, and see system usage and weather in one place.

[中文](https://github.com/cailurus/Hearth/blob/main/README_CN.md) · [Docker Compose](https://github.com/cailurus/Hearth/blob/main/docs/guide.md#docker-compose) · [Upgrade guide](https://github.com/cailurus/Hearth/blob/main/docs/guide.md#updates-and-backups)

## Run with Docker

```bash
docker run -d --name hearth --restart unless-stopped \
  -p 8787:8787 -v hearth-data:/data \
  cailurus/hearth:latest
```

1. Open `http://localhost:8787`. From another device, replace `localhost` with your server’s IP address.
2. Run `docker logs hearth` for the initial password. Click the user icon in the top right and sign in as `admin`.

![Hearth dashboard with four home services, weather, world clocks, system usage, holidays, RSS, Docker and notes](https://raw.githubusercontent.com/cailurus/Hearth/main/screenshot.png?v=0.9.1)

[User guide](https://github.com/cailurus/Hearth/blob/main/docs/guide.md) · [Docker Hub](https://hub.docker.com/r/cailurus/hearth) · [Releases](https://github.com/cailurus/Hearth/releases) · [MIT license](https://github.com/cailurus/Hearth/blob/main/LICENSE)
