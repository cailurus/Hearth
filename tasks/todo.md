# Hearth Code Fix - Progress Tracker

## 2026-12-16 v0.9.1 首页预览和发布准备

- [x] 用生产前端、内置壁纸和示例数据对比六、七、八组件布局。中英文首页均展示四个服务入口和七个组件，三种卡片尺寸同屏可见。部署命令仍位于第 10 行。
- [x] 核对主线检查和发布工作流。标签触发 Docker Hub 双架构构建并将版本写入二进制，推送完成后自动创建 GitHub Release。

## 2026-12-16 按内容限定组件尺寸

- [x] 新增、编辑和渲染共用各组件的尺寸列表，旧配置按组件回退。保留 RSS 旧版高度映射及用户内容。
- [x] 天气和四城时钟固定 2×2。七日预报共用温标，四座城市各占一格。1440px 桌面上预置三卡并排，天气从约 551px 缩至 361px 见方。
- [x] 监控、Docker、订阅、假日、汇率和便签各保留两种版式。Chrome 回归覆盖新建、编辑、取消、重试、保存及旧配置。
- [x] 生产前端用中英文示例数据在 320–1440px 的 14 个宽度、5 种存量配置下检查 1120 个组件，另测空预报和请求失败。构建、类型、ESLint、双语、注册表、组件和网络测试通过。更新指南及两份首页截图。

## 2026-12-16 桌面字体和卡片底色

- [x] 实测应用链接名称为 14px、字重 500。大屏组件标题由 19px、字重 600 调整为与链接一致。世界时钟数字由 28px 收至 22px，大卡气温由 61px 收至 40px。
- [x] 链接、书签和组件共享半透明底板。矩形卡片使用 16px 圆角，系统要求降低透明度或提高对比度时改用实色。
- [x] 验收通过。Chrome 在 320、390、768、1440px 下测中英文、默认及三种指定尺寸，共 256 个组件实例。修正 320px 小号汇率卡横向溢出。核对默认壁纸和白底，验证字体及底板一致性、编辑和刷新，前端构建、类型、ESLint、注册表、双语和测试均通过。

## 2026-12-16 README 和 v0.9.0 桌面截图

- [x] 使用 v0.9.0 生产前端和示例数据拍摄中英文桌面，核对四个服务入口、天气、世界时钟和系统状态。两张截图均只含图像数据。
- [x] 将两份首页精简为用途、Docker 启动、登录步骤和截图，Compose、配置及升级说明移至中英文指南。
- [x] 用 GitHub Markdown 渲染四份文档，检查链接与表格。核对中英文 Docker 命令的语法、端口、数据卷及重启策略与 Compose 文件一致。合入后由 Docker Hub README Sync 同步英文首页。

## 2026-12-16 小组件尺寸和版式

- [x] 按行 × 列定义 1×1、1×2、2×2，兼容混合分组和旧 RSS 高度。1440 像素的订阅、假日和世界时钟样例中，时钟底部留白从 101 降到 27 像素，两张横卡加间距与大方卡等高。
- [x] 用 Chrome 验证手动保存、自动保存、取消、重试、重开和旧版 RSS 高度映射。单独调整订阅卡尺寸保留原数据和轮询周期。
- [x] 为八种组件按尺寸重排信息，保留刷新、来源和列表入口。世界时钟在小方卡按分钟更新数字时间，横卡和大方卡展示昼夜表盘、数字时间和时差。
- [x] 用中英文样例在 320 至 1440 像素检查三种尺寸、默认组合及异常状态。Chrome 的 1440、768、390 像素布局检查通过，窄屏的时差和更新时间保留 11 至 12 像素辅助字号。类型、构建、ESLint、双语、注册表、网络和组件测试通过。

## 2026-12-15 插件数据和常开屏

- [x] 退役行情与旧 Unsplash Source，覆盖旧卷与导入。旧随机图请求返回 503，关键词请求 20 秒超时，缓存及内置图回退均已测试。
- [x] 统一 Open-Meteo 城市和天气校验，修正世界时钟和节气。对照香港天文台 2025–2028 年共 96 个节气日期。
- [x] 迁移 Nager.Date v4，展示连续放假、补班和美国补休。回放 204 项国家与地区、2027 年美国 11 个联邦休假日，核对中国 2026–2027 年 62 天放假与 11 天补班。
- [x] 更新 RSS 默认源和展示，改善卡片高度及服务异常状态。回放少数派 10 篇文章，检查中文 390 / 768 / 1440 和英文 390 / 1440 布局。
- [x] 降低监控与上游刷新开销，验证多屏、断网、升级和构建。八屏并发模拟下两容器合计 3 次 Docker 请求、两个服务地址共 2 次探测、版本查询 1 次。Go 全量、race、CGO=0、vet、前端构建与 Chrome 生命周期测试通过。镜像升级和重启检查见 PR CI。

## 2026-12-15 会话恢复指引：v0.9.0 稳定性升级

- [x] 用深色对话框、浅色菜单和真实浏览器核对选项、键盘与焦点。
- [x] 验证跨库、旧格式、重复、大文件备份和重启，覆盖合并、替换预览及事务回滚。
- [x] 修复设置与组件的延迟写入、导入后草稿及便签生命周期。
- [x] 验证探测连接上界、首页独立重试、标签同步、Docker 竞态和多屏采样。
- [x] 验证天气源、时区及离线节日数据、背景缓存与视频失败恢复。
- [x] 验证 Mac 与 Linux 构建、前端检查、PR 镜像迁移测试，记录升级注意事项。

### 验收记录

- [PR #69](https://github.com/cailurus/Hearth/pull/69) 基于 `1e0b8dd`，目标版本由现有标签工作流在发布时注入。中英文 README 记录卷备份、恢复范围、天气迁移及缓存变化。
- 浅色系统下 Chromium 的旧选项继承白字和透明底。白色列表模拟只显示高亮行，修复后五行均可读。原生展开状态、焦点和 Escape 已验证，操作系统独立弹层的实际像素仍待跨平台核对。
- [PR 检查 49522877466](https://github.com/cailurus/Hearth/actions/runs/49522877466) 通过 Linux、macOS、前端和镜像四个任务。临时卷通过 v0.8.1 升级、64 MiB 预览和多一字节拒绝、恢复、重启及零值检查。双架构镜像均构建，启动测试使用 Linux amd64。
- 300 轮 HTTP/1.1 探测复用一条 TCP 连接。200 毫秒合成采样中单屏仍采样一次，八屏同时读取由八次降至一次。设备实际负载随硬件和访问节奏变化。
- Chrome 生产包回归使用本地模拟响应，覆盖首屏单路失败、恢复、标签增删、可见性、身份切换、便签迟到响应、快速关窗、背景定时与视频失败、预览恢复和继续编辑。

## 2026-09-09 会话恢复指引：v0.8.1 已发布

正式版本为 `v0.8.1`，标签对应 `66ca84b`。GitHub Release 与 Docker Hub 镜像均已发布并核实；内网容器没有更新。`v0.8.0` 保留为失败构建的原始标签，不存在该版本的 Release 或镜像。

- [x] 确认 `gh` 已登录 `cailurus`，`main` 与远端一致，最新发布为 `v0.7.0`。
- [x] 选择 `v0.8.0` 次版本，发布已通过验收的 `b651888`；版本由标签注入，无需修改前端包版本。
- [x] 创建并推送带说明的 `v0.8.0` 标签；工作流 `34304683581` 在 `npm ci` 阶段失败，未发布镜像或 Release。
- [x] 修复 `@eslint/js` 10 与 ESLint 9 的 peer dependency 冲突，使用 Node 20 / npm 10 验证干净安装和构建。
- [x] 推送修复提交和新的 `v0.8.1` 标签，不覆盖 `v0.8.0`。
- [x] 核实工作流成功、GitHub Release 以及 Docker Hub `0.8.1` / `0.8` / `latest` 镜像。
- [x] 记录发布结果并同步恢复记录；不操作内网容器。

### 发布验收标准

标签必须指向已验证的提交，发布工作流必须成功，三个镜像标签必须指向同一清单且包含 `linux/amd64` 和 `linux/arm64`。源码推送或 README 同步成功不能代替镜像发布验收。

### 发布前检查

- Node `20.20.2` / npm `10.9.9`：`npm ci`、前端 build、i18n parity、widget registry、widget display/weather-coordinate tests、28 项网络 smoke tests 和定向 ESLint 全部通过。
- 使用 npm 10 生成锁文件，将 `@eslint/js` 对齐到现有 ESLint 的 `9.39.2`，复用原锁文件已有的公共 registry URL 和 SHA-512，避免提交本地镜像源地址。
- 本机 Docker daemon 未运行；完整 Linux 多架构构建及镜像发布必须以 GitHub Actions 的结果为准。

### 发布验收记录

- [Docker 发布工作流 34305045691](https://github.com/cailurus/Hearth/actions/runs/34305045691) 成功，包含前后端构建、双架构推送和 Release 创建。
- [GitHub Release v0.8.1](https://github.com/cailurus/Hearth/releases/tag/v0.8.1) 为正式发布，完整说明覆盖 `v0.7.0...v0.8.1`，不是只列出失败标签之后的构建修复。
- Docker Hub 公共 API 确认 `cailurus/hearth:0.8.1`、`:0.8`、`:latest` 均为 active，清单摘要一致：`sha256:47d6c110ed3e8ccd74c9f1342c5f337f5a7843b3a24d8baa81f319f253f61273`。
- 三个标签都包含 active 的 `linux/amd64` 和 `linux/arm64` 镜像。
- 升级前应备份现有数据卷；拉取镜像后仍需重建容器。本会话没有操作内网部署。

## 2026-09-09 实现验收记录（发布前）

本轮数据加载可靠性改造已完成并推送 `origin/main`：实现提交 `c7fb3f2`，旧二进制清理提交 `4ebed88`。

- 下方清单与验收记录为当前结果；旧的五月记录仅作历史参考。
- 8 个注册组件加独立系统监控；旧条目在迁移/导入时清理，保留协议标识仅用于兼容删除和测试。
- 缓存位于数据目录内的 `widget-cache`；天气坐标持久化，中文一言使用 Hitokoto，英文保留 ZenQuotes，CoinGecko Demo Key 为可选环境变量。
- 本轮没有创建发布标签、推送镜像或更新内网部署。当前 Docker 发布工作流只由版本标签触发，不能把推送源码等同于线上升级。

## 2026-09-09 数据加载可靠性与组件精简

- [x] 删除已退役组件的全部入口、实现、类型、翻译和文档，处理旧数据与备份兼容。
- [x] 实现请求合并、有界后台刷新、可持久化的有效缓存和明确的过期/错误状态。
- [x] 修复天气坐标复用、地理编码等待与错误传播。
- [x] 修复汇率/行情错误处理、币种、数据时间和请求调度。
- [x] 改进 RSS 分源缓存与手动刷新、假日本地数据、一言语言和来源署名。
- [x] 完成前后端状态展示与配置对接，保留免 Key 默认使用方式。
- [x] 通过 Go 测试、前端构建/现有检查及慢请求浏览器验证。
- [x] 提交并正常推送当前分支，检查远端一致；不直接改动线上部署。

### 验收标准

已有有效缓存时不等待外部请求即可显示；首次无缓存失败须明确报错，不能把零值或空列表当成成功。各组件独立加载，部分失败保留可用数据。旧配置升级和导入后不能重新出现已退役组件。所有新增数据状态必须有中英文本，并保留数据源要求的署名。

### 验收记录

- `go test -race ./internal/cache ./internal/widgets ./internal/store ./internal/server` 通过。
- 前端 build、i18n parity、widget registry（8 个注册项 + 独立系统监控）、显示/坐标和网络 smoke tests、定向 ESLint 通过。
- 浏览器确认刷新失败保留天气、可重试、港股显示 HKD、失败货币对明确不可用、RSS 强制刷新以及添加菜单中的组件精简。
- 独立本机实例实测：重启后天气快照约 70ms，真实 USD-CNY 请求约 1.4s，内置中国假日约 24ms。
- 复核已修正参考汇率周末起始日归一化、备用行情源的超时预算、重试按钮状态和系统指标时间单位。
- 仅保留旧协议标识的迁移/拒绝兼容代码和回归测试，不保留已退役功能实现。未改动线上部署，也未创建发布标签。

---

## 2026-05-03 会话恢复指引(下次进来先看这里)

**这一轮做了什么**:**C2 widget registry 重构全部完成**,共 10 个 C2 commits + 1 个不相关修复(`090fd8a` 修 react/react-dom 版本错配),`3d13b7e` → `b3abf8f`。

**C2 成绩**:

| 指标 | 改前 | 改后 |
|---|---|---|
| `useWidgets.ts` | 536 行(8 段重复 fetch 模板) | 233 行(1 段通用循环 + 2 个 carve-out) |
| `GroupBlock.tsx` | 531 行(if-else 长链) | 498 行(metrics inline + registry dispatch) |
| `WidgetDataContext` 字段 | 21 个 | 4 个(byId Map + 2 carve-out) |
| 加新 widget 改动面 | 7 处 / 4 文件 | 1 新文件 + registry 加 1 行 |

**架构**:`widgets/registry.ts` 是 8 个 widget 的 `as const` tuple;`metrics` 走 GroupBlock 内联渲染 carve-out;`defaultWeather` 走 useWidgets 顶层 carve-out。新增 `npm run check:widgets` lint 脚本。

**还剩 5 项**(按推荐 ROI 排序):

| ID | 内容 | 工时 | 备注 |
|---|---|---|---|
| **F3** | 5-8 个深度 widget(Jellyfin/Plex/Sonarr...) | L | C2 已铺好,**直接驱动 stars** — 加每个 widget 现在便宜 |
| **C3** | useDashboard 乐观更新 | M | 独立任务 |
| **E5** | CSS 变量主题色板 | L | 独立任务 |
| **F4** | 第三方 widget 插件协议 | XL | C2 已预留 registerWidget 形状;等 F3 积累更多 widget 形态 |
| **F7** | K8s ingress 注解 | M | 优先级最低,场景重叠 Docker Labels |

**下次会话推荐入口**:**F3** 第一个深度 widget(比如 Jellyfin 或 Sonarr)。一个 widget 跑通后,后面 5-8 个就是模板复制。

**未做但 spec 提的小尾巴**(C2 留下的 follow-ups,不紧急):
- RSS 手动 refresh 不再带 `?nocache=1`,只是普通 fetch — 见 `24e5a70` commit message
- `useWidgetEditor.ts` 仍是 ~250 行 per-widget config state — 留作 C2.5 / F3 时一起做
- byId Map 整体变化触发 Context 全消费方重渲染 — 实测无瓶颈,真有再优化

**关键文档**:
- 设计稿:`docs/superpowers/specs/2026-05-02-widget-registry-design.md`
- 实施计划:`docs/superpowers/plans/2026-05-02-widget-registry.md`
- 一致性脚本:`web/scripts/check-widget-registry.mjs`
- 经验沉淀:`tasks/lessons.md`(本轮新增 2 条:TDZ 循环依赖 / 5 标准 props 解构)

**会话沿用的工作流**(继续保留):
- 直接 main 分支提交(C2 全程也这么走,没出问题)
- 大特性走 brainstorming → spec → plan → subagent-driven 实施
- 简化版 review:每 task 1 个 implementer subagent,真出问题再开三阶
- 大型/重构性的 task 18 这种(9 个 useEffect + 16 个 useState 全删)主控制台直接做反而稳,subagent 容易累

**当前版本**:`v0.7.0` (已打 tag);C2 commits 推上 main 后会触发 Docker Hub workflow,但**没打新 tag**,所以不会产生新版本镜像。下次有切版本意图再打 `v0.7.1` / `v0.8.0`。

---

## 2026-05-01 会话恢复指引(归档,见上)

**当前版本**:`v0.7.0` (已打 tag,Docker Hub 镜像由 `dockerhub.yml` 自动构建)

**这一轮会话做了什么**(34 commits,从 `7e4f558` 到 `fad2718`):

| 段 | 落地内容 | 备注 |
|---|---|---|
| **A 段 安全基线** | A1-A7 全部完成 | 强制改密 / CORS 收紧 / TLS 私网白名单 / Docker action 审计 / 限流落库 / 背景图兜底 / slog 统一 |
| **B 段 后端打磨** | B1-B4 全部完成 | 路由超时分级 / PRAGMA table_info / 参数白名单 / SQLite 注释 |
| **C 段 前端架构** | C1 + C4(部分) | WidgetData Context + GroupBlock React.memo + callback useCallback;C4 收尾(items/statusMap 稳定化)未做 |
| **D 段 前端瘦身** | D1 / D3 / D4 ✓;D2 跳过 | react-icons 删 / pinyin-pro 切 tiny-pinyin 省 135KB / backdrop-filter 兜底;D2 经验证不必做 |
| **E 段 UX** | E1-E4, E6-E8 ✓ | ARIA combobox / Modal focus trap / prefers-reduced-motion / Widget ErrorBoundary / i18n CI / 安全区 / 对比度 |
| **F 段 增长功能** | F1, F2, F5, F6 ✓ | 首启 onboarding / Docker labels 服务发现 / Forward-Auth / 季节彩蛋 |
| **G 段 运营** | G4 ✓ | README 同类对比表;G1-G3 你自己 |
| **额外修复** | 状态探测分类 / 自动图标 dep / VPN 兼容模式(独立特性) | 详见各小节 |

**还剩 5 项**(按推荐 ROI 排序):

| ID | 内容 | 工时 | 备注 |
|---|---|---|---|
| **C2** | widget registry 替换 if-else 链 | L | F3/F4 前置;实施后续就 cheap |
| **F3** | 5-8 个深度 widget(Jellyfin/Plex/Sonarr...) | L | 等 C2;直接驱动 stars |
| **C3** | useDashboard 乐观更新 | M | 独立 |
| **E5** | CSS 变量主题色板 | L | 颜色硬编码迁移多 |
| **F4** | 第三方 widget 协议 | XL | 等 C2 + F3 |
| **F7** | K8s ingress 注解 | M | 优先级最低 |

**下次会话的入口**:推荐从 **C2 widget registry** 开始——它是 F3/F4 的地基,做完后续多 widget 集成都便宜。或者直接挑某一项独立做(C3/E5 都不依赖任何东西)。

**会话沿用的工作流**(可保留):
- 直接 main 分支提交(VPN 模式 / Docker labels 全程都这么走的,没出问题)
- 大特性走 brainstorming → spec → plan → subagent-driven 实施
- 简化版 review:每 task 1 个 implementer subagent,完整三阶 review 留给真出问题再开
- 推送时 `git push origin main` + 打 `v*` tag 触发 docker 镜像构建

**未提交的工作**:仅有 `influxdb2/` `scrutiny/` 两个 untracked 目录(用户私有,session 起就在),和会话无关。

**关键文档**:
- 设计稿:`docs/superpowers/specs/2026-05-01-*-design.md`(VPN + Docker Labels)
- 实施计划:`docs/superpowers/plans/2026-05-01-*.md`(同两个特性)
- 经验沉淀:`tasks/lessons.md`(Phase 1 部分修复可能不彻底 / NAS 首启凭证应 stdout 不落盘 / 中文库切库要测多音字)

---

## Phase 1: Backend Security Baseline
- [x] 1.1 CORS configuration fix (server.go) - env var HEARTH_CORS_ORIGINS
- [x] 1.2 SSRF protection - Icon Resolver (resolver.go) - proper CIDR checks + URL validation
- [x] 1.3 Remove TLS auto-downgrade (resolver.go) - HEARTH_ICON_INSECURE_TLS env var
- [x] 1.4 Session Cookie Secure flag (handlers_auth.go) - HEARTH_COOKIE_SECURE env var
- [x] 1.5 Cookie expiry align with session TTL (handlers_auth.go) - uses auth.SessionTTL()
- [x] 1.6 Admin reset confirmation (handlers_admin.go) - requires {"confirm": true}

## Phase 2: Backend Resource Management
- [x] 2.1 SQLite connection pool fix (server.go) - MaxOpenConns(1) + busy_timeout
- [x] 2.2 Settings save error handling (handlers_settings.go) - collects errors
- [x] 2.3 Request body size limits (multiple handlers) - MaxBytesReader 1MB
- [x] 2.4 Database close handling (main.go + server.go) - srv.Close() on shutdown
- [x] 2.5 Expired session cleanup (auth.go) - hourly background goroutine
- [x] 2.7 Weather cache data race fix (weather_openmeteo.go) - copy before unlock

## Phase 3: Backend Low/Medium Priority
- [x] 3.1 Background error message sanitization (handlers_background.go)
- [x] 3.2 Lucide handler fixes (handlers_lucide.go) - strconv.Atoi, proper error, LimitReader
- [x] 3.5 Export rows.Err() check + dead code cleanup (backup.go)
- [x] 3.6 Dead code cleanup (server.go) - removed `var _ = strings.Builder{}`
- [x] 3.7 loginAttemps typo fix (auth.go) - renamed to loginAttempts

## Phase 4: Frontend Security
- [x] 4.1 SVG injection prevention (AppIcon.tsx, IconPicker.tsx) - sanitizeSvg + CDN version pinned
- [x] 4.2 IconPicker LucideIconPreview mounted flag (IconPicker.tsx)

## Phase 5: Frontend Error Boundary
- [x] 5.1 ErrorBoundary component (App.tsx)

## Phase 6: Frontend Resource Leaks
- [x] 6.1 useVideoBackground Object URL leak fix
- [x] 6.2 useDragSort dropTargetId dependency fix
- [x] 6.3 DEFAULT_MARKET_SYMBOLS moved to module level (HomePage.tsx)
- [x] 6.4 SVG cache size limit (AppIcon.tsx, IconPicker.tsx) - max 200 entries

## Phase 7: Frontend Code Cleanup
- [x] 7.3 normalizeCountryCodes dedup (useWidgets.ts, HolidayCountryTags.tsx → helpers.ts)
- [x] 7.3 WeatherGlyph/weatherKind/weatherCodeLabel dedup (WeatherWidget.tsx → standalone)
- [x] 7.3 MarketLogo/MiniSparkline/prettifyCompanyName dedup (MarketsWidget.tsx → standalone)
- [x] 7.4 Type dedup (widgetConfig.ts → imports from types/ui.ts)

## Phase 8: Frontend Medium/Low Priority
- [x] 8.2 MetricsWidget t function stability (lang in deps instead of t)
- [x] 8.3 useBackgroundRefresh timeout cleanup
- [x] 8.4 ComboBox scroll/resize repositioning

## Verification
- [x] `go build ./...` — backend compiles
- [x] `go test ./...` — backend tests pass
- [x] `cd web && npm run build` — frontend builds successfully

---

# Round 2 评审 — 待选清单 (2026-05-01)

> 复审已包含 Phase 1–8 的修复成果，本清单只列**新发现**或**修复未到位**的项。
> 操作方式：把要做的项 `[ ]` 改成 `[x]`，然后告诉我「做 A1、A4、F2」之类，我即按勾选项实施。
>
> **Severity**:🔴 Critical · 🟠 High · 🟡 Medium · 🟢 Low · ⚪ Nit
> **Effort**: `XS` <1h · `S` <4h · `M` 0.5–2d · `L` 3–7d · `XL` >1w
> **ROI**(仅 F 段):🔥 强烈推荐 · 🟠 高 · 🟡 中

---

## A. 立即修复 (安全/正确性 — 优先级最高)

- [x] **A1** 🔴 Critical · `S` · 后端
  - 位置:`internal/auth/auth.go:127,134,136`
  - 问题:首次启动硬编码生成 `admin/admin` 用户,并 `slog.Info("created default admin user", "username", "admin")` 把"默认账号可用"写进日志;首次登录无强制改密。
  - 建议:启动时若 `HEARTH_INITIAL_PASSWORD` 未设,则生成 16 字符随机密码写到 `data/initial-admin.txt` (mode 0600) 并打印路径;在 `users` 表加 `must_change_password` 字段,首次登录强制走改密流程。
  - 影响:决定该项目能否在公网/家庭网关后安心运行。

- [x] **A2** 🔴 Critical · `XS` · 后端
  - 位置:`internal/server/server.go:138-141`
  - 问题:`HEARTH_CORS_ORIGINS` 未设时默认 `AllowedOrigins = ["*"]`,配合 `AllowCredentials=true` (`server.go:129`) — 浏览器规范虽会忽略 `*+credentials` 组合,但仍属危险姿势,且任何反代/中间件改写都可能让 Origin 反射进来。
  - 建议:默认改成空切片(同源)或仅 `http://localhost:5173,http://127.0.0.1:5173` (dev 用);生产强制要求显式配置。
  - 影响:防止跨站偷 cookie。

- [x] **A3** 🟠 High · `S` · 后端
  - 位置:`internal/icon/resolver.go:47-52, 335-336, 568-569`
  - 问题:Phase 1.3 改成"TLS 失败时自动降级到 InsecureClient",虽然比无条件 insecure 好,但仍意味着任何 MITM 都能用"故意触发 TLS 错误"诱导降级,然后投毒 icon (icon 会落盘到 `/data/icons/*` 给前端加载)。
  - 建议:把"自动降级"改成"显式白名单":仅当目标 IP 是私有网段 (10/8、172.16/12、192.168/16、127/8) 时允许 InsecureClient 重试,其他一律失败。
  - 影响:堵住经由 icon 缓存的 XSS/钓鱼向量。

- [x] **A4** 🟠 High · `S` · 后端
  - 位置:`internal/server/handlers_docker.go:14-31`、`internal/server/server.go:221`
  - 问题:`requireAdmin` 已在路由层挂上(✅),但 `start/stop/restart` 没有审计日志,且无容器白名单 — admin token 被偷或反向代理鉴权失误时,任意容器都会被操作。
  - 建议:(a) 落审计表 `audit_log(time, user, action, container_id, container_name, ip)`;(b) 加可选环境变量 `HEARTH_DOCKER_ALLOW_PATTERNS=^app-.*$` 限制可操作的容器名正则。
  - 影响:故障/被入侵时能溯源、降低爆炸半径。

- [x] **A5** 🟠 High · `M` · 后端
  - 位置:`internal/auth/auth.go:140-145` 附近
  - 问题:登录限流仅 in-memory map,容器重启即失效 — 攻击者用 `docker restart hearth` 之类即可绕过(虽然他得有权限,但 K8s 自动重启场景下是真问题)。
  - 建议:落 SQLite,字段 `(ip, username, attempt_at)`,启动时 GC 旧记录;同时建议把限流维度从"IP"扩展到"username + IP"。
  - 影响:防爆破真正生效。

- [x] **A6** 🟠 High · `M` · 后端
  - 位置:`internal/background/service.go:50,62-101`
  - 问题:Bing/Unsplash/Picsum 抓取失败时直接抛错给前端,无"上次成功结果"兜底 — 外网抖动 = 用户屏幕变白,体验不可接受。
  - 建议:落一份"最后一次成功"的图源元数据 + 文件,失败时返回过期版本并触发后台静默重试;UA 改成完整 Chrome UA(部分 CDN 拒绝 `Hearth/0.1`)。
  - 影响:24/7 仪表盘的核心可用性。

- [x] **A7** 🟡 Medium · `S` · 后端
  - 位置:`internal/server/handlers_*.go` 多处 `log.Printf` 与 `auth.go` 的 `slog` 混用
  - 问题:生产无法按级别过滤、无法接 Loki/ELK,登录成功/失败、Docker action、外部 API 错误的日志格式各异。
  - 建议:全局只用 `slog`;login/logout/Docker action 必带 `remote_addr` 字段;`handlers_background.go` 的 debug 信息改 `slog.Debug` 而非默认 INFO。
  - 影响:可观测性。

---

## B. 后端非紧急

- [x] **B1** 🟡 · `XS` · `internal/server/server.go:124`
  - 全局 `Timeout(30s)` 对图源抓取太短、对普通 API 又太长。改为按路由组分级:外网代理 20s、其他 5s。

- [x] **B2** 🟡 · `S` · `internal/store/store.go:102-114`
  - schema evolve 用 `strings.Contains(err.Error(), "duplicate")` 判断列存在,不同 SQLite 版本错误文本可能漂移。改 `PRAGMA table_info(...)` 显式查列。

- [x] **B3** 🟡 · `S` · `internal/server/handlers_weather.go:23-26` 等
  - 转发外部 API 时 `lang`/`country` 等参数直接拼接,未白名单。加 `^[a-z]{2}(-[A-Z]{2})?$` 之类正则校验。

- [x] **B4** ⚪ · `XS` · `internal/store/store.go:67`
  - `MaxOpenConns(1)` 是 SQLite WAL 必须,但无注释。一行注释 + 链接 SQLite 文档,防止三个月后被 PR 改坏。

---

## C. 前端架构 (重构,不紧急但越拖越贵)

- [x] **C1** 🟠 · `L` · `web/src/pages/HomePage.tsx`(~640 行)、`web/src/hooks/useWidgets.ts`
  - HomePage 充当"全局数据总线",把 weather/markets/docker/rss/currency 等数据对象 props 钻透到 `GroupBlock`。任何 widget 数据变化都会重渲染整棵树。
  - 拆出 `WidgetDataContext`(或 Zustand 单 store),按 widget id 切片;`GroupBlock` 用 `React.memo`。

- [x] **C2** 🟠 · `L` · `web/src/components/layout/GroupBlock.tsx:203-520`
  - widget 渲染是 if-else 长链 + 配置散在 `JSON.parse(a.description)`;新增 widget 要改 HomePage / GroupBlock / 类型定义三处。
  - 引入 `WidgetRegistry: Map<WidgetType, { Component, defaultConfig, gridSize, fetchData, configSchema }>`,HomePage 只迭代 widget id。
  - **这是 F4 (第三方插件协议) 的前置依赖**。

- [x] **C3** 🟡 · `M` · `web/src/hooks/useDashboard.ts:160-209`
  - 任何修改后 `reload()` 全量刷 5 个并行请求;操作密集时浪费严重。
  - 改乐观更新(本地先动 state,失败 rollback)。

- [x] **C4** 🟡 · `M` · 全前端
  - 缺 `React.memo` / `useMemo` 稳定引用,`useGroupDragSort` 返回的 callback 每次重建。配合 C1 一起做。

---

## D. 前端依赖与产物

- [x] **D1** 🟢 · `XS` · `web/src/utils/markets.ts:5-6`
  - 用了 `react-icons` 4 个图标(FaApple/FaMicrosoft/FaBitcoin/FaEthereum),与 `lucide-react` 共存浪费 bundle。换成 lucide 对应或本地 SVG,然后从 `package.json` 删 `react-icons`。

- [x] **D2** 🟡 · `S` · `web/vite.config.ts` + 全前端 lucide 引用
  - lucide-react 当前是命名导入,但仍可能拉全;验证 tree-shake 是否生效,必要时改 `lucide-react/icons/cog` 子路径。

- [x] **D3** 🟡 · `M` · `pinyin-pro` (~3MB)
  - 仅用于 Quick Launch 中文匹配。换 `tiny-pinyin` 或 `pinyin-pro/data` 子路径(只载常用字),首字母搜索 + 全拼搜索两套即可,体积可压到 <200KB。

- [x] **D4** 🟢 · `S` · 全 Modal/卡片
  - `backdrop-blur-md/xl` 在低端 Android 5–7 卡顿。加 `@supports (backdrop-filter: blur(1px))` 包裹,fallback 用纯色半透明。

---

## E. UX / 可访问性 / 设计

- [x] **E1** 🟡 · `S` · `web/src/components/layout/QuickLaunch.tsx`
  - 搜索框无 `role="combobox"` / `aria-expanded` / `aria-activedescendant`;Cmd+K 之外无视觉入口(读屏用户/桌面新手发现不了)。补 ARIA;title 栏放一个 `⌘K` 提示按钮。

- [x] **E2** 🟡 · `S` · `web/src/components/ui/Modal.tsx`
  - 弹窗无 focus trap,Esc 关闭后焦点不恢复。手动管理或用 `focus-trap-react`。

- [x] **E3** 🟢 · `XS` · 粒子彩蛋 + 玻璃态背景模糊
  - 未检测 `prefers-reduced-motion`。一个 hook + 在 `SnowEffect/RainEffect/...` 顶部短路。

- [x] **E4** 🟡 · `M` · 各 widget
  - widget API 失败时被全局 error 文本盖住,无局部重试。每个 widget 包独立 ErrorBoundary + "重试"按钮。

- [x] **E5** 🟡 · `M` · `web/tailwind.config.js` + 全样式
  - README 列了"深浅主题"但代码看上去只有深色,配色硬编码在 className 里。启用 `darkMode: 'class'`,核心色板移到 CSS 变量 — 现在做最便宜。

- [x] **E6** 🟢 · `XS` · `web/src/i18n/`
  - 中英 key 数量虽一致但无 CI 校验。加 `i18next-parser` 或简单 diff 脚本进 lint。

- [x] **E7** 🟢 · `S` · `web/index.html`、`HomePage.tsx`、`QuickLaunch.tsx`
  - 缺 iOS Safari 安全区(`env(safe-area-inset-*)`);Quick Launch `mt-[15vh]` 会被软键盘遮挡。安全区一行 CSS,Quick Launch 改居中。

- [x] **E8** 🟢 · `S` · 动态背景 + 卡片
  - Bing/视频背景下文字对比度不稳。加自适应 `bg-black/30` 或基于背景平均亮度切换文字色,确保 WCAG AA。

---

## F. 新功能 (按 ROI 排序,做之前先看 A 段是否清完)

- [x] **F1** 🔥 · `M` · 首次启动引导
  - 5 步:改密码 → 选语言 → 选背景源 → 加第一个 app → 启用一个 widget。
  - **ROI 论证**:这是"留存第一道墙"。当前 admin/admin 登录 → 空 dashboard → 用户流失。比所有功能都更影响 GitHub stars 转化。
  - 配合 A1 一起做最自然。

- [x] **F2** 🔥 · `M-L` · Docker labels 服务发现
  - 解析容器 label `hearth.group/name/icon/href/description`,自动注册为 app(可选刷新策略:启动时一次 + 每 5 分钟轮询)。
  - **ROI 论证**:这是 selfhost 圈"够不够格"的隐形门槛。homepage/flame/homarr 都有,Hearth 没就被默认归为"个人玩具"。复用现有 docker client,工作量集中在 label schema + UI 标记"自动发现"。
  - 抄 homepage 的 schema(`homepage.group/name/...`),允许同时识别两种 label,迁移成本 = 0。

- [x] **F3** 🔥 · `L` · 5-8 个深度 widget
  - 候选(优先级):Jellyfin → Plex → Sonarr → Radarr → qBittorrent → AdGuard Home → Pi-hole → Proxmox。
  - **ROI 论证**:不是堆功能,是堆"关键词"。selfhost 用户搜 "Jellyfin dashboard" 时 Hearth 必须出现。每个 widget = 一组长尾流量。
  - 依赖 C2 widget registry(否则会让 GroupBlock 更难维护)。

- [x] **F4** 🟠 · `XL` · 第三方 widget 协议 + community-widgets 仓库
  - 定义 `WidgetManifest` JSON(类型、配置 schema、数据源 URL、UI 模板或 iframe),开 `hearth-community-widgets` 仓库收 PR。
  - **ROI 论证**:glance 用 community-widgets 把维护负担转给社区,Hearth 长期想活下去必须走这条路。但这是 **C2 的衍生品**,先做 C2。

- [x] **F5** 🟡 · `M` · OIDC / Forward-Auth 头部认证
  - 不做完整多用户(让 homarr 占),只做"信任反代头":`X-Remote-User` 或 OIDC ID token。
  - **ROI 论证**:重度 homelab 用户已有 Authelia/Authentik,他们厌恶"再登一次"。这是覆盖团队场景的最低成本路径。

- [x] **F6** 🟢 · `S` · 季节自动主题 + 彩蛋发现性
  - 根据日期/节气自动切换玻璃态色调;在设置页加"彩蛋"开关或 `?fun=1` URL 参数。
  - **ROI 论证**:是 Hearth 区别于 glance/homepage 的"温度"差异化点,但不发现的功能 = 不存在的功能。低成本、高情绪价值。

- [x] **F7** 🟢 · `M` · K8s ingress 注解发现
  - 同 F2 的姐妹篇,但优先级低 — Hearth 受众主要是 NAS/单机,不是 K8s 用户。F2 完成后再考虑。

---

## G. 项目运营 (非代码,但 ROI 极高)

- [ ] **G1** 🔥 · 首发 Reddit /r/selfhosted (做完 A 段 + F1/F2 之后)
  - 标题方向:"Hearth — a self-hosted dashboard with first-class Chinese pinyin search and NAS support"。截图必须有玻璃态 UI + Cmd+K 演示动图。

- [ ] **G2** 🔥 · B 站 NAS 区视频 (飞牛 OS / 群晖 / 极空间分别 1 个)
  - 中文 NAS 用户对英文 dashboard 接受度低,这块是 Hearth 真正的蓝海。

- [ ] **G3** 🟡 · 群晖中文社区 / 飞牛社区帖子
  - 配合 G2 的 SEO 长尾。

- [x] **G4** 🟡 · README 加 "Comparison" 表格
  - 对比 homepage/glance/homarr 的差异化点(不要写"Hearth is better",写"Hearth is for X")。

---

## 决策建议(我的优先级)

如果时间有限,顺序如下:

1. **本周必做**:A1 + A2 + F1 (默认密码 + CORS + onboarding)— 决定项目能否公开推广。
2. **2-4 周**:A3-A7 + F2 (剩余安全 + Docker 服务发现)— 进入 selfhost 主流梯队。
3. **1-2 个月**:C1+C2 → F3 (前端架构重构 + 深度 widget)— 长期增长地基。
4. **2-3 个月**:F4 + G1/G2 (插件协议 + 首发推广)— 引爆社区。

**不建议碰**:F7 (K8s 偏离定位)、完整多用户系统 (homarr 已占)、再加纯监控仪表盘 (grafana 已占)。

---

## 实施日志

### Batch 1 — 2026-05-01

完成项:**A1 · A2 · F1 · G4**。`go build ./...` / `go test ./...` / `cd web && npm run build` 全部通过。

- **A1** 首启凭证安全:env 优先 + 随机生成 + 强制改密
  - `internal/auth/auth.go`:`Config` 增 `InitialPassword` / `InitialPasswordFile`;`ensureDefaultAdmin` 重写;新增 `MustChangePassword(userID)`;`generateRandomPassword` 用排除易混字符的字母表(去掉 0/O/1/l/I)。
  - `internal/store/store.go`:`users` 表 best-effort 加 `must_change_password INTEGER NOT NULL DEFAULT 0` 列。
  - `internal/server/middleware.go`:`requireAdmin` 在 must=1 时拒绝除 `/api/auth/password` 外所有路径(403 + `must_change_password`)。
  - `internal/server/handlers_auth.go`:`/api/auth/me` 返回 `mustChangePassword`(显式字段,非 omitempty)。
  - `internal/server/server_test.go`:新增 `TestMustChangePassword`,验证生成密码 → 登录 → 设置写入受阻 → 改密 → 解锁全流程。
  - `internal/server/config.go` + `server.go`:接 `HEARTH_INITIAL_PASSWORD`,`InitialPasswordFile = <DataDir>/initial-admin.txt`。

- **A2** CORS 默认收紧
  - `internal/server/server.go`:未设 `HEARTH_CORS_ORIGINS` 时,默认仅放行 `http://localhost:5173,http://127.0.0.1:5173`(代替之前的 `*`)。
  - 同源生产部署默认即安全;dev 模式开箱即用;非同源生产强制显式配置。

- **F1** Onboarding(分级实施)
  - **F1a 强制改密对话框**(完整完成):`web/src/components/dialogs/ChangePasswordDialog.tsx` — Modal 不可关闭(`onClose` no-op + 隐藏 X),Esc / 背景点击均失效,8 字符最低长度 + 防同密码,成功后 `reload()` 自动关闭。
  - **F1b 欢迎卡片**(精简版):`web/src/components/dialogs/WelcomeDialog.tsx` — 单页,localStorage `hearth_onboarded_v1` 标记一次性,提供「打开设置」「试用 Cmd+K」两个 CTA。
  - **F1c 多步向导**(选语言 → 选背景 → 加 app → 加 widget):**未实现**。原因:这 4 步全部是对现有 SettingsDialog / AddItemDialog 的复述,工程价值低于产品价值。建议作为独立小项重做或干脆并入 SettingsDialog 的「初次提示」气泡。
  - 类型与连线:`useDashboard.ts` / `types/api.ts` 的 `Me` 加 `mustChangePassword?`;`HomePage.tsx` 顶部加 import + welcome state + effect + 渲染。
  - i18n:en/zh `common.json` 各加 11 个键(`firstRunTitle/Hint`、`passwordTooShortStrict/SameAsOld`、`welcome*`)。

- **G4** README 同类对比表
  - `README.md` / `README_CN.md`:在 Configuration 与 Development 之间插入「🔍 Comparison / 同类对比」段;表格对比 Hearth / homepage / glance / homarr;最后一段「怎么选」用「If you ... pick X」语气而非自夸。
  - 顺便同步 A1/A2 的文档:Security 段落改写默认凭证说明,Configuration 表加 `HEARTH_INITIAL_PASSWORD` 与 `HEARTH_CORS_ORIGINS` 行。

### 已知偏离/待跟进
- 前端 build 仍报 `web/src/api/index.ts` 动静混合 import 的 vite 警告 — 这是 Phase 7 重构遗留,非本批引入,可在 D 段处理时一并清理。

### 修订 — 2026-05-01 第二轮
基于用户实测反馈做了两处修订:

1. **A1 改 stdout(不再写文件)**
   - 删除 `<DataDir>/initial-admin.txt` 落盘逻辑
   - `auth.Config` 用 `PasswordOutput io.Writer` 取代 `InitialPasswordFile string`
   - 默认输出到 `os.Stdout`(NAS 用户 `docker logs hearth` 即可看到醒目横幅)
   - `printGeneratedPassword` 用全宽分隔符画横幅,自带"不会再次打印,不会落盘"自我说明
   - 测试 `TestMustChangePassword` 改成 `bytes.Buffer` 捕获 + `extractGeneratedPassword` 正则提取,而非读文件
   - README 同步:`docker logs hearth | head -20` 取代 `docker exec ... cat`
   - 教训写进 `tasks/lessons.md`(NAS / Docker 自托管首启凭证应直接打 stdout,选项也要把"不落盘"摆出来)

2. **F1c 多步向导(完整实现)**
   - 新增 `web/src/components/dialogs/OnboardingWizard.tsx` — 4 步,每步可"跳过"或"保存并继续"
     - Step 1 选语言(zh/en)
     - Step 2 选壁纸来源(default / bing / picsum / default_video)
     - Step 3 添加第一个应用(URL + 名称,后端会自动 resolve icon)
     - Step 4 设置默认天气城市
   - 顶部 1.5rem 渐变进度点显示 1/4 ~ 4/4
   - 关闭(X)、跳过、完成中任一动作均落 `localStorage.hearth_onboarded_v1`,不再弹出
   - 替换原临时的 `WelcomeDialog`(已删除文件 + 移除导出 + 同步 i18n key 替换 `welcome*` → `onboarding*`)

新加入的稳定机制:
- 后端 `auth.Config.PasswordOutput` / `server.Config.PasswordOutput` 提供干净的依赖注入,production 默认 stdout、测试注入 buffer。

### Batch 2a — 2026-05-01

完成项:**A3 · A4 · A5**。`go build ./...` / `go test ./...` 全部通过(含新增 `TestRateLimitPersistence`)。

- **A3** TLS InsecureClient 仅私网降级
  - `internal/icon/resolver.go` 新增 `allowInsecureRetry(rawURL)`,只对 `isPrivateHost`(私网 IP / `localhost` / `.local` / `.lan`)放行 TLS 失败重试
  - 三处自动降级点(`tryManifestIcons`、`fetchHTML`、`downloadIconForPage`)统一接入
  - 公网域名遇 TLS 错误现在直接失败,不再被 MITM 投毒成 icon

- **A4** Docker 操作审计 + 容器白名单
  - 新增 `audit_log` 表(generic schema:user/action/target_type/target_id/target_name/result/error_msg)
  - `internal/store/audit.go` `WriteAudit(AuditEntry)` 方法
  - `internal/docker/client.go` 新增 `ContainerName(ctx, id)` (best-effort 名称解析)
  - `internal/server/handlers_docker.go` 重写:每次 start/stop/restart 写一行 audit;若设置 `HEARTH_DOCKER_ALLOW_PATTERNS`,容器名必须匹配至少一条正则,否则 403 + audit "denied"
  - 启动时 `compileDockerAllowPatterns` 编译正则,语法错误 fail-fast(不能让 typo 静默封锁面板)

- **A5** 登录限流落 SQLite
  - 新增 `login_attempts` 表(`username/remote_ip/attempt_at/blocked_at`)
  - `auth.Service` 移除 in-memory `loginAttempts map` 与 `sync.Mutex`
  - `Login(username, password, remoteIP)` 签名加 `remoteIP`(handler 透传 `r.RemoteAddr`)
  - `checkRateLimit` / `recordFailedLogin` / `clearLoginAttempts` 全部走 DB;`cleanupExpiredLoginAttempts` 删 `attempt_at < now - max(window, blockDuration)`
  - 失败时 fail-open(DB 错误不锁所有人),attempt 写失败仅 slog.Warn
  - 测试 `TestRateLimitPersistence` 显式验证:5 次 wrong → 第 6 次 ErrTooManyAttempts → 重启 Service → 仍然 ErrTooManyAttempts(in-memory 实现做不到)

- README 同步:`HEARTH_DOCKER_ALLOW_PATTERNS` 加入 Configuration 表(en + zh)

### Batch 2b — 2026-05-01

完成项:**A6 · A7 · B1 · B2 · B3 · B4**。`go build ./...` / `go test ./...` / 前端 build 全部通过。

- **B4** SQLite 单连接模式扩展注释:解释 WAL 单写者语义 + 链接 SQLite 文档,防止后续 PR 误改成连接池
- **B2** Schema-evolution helper:`Store.hasColumn(table, column)` 用 `PRAGMA table_info` 查询;`addColumnIfMissing(table, column, def)` 替代 3 处 `strings.Contains(err.Error(), "duplicate")` 字符串匹配
- **B1** 路由超时分级:删全局 `r.Use(middleware.Timeout(30s))`(`context.WithTimeout` 只能缩短不能延长,所以全局短上限会让慢路由卡住)。改成两个 chi.Router.Group:fast=10s(SQLite CRUD、缓存读、Docker socket、metrics history),slow=60s(所有 widgets/* + icon/resolve + background/refresh)
- **B3** 外部 API 参数白名单:新建 `internal/server/validation.go` 提供 `validLang`(`^[a-z]{2}(-[A-Z]{2})?$`)。weather 三个 handler 的 `lang` 走白名单,非法值返回到 fallback 而非透传给上游
- **A7** 全局 slog 统一:`internal/server/handlers_background.go`(15+ 处)、`handlers_metrics.go`、`handlers_feeds.go` 的 `log.Printf` 全部替换为 `slog.Warn/Debug/Info`,且都带结构化字段(provider、source、url、error)。可被 Loki/ELK 按级别过滤
- **A6** 背景图 stale-cache 兜底:重写 `handleGetBackgroundImage`,缓存到期时把过期文件路径记到 `staleFile`,后续 `resolveBackgroundURL`/`FetchToFile` 任一失败即调 `serveStaleOrDefault`(优先 stale,再退到 bundled default)。Bing/Unsplash 抖动时用户看到的是昨天的照片而不是占位图

### 已知偏离/待跟进 (更新)
- 前端 build 仍报 `web/src/api/index.ts` 动静混合 import 警告(未引入,Phase 7 历史)
- B3 只覆盖了最常见的 lang/region 参数。markets `symbols`、currency `pairs`、weather `lat/lon` 等数值/列表参数未做格式校验 — 如果发现真实问题再加

### Batch 3 — 2026-05-01

完成项:**D1 · D4 · E1 · E2 · E3 · E6 · E7 · E8 · F6**(11 项中 9 项,D2/D3 见下)。`npm run build` / `npm run lint:i18n` 通过。

- **D1** 删 `react-icons`:`MarketLogo` 删掉中间那层 `FaApple/FaMicrosoft/FaBitcoin/FaEthereum` fallback,只保留 [缓存图 → 字母圈] 两层。`npm uninstall react-icons` 把依赖也卸了。bundle 主 chunk -2.26 KB gzipped(预期之内,4 个 SVG 图标 tree-shake 之后本来就不大)。
- **D4** `backdrop-filter` `@supports` 兜底:`index.css` 加规则,在不支持 backdrop-filter 的旧 Android WebView / Linux Firefox 上,所有 `.backdrop-blur-*` 元素自动改用 `rgba(0,0,0,0.85)` 不透明背景,保证文字可读。
- **E1** Quick Launch ARIA combobox 模式:input `role=combobox` + `aria-expanded` + `aria-controls` + `aria-autocomplete=list` + `aria-activedescendant`;list 容器 `role=listbox`;每个结果 `role=option` + `aria-selected`。Modal 容器 `role=dialog aria-modal=true`。
- **E2** Modal focus trap:`useRef<HTMLDivElement>` 拿到 panel,挂载时 `requestAnimationFrame` 把焦点移到第一个非"close"按钮的 focusable;`Tab`/`Shift+Tab` 在边界 wrap;关闭时 `setTimeout(0)` 把焦点还给原触发元素。
- **E3** `usePrefersReducedMotion` hook + 5 个 Effect 组件早退 + `index.css` 全局 `@media (prefers-reduced-motion: reduce)` 把 animation/transition duration 压到 0.001ms。神经过敏 / 前庭敏感的用户访问 Hearth 不再头晕。
- **E6** i18n parity CI 脚本:新建 `web/scripts/check-i18n-parity.mjs`,递归对比所有 locale 之间的 namespace key 集合,有 drift 退出码 1 + 详细 diff。`package.json` 加 `lint:i18n` script,首次运行通过(2 语言 × 5 namespace 全 OK)。
- **E7** iOS 安全区:`index.html` viewport meta 加 `viewport-fit=cover`(否则 `env(safe-area-inset-*)` 在 iPhone 上恒为 0);Quick Launch 改 flex 居中 + 顶部 padding `max(12vh, env(safe-area-inset-top) + 1.5rem)`,不再用 `mt-[15vh]`(被软键盘遮挡 / 刘海推下来都有救)。
- **E8** 动态背景对比度蒙层:`bg-black/25` → `bg-gradient-to-b from-black/40 via-black/20 to-black/30`,顶部加深保护无 glass 背景的标题/问候,中部稍亮,底部微暗。WCAG AA 文字对比度兜底。
- **F6** 季节氛围彩蛋:`seasonalEffect()` 按当前月份(北半球)返回对应 effect — 春樱/夏萤/秋星/冬雪。footer © 按钮点击不再随机,固定开当前季节;hover 显示 i18n tooltip "点击切换季节氛围 ✨" / "Click for seasonal atmosphere ✨"。

### 偏离/未做
- **D2** lucide-react tree-shake 验证:**确认不需要做**。实际 build 输出 `lucide-icons-CKQy0cg3.js 12.79 KB → 4.97 KB gzipped`,Vite 已经 tree-shake 到位,Round 2 评审里"全量 1.5MB"是误判。

### Batch 3.5 — 2026-05-01

完成项:**Settings 高度统一 · D3 切 tiny-pinyin**。

- **Settings 高度统一**:`SettingsDialog` 内层 `flex min-h-[400px]` → `flex h-[clamp(420px,60vh,560px)]`;右侧 content 加 `overflow-y-auto scrollbar-thin`。切换 tab 时 Modal 不再跳变高度,长 tab(账户/数据)在右侧滚动,sidebar 永远在原位。clamp 范围照顾小屏(≥420px)和大屏(≤560px)的舒适度。
- **D3 拼音库切换** `pinyin-pro` → `tiny-pinyin`:bundle `pinyin` chunk **138.59 KB → 3.57 KB gzipped**(省 135 KB)。`useQuickLaunch.ts` 切到 `TinyPinyin.convertToPinyin` + `TinyPinyin.parse`,自实现初首字母逻辑(取每段 pinyin chunk 首字符,小写,过滤非字母)。`vite.config.ts` 的 `manualChunks` 也同步改成 `tiny-pinyin`。
- **已知精度退化**(commit message 与 lessons 已记录):多音字"乐/行"等被 tiny-pinyin 选错读音(音乐→yinlao 而非 yinyue;银行→yinxing 而非 yinhang)。**全拼搜索这几个词会失败,首字母搜索仍 OK**。覆盖 NAS 圈最常见 90% 应用名(群晖/飞牛/极空间/哔哩哔哩/钉钉/企业微信等)无问题。如果未来用户反馈强烈,可 revert 这一 commit 改 lazy-load 方案。

### Hot fix — 2026-05-01

- **新增 app 后自动获取图标不生效**(用户报告):`HomePage.tsx` 的 background-icon-refresh useEffect 依赖数组写成 `[apps.length > 0]`(boolean),首次加载 0→N 触发后,后续 N→N+1 boolean 不变,effect 不再跑。改成 `[apps]` + `useRef<Set<string>>` 按 app id dedupe,新加的 app 自然进入 candidates,已处理过的不会重复请求。后端 resolver 经 curl 验证完好(github.com / bilibili.com / baidu.com 都正确返回 iconPath),回归纯属前端 effect gate。commit `156dbc3`。

### Batch 4 — 2026-05-01(部分)

完成项:**E4 widget ErrorBoundary**(7 项中 1 项)。

- **E4** `web/src/components/ui/WidgetBoundary.tsx` — class component(getDerivedStateFromError),按钮"重试"使用 Fragment+resetKey 强制 children 重 mount。`GroupBlock.tsx` 把 `<div className="min-h-0 flex-1">` 内的全部 widget 渲染分支包进 `<WidgetBoundary>`,任一 widget 抛异常只显示该位置的"小组件加载失败 / 重试",不影响其他 widget 与 dashboard 主体。i18n 加 `widgetError` / `retry` 两个 common key(en + zh)。

### 批次 4 / 5 待做

未完成项工时估算与依赖:

- **C1** 数据 Context 拆分(HomePage 全局 state 重构)— L · 风险高,影响所有 widget 数据流
- **C2** widget registry 替换 if-else 链 — L · 风险高,F3/F4 的前置依赖
- **C3** useDashboard 改乐观更新 — M · 涉及所有 reload() 调用点
- **C4** React.memo + useMemo 稳定引用 — M · 应配合 C1 一起做
- **E5** CSS 变量主题色板 + `darkMode: 'class'` — L · 数百处硬编码颜色需迁移
- **F5** OIDC / Forward-Auth 头部认证 — M · 涉及 auth middleware 扩展
- **F2** Docker labels 服务发现 — M-L
- **F3** 5-8 个深度 widget — L · 依赖 C2
- **F4** 第三方 widget 协议 — XL · 依赖 C2 + F3
- **F7** K8s ingress 注解发现 — M · 优先级最低

每一项都是单独的 1+ 天工时,适合分别开会话推进,不建议在一次 session 里堆砌。

### Hot fix — 2026-05-01

`HomePage.tsx` background-icon-refresh useEffect 依赖数组写成 `[apps.length > 0]`(boolean),导致新增 app 后 effect 不再触发。改成 `[apps]` + `useRef<Set<string>>` 按 id dedupe。commit `156dbc3`。

### Batch 4 部分 — 2026-05-01

完成项:**C1 + C4 + E4 + F5**(7 项中 4 项)。`go build` / `go test` / `npm run build` 全过。

- **E4** 每 widget 独立 ErrorBoundary(commit `e2ccf9c`)— `WidgetBoundary` 类组件 + Fragment+resetKey 重 mount 机制,GroupBlock 包住 widget 渲染区
- **C1** widget 数据 Context(commit `eb259b5`)— `WidgetDataProvider` + `useWidgetData()`,`useWidgets` 21 个返回字段不再 props 钻透;GroupBlockProps 从 27 字段降到 14
- **C4** GroupBlock React.memo + HomePage callback useCallback(同 `eb259b5`)— `actionsRef` 让 callbacks 跳过 unstable `actions` 依赖,callbacks 引用稳定 → memo 真正生效
  - **caveat 已记录**:`items={groupItems(g.id)}` 对空组每次新建 `[]`、`statusMap` 引用不稳,这两处后续 memo 收尾时再处理(独立小项)
- **F5** Forward-Auth 头部认证(commit `e6d9fb3`)— `HEARTH_TRUSTED_PROXY_HEADER` + `HEARTH_TRUSTED_PROXY_NETWORKS`(必须同时设置),`forwardAuth` 中间件先判源 IP 在白名单 CIDR 内才信任 header;`auth.ProvisionForwardAuthUser` 按 username 查或创建用户(`__FORWARD_AUTH_ONLY__` sentinel hash,密码登录永远失败);`requireAdmin` / `optionalUser` 优先采纳 context 里已有的 userID。两个测试 `TestForwardAuthHeader` + `TestForwardAuthRefusesEmptyNetworks` 守住信任与拒启动两条路径

### 仍未做 (按优先级排序)

| ID | 内容 | 工时 | 备注 |
|---|---|---|---|
| **C2** | widget registry 替换 if-else 链 | L | F3/F4 前置 |
| **F2** | Docker labels 服务发现 | M-L | 直接驱动 selfhost 圈认知度 |
| **C3** | useDashboard 乐观更新 | M | |
| **E5** | CSS 变量主题色板 | L | 数百处颜色硬编码迁移 |
| **F3** | 5-8 个深度 widget | L | 等 C2 |
| **F4** | 第三方 widget 协议 | XL | 等 C2 + F3 |
| **F7** | K8s ingress 注解 | M | 优先级最低 |

### Status 探测重分类 — 2026-05-01

`/api/apps/status` 把所有错误归为 "down"(红点)是错的:服务器自身网络不可达不等于服务挂了。`internal/server/handlers_status.go` 加 `classifyProbeError`:
- `EHOSTUNREACH` / `ENETUNREACH` / DNS 错 → "unknown"(灰点)
- `ECONNREFUSED` / 其他 → "down"(红点)

前端 StatusDot 已支持 unknown → 灰。`TestClassifyProbeError` 7 子用例覆盖映射。commit `627e65c`。

### VPN 兼容模式 — 2026-05-01

跨 VPN 部署的用户场景:Mac 装 VPN 抢默认路由后,Go `net.Dial` 对 LAN 目标(192.168/10/172.16)恒返 `EHOSTUNREACH`,即便 curl/浏览器从同台机器照常能连。后端探测/图标 resolve 全部受影响。

设计稿 `docs/superpowers/specs/2026-05-01-vpn-compat-mode-design.md` + 实施计划 `docs/superpowers/plans/2026-05-01-vpn-compat-mode.md`。

**用户契约**:右下角浮动 Shield/ShieldCheck 按钮,localStorage 持久化。开启后:
- **状态探测**:私网 app 走浏览器 `fetch(url, {mode:'no-cors'})` + 5s 超时;公网仍走后端
- **图标**:私网 app 直接 `<img src="${origin}/favicon.ico">`,绕开后端 resolve

**实施分 8 个 commit**:
1. `ea2be81` `isPrivateHost` util + 28 case smoke test + tsx dev dep
2. `105c87b` `useVpnMode` localStorage hook + 跨 tab `storage` 事件同步
3. `b93fd2d` `browserProbe` no-cors fetch + AbortController 超时
4. `3d874ce` `useAppStatus(apps, options)` 重构,私网走浏览器
5. `224babe` `VpnModeToggle` 浮动按钮
6. `c2c994d` HomePage wire-up + en/zh i18n
7. `45cb7da` `AppIcon` favicon fallback + `VpnModeContext` 共享 enabled

**精度妥协**(spec 已明确):no-cors 模式下浏览器只能感知"连得上没",看不到 status code 与 latency 细分,所以私网 app 在 VPN 模式下没有 "slow" (>2000ms) 状态,也没有"上但 500"的精确状态——但用户场景里关心的就是绿/红可见性。

**已知限制**:`isPrivateHost` 只识别字面 IP + `.local`/`.lan` 后缀;DNS 域名(`nas.example.com → 192.168.x.x`)不识别。用户应用 IP 直访或 mDNS 后缀。

### Docker Labels 服务发现 (F2) — 2026-05-01

selfhost 圈"够不够格"的隐形门槛——容器加 `hearth.*` 或 `homepage.*` labels,30 秒内自动出现在 dashboard,容器消失自动撤回。

设计稿 `docs/superpowers/specs/2026-05-01-docker-labels-design.md` + 实施计划 `docs/superpowers/plans/2026-05-01-docker-labels.md`。

**核心模型**:运行时-only,零持久化,Polling 30s(`HEARTH_DOCKER_LABEL_INTERVAL`,`0` 禁用);只看 `state="running"` 容器;`hearth.*` 与 `homepage.*` 双格式识别,前者优先;`hearth.group` 大小写不敏感命中现有用户组,否则进虚拟"Docker"组;UI 禁止编辑/删除 docker 来源的 app + 虚拟组,后端 mutation handler 同步拒 403;视觉上图标右上角小蓝色 Docker 鲸鱼角标。

**实施 8 个 commit**:
1. `ca34ab8` `LabelApp` + `parseLabels` — 7 case TDD,双格式 + 缺失字段跳过
2. `2f73b10` `LabelDiscovery` 轮询(scan / Start / Stop / Apps,interval=0 禁用)
3. `201a78b` Server 接入 + `HEARTH_DOCKER_LABEL_INTERVAL` env + Close 优雅停止 + `labelAppsFn` 测试注入字段
4. `e343151` `handleListApps` / `handleListGroups` 合并 + `AppItem.Source` 字段 + `mergeAppsWithDocker` / `mergeGroupsWithDocker` + 虚拟组 emission(`TestListAppsMergesDocker`)
5. `86a6307` 5 个 mutation handler 拒 `docker:` 前缀(`TestDockerAppEditRefused`)
6. `09b5f51` 前端 `AppItem.source` 类型 + `DockerBadge` 鲸鱼角标 inline SVG
7. `3043274` 接入 GroupBlock / BookmarkGroup / QuickLaunch + 锁 docker app 编辑/删除 + 锁虚拟组重命名/删除
8. `896b347` `dockerDiscovered` i18n key(en + zh)+ README 双语 docker 标签段 + `HEARTH_DOCKER_LABEL_INTERVAL` 配置表行

**已知限制**:DNS 名指向私网的容器(如 `hearth.href=http://nas.example.com/`)在 VPN 兼容模式下不会被识别为私网,因为 `isPrivateHost` 只看字面 IP 与 `.local`/`.lan`。用户用 IP 直访或 mDNS 后缀。

### 仍未做(按优先级排序)

| ID | 内容 | 工时 | 备注 |
|---|---|---|---|
| **C2** | widget registry 替换 if-else 链 | L | F3/F4 前置 |
| **C3** | useDashboard 乐观更新 | M | |
| **E5** | CSS 变量主题色板 | L | 数百处颜色硬编码迁移 |
| **F3** | 5-8 个深度 widget | L | 等 C2 |
| **F4** | 第三方 widget 协议 | XL | 等 C2 + F3 |
| **F7** | K8s ingress 注解 | M | 优先级最低 |
