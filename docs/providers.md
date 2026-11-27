# 服务商能力与切换

## 状态定义

- `verified`：当前环境已用真实账号完成连接与关键能力验证。
- `experimental`：适配器可运行，但目录、地区或播放能力未完全验证。
- `authorization_required`：需要商务、审核或付费授权。
- `not_connected`：适配器存在，但当前没有凭据。
- `mock`：仅供本地演示，不连接真实服务。

界面必须展示状态，不得将 Mock 标记为已验证。

## 适配器边界

- `MapRenderer`：地图实例、视图状态、区域图层与销毁。
- `GeocodingProvider`：POI 搜索，不保证返回真实边界。
- `RegionBoundaryProvider`：返回有来源和许可的 GeoJSON。
- `MusicCatalogProvider`：搜索并标准化内部 Track。
- `PreviewProvider`：返回允许使用的 30 秒预览。
- `PlaybackProvider`：声明 OAuth、完整播放、可见视频和 seek 能力。

## 双市场

`global` 默认 MapTiler/MapLibre，Mapbox 为备选；`cn` 默认高德。内部区域始终使用 WGS84，坐标转换只存在于适配层。每个市场独立配置默认项和回退顺序，禁止跨市场静默回退。

## 切换事务

1. 校验目标适配器已安装、已启用且凭据有效。
2. 检查能力差异、曲目映射覆盖率和影响范围。
3. 保存配置版本并激活目标。
4. 失败时恢复上一版本，写入审计日志。
5. 地图重建保留中心、缩放和选中区域。

密钥只从服务端环境或 Secret Manager 读取。公开配置只能包含浏览器公开 key，后台响应不得返回 Secret。

## 曲目映射

内部 Track UUID 是领域主键。跨商解析优先 ISRC，标题、艺人和时长的模糊匹配必须人工确认。无匹配时显示不可用，不能播放另一首歌曲。
