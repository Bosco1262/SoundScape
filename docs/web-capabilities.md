# Web 能力矩阵

## 承诺范围

| 能力 | 支持条件 | 降级 |
| --- | --- | --- |
| 定位 | HTTPS、用户授权、浏览器支持 Geolocation | 手动浏览区域和试听 |
| 区域判断 | 页面保持可用，位置精度达到阈值 | 页面恢复后重新定位 |
| 有声自动播放 | 用户先主动启用声音，浏览器允许播放 | 显示一键播放按钮 |
| 30 秒试听 | 曲目存在合法预览地址 | 显示不可用原因 |
| 完整续播 | 用户绑定服务、授权有效、曲目匹配 | 重新绑定、换服务或重新试听 |
| 后台/锁屏 | 不作持续定位或播放承诺 | 恢复后一键继续 |

参考：[MDN Geolocation](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation_API)、[Chrome Autoplay](https://developer.chrome.com/blog/autoplay)。

## 浏览器验收矩阵

| 平台 | 浏览器 | 重点 |
| --- | --- | --- |
| Windows/macOS | Chrome、Edge、Firefox、Safari | 定位、音频 Promise、地图绘制、后台恢复 |
| Android | Chrome | 移动定位、触摸绘制、音频切换 |
| iOS | Safari | 用户激活、锁屏恢复、音频会话 |

## 隐私

精确位置默认只保存在当前页面内存中，用于包围盒筛选、Polygon 命中或圆形球面距离。服务端附近查询使用地图视口或粗略范围。不建立 Visit、连续轨迹、发现历史或播放历史。

## 播放互斥

每次定位进入、切歌、退出和手动点击都通过同一会话序号串行化。旧任务必须取消并停止旧音频，UI 仅在 `HTMLMediaElement.play()` 成功或第三方 SDK 回调后显示播放中。
