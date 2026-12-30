# Hearth 使用指南

[返回首页](../README_CN.md) · [English](guide.md)

## Docker Compose

将 [docker-compose.yml](https://raw.githubusercontent.com/cailurus/Hearth/main/docker-compose.yml) 保存到一个新目录，在该目录下运行以下命令。

```bash
docker compose up -d
docker compose logs hearth
```

打开 `http://localhost:8787`。从其他设备访问时，将 `localhost` 换成 NAS 或服务器的局域网 IP。点击右上角的用户图标，用 `admin` 和日志中的初始密码登录，按提示修改密码。

Compose 会在当前项目下创建 `hearth-data` 卷。更新时沿用原项目和数据卷。若从 `docker run` 迁移，请在文件底部指定已有卷的实际名称，避免创建空卷。

```yaml
volumes:
  hearth-data:
    external: true
    name: hearth-data
```

忘记密码时，将 `docker compose exec hearth /hearth/reset-password -db /data/hearth.db -password NEW_PASSWORD` 中的 `NEW_PASSWORD` 换成新密码后执行。如果用首页的 `docker run` 命令部署，将 `docker compose exec` 换成 `docker exec`。

## 自定义看板

登录后可以添加服务、拖动分组和卡片。按 `Ctrl+K` 或 `⌘K` 搜索服务，支持拼音。

拖动小组件到同组或其他应用分组的空格，松手后会保留空位。空分组也能接收小组件，还可以拖回系统组件分组。在目标分组上稍作停留，应用链接上方会展开新行。预览会标出目标分组和行列，红色表示放不下。同组内对齐同尺寸卡片可以换位。按 `Esc` 可取消。触屏上拖动标题，滑动内容可以滚动页面。2、4、6 列布局分别保存，跨组移动的卡片在其他列数下会先自动排列。

![首格留空，RSS 横卡正在移到第四行第二列](widget-grid.webp)

[触屏示例：把 Docker 从「工作」拖到「休闲」第一行第二列](widget-transfer.webp)

添加组件时选择尺寸（行 × 列）。有多种尺寸的组件也可以点齿轮切换。

- 天气和世界时钟固定为 2×2，分别显示七日气温范围和四座城市的时间。
- 系统状态、假日、汇率和 RSS 可选 1×2 或 2×2。大卡会展开监控详情、假日倒计时、汇率走势或更多文章。
- Docker 和便签可选 1×1 或 1×2。横卡会显示容器列表或便签更新时间。

升级时，旧尺寸如果超出可选范围，页面会按该组件的默认尺寸显示，已有内容和设置会保留。

## 更新与备份

更新前先备份 Compose 文件和整个 `/data` 卷。使用本项目的 Compose 文件时，先在原目录执行 `docker compose pull` 和 `docker compose stop`，完成备份后再执行 `docker compose up -d`。

### 从 v0.8.1 升级到 v0.9.0

**如需保留自选列表，请在升级前导出备份。** v0.9.0 首次启动时会迁移 SQLite 并移除股票和加密货币共用的行情卡。恢复旧备份时也会跳过行情卡。独立汇率卡仍可使用。

**设置 → 数据** 支持最大 64 MiB 的 v1、v2 JSON 备份。两种模式都会先预览恢复后的分组、应用和便签数量。默认的**合并**按 ID 更新条目、按键更新设置，保留本地新增项，将导入的系统组件归入本地系统组。**替换**会在同一事务内清空分组、应用、便签和设置再恢复，旧备份缺少便签时也会清空本地便签。账号、图标文件和缓存保存在数据卷中，完整恢复需使用卷备份。

升级时会按原名称、配置和同期创建的其他预置卡片识别旧上海天气卡，让它跟随站点城市。要固定城市，请在组件编辑器里选定城市，清空输入框可恢复跟随。背景图改为按来源独立缓存，升级后可能重新下载一次。

- 旧版预置的 1 秒系统监控卡会调整为 5 秒。已编辑的刷新间隔和自定义订阅会保留。完全匹配旧默认组合的 RSS 卡会按站点语言更新，移除 GitHub Blog。
- 旧 Unsplash Source 背景优先读取已有缓存，缺图时显示内置背景。如需离线使用视频背景，可将含 `rain.mp4` 的目录按 `-v /path/to/videos:/hearth/web/dist/assets/videos:ro` 挂载，再选择默认视频。

## Docker 监控与自动发现

要查看和管理容器或自动发现服务，在 `services.hearth.volumes` 已有数据卷下面增加一行，然后执行 `docker compose up -d`。

```yaml
      - /var/run/docker.sock:/var/run/docker.sock
```

这个挂载允许 Hearth 操作 Docker。若 NAS 管理界面只允许挂载目录，可用 Compose 直接挂载 socket 文件。容器内路径不同时，用 `HEARTH_DOCKER_SOCKET` 指定实际路径。

在需要显示的服务上添加标签，例如下面的 Jellyfin。将示例网址换成家里可以访问的地址。

```yaml
services:
  jellyfin:
    image: jellyfin/jellyfin
    labels:
      - "hearth.name=Jellyfin"
      - "hearth.group=Media"
      - "hearth.href=http://nas.lan:8096/"
      - "hearth.icon=lucide:film"
      - "hearth.description=家庭影音库"
```

| Label | 必需 | 用途 |
|---|---|---|
| `hearth.name` | 是 | 显示名 |
| `hearth.href` | 是 | 卡片跳转链接 |
| `hearth.group` | 否 | 归入同名分组（忽略大小写），找不到时归入 Docker 组 |
| `hearth.icon` | 否 | URL 或 `lucide:图标名` |
| `hearth.description` | 否 | 副标题 |

也支持同名的 `homepage.*` 标签，冲突时各字段优先采用 `hearth.*`。只显示运行中的容器。服务端和前台页面各自默认每 30 秒刷新一次，变更最多需要两个周期。请直接编辑标签来修改自动发现的卡片。

## 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `HEARTH_ADDR` | `:8787` | 监听地址 |
| `HEARTH_DATA_DIR` | `/data` | 数据目录 |
| `HEARTH_DB_DSN` | `/data/hearth.db` | Docker 镜像中的 SQLite 数据库路径 |
| `HEARTH_SESSION_TTL` | `168h` | 会话过期时间 |
| `HEARTH_COOKIE_SECURE` | `auto` | Secure Cookie 标志（`auto` / `true` / `false`） |
| `HEARTH_DOCKER_SOCKET` | 自动检测 | Docker socket 路径（自动检测常见路径） |
| `HEARTH_INITIAL_PASSWORD` | _(空)_ | 初始管理员密码。未设置时自动生成 16 位随机密码并打印到标准输出（通过 `docker logs` 查看）。 |
| `HEARTH_CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | 跨域允许列表（逗号分隔）。默认仅允许内置的 Vite 开发服务器；生产部署因前后端同源无需调整，除非将前端部署到独立域名。 |
| `HEARTH_DOCKER_ALLOW_PATTERNS` | _(空)_ | 容器 `start`/`stop`/`restart` 操作的容器名正则白名单（逗号分隔）。留空则允许操作任何 Docker 守护进程暴露的容器。示例：`^(jellyfin\|sonarr\|radarr)$`。不匹配则返回 403 并记入审计日志。 |
| `HEARTH_DOCKER_LABEL_INTERVAL` | `30s` | 容器 `hearth.*`/`homepage.*` 标签发现的轮询间隔。`0s`（或 `0`）彻底关闭轮询。 |
| `HEARTH_TRUSTED_PROXY_HEADER` | _(空)_ | 当 Hearth 部署在 forward-auth 反代后（Authelia / Authentik / oauth2-proxy / Caddy `forward_auth` / Traefik `forwardAuth`），用于携带认证用户名的 HTTP 头部名称。常用值：`X-Remote-User`、`Remote-User`。必须同时设置 `HEARTH_TRUSTED_PROXY_NETWORKS`，否则 Hearth 拒绝启动。 |
| `HEARTH_TRUSTED_PROXY_NETWORKS` | _(空)_ | 反代源 IP 的 CIDR 白名单（逗号分隔）。只有从这些网段进来的请求才会信任上面的头部 — 绕过反代直连 Hearth 无法伪造头部。示例：`10.0.0.0/8,172.20.0.0/16`。 |

## 组件数据与离线行为

- 各组件独立加载。刷新失败时保留仍可使用的旧数据，并明确显示警告，不再把上游失败包装成零价格或无尽加载占位。
- 天气、已解析坐标、参考汇率、RSS 元数据、年度假日和一言使用 `$HEARTH_DATA_DIR/widget-cache` 下的有界快照，现有 Docker 数据卷即可跨重启保留。缓存过期但仍在可用期限内时先显示旧数据，后台合并刷新；超过保留期限的数据不当作当前数据展示。
- 首次没有任何有效快照时，仍需要数据源成功返回。超时、部分结果、后台刷新及数据时间会明确显示；RSS 手动刷新会绕过新鲜缓存。
- 城市搜索和天气预报共用 [Open-Meteo](https://open-meteo.com/)。选择城市后，天气卡复用坐标，世界时钟复用时区。旧版只保存城市名的配置会按需解析并缓存。
- [Frankfurter v1](https://frankfurter.dev/) 提供工作日参考汇率。刷新时间按欧洲央行的工作日发布节奏安排。
- 内置 2026、2027 年中国假日数据，支持离线首启。连续假期合并展示放假区间、总天数和前后补班日期。其他国家使用 [Nager.Date v4](https://nagerholidays.com/) 的全国假日，美国按联邦周一至周五工作制显示补休日和原节日日期。倒计时按浏览器时区计算。
- 新建 RSS 卡片时，中文默认订阅少数派和 Hacker News，英文默认订阅 Hacker News。多源列表优先为每个有内容的来源保留一篇。
- 系统监控默认每 5 秒刷新，Docker 默认每 10 秒刷新。页面隐藏时暂停轮询，多屏同时查看可复用采样。Lucide 图标与搜索目录随镜像提供，支持离线使用。
- 中文每日一言使用 Hitokoto，英文使用 ZenQuotes，页面保留来源署名。不自动启用付费数据源，也不内置共用 API 凭据。

## 本地开发

```bash
# 环境要求：Go 1.25+、Node.js 26（见 web/.nvmrc）

git clone https://github.com/cailurus/Hearth
cd Hearth

# 开发模式（后端 + 前端热重载）
make dev

# 生产构建
make build
./dist/hearth
```
