# API 契约

Base URL：`/v1`。写请求必须携带 Cookie 会话和请求头 `x-soundscape-client: web`。API 返回 JSON；删除成功返回 `204`。

## 公开与用户接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/config/public` | 浏览器公开配置，不返回私钥 |
| GET | `/regions?market=&bbox=` | 当前市场、视口相交区域 |
| GET | `/regions/:id` | 区域、候选、当前胜曲与本人选择 |
| GET | `/regions/boundaries/search?q=&market=` | POI 中心点与可用真实边界 |
| POST | `/regions` | 登录用户创建区域 |
| PATCH | `/regions/:id` | 无投票时编辑；有投票时返回 `409` |
| POST | `/regions/:id/versions` | 有投票区域提交新版本，返回 `202` |
| DELETE | `/regions/:id` | 无投票区域删除 |
| POST | `/candidates` | 荐歌，重复 Track 返回 `409` |
| POST | `/regions/:id/vote` | 单选、改票；同候选幂等 |
| DELETE | `/regions/:id/vote` | 撤销当前支持票 |
| GET | `/tracks/search?q=&market=` | Apple 目录搜索或演示降级 |
| GET | `/providers?market=` | 已安装适配器与能力状态 |
| GET | `/leaderboards?market=&type=` | `tracks` 或 `architects` |
| POST | `/reports` | 举报区域或候选 |

## 会话与音乐绑定

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/auth/register` | 邮箱、密码与显示名称注册；限流 |
| POST | `/auth/login` | 邮箱密码登录；通用错误与限流 |
| POST | `/auth/demo` | 仅 `DEMO_MODE=true` 可用 |
| POST | `/auth/logout` | 销毁服务端会话 |
| GET | `/me` | 当前用户或 `null` |
| DELETE | `/me` | 注销账号、撤销投票、匿名化提议 |
| GET/POST | `/me/bindings` | 查看或绑定音乐服务 |
| DELETE | `/me/bindings/:provider` | 撤销绑定 |
| GET | `/me/contributions` | 当前提议与投票，不含位置历史 |

## 管理接口

均需管理员会话，部分允许审核员：

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/admin/metrics` | 区域、投票、举报、映射与健康数据 |
| GET/PATCH | `/admin/reports` | 举报列表、解决、驳回、隐藏内容 |
| GET | `/admin/region-versions` | 待审与历史版本 |
| PATCH | `/admin/region-versions/:id` | 批准应用或拒绝 |
| GET | `/admin/providers/:id/preflight` | 凭据、能力、映射覆盖率与许可 |
| POST | `/admin/providers/:id/test` | 配置完整性测试 |
| POST | `/admin/providers/:id/rollback` | 恢复上一配置快照 |
| GET | `/admin/users` | 用户列表 |
| PATCH | `/admin/users/:id/status` | 启用或停用账号 |
| GET | `/admin/mapping-exceptions` | 缺 ISRC 或无服务引用曲目 |
| GET | `/admin/audit` | 配置与治理审计 |
| POST | `/admin/regions/:id/reconcile` | 按投票明细对账 |

## 错误语义

| 状态 | 使用场景 |
| --- | --- |
| 400 | Zod 参数错误、非法几何、CSRF 失败 |
| 401 | 未登录执行写操作 |
| 403 | RBAC 越权 |
| 404 | 区域、候选、服务商或版本不存在 |
| 409 | 重复候选、待审核版本已存在、需要版本审核 |
| 422 | 凭据未配置、OAuth 未验证、自动播放等可恢复能力错误 |
| 429 | 超过限流 |
| 500 | 未预期服务错误；不返回堆栈 |

错误体：`{ "code": "ERROR_CODE", "message": "可展示的中文信息" }`。服务端日志仅包含请求 ID、方法、路径、状态和耗时，不记录查询串、坐标、正文或令牌。
