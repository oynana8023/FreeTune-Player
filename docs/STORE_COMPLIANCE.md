# 商店合规手册（Google Play / App Store）

本文档把「代码已做的合规改造」与「提审时必须填写的表单答案」对齐，避免因表单与行为不一致被拒。

> 相关文档：
> - 隐私政策正文：[`PRIVACY_POLICY.md`](../PRIVACY_POLICY.md)
> - 上架全流程：[`RELEASE_GUIDE_CN.md`](../RELEASE_GUIDE_CN.md)
> - 逐项清单：[`RELEASE_CHECKLIST.md`](../RELEASE_CHECKLIST.md)

---

## 一、本轮已完成的合规改造（代码层）

| 问题 | 改造前 | 改造后 | 理由 |
|---|---|---|---|
| 敏感存储权限 | 声明 `MANAGE_EXTERNAL_STORAGE`（所有文件访问） | 改为 `READ_MEDIA_AUDIO`(13+) / `READ_EXTERNAL_STORAGE`(≤12) | 音乐播放器**不在** Google Play 敏感权限豁免类别内，原方案会被拒审 |
| 权限判断逻辑 | `UtilsModule.kt` 仅检查 `isExternalStorageManager()` | 改为媒体权限优先，`isExternalStorageManager()` 作为升级用户兼容兜底 | 移除敏感权限后原逻辑会永久返回 false，导致本地音乐不可用 |
| 运行时申请方式 | 跳转「所有文件访问」系统设置页 | 走标准运行时权限弹窗 | 无该权限声明时跳转页无效 |
| iOS 空权限说明 | `NSLocationWhenInUseUsageDescription` 存在但值为空字符串 | 已删除 | 应用**无任何定位代码**，空说明会被审核质疑，且与隐私清单矛盾 |
| 写外部存储 | `WRITE_EXTERNAL_STORAGE` 无上限 | 加 `maxSdkVersion="28"` | Android 10+ 分区存储后无需该权限 |

---

## 二、Google Play「数据安全」表单逐项答案

路径：Play Console → 应用内容 → 数据安全。

### 2.1 数据收集与共享

| 问题 | 答案 | 依据 |
|---|---|---|
| 你的应用是否收集或共享任何必填用户数据类型？ | **否** | 无账号、无埋点、无分析/广告 SDK；`PrivacyInfo` 与代码一致 |
| 应用是否与第三方共享用户数据？ | **否** | 插件网络请求由用户导入的第三方插件直接发起，不属于本应用"共享"行为 |
| 传输中是否加密？ | **不适用**（不收集） | 若日后接入任何上报，须改为"是"并启用 TLS |

### 2.2 数据处理的临时性

| 问题 | 答案 |
|---|---|
| 是否承诺数据在传输后立即删除？ | 不适用 |
| 是否提供数据删除请求方式？ | 不适用（无服务器数据）。应用内可清缓存/清日志，卸载即删全部 |

### 2.3 独立安全审查

选择「否」（未获得任何独立安全认证）。

### 2.4 权限声明（Play Console → 应用内容 → 权限）

| 权限 | 是否需额外声明 | 说明文案建议 |
|---|---|---|
| `READ_MEDIA_AUDIO` / `READ_EXTERNAL_STORAGE` | 否（普通权限组） | "扫描并播放用户设备上的本地音频文件" |
| `POST_NOTIFICATIONS` | 否 | "显示播放控制通知" |
| `SYSTEM_ALERT_WINDOW` | 否（但敏感） | "可选功能：桌面歌词悬浮窗，需用户主动开启" |

> ⚠️ **若你决定加回 `MANAGE_EXTERNAL_STORAGE`**（例如要读 NAS 挂载、非媒体目录），必须：
> 1. 在 Play Console 填写「所有文件访问权限」声明表；
> 2. 说明属于哪一类豁免用途——但**音乐播放器不在官方豁免清单**（文件管理器、备份恢复、防病毒、文档管理、设备迁移、企业搜索等），大概率被拒；
> 3. 更稳妥的做法是用 productFlavors 拆分渠道，见本文第四节。

---

## 三、App Store「App 隐私」营养标签

路径：App Store Connect → App 隐私 → 数据收集。

| 类别 | 选择 | 说明 |
|---|---|---|
| 用于追踪你的数据 | **不收集** | 无 ATT，无 IDFA |
| 与你关联的数据 | **不收集** | — |
| 未与你关联的数据 | **不收集** | — |

由于全部选择"不收集"，最终营养标签显示为 **"未收集数据 / Data Not Collected"**。

### 3.1 `PrivacyInfo.xcprivacy` 现有条目依据

仓库中 `ios/MusicFree/PrivacyInfo.xcprivacy` 声明的必选理由 API：

| API 类别 | 理由代码 | 为什么需要 |
|---|---|---|
| `FileTimestamp` | `C617.1` | 读取缓存文件的时间戳以判断有效性（应用内使用，不外传） |
| `UserDefaults` | `CA92.1` | 仅访问本应用自己的 UserDefaults，存储用户设置 |
| `SystemBootTime` | `35F9.1` | 计时/性能测量需要（React Native 运行时依赖） |

`NSPrivacyTracking = false`、`NSPrivacyCollectedDataTypes` 为空数组——与"不收集数据"的结论一致。

> 若后续引入任何会采集数据的 SDK（崩溃、统计、推送等），必须同步：
> 1. 更新 `PrivacyInfo.xcprivacy` 的 `NSPrivacyCollectedDataTypes`；
> 2. 更新 App Store Connect 隐私标签；
> 3. 更新 Google Play 数据安全表单；
> 4. 更新 `PRIVACY_POLICY.md`。

---

## 四、双渠道分发方案（可选）

如果你既要上 Google Play，又需要 `MANAGE_EXTERNAL_STORAGE` 的完整目录访问能力（国内渠道/侧载），可用 productFlavors 拆分：

### 4.1 `android/app/build.gradle`

```gradle
android {
    flavorDimensions "distribution"

    productFlavors {
        googlePlay {
            dimension "distribution"
            // Google Play 版：不含敏感权限，用媒体权限模型
            manifestPlaceholders = [appLabelSuffix: ""]
        }
        domestic {
            dimension "distribution"
            // 国内/侧载版：保留所有文件访问
            manifestPlaceholders = [appLabelSuffix: ""]
        }
    }
}
```

### 4.2 目录结构

```
android/app/src/
├── main/AndroidManifest.xml          # 公共部分
├── googlePlay/AndroidManifest.xml    # Google Play 版专用（媒体权限）
└── domestic/AndroidManifest.xml      # 国内版专用（含 MANAGE_EXTERNAL_STORAGE）
```

`domestic/AndroidManifest.xml` 内容：

```xml
<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.MANAGE_EXTERNAL_STORAGE" />
</manifest>
```

### 4.3 注意

- Expo 用户需在 `app.json` 中配置 `expo-build-properties` 或自定义 config plugin，否则 `prebuild` 会覆盖手改的 gradle 内容。
- 拆分后两个渠道的 `applicationId` 若相同，无法同时安装，属正常现象。

---

## 五、明文流量（`usesCleartextTraffic`）

当前 `AndroidManifest.xml` 中：

```xml
android:usesCleartextTraffic="true"
```

**为什么需要**：大量第三方音乐源插件使用 HTTP（非 HTTPS）接口，关闭后这些源将无法工作。

**风险与建议**：

| 方案 | 影响 | 建议 |
|---|---|---|
| 保持 `true` | Google Play 会提示"应用使用明文流量"，但不直接拒审 | 可接受，需在数据安全表单中说明"由用户导入的第三方插件决定" |
| 改用 `networkSecurityConfig` 精细化控制 | 可仅对特定域名放行 HTTP，安全性最好 | **推荐**，但需逐个收集插件域名，维护成本高 |
| 关闭 | 大量插件失效 | 不推荐 |

精细化配置示例（`android/app/src/main/res/xml/network_security_config.xml`）：

```xml
<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <base-config cleartextTrafficPermitted="false" />
    <domain-config cleartextTrafficPermitted="true">
        <!-- 按需逐个放行使用 HTTP 的插件域名 -->
        <domain includeSubdomains="true">example-music-source.com</domain>
    </domain-config>
</network-security-config>
```

---

## 六、提审前合规自检

- [ ] 隐私政策已发布为**可公开访问的 URL**（见 `RELEASE_GUIDE_CN.md` §2.2 的托管方式）
- [ ] Play Console 数据安全表单四项均填"不收集"
- [ ] App Store Connect 隐私标签显示"未收集数据"
- [ ] Manifest 中确认**无** `MANAGE_EXTERNAL_STORAGE`（除非走 flavor 方案且仅国内分发）
- [ ] `Info.plist` 中**无**空值的 `NS*UsageDescription`
- [ ] `PrivacyInfo.xcprivacy` 与当前依赖实际使用的 API 一致
- [ ] 应用内可访问隐私政策入口（建议：设置页 → 关于 → 隐私政策）
- [ ] 商店描述中**不出现**"免费听全网音乐""破解""VIP"等违规表述
- [ ] 商店描述与截图**不展示**具体第三方平台名称或 Logo
