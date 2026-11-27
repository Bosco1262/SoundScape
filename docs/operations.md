# 部署与运维

## 环境要求

- Node.js 20+，当前验证版本为 24。
- pnpm 12.3.4；Playwright 测试需 Chromium。
- 生产 MongoDB 必须为副本集，投票事务和唯一索引才能生效。
- HTTPS 是浏览器定位与安全 Cookie 的必要条件。

## 生产配置

从 `.env.example` 创建 `.env`，至少设置：

```dotenv
NODE_ENV=production
DEMO_MODE=false
MONGODB_URI=mongodb://...
WEB_ORIGIN=https://your-domain.example
TOKEN_ENCRYPTION_KEY=<由 Secret Manager 注入的随机密钥>
ADMIN_EMAILS=ops@example.com
```

本地邮箱密码账号已启用 scrypt 哈希与限流，但尚无邮箱验证、密码重置和 MFA。公开发布前应接入邮件服务与身份验证策略，或替换为受管 OIDC。

地图和音乐 Key 也应通过 Secret Manager/KMS 注入。`TOKEN_ENCRYPTION_KEY` 轮换前必须先制定重加密方案，直接更换会让既有密文不可解密。

## 启动

```bash
pnpm install --frozen-lockfile
pnpm --filter @soundscape/contracts build
pnpm build
NODE_ENV=production pnpm --filter @soundscape/api start
```

Web 构建产物位于 `frontend/dist`，可通过任意静态托管或反向代理发布。API 需设置 `WEB_ORIGIN` 为唯一允许的 Web 源，并启用 `Secure` Cookie 与 HTTPS。

## MongoDB

- 使用副本集；生产开启认证、TLS 和最小权限账号。
- 需要的索引：`votes(userId, regionId)` 唯一、`candidates(regionId, trackId)` 唯一、`regions.geoShape 2dsphere`、曲目 providerRefs 与 ISRC。
- 对候选支持数定期运行 `/admin/regions/:id/reconcile` 或独立定时任务。
- 备份需覆盖配置版本、区域版本、投票、曲目和用户绑定。

## 监控

- 每个响应带 `x-request-id`；日志为结构化方法/路径/状态/耗时。
- 监控投票事务失败、第三方超时、配置回滚、举报积压和映射异常。
- 配额耗尽时在同一市场内切换已配置适配器，不跨市场回退。
- 实际服务商连通性需在管理后台预检，Mock 不得作为生产默认。

## 回滚

1. 管理后台选择服务商并查看预检、映射覆盖率与影响范围。
2. 切换失败或运行异常时执行“回滚”，恢复上一配置快照。
3. 代码回滚依赖版本化构建产物和数据库向后兼容迁移。
4. 对区域版本拒绝不会改变线上边界；批准会新增区域版本。

## 发布门槛

本仓库尚未执行真实生产部署、灰度发布、备份恢复演练或法律审查。上线前必须补齐：真实服务商账号与许可、生产数据库备份恢复演练、跨浏览器真机矩阵、容量压测、ICP/隐私/数据跨境评估，以及 24 小时观察与回滚预案。
