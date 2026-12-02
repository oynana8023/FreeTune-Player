# Android 系统级特性适配清单（通知 / 推送 / 刷新率 / 灵动岛）

> 逐条对照"安卓不同手机系统适配"需求，标注当前落地状态与实现位置。
> 更新日期：2026-12 · 对应版本 v1.0.2（versionCode 1000002）
> 设备形态（折叠/背屏/Size Class）见 `DEVICE_ADAPTATION_PLAN.md`；厂商功能逆向见 `VENDOR_FEATURE_REVERSE_ENGINEERING.md`。

---

## 1. 总览对照表

| 需求 | 落地状态 | 实现位置 | 说明 |
|---|---|---|---|
| 通知栏（媒体通知 MediaStyle） | ✅ 已具备，本次加固 | track-player 4.1.1 + `bootstrap.ts` | 播放控制四件套 + Seek；本次补 POST_NOTIFICATIONS 运行时申请 |
| 通知渠道中文可读 | ✅ 本次新增 | `res/values/strings.xml` | 渠道名改为「FreeTune 播放控制」，不再是英文标识 |
| 通知权限（Android 13+） | ✅ 本次新增 | `src/entry/bootstrap/bootstrap.ts` | 启动时 check + request，被拒不反复打扰 |
| 前台服务媒体类型 | ✅ 已具备 | `AndroidManifest.xml` + track-player | `FOREGROUND_SERVICE_MEDIA_PLAYBACK` + 服务 `foregroundServiceType=mediaPlayback` |
| 刷新率 / 高刷歌词滚动 | ✅ 本次新增 | `UtilsModule.kt` + 歌词页 | 探测支持刷新率 + `Window.setFrameRate()` 请求高刷 |
| 消息推送（厂商通道） | ⏭️ 判定不适用 | — | 本地音乐播放器无服务端推送场景；如未来加社交/推荐再接入（见 §4） |
| 灵动岛 | ⏭️ 判定不做 | — | 无官方 API，第三方模拟需敏感权限；标准媒体通知已能被第三方"岛"读取（见 §5） |
| 不同品牌 ROM 兼容 | ✅ 响应式兜底 | `useOrientation.ts` / `rpx.ts` | Size Class + 小屏/阔直板断点，不依赖品牌判断 |

---

## 2. 通知栏 / 媒体通知

### 2.1 现状

- 媒体会话与通知由 **react-native-track-player 4.1.1** 全权管理（MediaSession + MediaStyle）。
- 通知渠道已在 `strings.xml` 声明：临时渠道 `freetune_temporary_channel`、播放渠道 `playback_channel_name`。
- `AndroidManifest.xml` 已声明 `POST_NOTIFICATIONS`、`FOREGROUND_SERVICE_MEDIA_PLAYBACK`。
- track-player 的 `MusicService` 在库 manifest 中声明为 `foregroundServiceType="mediaPlayback"`。

### 2.2 本次修复的真实缺口

**问题**：Android 13（API 33）+ 起 `POST_NOTIFICATIONS` 是运行时权限，manifest 声明**不等于**已授权。项目此前从未申请，导致部分新装用户**看不到媒体通知**（前台服务仍在跑，但通知被系统屏蔽）。

**修复**：`bootstrap.ts` 权限检查阶段加入：

```ts
if (Platform.OS === "android" && Platform.Version >= 33) {
    const status = await check(PERMISSIONS.ANDROID.POST_NOTIFICATIONS);
    if (status !== "granted") {
        await request(PERMISSIONS.ANDROID.POST_NOTIFICATIONS); // "ask" 弹窗；已拒则不打扰
    }
}
```

同时把通知渠道名从中英混杂的英文标识改为中文可读名，用户在系统「通知管理」里看到的是「FreeTune 播放控制」。

### 2.3 验证方法

- 新装 App 首启应弹出通知权限对话框；允许后下拉通知栏出现带封面/标题/播放控制的媒体通知。
- 系统设置 → 应用 → FreeTune → 通知，渠道名为「FreeTune 播放控制」。

### 2.4 各品牌 / 安卓版本 / 系统实机检查清单（针对通知栏截图诉求）

媒体通知的**卡片外观由各品牌 ROM 的 MediaStyle 模板渲染**，App 无法直接改写系统通知的样式（无公开 API）；
App 能做的是提供**标准且完整的 MediaSession 数据 + 合规的前台服务 + 正确的渠道配置**，让任意品牌/版本都能正确显示。
RNTP 4.1.1 已按标准实现，逐项核对如下：

| 维度 | App 侧已就绪 | 用户侧若异常的检查点 |
|---|---|---|
| 安卓 8~12（API 26~31） | 代码创建渠道、`IMPORTANCE_LOW`（不打扰但常驻）、中文渠道名 | 设置→应用→通知，确认渠道未被手动关闭 |
| 安卓 13~14（API 33~34） | 运行时申请 `POST_NOTIFICATIONS`；前台服务类型 `mediaPlayback` | 首次弹窗需点「允许」；拒绝后需到设置手动开 |
| 安卓 15+（API 35） | `targetSdk 35`；媒体前台服务无需额外权限；16KB 分页对齐 | 部分 ROM 延迟显示前台通知，下拉即可见 |
| 小米 / HyperOS | 标准 MediaStyle + 媒体会话；中文渠道名 | 设置→通知控制→「后台通知」权限需开；省电策略设为「无限制」否则通知被冻结 |
| 华为 / EMUI / HarmonyOS | 标准 MediaSession；前台服务保活 | 「通知管理」里允许锁屏通知 + 横幅；启动管理设为「手动」并勾自启动/关联启动 |
| OPPO / ColorOS / vivo OriginOS | 标准 MediaStyle | 「通知与状态栏」允许通知；电池里关「睡眠待机优化」避免后台通知被清 |
| 三星 One UI | 标准 MediaStyle | 设置里确认媒体通知类别开启 |

**可控增强点（已落地）**：
- `compactCapabilities` 与 `notificationCapabilities` 覆盖播放/暂停/上一首/下一首 + 进度，保证任意品牌折叠态通知都有完整控制按钮。
- 封面、歌名、歌手通过 MediaSession metadata 下发，各品牌卡片都能显示专辑图。
- 通知渠道名中文化，用户在任意品牌「通知管理」里都能一眼识别。

**边界说明**：灵动岛式/折叠展开的定制通知样式依赖厂商私有 API（无公开 SDK），App 不做私有 hook，避免审核与兼容风险；详见 `VENDOR_FEATURE_REVERSE_ENGINEERING.md`。

---

## 3. 刷新率 / 高刷歌词滚动

### 3.1 背景

Android 15（API 35）起系统**默认将帧率锁在 60Hz** 以省电，想要 90/120Hz 必须显式调用 `Window.setFrameRate()`。歌词逐行滚动、封面旋转在 60Hz 下会有轻微顿挫。

### 3.2 实现

原生 `UtilsModule.kt` 新增两个方法：

| 方法 | 作用 |
|---|---|
| `getSupportedRefreshRates(): Promise<number[]>` | 通过 `Display.getSupportedModes()` 探测支持的刷新率，升序去重，异常回退 `[60]` |
| `requestHighFrameRate()` | 取最高刷新率，`window.setFrameRate(maxRate, FRAME_RATE_COMPATIBILITY_DEFAULT)` |

> 用 `FRAME_RATE_COMPATIBILITY_DEFAULT`（而非 `FIXED_SOURCE`）是刻意选择：让系统按内容动态调帧，避免前台一直满血高刷导致发热耗电。系统仍可能因省电/温控降帧，这是"请求"而非"强制"。

JS 侧：歌词页 `Lyric` 组件挂载时调用一次 `NativeUtils.requestHighFrameRate()`，仅在 Android 执行，异常静默降级。

### 3.3 验证方法

- 高刷机型上进入歌词页，用开发者选项「显示刷新率」观察是否从 60Hz 提升。
- 低端机/定制 ROM 不支持时应无崩溃、无功能影响。

---

## 4. 消息推送（厂商通道）—— 判定不适用

**结论**：FreeTune 是本地音乐播放器，没有服务端到客户端的消息推送场景，**不接入厂商推送 SDK**。

若未来增加社交/评论/推荐等需离线推送的功能，接入路径如下（资料已核实可获取）：

- **官方厂商 SDK**：小米 MiPush、华为 HMS Push、OPPO Push、vivo Push、荣耀 Push、魅族、FCM，各家开发者后台申请 AppId/AppKey/证书后集成。
- **聚合方案**：腾讯云 TIMPush（`com.tencent.timpush`）一次集成覆盖小米/华为/OPPO/vivo/荣耀/魅族/FCM，省去逐家维护；配置 `timpush-configs.json` + 各厂商凭据。
- 参考：<https://dev.mi.com/distribute/doc/details?pId=1544>（小米接入）、<https://cloud.tencent.com.cn/document/api/876/74285>（TIMPush）。

---

## 5. 灵动岛 —— 判定不做

**结论**：不自行实现 Android 灵动岛。理由：

1. **没有官方 API**。所有"灵动岛"App 都是 `SYSTEM_ALERT_WINDOW` 悬浮窗 + 通知使用权/无障碍 + `DisplayCutout.getBoundingRects()` 定位挖孔的视觉模拟，需用户授予双重敏感权限。
2. **商店审核风险**：悬浮窗覆盖 + 后台常驻属于审核关注项。
3. **收益低且已有替代**：第三方灵动岛 App 靠读取媒体通知工作，FreeTune 的 MediaStyle 通知越规范，在上面显示越完整。**做好标准媒体通知 = 最好的灵动岛适配**。

完整逆向分析见 `VENDOR_FEATURE_REVERSE_ENGINEERING.md` §2。

---

## 6. 不同品牌 ROM 兼容策略

统一采用**响应式抽象**而非品牌判断：

- `useSizeClass()`（对齐 iOS Regular/Compact）、`useIsSmallOuterScreen()`（<360dp 外屏）、`useIsWidePortrait()`（阔直板）—— 尺寸变化时自动重排。
- `rpx.ts` 由 `useWindowDimensions()` 驱动，窗口变化（旋转/折叠/分屏）实时同步。
- 不读取 `Build.MANUFACTURER` 做硬编码分支：品牌 ROM 差异（华为 EMUI、小米 HyperOS、vivo OriginOS 等）通过系统标准 API + 响应式布局兜底。

---

## 7. 本次改动文件

| 文件 | 改动 |
|---|---|
| `android/app/src/main/java/com/freetune/player/utils/UtilsModule.kt` | 新增刷新率探测与高刷请求 |
| `src/native/utils/index.ts` | 同步 TS 接口 |
| `src/pages/musicDetail/components/content/lyric/index.tsx` | 歌词页挂载时请求高刷 |
| `src/entry/bootstrap/bootstrap.ts` | 启动时申请 POST_NOTIFICATIONS |
| `android/app/src/main/res/values/strings.xml` | 通知渠道名中文化 |
| `docs/VENDOR_FEATURE_REVERSE_ENGINEERING.md` | 新增：背屏/灵动岛/虚拟屏逆向分析 |
| `docs/ANDROID_SYSTEM_ADAPTATION.md` | 新增：本清单 |
