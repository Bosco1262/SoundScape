# 测试与浏览器验收

## 可重复命令

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm --filter @soundscape/web test:coverage
pnpm --filter @soundscape/api test
pnpm --filter @soundscape/web exec playwright test --project=chromium
pnpm --filter @soundscape/web exec playwright test --project=mobile-chrome
pnpm build
```

Playwright 会自动复用已运行的 API 与 Web；没有运行时将启动本地内存 MongoDB 和服务端。首次安装浏览器使用 `pnpm --filter @soundscape/web exec playwright install chromium`。

## 已自动验证

- 共享契约：区域几何输入、圆形和多边形校验。
- API：10 项集成测试，覆盖双市场、游客鉴权、CSRF、并发幂等投票、改票撤销、非法几何、后台权限、配置回滚、版本审核、账号注销、用户停用、举报隐藏后重算胜曲、邮箱注册与再次登录。
- Web 核心逻辑：12 项单元测试，覆盖圆形/多边形命中、中心计算、五种重叠策略、WGS84/GCJ-02 往返、播放状态机全部分支、音频 seek/停止/恢复。
- 覆盖率门槛：语句 100%、分支不低于 96%、函数不低于 93%、行 100%。
- 桌面 Chromium：6 条流程通过，覆盖游客双市场、单选改票、键盘坐标创建区域、后台登录与服务商预检、邮箱账号注册/退出/重登、无历史隐私区块。
- 移动 Chromium：6 条同样流程通过，包含移动抽屉与触摸布局。
- 人工真实运行验证：真实定位授权、连续进入确认、30 秒试听、试听结束绑定、Mock 服务从 30 秒续播、票数平票稳定性。
- Lighthouse production preview：Performance 77、Accessibility 100、Best Practices 100、LCP 0.9s、CLS 0；细节见 [performance.md](performance.md)。

## 仍需外部资源验证

| 项目 | 阻塞原因 |
| --- | --- |
| MapTiler/Mapbox/高德真实底图 | 需要账号 Key、域名白名单和配额确认 |
| Spotify/Apple/QQ/网易完整播放 | 需要正式 OAuth 应用、用户订阅或商务授权 |
| Firefox、Safari、真实 iOS/Android 设备 | 当前自动化使用桌面和移动 Chromium；其他浏览器已列入手工矩阵 |
| 10 万区域/100 万投票的 50 RPS 压测 | 需要独立预发布环境与可重复压测数据 |
| 备份恢复、灰度发布和生产回滚 | 需要实际部署环境与运维账号 |

## 手工矩阵

| 平台 | 浏览器 | 状态 |
| --- | --- | --- |
| Windows | Chrome/Edge | Chromium 自动化通过 |
| Windows/macOS | Firefox | 待执行 |
| macOS/iOS | Safari | 待真实设备 |
| Android | Chrome | Pixel 7 模拟视口通过 |
| 中国大陆网络 | Chrome/高德 | 需真实 Key 与网络 |
