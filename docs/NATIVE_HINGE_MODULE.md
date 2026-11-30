# iPhone Duo 铰链（Hinge）原生模块集成指南

## 一、这是什么

FreeTune 的播放页支持三种折叠形态布局：

| 形态 | 触发条件 | 布局 |
|---|---|---|
| `compact` | 普通手机、折叠**外屏** | 单栏，封面在上、控制在下 |
| `dualPane` | 折叠**内屏**展开、平板、分屏、阔直板 | 双栏，左封面+控制 / 右歌词 |
| `tabletop` | **半折/帐篷姿态** | 退回单栏（可用高度被压缩） |

前两种只依赖**屏幕尺寸**，不需要任何原生代码，开箱可用。
第三种 `tabletop` 需要读取**铰链角度**——这必须走 iOS 原生 API。

本目录的 `native-references/ios/` 就是这部分原生桥接的**参考实现**。

## 二、为什么这些文件不在构建里

`native-references/` 目录**不参与** TypeScript 编译、Metro 打包和 Xcode 构建。原因有三：

1. **零风险**：JS 侧 `useHinge()` 在原生模块缺失时恒返回 `null`，`useFoldableLayout()` 自动退化为纯尺寸判断。也就是说，不集成 = 功能少一个 `tabletop` 形态，其余一切正常，绝不会崩。
2. **环境限制**：本仓库的维护环境没有 Xcode，无法编译验证 Swift 代码。把未验证的代码塞进构建链是不负责任的。
3. **需要你的签名环境**：原生模块必须在你的开发者环境下编译、真机调试。

## 三、前置条件

| 项 | 要求 |
|---|---|
| Xcode | **27.1 或更高**（铰链 API 与 iPhone Duo 模拟器均在 27.1 引入） |
| 部署目标 | iOS 15.1 即可（`if #available(iOS 27.0, *)` 已做版本保护） |
| 真机/模拟器 | iPhone Duo 真机，或 Xcode 27.1 的 Device Hub |
| 项目 | React Native 0.76（当前）传统 bridge 模块，New Architecture 由 interop 层兼容 |

## 四、集成步骤

### 1. 拷贝文件

把以下两个文件复制到 `ios/MusicFree/` 目录（与 `AppDelegate.mm` 同级）：

```
native-references/ios/FTDuoModule.swift  →  ios/MusicFree/FTDuoModule.swift
native-references/ios/FTDuoModule.m      →  ios/MusicFree/FTDuoModule.m
```

### 2. 加入 Xcode Target

1. 用 Xcode 打开 `ios/MusicFree.xcworkspace`（**注意是 workspace，不是 xcodeproj**）
2. 在左侧 Project navigator 里右键 `MusicFree` 分组 → **Add Files to "MusicFree"...**
3. 选中 `FTDuoModule.swift` 和 `FTDuoModule.m`
4. ⚠️ 关键：Targets 里**勾选 `MusicFree`**，不要只勾 "Add to targets" 之外的选项
5. 若提示是否创建 Bridging Header，选 **Create Bridging Header**

### 3. 处理 Swift 与 React 的桥接

如果编译时报 `No such module 'React'`，说明 Swift 无法直接 import React。两种解法（任选其一）：

**解法 A（推荐）**：在 Bridging Header（`MusicFree-Bridging-Header.h`）中加入：

```objc
#import <React/RCTBridgeModule.h>
#import <React/RCTEventEmitter.h>
#import <React/RCTUtils.h>
```

然后删掉 `FTDuoModule.swift` 顶部的 `import React`。

**解法 B**：在 `Podfile` 中确保使用 modular headers：

```ruby
use_frameworks! :linkage => :static
```

然后 `cd ios && pod install`。

### 4. 重新构建

```bash
cd ios && pod install
cd .. && npx expo run:ios --device
```

## 五、验证是否生效

### 快速验证（推荐先做）

在任意页面临时跑一次：

```ts
import { isHingeSupported, useHinge } from "@/native/duoHinge";

console.log("hinge supported:", isHingeSupported()); // 集成成功应为 true
```

### 完整验证

1. 进入播放页
2. 把设备折成约 90°（帐篷/半折姿态）
3. 预期：布局从双栏切换为**单栏**（`tabletop`）
4. 完全展开：恢复双栏
5. 合上：外屏单栏

若第 3 步无变化，检查：

- `isHingeSupported()` 是否返回 `true`
- Xcode 控制台是否有 `FTDuoModule` 相关报错
- `UIHingeInteraction` 的闭包是否被触发（在 `attachHingeInteraction` 里打断点）

## 六、API 参考（来自 Apple 官方技术讲座）

### SwiftUI

```swift
.onHingeChange { previousContext, currentContext in
    if let hinge = currentContext.hinge,
       hinge.status == .partiallyOpen {
        let degrees = hinge.angle.degrees   // Angle 类型
    } else {
        // context.hinge == nil 表示设备无铰链
    }
}
```

### UIKit

```swift
let interaction = UIHingeInteraction { context, update in
    guard let hinge = update.hinge else { return }  // nil = 无铰链
    hinge.status   // .closed / .partiallyOpen / .fullyOpen / .unknown
    let degrees = Double(hinge.angle) * 180.0 / .pi  // 弧度 → 角度
}
view.addInteraction(interaction)
```

### 其他相关新 API（本模块未使用，供后续扩展）

| API | 用途 |
|---|---|
| `ReservedRegion`（SwiftUI）/ `UIViewReservedRegion`（UIKit） | 让自定义 UI 尽量占满屏幕又不与系统 UI 冲突（iOS 27.1 起） |
| `sceneAccessory` + `CameraCaptureAccessory` | 在内屏显示主 UI 的同时，于外屏呈现补充内容 |
| `UIWindowSceneActivationAction` | 请求新窗口；无法创建时自动隐藏（外屏不能新建窗口） |

## 七、已知限制

1. **API 签名以 Xcode 为准**：本参考实现基于 Apple 技术讲座中的代码片段编写。`UIHingeInteraction` 的确切初始化签名、`update` 参数类型请以 Xcode 27.1 头文件为准，可能需要微调。
2. **角度语义**：0° = 完全合拢，180° = 完全展开。`tabletop` 判定阈值取 160°，可按真机手感调整 `useFoldableLayout()` 中的常量。
3. **仅 iPhone Duo 有铰链**：其他 iPhone / iPad 上 `update.hinge` 恒为 `nil`，模块返回 `null`，布局走尺寸类分支。
4. **不要引用 `UIScreen.main`**：Apple 明确说明在双屏设备上语义不明确且将被废弃。参考实现已改为从 `UIWindowScene` 动态取窗口。

## 八、不集成会怎样

完全没影响。这是刻意设计：

- `isHingeSupported()` → `false`
- `useHinge()` → 恒 `null`
- `useFoldableLayout()` → 等价于 `useDualPane()`，只按尺寸判断

即：`compact` / `dualPane` 两种布局照常工作，仅缺少 `tabletop` 这一种形态。

## 九、回退方法

若集成后出现异常，直接：

1. 在 Xcode 中移除这两个文件的 Target 勾选（或从项目删除）
2. `cd ios && pod install && cd .. && npx expo run:ios`

JS 侧无需任何改动，会自动回到降级路径。
