# SoundScape 声景

[English](README.md) | [简体中文](README_zh-CN.md)

让社区为真实世界共同选一张配乐。SoundScape 把公园、小区、商场和街区变成由社区共同维护的声音地图：用户为地点推荐歌曲、投票选出唯一配乐，进入区域时听见当前胜出的歌。

仓库现在包含可运行的响应式 Web MVP、国际化与中国大陆双市场适配，以及服务商和内容治理后台。它不再是只有设想的 README，但也不把 Mock、实验适配器或尚未完成的外部授权写成生产能力。

## 已实现功能

- **沉浸式地图**：全屏深色地图、桌面浮动面板、移动底部抽屉、全局播放条。
- **真实区域边界**：搜索 OpenStreetMap POI；有合法多边形时导入并确认；无边界时手画多边形或圆形，不虚构轮廓。
- **社区单选投票**：登录用户荐歌；同一区域只能支持一个候选，可改选和撤销；票数、胜曲排序均由服务端事务计算。
- **区域版本审核**：无投票时创建者可编辑；已有投票后提交新版本，管理员审核批准后才应用新边界。
- **定位与播放**：浏览器 Geolocation、精度过滤、连续进入确认、退出迟滞、五种重叠策略、30 秒试听、明确的自动播放失败降级。
- **试听后续接**：未绑定时显示绑定提示；明确标注的演示服务可从 30 秒位置续播；支持 seek 与不支持 seek 有不同提示，真实第三方未验证前不会伪装为可用。
- **双市场服务商管理**：中国大陆和海外分别配置地图、默认项与回退顺序；支持凭据加密、连接测试、切换预检、配置快照与回滚。
- **管理后台**：区域版本、用户停用、举报隐藏、跨商映射异常、服务商配置、配额快照、审计和榜单。
- **隐私最小化**：不保存位置轨迹、Visit、发现历史或播放历史；只保留产品必需的当前提议、当前投票和账号状态。

## 当前验证范围

| 范围 | 状态 |
| --- | --- |
| Web 核心闭环、后台、隐私 | 已实现并在本地测试 |
| CARTO 暗色演示底图 | 桌面 Chromium 与移动视口已实测 |
| MapTiler、Mapbox、高德适配器 | 已实现；真实连通性需要你的 Key 与域名白名单 |
| Apple Search 目录与 30 秒试听 | 已验证运行时可用性；上线前仍需复核服务条款 |
| Mock 续播 | 已实测从试听结束到 30 秒完整播放 |
| Spotify、Apple Music、QQ 音乐、网易云 | 状态与门禁已实现；真实 OAuth 与完整播放需要账号、订阅或商务授权 |
| Chrome/Edge 桌面、Android 尺寸 Chromium | Playwright 自动流程通过 |
| Firefox、Safari、真实 iOS/Android | 仍需真机和跨浏览器人工验收 |
| 生产部署、法律审查、容量压测 | 本仓库尚未执行 |

本项目明确不承诺：浏览器关闭、锁屏或页面冻结后继续定位或播放；也不承诺所有访客免费听完整主流曲库。相关限制已体现在 UI 和文档中。

## 技术栈

- React 18、TypeScript、Vite 5、React Router、TanStack Query、Tailwind CSS
- MapLibre GL JS、高德 Web 适配器、Turf.js
- Node.js、Express、Mongoose、MongoDB GeoJSON/2dsphere
- Zod 共享契约、Vitest、Supertest、Testing Library、Playwright
- pnpm workspace、Docker Compose、GitHub Actions

## 快速开始

环境要求：Node.js 20+（已验证 Node 24）、pnpm 12；首次启动内存 MongoDB 需要网络。

```bash
pnpm install
pnpm dev
```

打开 `http://localhost:5173`，API 健康检查位于 `http://localhost:4000/health`。

未配置 `MONGODB_URI` 时，开发与测试会自动启动内存 MongoDB 副本集；API 重启后数据重置。首次运行可能下载 MongoDB 二进制。

使用持久数据库：

```bash
docker compose up -d
copy .env.example .env
# 在 .env 中设置 MONGODB_URI=mongodb://localhost:27017/soundscape?replicaSet=rs0
pnpm dev
```

登录提供两条路径：

- **邮箱密码账号**：在登录框注册本地账号。密码使用 scrypt 哈希，会话存放在 HttpOnly Cookie；把邮箱加入服务端 `ADMIN_EMAILS` 后，该本地账号获得管理员权限。
- **演示登录**：仅在 `DEMO_MODE=true` 时可用。输入任意显示名称；勾选“以管理员身份体验”后可进入 `/admin`。演示登录不要求真实密码。

邮箱验证、找回密码与第三方 OIDC 登录尚未包含，公开生产前应补齐或接入外部身份平台。

## 常用命令

```bash
pnpm dev
pnpm typecheck
pnpm lint
pnpm test
pnpm --filter @soundscape/web test:coverage
pnpm --filter @soundscape/web exec playwright test --project=chromium
pnpm --filter @soundscape/web exec playwright test --project=mobile-chrome
pnpm build
```

首次 Playwright 运行前安装浏览器：

```bash
pnpm --filter @soundscape/web exec playwright install chromium
```

## 配置

参考 `.env.example`。生产至少需要：

- `NODE_ENV=production`
- `DEMO_MODE=false`
- `MONGODB_URI`
- `WEB_ORIGIN`
- `TOKEN_ENCRYPTION_KEY`
- `ADMIN_EMAILS`

可选地图与音乐 Key 包括 `MAPTILER_API_KEY`、`MAPBOX_ACCESS_TOKEN`、`AMAP_WEB_KEY`、`AMAP_SECURITY_CODE`、`SPOTIFY_CLIENT_ID`、`SPOTIFY_CLIENT_SECRET` 和 `SPOTIFY_REDIRECT_URI`。

私钥只保存在服务端。配置了加密密钥后，管理员提交的服务商凭据使用 AES-256-GCM 加密；后台和公开配置不返回完整私钥。

## 项目结构

```text
frontend/                React 用户端与管理后台
backend/                 Express API、MongoDB 模型、服务商注册
packages/contracts/      共享 Zod Schema 与 DTO
docs/                    调研、架构、API、测试、隐私、运维
.github/workflows/       CI 质量门
docker-compose.yml       本地 MongoDB 副本集
```

## 文档

- [竞品与服务商调研](docs/research.md)
- [服务商能力与切换](docs/providers.md)
- [Web 定位与自动播放边界](docs/web-capabilities.md)
- [架构与领域规则](docs/architecture.md)
- [API 契约](docs/api.md)
- [测试与浏览器矩阵](docs/testing.md)
- [性能审计报告](docs/performance.md)
- [隐私说明](docs/privacy.md)
- [部署与运维](docs/operations.md)

## 已知限制

- 免费 Web 服务不能合法地向所有访客完整播放所有主流歌曲；默认是 30 秒试听，完整播放依赖用户绑定服务。
- Spotify Development Mode 不适合公开增长；扩展配额有组织和规模门槛。
- Apple MusicKit 需要付费开发者会员和用户订阅。
- YouTube 播放器必须可见，不能隐藏后充当纯音频。
- OSM 公共瓦片和 Nominatim 不是无限的生产基础设施。
- 中国大陆完整音乐播放需要商务授权；QQ 音乐与网易云在获批前保持不可用状态。
- 浏览器定位与自动播放需要 HTTPS、授权、用户交互和页面可用。

## 署名与许可证

演示地图使用 © OpenStreetMap contributors 与 © CARTO。POI 搜索使用 OpenStreetMap Nominatim 公共服务，带有署名、节流与本地缓存。

项目采用 Apache License 2.0，详见 [LICENSE](LICENSE)。
