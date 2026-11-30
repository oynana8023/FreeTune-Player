# FreeTune Player · 中文上架操作手册

> 本手册面向「从零到把 App 提交到 App Store / Google Play」的全过程，
> 是 `RELEASE_CHECKLIST.md`（勾选清单）的操作版细则。
> 本项目基于 MusicFree (AGPL-3.0)，为**非官方社区维护版**，请始终遵守开源协议与合规红线。
>
> 最后更新：2026-11-30。商店政策每年变化，执行前请以官方页面为准。

---

## 0. 先读这一节：三件决定成败的事

### 0.1 你在这个环境里做不了什么

| 做不了 | 原因 | 你在哪做 |
|---|---|---|
| 编译 APK/AAB | 沙箱无 Android SDK | 本地 Android Studio 或 GitHub Actions |
| 编译/归档 IPA | 沙箱无 Xcode / macOS | 本地 Mac + Xcode，或 macOS CI |
| 提交到商店 | 需你的开发者账号与人工审核 | App Store Connect / Play Console |
| 生成正式签名密钥 | 密钥必须你自己保管，绝不外传 | 你自己的电脑 |

### 0.2 合规红线（不改就会出事）

- **不内置任何音乐源插件**，不提供破解 / VIP 绕过。App 只提供插件框架，源由用户自行导入。
- **商店描述、截图严禁出现**「免费听付费歌曲」「破解」「VIP 解锁」等字眼——这是此类应用被下架的头号原因。
- **保留 AGPL-3.0 LICENSE 与原作者版权**，README 注明「非官方、基于 maotoumao/MusicFree」。
- 应用内需有**用户协议 / 隐私政策**入口。

### 0.3 两个时间敏感的硬门槛（2026 现状）

> 这两条是**已生效**的规定，不做就无法上架，不是「建议」。

| 平台 | 要求 | 生效时间 | 本项目现状 |
|---|---|---|---|
| Google Play | 新应用/更新必须 **target API 36（Android 16）** | 2026-08-31 已生效 | 现为 **35**，上传前需升 36（见 §2.3） |
| Google Play | 不支持 **16KB 内存页** 的更新禁止发布 | 2027-02-01 | 待真机验证（见 §2.4） |
| App Store | 上传必须用 **Xcode 26+ 与 iOS 26 SDK** 构建 | 2026-04-28 已生效 | 需用新 Xcode 重编 |
| App Store | 最低部署目标 ≥ **iOS 13** | 2026-09-09 已生效 | 15.1 ✅ 满足 |
| App Store | 全量改用新的**年龄分级**问卷 | 2026-01-31 已生效 | 提审时填写 |

---

## 1. 上架前准备：账号与素材

### 1.1 开发者账号

| 平台 | 账号类型 | 费用 | 周期 | 备注 |
|---|---|---|---|---|
| Google Play | Play Console 个人/组织 | **$25 一次性** | 1–3 天 | 2024 后新个人账号需 **12 名测试者连续 14 天**封闭测试才能发布 |
| App Store | Apple Developer Program | **$99/年** | 1–2 天（个人）/ 需 D-U-N-S（公司） | 公司账号需邓白氏编码 |

**建议**：个人开发者起步可用个人账号；若要长期运营、避免「个人账号 12 人测试」门槛，可考虑注册公司主体。

### 1.2 必备素材清单

| 素材 | 规格 | 备注 |
|---|---|---|
| 应用图标 | 1024×1024 PNG（无透明） | iOS 需全套尺寸；Android 用自适应图标 |
| 应用截图 | 见 §5 分机型规格 | **iPhone Duo 内外屏截图必传**（见 §4.3） |
| 应用预览视频 | 可选，15–30 秒 | 提升转化，非必需 |
| 应用描述 | 短描述（80 字）+ 完整描述（4000 字内） | 严禁违规词（见 §0.2） |
| 关键词（ASO） | 100 字符内，逗号分隔 | 别堆砌竞品名，易被拒 |
| 隐私政策 URL | 必须公网可访问 | 可用 GitHub Pages 托管 |
| 更新日志 | 简明中文 | 每次发版更新 |

### 1.3 应用标识（当前值，发布前确认）

| 项 | 当前值 | 说明 |
|---|---|---|
| Android applicationId | `fun.upup.musicfree` | 沿用上游；**若要独立品牌建议改**（见下方警告） |
| Android versionCode | 由 `appVersionCode` 计算 | 每次上传必须递增 |
| iOS Bundle ID | 仍为模板值 `org.reactjs.native.example.*` | **必须改成你自己的**，否则无法归档上架 |

> ⚠️ **applicationId 的重要决策**：沿用 `fun.upup.musicfree` 会与上游正式版**签名冲突**（同一包名不同签名的包无法共存/覆盖安装）。作为独立社区版，**建议改为你自己的**（如 `com.yourname.freetune`），代价是失去「覆盖升级」能力，但能彻底避免与官方版冲突、商标争议。改后需同步调整 `android/app/build.gradle` 的 `namespace` 与 `applicationId`。

---

## 2. Android 上架全流程

### 2.1 生成签名密钥（一次性，务必保管）

```bash
# 在项目根目录执行（JDK 已装）
keytool -genkeypair -v \
  -storetype PKCS12 \
  -keystore freetune-release.keystore \
  -alias freetune \
  -keyalg RSA -keysize 2048 -validity 10000
```

然后创建 `android/keystore.properties`（**已在 .gitignore，切勿提交**）：

```properties
RELEASE_STORE_FILE=../freetune-release.keystore
RELEASE_STORE_PASSWORD=你的密码
RELEASE_KEY_ALIAS=freetune
RELEASE_KEY_PASSWORD=你的密码
```

> 🔒 **密钥丢失 = 永远无法更新该应用**。请备份到密码管理器 / 离线介质。用 Play App Signing 可降低风险（Google 保管上传密钥）。

### 2.2 构建 AAB（Play 要求 AAB，非 APK）

```bash
cd android
./gradlew bundleRelease        # 产物：app/build/outputs/bundle/release/app-release.aab
# 或本地测试装 APK：
./gradlew assembleRelease
```

构建前确认 `android/app/build.gradle` 已读取 `keystore.properties`（上游模板已配置 signingConfigs）。

### 2.3 升 targetSdk 到 36（**上传前必做**）

当前为 35。Play 已要求 36，升法：

1. 将 `android/build.gradle` 的 `compileSdkVersion` 与 `targetSdkVersion` 都改为 `36`，`buildToolsVersion` 改 `36.0.0`。
2. 同步升级 **AGP ≥ 8.9.1** 与 **Gradle ≥ 8.11**（在 `android/gradle/wrapper/gradle-wrapper.properties` 与根 `build.gradle` 的 classpath 调整）。
3. **真机回归**以下 Android 15/16 变更：
   - **强制 edge-to-edge**：内容会延伸到状态栏/导航栏下方，确认 `react-native-safe-area-context` 已正确包裹（本项目 `SafeAreaView` 已覆盖，需视觉复核）。
   - 前台媒体服务 `mediaPlayback`：track-player 已自带声明，确认播放通知正常。
   - `POST_NOTIFICATIONS` 运行时申请：首次进入播放需弹权限。
4. 若暂时无法升 36，可向 Play 申请**延期至 2026-11-01**（Play Console 内提交延期表单）。

> ⚠️ 这一步**必须能真正编译**才能验证。沙箱无 SDK，无法替你完成。

### 2.4 16KB 内存页兼容（2027-02-01 硬门槛）

- 检查是否含不支持 16KB 的原生库：`./gradlew assembleRelease` 后用 Android 官方脚本或 `check_elf_alignment.sh` 扫描 `.so`。
- 若 `react-native-track-player`、Hermes 等含旧 `.so`，需升级到支持 16KB 的版本并重编。
- 在 Android 15 的 16KB 模拟器镜像上实测启动。

### 2.5 提交到 Play Console

1. 创建应用 → 填写默认语言、应用名、分类（音乐与音频）。
2. 完成**商店信息**：描述、截图、图标、隐私政策 URL。
3. 填写**数据安全表单**（Data safety）——如实声明采集了哪些数据。
4. 上传 AAB 到**内部测试**轨道先自测。
5. **新个人账号**：发起封闭测试，拉 12 名测试者连续 14 天。
6. 转**正式版**，选择分阶段发布（建议先 20%）。

---

## 3. Android 常见拒审原因与对策

| 拒审原因 | 对策 |
|---|---|
| 宣称「免费听付费歌曲」/ 破解 | 描述只讲「本地播放器 + 插件框架」，不承诺曲库 |
| 内置盗版音源 | **绝不内置**，让用户自行导入 |
| 数据安全表单与实际不符 | 逐项如实填写，别勾「不收集」却埋了统计 SDK |
| 缺少隐私政策 | 必须有公网 URL |
| targetSdk 不达标 | 见 §2.3 |
| 崩溃/黑屏 | 内部测试轨道先跑通 |

---

## 4. iOS 上架全流程

### 4.1 准备工作（Mac）

```bash
cd ios && pod install        # 安装 CocoaPods 依赖
open MusicFree.xcworkspace   # 用 workspace，不是 xcodeproj
```

- 将 **Bundle Identifier** 改为你自己的唯一 ID（如 `com.yourname.freetune`）。
- 在 Xcode 中选择你的 **Team**（开发者账号），开启自动签名。
- 确认 **Deployment Target ≥ 15.1**（满足 iOS 13 最低要求）。

### 4.2 构建与归档

1. Xcode → 选择 `Any iOS Device (arm64)`。
2. `Product → Archive`。
3. Organizer → `Distribute App → App Store Connect → Upload`。

> 必须用 **Xcode 26+ / iOS 26 SDK**（2026-04-28 起硬性要求）。

### 4.3 iPhone Duo（折叠屏）专项

苹果对 iPhone Duo 的适配规则（据官方开发者说明）：

- **内外屏宽高比相同**，App 会按比例缩放流转，**无需两套布局**——这一点与安卓折叠屏不同。
- 需在 **Xcode 27.1 + iOS 27.1 SDK** 下用 **Device Hub** 测试开合 / 半折 / 帐篷 / 分屏姿态。
- **2027-04 起**：新 App 必须上传 iPhone Duo 内外屏专属截图，否则无法上架；存量 App 无法提交更新。
- 进阶差异化（音乐播放器天然优势）：内屏展开时**封面 + 歌词双栏**（本项目已通过断点实现）、半折时上屏歌词下屏控制（需 ActivityKit / 铰链 API，属后续专项）。

### 4.4 App Store 特有合规项

| 项 | 说明 |
|---|---|
| App 隐私营养标签 | 如实填写采集的数据类型 |
| 隐私清单 `PrivacyInfo.xcprivacy` | 2024 起，使用特定 API / 第三方 SDK 必须声明理由；缺失报 ITMS-91061/91053 |
| 年龄分级问卷 | 2026-01-31 起用新版问卷，提审时填写 |
| 账号删除 | 若支持账号体系，App 内需提供删除入口（本项目为本地应用，通常不涉及） |
| 审核备注 | 说明「插件化、不内置内容、仅供本地播放」，加快审核 |

### 4.5 iOS 常见拒审原因

| 原因 | 对策 |
|---|---|
| 4.2 最低功能（被认为「空壳」） | 强调本地播放 + 歌词 + 歌单管理是完整功能 |
| 5.2 知识产权 | 不内置任何未授权内容，描述不暗示盗版 |
| 隐私清单缺失 | 补 `PrivacyInfo.xcprivacy` |
| 崩溃/白屏 | TestFlight 先内测 |

---

## 5. 截图规格（按机型）

### 5.1 App Store

| 设备 | 尺寸（像素） | 必需 |
|---|---|---|
| iPhone 6.9"（含 Duo 内屏） | 1320×2868 或 1290×2796 | ✅ 必传 |
| iPhone 6.5" | 1242×2688 或 1284×2778 | ✅ |
| iPad 13"（如支持） | 2064×2752 | 视情况 |
| **iPhone Duo 外屏** | 按苹果当年要求（2027-04 起强制） | ⏳ 关注公告 |

### 5.2 Google Play

| 类型 | 规格 |
|---|---|
| 手机截图 | 最少 2 张，16:9 或 9:16，1080×1920 起 |
| 7"/10" 平板（如支持） | 需单独提供 |
| 特色图片 | 1024×500 |
| 图标 | 512×512 |

> 截图务必用**真实运行界面**，别用设计稿冒充（部分审核会核对）。

---

## 6. 鸿蒙（HarmonyOS NEXT）现状

- **纯血鸿蒙不兼容 APK**：HarmonyOS NEXT 移除了 AOSP，RN 打出的 APK **无法直接运行**。
- 两条路径：
  1. **react-native-harmony**（华为维护的 RN 移植版）：需把依赖整体迁到 harmony 分支，版本通常滞后上游，改造量大。
  2. **ArkTS 原生重构**：彻底但要重写，成本最高。
- **建议**：作为**战略级单独立项**，排在 Android / iOS 稳定之后。当前不阻塞双商店上架。

---

## 7. 版本号与发布节奏

| 项 | 规则 |
|---|---|
| Android versionCode | 每次上传**必须递增**（当前由 `appVersionCode` 从 versionName 计算） |
| Android versionName | 如 `0.7.0` |
| iOS CFBundleShortVersionString | 与 Android 对齐，如 `0.7.0` |
| iOS CFBundleVersion | 每次上传递增 |
| 发布节奏 | 建议先内部/封闭测试 → 20% 灰度 → 全量 |

---

## 8. 一页速查：从代码到上架的最短路径

```
[代码层，已完成]  tsc 通过 / 响应式骨架 / 概念版 UI / CI workflow
        │
        ├─ Android ────────────────────────────────────────┐
        │   1. 改 applicationId（建议）+ Bundle 一致        │
        │   2. keytool 生成 keystore，配 keystore.properties│
        │   3. 升 targetSdk 36 + AGP/Gradle（§2.3）         │
        │   4. ./gradlew bundleRelease → AAB               │
        │   5. Play Console：数据安全表单 + 截图 + 测试轨道 │
        │   6. 12 人×14 天封闭测试（个人新号）→ 正式发布     │
        │                                                   │
        └─ iOS ────────────────────────────────────────────┘
            1. 改 Bundle ID + 选 Team
            2. pod install，Xcode 26+ Archive
            3. 补 PrivacyInfo.xcprivacy + 隐私标签 + 年龄分级
            4. App Store Connect 上传 → TestFlight 自测
            5. 填 iPhone Duo 内外屏截图（2027-04 起强制）
            6. 提交审核（备注说明插件化、不内置内容）
```

---

## 9. 责任边界声明

本手册提供的步骤基于 2026-11 的官方公开政策与项目实际代码状态整理。以下事项**无法在当前环境验证**，需你在本地/CI 亲自完成并复核：

- 真实编译产物（APK/AAB/IPA）是否可安装运行；
- 升 targetSdk 36 / iOS 26 SDK 后的运行时表现；
- 16KB 内存页、折叠屏 / iPhone Duo 真机姿态表现；
- 各商店审核的主观判断。

**代码层能做到「可编译、可提审」的准备已尽量完成，但「编译通过 + 审核通过」必须由你在真实环境中执行。** 这不是推脱，而是没有设备与账号时的客观限制。

---

## 附：常用命令速查

```bash
# 类型检查
npx tsc --noEmit

# 代码规范
npx eslint src --ext .ts,.tsx

# Android 打包
cd android && ./gradlew bundleRelease

# iOS 依赖 & 打开工程
cd ios && pod install && open MusicFree.xcworkspace

# 生成 Android 签名
keytool -genkeypair -v -storetype PKCS12 -keystore freetune-release.keystore \
  -alias freetune -keyalg RSA -keysize 2048 -validity 10000
```
