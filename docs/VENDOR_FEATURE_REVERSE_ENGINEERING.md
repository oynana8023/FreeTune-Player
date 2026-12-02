# 厂商特色功能逆向分析（无公开 API 的实现路径）

> 本文记录对「小米背屏」「Android 灵动岛」「后台虚拟屏」三类厂商/第三方能力的逆向分析。
> 目的：在厂商没有提供公开 SDK 时，理解第三方 App 是**怎么做到**的，为 FreeTune 的适配决策提供依据。
> 分析日期：2026-12。资料来源均为公开 GitHub 项目与开发者文档，链接见文末。

---

## 0. 结论先行

| 能力 | 有无官方公开 API | 第三方实现路径 | FreeTune 是否接入 |
|---|---|---|---|
| 小米背屏 | ❌ 无（仅系统应用可用） | Shizuku shell 权限 + `service call activity_task 50` + displayId=1 | 否，仅提供「大屏规避/紧凑布局」响应式适配 |
| Android 灵动岛 | ❌ 无任何厂商 API | 悬浮窗 + 无障碍/通知监听 + 挖孔位置检测，纯视觉模拟 | 否，第三方灵动岛 App 已能通过媒体通知读到 FreeTune 信息 |
| 后台虚拟屏 | ⚠️ 有系统 API 但需 shell 权限 | Shizuku + `DisplayManager.createVirtualDisplay()` | 否，与音乐播放场景无关 |
| 刷新率 | ✅ 官方 `setFrameRate()` | — | ✅ 已接入（歌词页请求高刷） |
| 通知栏/媒体通知 | ✅ 官方 MediaSession + track-player | — | ✅ 已接入 + 本次补运行时权限 |
| 消息推送 | ✅ 厂商 SDK 均公开 | 聚合 SDK（腾讯云 TIMPush 等） | 否，本地音乐播放器无服务端推送场景 |

**核心判断**：背屏/灵动岛都依赖 **shell 级特权或无障碍权限**，属于"用户额外安装工具 + 授权"才能工作的模式，不是普通 App 能稳定依赖的能力。FreeTune 作为音乐播放器，正确做法是**做好响应式布局让自己在任意屏幕（含背屏/展开内屏）上不错乱**，而不是去控制系统级显示切换。

---

## 1. 小米背屏（Rear Display）—— 逆向自 MRSS

### 1.1 参考项目

- **MiRearScreenSwitcher (MRSS)** — <https://github.com/AntiOblivionis/MiRearScreenSwitcher>
- 协议：V3.0+ 为 GPL-3.0，V3.0 前为 MIT（**若直接借鉴代码需注意协议传染**；本项目只借鉴原理，不复制代码）
- 技术栈：Flutter UI + Shizuku + Android Quick Settings Tile

### 1.2 准入证：小米私有 meta-data

在 `AndroidManifest.xml` 中声明，**没有这一行应用无法在背屏显示任何内容**：

```xml
<meta-data android:name="miui.rear.policy" android:value="1"/>
```

这是厂商私有字段，非 AOSP 标准，普通应用声明也不会被 Google Play 认知——属于典型"白名单/私有约定"。

### 1.3 投屏核心：三步命令（均需 Shizuku shell 权限）

```sh
# ① 禁用系统背屏 Launcher，防止抢占
am force-stop com.xiaomi.subscreencenter

# ② 找到目标应用 taskId
am stack list | grep "com.xxx.app" | grep -oE 'taskId=[0-9]+' | head -1 | cut -d= -f2

# ③ 关键：通过 Binder 事务把任务移到背屏
service call activity_task 50 i32 {taskId} i32 1
```

- `activity_task` = `ActivityTaskManagerService` 的 Binder 服务名
- **`50` = `TRANSACTION_moveTaskToDisplay` 事务码**（不同 Android 版本可能变化，这是硬编码风险点）
- `i32 {taskId} i32 {displayId}`：displayId=0 主屏，**displayId=1 背屏**

辅助命令：

```sh
input -d 1 keyevent KEYCODE_WAKEUP        # 唤醒背屏
wm density 300 -d 1                        # 调背屏 DPI（推荐 260-350）
wm user-rotation -d 1 1                    # 独立旋转背屏（0-3）
screencap -p -d 1 /sdcard/rear.png         # 背屏截图
dumpsys display | grep "displayId=1"       # 查背屏信息
am start --display 1 -n com.xiaomi.subscreencenter/.SubScreenLauncher  # 恢复系统背屏
```

### 1.4 外部调用协议（mrss://）

MRSS 暴露了 URI scheme，这是**唯一可被第三方 App 复用的接口**：

```sh
am start -a android.intent.action.VIEW -d "mrss://cast?pkg=com.xxx.app&dpi=300&rotation=1"
```

- `mrss://switch?current=1` — 切换当前应用
- `mrss://return?current=1` — 返回主屏
- `mrss://config?dpi=xxx&rotation=x` — 配置

> 即便如此，这依赖用户**同时安装 MRSS + Shizuku 并授权**，不是可靠的分发路径。

### 1.5 对 FreeTune 的启示

1. **不控制系统切换**：不申请 Shizuku、不调用 `service call`。
2. **响应式兜底**：背屏典型尺寸小（对应本项目 `useIsSmallOuterScreen()` <360dp 断点），确保歌词/控制按钮在紧凑宽度下不重叠——这部分已实现。
3. **多屏-aware**：若 App 真被投到 displayId=1，`useWindowDimensions()` 会拿到新尺寸，Size Class 断点自动生效，布局无需额外判断"这是不是背屏"。

---

## 2. Android 灵动岛 —— 逆向自第三方 App

### 2.1 为什么没有官方 API

搜索结果中的"灵动岛"App（DynamicNotch、超级岛Pro、动感岛Pro 等）**全部是视觉模拟**，没有一家拿到系统级"灵动岛"接口。它们的能力来源是三项普通权限的组合：

| 能力 | 依赖权限/机制 |
|---|---|
| 顶部胶囊悬浮显示 | `SYSTEM_ALERT_WINDOW`（悬浮窗） |
| 读取其他 App 通知内容 | `BIND_NOTIFICATION_LISTENER_SERVICE`（通知使用权）或无障碍服务 |
| 定位到挖孔/刘海位置 | `DisplayCutout.getBoundingRects()`（Android 9+ 官方 API） |
| 横屏自动隐藏 / 充电弹窗 | 方向监听 + `ACTION_POWER_CONNECTED` 广播 |

### 2.2 典型实现流程（逆向归纳）

1. `DisplayCutout.getBoundingRects()` 拿到挖孔矩形 → 计算胶囊的锚点坐标；无挖孔机型则顶部居中。
2. `WindowManager.addView()` 添加一个 `TYPE_APPLICATION_OVERLAY` 的悬浮 View，按锚点摆放。
3. `NotificationListenerService.onNotificationPosted()` 捕获通知，解析标题/内容，更新胶囊 UI。
4. 媒体场景：监听媒体通知的 `MediaSession` 元数据（标题/封面/进度）→ 显示"正在播放"。
5. 音乐控制：胶囊上的按钮发送 `MediaSession` 的 play/pause/skip PendingIntent（**这正是 FreeTune 通过 track-player 已经暴露的媒体控制接口**）。

### 2.3 对 FreeTune 的启示

- 第三方灵动岛 App **本来就靠读取媒体通知工作**，FreeTune 的 `MediaStyle` 通知 + track-player 元数据越规范，在这些"岛"上的显示就越完整——**做好标准媒体通知就是最好的"灵动岛适配"**。
- 不自行实现悬浮窗胶囊：需要悬浮窗+通知使用权双重授权，且被商店审核关注，得不偿失。

---

## 3. 后台虚拟屏 —— 逆向自 Agent-VScreen

### 3.1 参考项目

- **Agent-VScreen** — <https://github.com/>（Shizuku 生态，~212 stars）
- 用途：给 AI Agent 一块"用户看不见的副屏"，Agent 在上面操作 App，用户继续用主屏。

### 3.2 实现要点（与背屏的差异）

| 维度 | 小米背屏 | 后台虚拟屏 |
|---|---|---|
| 显示来源 | 物理副屏（displayId=1） | `DisplayManager.createVirtualDisplay()` 软件创建 |
| 权限 | Shizuku shell | Shizuku shell 或 root |
| 关键标志 | `service call activity_task 50` | `FLAG_OWN_FOCUS` / `STEAL_TOP_FOCUS_DISABLED` / `OWN_DISPLAY_GROUP` / `ALWAYS_UNLOCKED` |
| 启动 App | `am start --display N` | `am start --display N` |
| 输入 | `input -d N tap/swipe/keyevent` | 同上 |
| 读屏 | — | `uiautomator dump` 按 `display-id=N` 过滤 |

### 3.3 对 FreeTune 的启示

无直接价值（音乐播放不需要隐藏副屏）。但验证了同一件事：**Android 多屏操作的能力门槛是 shell 权限**，普通 App 只能被动适配窗口尺寸，无法主动创建/切换显示。

---

## 4. 可复用性分级

| 机制 | 是否可直接用于 FreeTune | 原因 |
|---|---|---|
| `DisplayCutout.getBoundingRects()` | ✅ 可 | 官方 API，可用于避让挖孔（但歌词卡是悬浮窗，一般避开顶部即可） |
| `useWindowDimensions()` / Size Class | ✅ 已用 | 多屏/折叠/旋转场景通用，是适配的正确抽象 |
| `Window.setFrameRate()` | ✅ 已接入 | 官方 API，高刷歌词滚动 |
| `MediaStyle` 通知 + MediaSession | ✅ 已用 | 官方能力，是所有"岛/车机/耳机"生态读取音乐信息的标准入口 |
| `service call activity_task 50` | ❌ 不用 | 需 shell 权限 + 硬编码事务码，不稳定且滥用风险 |
| 悬浮窗模拟灵动岛 | ❌ 不用 | 需双重敏感权限，商店审核风险，收益低 |
| 厂商推送 SDK | ❌ 不用 | 本地播放器无服务端推送场景 |

## 5. 参考链接

- MRSS 背屏源码：<https://github.com/AntiOblivionis/MiRearScreenSwitcher>
- 背屏投屏原理与 Shell 实操：<http://nekolines.com/2026/05/22/xiao-mi-bei-ping-tou-ping-yuan-li-zong-jie-yu-shell-shi-cao/>
- Apple iPhone Duo Group Lab（对照 iOS 侧新 API）：<https://developer.apple.com/forums/thread/847644>
- Android 刷新率优化官方文档：<https://developer.android.com/games/optimize/display-refresh-rate-change>
- Android 通知权限官方文档：<https://developer.android.google.cn/develop/ui/views/notifications/notification-permission>
