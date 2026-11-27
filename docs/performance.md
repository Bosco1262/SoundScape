# 性能审计

审计日期：2026-11-26。对象为 `vite preview` 下的生产构建，Chrome for Testing 159，Lighthouse 默认移动模拟与 CPU/网络节流。

## 结果

| 指标 | 初次 | 优化后 | 评级 |
| --- | --- | --- | --- |
| Performance | 50 | 77 | 可接受 |
| Accessibility | 96 | 100 | 通过 |
| Best Practices | 100 | 100 | 通过 |
| FCP | 0.9s | 0.9s | 良好 |
| LCP | 5.4s | 0.9s | 良好 |
| TBT | 1,460ms | 1,050ms | 待改进 |
| CLS | 0.12 | 0 | 良好 |
| Speed Index | 2.7s | 2.1s | 良好 |

## 已实施优化

1. 页面路由按需加载，管理图表和地图适配器不再进入首屏入口包。
2. MapLibre 延后到首帧后加载，加载前使用可绘制的稳定声景占位层。
3. 演示底图使用无水印、无 Key 的 CARTO 矢量瓦片构建 8 层精简暗色样式，关闭 3D 旋转、抗锯齿、世界复制和底图署名注入。曾验证的单层栅格端点会返回 “API KEY REQUIRED” 水印，因此未采用。
4. 移除地图自动注入的署名容器，改为始终可见的合规署名链接，消除晚到布局偏移。
5. 移动区域卡片与桌面面板预留稳定高度，骨架不被页面内容插入替换。
6. 演示曲目改用本地 SVG 封面；关键胜出封面使用 `fetchpriority=high` 与固定宽高，LCP 从 5.3 秒降至 0.9 秒。
7. 提高三级文字颜色至 `#8793A8`，主按钮紫色加深至 `#7C3AED`，白色文字对比度达到 AA。
8. 预连接 CARTO 样式和瓦片域名，减少关键网络链开销。
9. API 生产包不再静态打包 `mongodb-memory-server`，服务端产物从约 2.07MB 降至 63KB。

## 剩余瓶颈

- TBT 1,050ms 主要来自 285KB gzip 的 MapLibre 运行时、矢量瓦片解析和 WebGL 初始化。Lighthouse 的 unused JavaScript 估算中约 201KB 来自地图库，属于交互地图的必要成本；栅格方案可降低 TBT，但公开免 Key 端点带水印，不符合上线要求。
- Lighthouse Performance 仍为 77，LCP 与 CLS 已达“良好”；后续应重点拆分地图样式、仅加载必要图层，或在低端设备上提供静态地图模式。
- 若产品允许“先显示静态地图，用户点击后再启用交互”，可进一步改善低端设备 TBT；这会改变首屏交互，未在默认实现中采用。
- CSS 未使用规则约 14KB，来自 Tailwind 跨后台与用户端的 token；继续拆分后台 CSS 收益有限。
- 生产源映射未公开，避免泄露内部结构；“Missing source maps”提示是审计信息，不影响 Best Practices 满分。

## 复现

```bash
pnpm build
pnpm --filter @soundscape/web preview
npx lighthouse http://localhost:4173 \
  --only-categories=performance,accessibility,best-practices \
  --chrome-path=<playwright-chromium-path> \
  --chrome-flags="--headless=new --no-sandbox --disable-gpu"
```

当前环境未配置 `chrome-devtools` MCP，因此使用 Lighthouse 对同一 production preview 做审计；未把开发服务器指标当作发布性能。
