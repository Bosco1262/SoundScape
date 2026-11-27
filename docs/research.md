# SoundScape 竞品与服务商调研

调研快照：2026-11-25。公开资料只能证明对应页面声明的能力，不代表长期服务承诺。

## 竞品对照

| 产品 | 已公开能力 | 与 SoundScape 的差异 |
| --- | --- | --- |
| [RoadyGoat](https://discover.roadygoat.com/about) | GPS 地区配乐、点赞影响播放概率、Web 探索地图 | 偏算法推荐，未验证任意区域单选投票和最高票确定性切换 |
| [Soundic](https://apps.apple.com/cn/app/soundic/id6775738440) | 地点荐歌、地区 Top 20、积分应援、Apple Music | iPhone 应用，公开说明未提及进入区域自动播放 |
| [여기이곡](https://play.google.com/store/apps/details?id=com.ymshin.yeogigok) | 地图荐歌、故事、点赞和时间范围排序 | 跳转外部音乐服务，无区域自动播放闭环 |
| [ECHOES](https://echoes.xyz/echoes-creative-apps) | Web 围栏编辑、上传媒体、GPS 触发 | 创作者内容为主，无主流音乐目录与社区投票 |
| [SonicMaps](https://sonicmaps.xyz/) | Web 区域编辑和播放、重叠区域、退出行为 | 无社区选曲投票，创作者为试用方案 |
| [EchoRoom](https://github.com/MadhankumarAI/echoroom) | 开源地点留歌、附近发现、Spotify 预览 | 早期示例，无每区单选和胜曲自动播放 |

本轮未验证到同时覆盖 Web、多边形区域、每区单选、最高票配乐、进入区域播放和多服务商后台切换的成熟产品，不能据此断言绝对不存在。

## 地图与边界

- [MapTiler](https://www.maptiler.com/cloud/plans/)：免费计划适合测试和非商业场景，配额与商业条款按账号复核。
- [Mapbox](https://www.mapbox.com/pricing)：按地图加载和地理编码分别计费，免费额度以官方价格页为准。
- [Google Maps](https://developers.google.com/maps/billing-and-pricing/pricing-categories?hl=zh-cn)：按 SKU 提供免费事件，需要计费账户。
- [高德](https://lbs.amap.com/dev/id/)：中国大陆优先适配器，认证、配额、期限与商业许可需核验。
- OpenStreetMap 数据开放不等于公共服务器无限免费，遵守[瓦片](https://operations.osmfoundation.org/policies/tiles/)和 [Nominatim](https://operations.osmfoundation.org/policies/nominatim/)政策。

普通 POI 查询可能只有中心点和 viewport。没有合法边界时必须手画，不根据名称虚构轮廓。

## 音乐

- [Spotify Web Playback SDK](https://developer.spotify.com/documentation/web-playback-sdk)：用户需 Premium；[开发模式](https://developer.spotify.com/documentation/web-api/concepts/quota-modes)有用户白名单和扩展门槛。
- [Apple MusicKit](https://developer.apple.com/musickit)：完整播放依赖订阅，开发者计划通常按年收费。
- [YouTube IFrame API](https://developers.google.com/youtube/iframe_api_reference)：播放器必须可见并符合最小尺寸，不用于隐藏式纯音频。
- [iTunes Search API](https://performance-partners.apple.com/search-api)：可用于搜索和预览，不等于完整歌曲授权。
- [QQ 音乐](https://developer.y.qq.com/docs/openapi)与[网易云音乐](https://developer.music.163.com)：正式授权后才开放绑定和完整播放。

API 免费不等于终端用户免费完整听歌。项目不采用非官方抓包、逆向或音频直链提取。
