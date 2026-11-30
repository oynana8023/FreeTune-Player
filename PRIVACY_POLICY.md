# 隐私政策 / Privacy Policy

**应用名称 / App Name**：FreeTune（FreeTune-Player）
**开发者 / Developer**：FreeTune Community（社区维护，非官方 / community-maintained, unofficial）
**生效日期 / Effective Date**：2026-12-01
**最后更新 / Last Updated**：2026-12-01

> **一句话摘要**：本应用是一个**本地音乐播放器**。我们不运营服务器、没有账号体系、不收集你的个人信息、不投放广告、不做用户追踪。你的歌单、设置与播放记录都只存在你自己的设备上。

> **Summary**: This is a **local music player**. We run no servers, have no accounts, collect no personal information, show no ads, and do no tracking. Your playlists, settings and history stay on your own device.

---

## 一、我们不收集什么

以下内容，本应用**全部不收集、不上传、不共享**：

| 类别 | 说明 |
|---|---|
| 个人身份信息 | 无账号、无注册、不采集姓名/手机号/邮箱/身份证 |
| 位置信息 | 不申请、不使用任何定位权限 |
| 通讯录 / 短信 / 通话记录 | 不申请、不访问 |
| 相册 / 相机 | 不使用（仅在你主动选择封面时通过系统选择器读取你选中的那一张图片） |
| 设备标识符 | 不采集 IMEI / IDFA / OAID / Android ID 等用于追踪的标识 |
| 使用行为分析 | 无任何埋点、无分析 SDK、无崩溃上报 SDK |
| 广告标识 | 无广告 SDK，不采集广告 ID |

应用**不包含**任何第三方统计、广告、归因或崩溃分析 SDK。

---

## 二、数据存储在哪里

所有数据均为**本地存储**，保存在你的设备上：

| 数据类型 | 存放位置 | 用途 | 是否离开设备 |
|---|---|---|---|
| 歌单、收藏（"我喜欢"） | 应用私有数据库 | 播放列表管理 | 否 |
| 播放历史、播放进度 | 应用私有存储 | 续播 | 否 |
| 应用设置（主题、字号、播放模式等） | 应用私有存储 | 记住你的偏好 | 否 |
| 插件（音乐源）文件 | 应用私有目录 | 扩展内容来源 | 否 |
| 封面、歌词缓存 | 应用缓存目录 | 减少重复下载 | 否 |
| 错误日志 | 应用私有目录 | 排查问题（仅本机可读，可在设置中清空） | 否 |

卸载应用即删除上述全部数据。我们**无法**远程访问或恢复这些数据。

---

## 三、网络连接说明（重要）

本应用本身**不连接我们的服务器**（我们也没有服务器）。应用产生的网络请求分两类：

### 1. 你主动导入的插件（音乐源）

本应用采用插件化架构，**不内置任何音乐内容或音乐源**。你需要自行导入第三方插件（通常以 URL 形式提供）。

- 插件由**第三方作者**开发，不是本应用的一部分。
- 插件发起的网络请求**由插件代码直接发往第三方服务器**，本应用仅作为运行容器，不中转、不记录、不存储其内容。
- 第三方服务器会如何处理你的请求（包括 IP 地址、请求参数），取决于**该第三方的隐私政策**，不在本应用控制范围内。
- 请只导入你信任的插件，并自行了解其数据行为。

### 2. 应用更新检查

应用可能向公开的代码托管平台（如 GitHub）查询是否存在新版本。该请求仅包含版本号等非个人化信息。

### 3. 封面 / 歌词加载

播放时若需要从网络加载封面或歌词，请求目标由**你所使用的插件**决定。

---

## 四、我们申请的权限及用途

| 平台 | 权限 | 用途 | 是否必需 |
|---|---|---|---|
| Android | `INTERNET` | 加载插件提供的音乐/封面/歌词 | 必需 |
| Android | `READ_MEDIA_AUDIO`（Android 13+）/ `READ_EXTERNAL_STORAGE`（≤12） | 扫描并播放**你自己设备上**的本地音乐文件 | 仅使用本地音乐功能时需要 |
| Android | `POST_NOTIFICATIONS` | 显示播放控制通知 | 播放时需要 |
| Android | `FOREGROUND_SERVICE` / `FOREGROUND_SERVICE_MEDIA_PLAYBACK` | 后台持续播放音乐（系统强制要求） | 播放时需要 |
| Android | `WAKE_LOCK` | 播放期间防止设备休眠导致中断 | 播放时需要 |
| Android | `SYSTEM_ALERT_WINDOW` | **可选**：桌面歌词悬浮窗 | 仅在你开启该功能时需要 |
| iOS | 本地网络（如需） | 加载插件资源 | 视使用情况 |

我们**不申请**定位、通讯录、麦克风、相机、健康等与音乐播放无关的权限。

---

## 五、儿童隐私

本应用不面向 13 周岁以下儿童设计，也不会有意收集儿童个人信息（事实上我们不收集任何人的个人信息）。若你是未成年人的监护人，请注意：应用内容（尤其第三方插件提供的内容）由插件作者负责，建议在监护下使用。

---

## 六、数据安全

- 所有用户数据保存在应用私有目录，受操作系统沙箱保护。
- 我们不设服务器，因此不存在"服务器端数据泄露"的风险面。
- 请注意：**设备本身的安全**（锁屏密码、系统更新）是你数据安全的第一道防线。

---

## 七、你的权利

由于我们不收集你的个人信息，也就不存在"请求查阅/更正/删除我们持有的你的数据"的场景。你可以通过以下方式完全掌控数据：

- **清空缓存**：应用内设置 → 清理缓存
- **清空日志**：应用内设置 → 清空日志
- **删除全部数据**：卸载应用

---

## 八、第三方内容与合规声明

- 本应用**不提供、不托管、不分发任何音乐内容**，仅提供播放工具与插件运行环境。
- 插件及其指向的内容由第三方提供，其合法性、版权状态由插件作者与使用者自行负责。
- 本项目基于开源项目 **MusicFree**（作者：猫头猫，AGPL-3.0 许可）二次开发，为**非官方社区维护版本**，与原作者无隶属关系。
- 本项目源代码以 **AGPL-3.0** 许可开源，可自由审计。

---

## 九、政策变更

若本政策发生实质性变更，我们会在应用内或项目仓库中提示，并更新本页顶部的"最后更新"日期。

---

## 十、联系我们

- 问题与建议：项目仓库的 Issues 页面
- 仓库地址：`https://github.com/oynana8023/FreeTune-Player`

---

# English Version

**App**: FreeTune (FreeTune-Player)
**Developer**: FreeTune Community (unofficial community fork)
**Effective Date**: 2026-12-01

## 1. What We Do NOT Collect

We do **not** collect, upload, or share: personal identity information (no accounts at all), location, contacts, SMS, call logs, photos or camera data, advertising identifiers (IDFA/OAID/Android ID), usage analytics, or crash reports. The app contains **no** third-party analytics, advertising, attribution, or crash-reporting SDKs.

## 2. Where Data Is Stored

All data is stored **locally on your device** in the app's private storage: playlists and favorites, playback history and position, app settings, imported plugin files, cached artwork and lyrics, and error logs. Uninstalling the app deletes all of it. We have no servers and cannot access your data remotely.

## 3. Network Connections

The app itself does not connect to any server operated by us (we operate none).

- **User-imported plugins**: This app ships with **no built-in music sources**. You import third-party plugins yourself. Network requests made by plugins go **directly from your device to third-party servers**. We do not proxy, log, or store that traffic. How those third parties handle your requests (including your IP address) is governed by **their** privacy policies, not ours. Only import plugins you trust.
- **Update check**: The app may query a public code-hosting platform (e.g., GitHub) for a newer version. This request contains only non-personal data such as the version number.

## 4. Permissions

| Permission | Purpose | Required |
|---|---|---|
| Internet | Load music/artwork/lyrics provided by plugins | Yes |
| Read media audio / external storage | Play local music files on **your own device** | Only for local music |
| Post notifications | Show playback controls | For playback |
| Foreground service (media playback) | Keep playing in background | For playback |
| Wake lock | Prevent sleep during playback | For playback |
| System alert window (overlay) | **Optional** desktop lyrics | Only if you enable it |

We do **not** request location, contacts, microphone, camera, or health permissions.

## 5. Children's Privacy

The app is not directed to children under 13 and does not knowingly collect any personal information (we collect none from anyone).

## 6. Security

All user data resides in the app's private sandbox. Because we operate no servers, there is no server-side breach surface. Device-level security (screen lock, OS updates) is your first line of defense.

## 7. Your Rights

Since we collect no personal information, there is no server-side data to access, correct, or delete. You control everything locally: clear cache, clear logs, or uninstall the app.

## 8. Third-Party Content

This app provides **no music content**; it is only a player and a plugin runtime. Plugins and the content they point to are provided by third parties, who are responsible for their legality and copyright status. This project is an **unofficial community fork** of the open-source **MusicFree** project (by 猫头猫, AGPL-3.0) and is not affiliated with the original author. Source code is available under AGPL-3.0 for audit.

## 9. Changes

Material changes will be announced in-app or in the repository, with the "Last Updated" date revised above.

## 10. Contact

Open an issue at `https://github.com/oynana8023/FreeTune-Player`.
