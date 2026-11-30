# FreeTune Player · 上架清单 (Release Checklist)

> 本清单区分 **【已完成】**（代码层已落地并经类型/语法检查）与
> **【上架前必做】**（需在有 Android SDK / Xcode 的环境，由维护者本地或 CI 执行）。
> 本项目基于 MusicFree (AGPL-3.0)，请始终遵守开源协议与合规红线。

---

## 一、合规红线（贯穿全程）

- [x] 保留 AGPL-3.0 LICENSE 与原作者版权声明
- [x] README 明确"非官方、基于上游、来源链接"
- [x] 上游 README 保留为 `readme.upstream.md`
- [x] 不内置任何音乐源插件 / 不提供破解与 VIP 绕过
- [ ] 发布前再次核对：商店描述、截图不得暗示"破解/VIP/免费听付费歌曲"

## 二、代码质量【已完成】

- [x] `npx tsc --noEmit` 全量类型检查通过（零错误）
- [x] 改动文件 ESLint 无 error
- [x] 响应式骨架：`rpx` 动态化 + `useOrientation` 断点系统（compact/medium/expanded）
- [x] 概念版 UI：玻璃拟态 token + 首页顶栏 + 音乐栏 + 列表响应式列数
- [x] 播放页双栏：`useDualPane` 驱动，折叠内屏/平板/分屏同时呈现封面+歌词
- [x] 歌词区响应式：`ITEM_HEIGHT`/字号改为按尺寸求值；宽屏限制行宽
- [x] 评论面板宽屏约束：限制内容宽度并居中
- [x] Android `targetSdkVersion` 30 → 35（2026-08 起 Play 新规要求 36，需真机升级验证）
- [x] 确认 track-player 已自带 `foregroundServiceType="mediaPlayback"` 与权限，升 targetSdk 无需手写服务声明
- [x] **移除调试日志残留**：清理 27 处 `console.log`（含 `playControl` 每次渲染打印、`portal` 组件刷屏），
      错误路径统一改用项目 `errorLog`，保留 `log.ts` 与 `useLogRerender` 开发工具
- [x] **播放控制区适配双栏**：`useDualPane` 驱动尺寸收缩 + 主播放按钮玻璃圆盘 + 进度条弹性宽度
- [x] **铰链能力抽象层**：`src/native/duoHinge`（`useHinge`/`useFoldableLayout`），
      无原生模块时零副作用降级；`tabletop`（半折）自动退回单栏
- [x] **原生参考实现**：`native-references/ios/FTDuoModule.swift` + `.m`，附
      `docs/NATIVE_HINGE_MODULE.md` 集成指南（不参与构建，零风险）
- [x] **Google Play 敏感权限改造**：移除 `MANAGE_EXTERNAL_STORAGE`，改为
      `READ_MEDIA_AUDIO`(13+) / `READ_EXTERNAL_STORAGE`(≤12)，并同步修改 `UtilsModule.kt` 权限判断与申请逻辑
- [x] **iOS 空权限说明清理**：删除值为空的 `NSLocationWhenInUseUsageDescription`（应用无定位代码）
- [x] **隐私合规文档**：`PRIVACY_POLICY.md`（中英双语）+ `docs/STORE_COMPLIANCE.md`（数据安全表单/隐私标签/敏感权限政策）

## 三、上架前必做 · Android

- [ ] **真机/模拟器构建**：`cd android && ./gradlew assembleRelease`（本环境无 SDK，未执行）
- [ ] 生成正式签名密钥 `keystore.properties`（**切勿提交到仓库**，已在 .gitignore）
- [ ] **升 targetSdk 到 36**（Play 自 2026-08-31 起强制）：需 compileSdk 36 + AGP 8.9.1+ + Gradle 8.11+，并真机回归 edge-to-edge；详见 RELEASE_GUIDE_CN.md §2.3
- [ ] 16KB 页面大小兼容（Android 15，2027-02-01 起强制）：升级支持 16KB 的 .so 并真机验证
- [ ] 折叠屏/阔直板真机测试：展开/折叠/分屏下 UI 不错乱（断点与双栏逻辑已在代码中）
- [ ] Google Play 开发者账号、隐私政策 URL、数据安全表单
- [ ] 上传 AAB、填充商店元数据（描述/截图/分类）、分阶段发布

## 四、上架前必做 · iOS / iPhone Duo

- [ ] **Xcode 27.1 构建归档**（本环境无 Xcode，未执行）
- [x] **铰链原生模块参考实现已备好**：`native-references/ios/FTDuoModule.swift` + `.m`，
      按 `docs/NATIVE_HINGE_MODULE.md` 手动加入 target 即可启用半折（tabletop）布局；
      **未加入 target 时自动降级，零构建风险**
- [ ] 集成铰链模块后，用 Xcode 27.1 Device Hub 验证开合/半折/帐篷姿态（JS 侧 `useHinge()` 应返回非空）
- [ ] iOS 部署目标现状 15.1；如需 Reserved Region / 多 Scene 分屏等能力，
      必须用 iOS 27.1 SDK 重编译并新增 `UIApplicationSceneManifest`——
      **需 Xcode 真机验证，未做以免盲改导致启动崩溃**
- [ ] 用 Xcode 27.1 Device Hub 测试开合/半折/帐篷/分屏姿态
- [ ] 2027 年 4 月起：必须上传 iPhone Duo 内屏/外屏专属截图，否则新 App 无法上架、存量无法更新
- [ ] App Store Connect：签名/描述文件、隐私政策、App 隐私营养标签
- [ ] 提交审核（注意：插件化 + 用户自备源，描述须强调"不内置内容"）

## 五、上架前必做 · 鸿蒙

- [ ] 决策：HarmonyOS NEXT（纯血鸿蒙）不兼容 APK。RN 应用需用 `react-native-harmony` 移植版
      或 ArkTS 重构。此项为战略级投入，建议 Android/iOS 稳定后单独立项。

## 六、商店素材

- [ ] 应用截图（各机型/各屏型）
- [ ] 应用描述、关键词（ASO）、更新日志
- [ ] 隐私政策页面（必备）
- [ ] 图标、启动图（沿用上游资源需确认授权）

---

## 验证记录

| 项目 | 命令 | 结果 | 时间 |
|---|---|---|---|
| TypeScript | `npx tsc --noEmit` | ✅ 通过 | 2026-11-30 |
| ESLint（改动文件） | `npx eslint <files>` | ✅ 无 error | 2026-11-30 |
| Android Release 构建 | `./gradlew assembleRelease` | ⏭ 环境无 SDK，未执行 | — |
| iOS Archive | Xcode | ⏭ 环境无 Xcode，未执行 | — |

> 说明：本仓库的代码层工作已尽可能完成并自检，但"可上架"的最后一步
> （编译产物 + 商店提交）必须在具备原生工具链的环境完成。此清单即交接依据。
