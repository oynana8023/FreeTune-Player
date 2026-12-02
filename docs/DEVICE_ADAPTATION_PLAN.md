# FreeTune 全形态设备适配方案（Android 15 + iPhone Duo / iOS 27）

> 本文逐条对照需求清单，标注**落地状态**，并给出各能力的实现位置、验证方法与尚需在开发者本地完成的步骤。
> 更新日期：2026-12-02 · 对应版本 v1.0.2（versionCode 1000002）

---

## 0. 能力边界声明

| 环境 | 能做什么 | 不能做什么 |
|---|---|---|
| 当前维护环境（Linux 沙箱） | Android 全量编译/签名/验证、JS/TS 全部改动、原生参考代码编写、配置与文档 | iOS 重编译（无 macOS/Xcode）、真机验证、上架提审 |
| 开发者本地（需你操作） | iOS 27.1 SDK 重编译、原生模块 Add to Target、双端真机回归、双端商店提审 | — |

> **硬截止提醒**：Apple 要求自 **2027 年 4 月**起，缺少 iPhone Duo 内屏/外屏截图的新 App 无法上架、存量 App 无法更新。请在 2027-Q1 前完成内屏双栏 + 外屏单栏两套截图素材（见 §5）。

---

## 1. 需求逐条对照表

### 1.1 iOS / iPhone Duo

| # | 需求 | 状态 | 落地位置 / 说明 |
|---|---|---|---|
| 1 | 升级 iOS 27.1 SDK 重编译 | ⚠️ 需本地 | 本环境无 Xcode。部署目标保持 **15.1**（向下兼容旧机），用 `if #available(iOS 27.0, *)` 保护新 API；Xcode 27.1 打开工程重编译即可 |
| 2 | 删除写死 `Dimensions.get`，全面改 `useWindowDimensions` | ✅ 已完成 | `src/hooks/useOrientation.ts` 全部基于 `useWindowDimensions`；`src/utils/rpx.ts` 改为「hook 驱动同步 + 订阅兜底」，尺寸真源唯一（见 §2.1） |
| 3 | Size Class 替代设备/方向判断（内屏展开=Regular+Regular） | ✅ 本次新增 | `useSizeClass()` 返回 `{horizontal, vertical}`，600dp 分界；内屏展开自然得到 Regular+Regular（见 §2.2） |
| 4a | 铰链 API（开合角度联动） | ✅ 已完成 | JS：`src/native/duoHinge/index.ts`；原生参考：`native-references/ios/FTDuoModule.swift/.m`；布局联动：`useFoldableLayout()`（见 §3.1） |
| 4b | Reserved Region API（避折痕/摄像头） | 📐 方案就绪 | iOS 27.1 原生能力，需在安全区基础上叠加；JS 无法直接使用，方案与集成代码见 §3.2 |
| 4c | Scene 多窗口（分屏） | 📐 方案就绪 | 通过 `UIWindowSceneActivationAction`；方案见 §3.3 |
| 4d | ArrangementView（半折主次重排） | ✅ 逻辑已实现 | `useFoldableLayout()` 的 `tabletop` 分支即半折主次重排；iOS 原生 ArrangementView 对接方案见 §3.4 |
| 5 | 内屏双栏：封面 + 歌词并排 | ✅ 已完成 | `src/pages/musicDetail/index.tsx`，`dualPane` 时右栏直接渲染 `<Lyric />`（见 §4） |
| 6 | 2027-04 内/外屏截图硬截止 | 📋 待办 | 截图清单见 §5 |

### 1.2 Android

| # | 需求 | 状态 | 落地位置 / 说明 |
|---|---|---|---|
| 7 | targetSdkVersion 30 → 34+ | ✅ 已完成（35） | `android/build.gradle` `targetSdkVersion = 35`（高于要求）。说明：Google Play 自 2026-08 要求新应用 target API 36，升 36 需 AGP/Gradle 升级 + 真机回归，列为提审前必做项 |
| 8a | 媒体前台服务 | ✅ 已完成 | `FOREGROUND_SERVICE` + `FOREGROUND_SERVICE_MEDIA_PLAYBACK`；react-native-track-player 自带 `foregroundServiceType="mediaPlayback"` |
| 8b | POST_NOTIFICATIONS | ✅ 已完成 | AndroidManifest 已声明；权限请求由 track-player/业务层处理 |
| 8c | 16KB 分页 | ✅ 本次新增 | `android/gradle.properties` 开启 `android.bundle.enableUncompressedNativeLibs=true`（AGP 8.5.1+ 按 16KB 对齐打包） |
| 8d | edge-to-edge | ✅ 本次新增 | `android/gradle.properties` `android.edgeToEdgeEnabled=true`；项目已用 SafeAreaProvider/SafeAreaView 处理 inset |
| 9a | onConfigurationChanged / 多窗口 / resizeableActivity | ✅ 本次补齐 | Manifest `configChanges` 含 `screenLayout\|screenSize\|smallestScreenSize`；本次显式新增 `android:resizeableActivity="true"` |
| 9b | 阔直板宽屏断点 | ✅ 已完成 | `resolveBreakpoint()` compact/medium/expanded；本次新增 `useIsWidePortrait()`（见 §2.3） |
| 9c | 小屏外屏（<360）专门布局 | ✅ 本次新增 | `useIsSmallOuterScreen()`（<360dp），供页面做紧凑布局（见 §2.4） |
| 10 | 方向/尺寸/平板/阔系列/背屏等场景优化 | 📐 分层方案 | 统一由尺寸类驱动，见 §2 / §6 |

---

## 2. 尺寸系统：唯一真源 `useWindowDimensions`

### 2.1 rpx 响应式改造（需求 2）

**问题**：`rpx()` 是全项目尺寸工具（纯函数，非 Hook），原实现把 `Dimensions.get()` 结果缓存成模块常量，折叠展开/分屏/旋转后不更新。

**方案**：尺寸真源统一为 `useWindowDimensions`，在根组件 `BootstrapComponent` 用 `useListenOrientationChange()` 每次尺寸变化时把真实值同步给 rpx 缓存；`rpx.ts` 内订阅作为首帧兜底。

```ts
// src/hooks/useOrientation.ts
export function useListenOrientationChange() {
    const dimensions = useWindowDimensions();
    useEffect(() => {
        setOrientationAtom(resolveOrientation(width, height));
        refreshWindowSize(dimensions); // ← 尺寸真源同步给 rpx
    }, [width, height, dimensions, setOrientationAtom]);
}
```

> 说明：`rpx.ts` 中保留的 `Dimensions.get("window")` 仅作为**模块加载首帧兜底**，不再是写死的陈旧值——每次窗口变化都会被 hook 推送的新值覆盖。之所以不直接删掉，是因为纯函数不能调用 Hook，这是 React 的规则约束。全项目业务代码里已无写死的 `Dimensions.get`（仅第三方库 `react-native-vdebug` 内部有一处，不改动以免破坏依赖）。

### 2.2 Size Class（需求 3）

```ts
export function useSizeClass(): SizeClasses {
    const { width, height } = useWindowDimensions();
    return {
        horizontal: width >= 600 ? "regular" : "compact",
        vertical:   height >= 600 ? "regular" : "compact",
    };
}
```

**映射关系**：

| 设备形态 | 宽度 | Size Class | 布局 |
|---|---|---|---|
| 普通手机竖屏 / 折叠外屏 | <600 | Compact+Regular | 单栏 |
| 小屏外屏 | <360 | Compact+Compact | 单栏紧凑 |
| 折叠内屏展开 / 阔直板 / 手机横屏 | 600~840 | Regular+* | 双栏 |
| 平板 / 大屏分屏 | ≥840 | Regular+Regular | 双栏宽布局 |

### 2.3 阔直板（需求 9b）

`useIsWidePortrait()`：宽度 ≥600 且宽高比 0.75~1.0（接近方形的竖持阔屏直板机，如 16:10 阔折叠），触发双栏与宽布局。

### 2.4 小屏外屏（需求 9c）

`useIsSmallOuterScreen()`：宽度 <360dp。页面可用它切换紧凑布局（缩小标题字号、隐藏次要装饰、进度条贴底）。当前提供判断能力，具体页面的紧凑样式可按需逐页接入。

---

## 3. iPhone Duo 新能力（需求 4）

> 以下 Swift 代码为**参考实现/骨架**，需在 Xcode 27.1 中按真机头文件校准 API 签名。原生模块不在 JS/Metro 构建链中，未集成时 JS 侧安静降级（见 `docs/NATIVE_HINGE_MODULE.md`）。

### 3.1 铰链 API（已实现）

JS `useHinge()` 订阅 `FTDuoHingeChange` 事件，拿到 `{status, angle}`；`useFoldableLayout()` 结合角度与尺寸类输出 `compact | dualPane | tabletop`。原生参考见 `native-references/ios/FTDuoModule.swift`。

### 3.2 Reserved Region API（避折痕/摄像头）

用途：让自定义 UI 尽量占满屏幕，同时避开折痕、摄像头、系统 UI 区域。iOS 27.1 提供 `UIViewReservedRegion` / SwiftUI `reservedRegion`。

集成思路（在原生层计算安全区后回传给 RN）：

```swift
// 伪代码：在宿主 view 上读取 reserved region insets，回传给 JS
if #available(iOS 27.1, *) {
    let region = view.reservedRegion
    let insets = [
        "top": region.insets.top, "bottom": region.insets.bottom,
        "left": region.insets.left, "right": region.insets.right
    ]
    // 通过事件把 insets 发给 JS，作为额外 padding 叠加到 SafeAreaView
}
```

JS 侧消费：把收到的 `reservedInsets` 作为内容 padding 叠加，避免关键控件落在折痕/摄像头下。

### 3.3 Scene 多窗口（分屏）

`UIWindowSceneActivationAction` 允许请求新窗口；外屏不能新建窗口时该 action 自动隐藏。RN 的 `useWindowDimensions` 会随新 scene 的尺寸变化自动更新，因此**双栏布局天然适配分屏**——无需额外 JS 代码，只需确保 Manifest/iOS 允许多场景。

Android 侧对应：`android:resizeableActivity="true"`（本次已显式声明）。

### 3.4 ArrangementView（半折主次重排）

需求语义：半折（帐篷）姿态下，主内容（封面/控制）与次内容（歌词）重新分配主次区域。

**逻辑已实现**：`useFoldableLayout()` 在 `partiallyOpen && angle < 160` 时返回 `tabletop`，播放页据此退回单栏并把歌词收起，等价于「主次重排」的产品效果。

若要在 iOS 27 使用原生 `ArrangementView` 做更精细的分区，可在原生层根据铰链状态调整 view hierarchy；JS 侧 `tabletop` 状态可直接作为触发信号。

---

## 4. 内屏双栏实现（需求 5）

`src/pages/musicDetail/index.tsx`：

```tsx
const dualPane = useFoldableLayout() === "dualPane";
...
<View style={[style.bodyWrapper, dualPane && style.bodyWrapperWide]}>
  <View style={globalStyle.flex1}>{/* 封面 + 控制 */}</View>
  {dualPane ? <View style={globalStyle.flex1}><Lyric /></View> : null}
</View>
```

- 单栏：封面在上、歌词预览在中、控制在下（手机/外屏）
- 双栏：左封面+控制、右实时歌词（内屏展开/平板/分屏）
- `bodyWrapperWide` 限制 `MAX_CONTENT_WIDTH`，避免超宽屏拉伸过度

---

## 5. 上架截图清单（需求 6 · 2027-04 硬截止）

需在 2027-Q1 前准备，存放于 `docs/store-assets/`：

| 设备 | 屏幕 | 截图内容 | 必选 |
|---|---|---|---|
| iPhone Duo | 内屏展开 | 播放页双栏（封面+歌词） | ✅ Apple 硬性要求 |
| iPhone Duo | 外屏 | 播放页单栏 | ✅ Apple 硬性要求 |
| iPhone Duo | 半折 | tabletop 单栏形态 | 建议 |
| Android 折叠 | 内屏/外屏 | 同上两套 | 建议 |
| 平板 / 阔直板 | 宽屏 | 双栏宽布局 | 建议 |
| 小屏外屏（<360） | 紧凑 | 单栏紧凑布局 | 建议 |

---

## 6. 场景优化总表（需求 10）

| 场景 | 判定方式 | 布局策略 |
|---|---|---|
| 手机方向切换 | `useOrientation()`（基于尺寸） | 竖屏单栏、横屏双栏 |
| 不同屏幕大小 | `useBreakpoint()` | 按 compact/medium/expanded 调整 |
| 不同系统版本 | `if #available` / `Build.VERSION` | 新 API 降级兜底 |
| 平板 | expanded 断点 | 双栏 + 内容宽度上限 |
| 阔系列手机 | `useIsWidePortrait()` | 宽屏双栏 |
| 折叠内/外屏 | `useFoldableLayout()` + 铰链 | 展开双栏、合拢单栏、半折 tabletop |
| 分屏/多窗口 | `useWindowDimensions` 实时 | 随窗口尺寸自动切换 |
| 背屏 | 无通用 API | 走厂商方案/外屏场景（<360 紧凑布局） |
| 桌面歌词悬浮窗 | 原生 `LyricView` | App 前台隐藏、桌面显示（独立链路） |

---

## 7. 提审前待办（需在开发者本地完成）

1. **iOS**：Xcode 27.1 打开 `ios/FreeTune.xcworkspace`，确认用 iOS 27.1 SDK 编译；按 `docs/NATIVE_HINGE_MODULE.md` 把 `FTDuoModule.swift/.m` Add to Target；真机验证铰链/双栏/tabletop。
2. **Android**：若面向 Google Play，评估 targetSdk 35 → 36（需 AGP 8.9+/Gradle 8.11+，真机回归）；真机验证 16KB 分页与 edge-to-edge。
3. **截图**：按 §5 补齐 iPhone Duo 内/外屏截图（2027-04 硬截止）。
4. **Google Play**：确认 target API 36 截止要求（2026-08 起），当前 35 可覆盖国内渠道与 GitHub 分发。

---

## 附：本次代码改动清单

- `android/gradle.properties`：+`android.edgeToEdgeEnabled=true`、+`android.bundle.enableUncompressedNativeLibs=true`
- `android/app/src/main/AndroidManifest.xml`：+`android:resizeableActivity="true"`
- `src/utils/rpx.ts`：+`refreshWindowSize()`，尺寸真源改由 hook 驱动
- `src/hooks/useOrientation.ts`：+`useSizeClass()`、`useIsSmallOuterScreen()`、`useIsWidePortrait()`；尺寸变化同步 rpx
- 本文档：`docs/DEVICE_ADAPTATION_PLAN.md`
