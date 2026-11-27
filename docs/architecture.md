# 架构与领域规则

## 技术架构

- `frontend`：React、TypeScript、Vite、React Router、TanStack Query、Tailwind CSS、MapLibre。
- `backend`：Express、TypeScript、Mongoose、MongoDB 2dsphere。
- `packages/contracts`：Zod Schema 与 DTO，同时供浏览器和 API 使用。
- 前端与 API 只通过 `/v1` REST 通信；管理后台与用户端共享设计 token，权限由服务端 RBAC 强制。

```mermaid
flowchart LR
  Web[React Web] -->|HTTPS /v1| API[Express API]
  Admin[受保护 /admin] -->|Cookie + CSRF header| API
  API --> Mongo[(MongoDB)]
  API --> Boundary[OSM Nominatim]
  Web --> Map[MapLibre / CARTO / MapTiler / Mapbox]
  Web --> Amap[高德 JS API]
  Web --> Preview[受许可的预览音频]
```

## 领域模型

| 集合 | 主键 | 关键约束 |
| --- | --- | --- |
| `regions` | UUID | WGS84 GeoJSON 或 Circle、`geoShape` 2dsphere、版本与状态 |
| `tracks` | UUID | 标准元数据、ISRC、多个 `providerRefs` |
| `candidates` | UUID | `(regionId, trackId)` 唯一；支持数非负 |
| `votes` | UUID | `(userId, regionId)` 唯一，一区一票 |
| `providerconfigs` | 适配器 ID | 市场、能力、启停、默认、优先级、加密凭据 |
| `providerhistories` | UUID | 每次配置修改前的快照，供回滚 |
| `musicbindings` | UUID | `(userId, provider)` 唯一，令牌字段默认不查询 |
| `regionversions` | UUID | 有投票区域的新边界先进入待审核状态 |
| `reports` / `audits` | UUID | 内容治理与配置操作追踪 |

没有 `visits`、位置轨迹、发现历史或播放历史集合。

## 投票一致性

1. 事务内读取区域、候选和当前用户投票。
2. 同一候选重复提交直接返回现有结果。
3. 改票时先减少旧候选计数，再更新唯一投票并增加新候选计数。
4. 在同一事务内按 `supportCount DESC, proposedAt ASC, _id ASC` 重新计算获胜候选。
5. 定期对账任务根据投票明细修复异常计数。

## 区域与坐标

- API 内部统一 WGS84。PoI 边界来自 Nominatim 时必须带署名、节流并缓存。
- 高德渲染前把 WGS84 转 GCJ-02，回流时转回 WGS84；数据库不存 GCJ-02。
- 多边形必须闭合、不自交、20 平方米至 100 平方公里且最多 200 个顶点。
- 圆形保留精确圆心和半径，仅供地理索引的 `geoShape` 使用 48 点近似多边形。
- 普通 POI 没有轮廓时只返回中心点，前端必须提示用户手画，不生成虚假边界。

## 播放状态机

`idle → awaitingUserActivation/loadingPreview → previewing → awaitingBinding/resolving → seeking/requestingFullPlayback → playingFull → paused/outside/failed`

- 单例 `AudioController` 保证同一时刻只有一个音源。
- 每次进入区域、切歌、退出都递增 session，旧异步回调不能影响新会话。
- 试听结束先重新请求区域详情，确认胜曲未变化后才继续。
- 支持 seek 时从 30 秒续播；不支持时从头播放并显示提示。
- 真实第三方播放器适配器未完成账号验证时不得标记为可绑定。
- 浏览器隐藏时暂停；恢复后提示重新确认，不假装后台持续工作。

## 双市场与服务商切换

- Provider 声明 `market`、能力、状态、凭据配置和优先级。
- 选择器只展示已配置或明确标注的 Mock 适配器，避免静默回退。
- 配置更新在事务内写入历史快照、应用变更和审计；失败整体回滚。
- 管理员可预检凭据、启停与映射覆盖率，并回滚到上一快照。
- 开启默认前必须已启用且已配置；真实 OAuth 未验证时仅允许 Mock 绑定。
