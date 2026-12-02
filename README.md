# FreeTune Player

> 一款基于 [maotoumao/MusicFree](https://github.com/maotoumao/MusicFree) 开源源码进行**二次创作**的免费音乐播放器（AGPL-3.0）
>
> 独立的设计语言与功能路线 · 暖阳主题 · 音乐时光机 · 每日榜单 · 应用内更新

FreeTune 不是上游的简单维护移植，而是一份**重新设计、深度定制的衍生作品**：以原作者的插件化播放器内核为基础，重写了整套视觉语言（暖阳主题），并新增音乐时光机、每日榜单、应用内更新、响应式多端适配等大量原创功能。

## ✨ 亮点特色

- **暖阳设计语言**：奶油白底 + 杏橙主色 + 暖棕文字，昼夜双形态；从主题色、字体到动效统一打磨，而非套用上游皮肤。
- **音乐时光机**：统计累计收听时长、播放次数与听过的歌，并从听歌记录提炼口味关键词与风格画像。
- **每日榜单 · 时尚外显**：飙升榜 / 新歌榜 / 热歌榜以「一路狂飙 / 今日尝鲜 / 大家都在听」重新包装，每日上新、封面在前、支持喜欢与更多操作；列表与「全部榜单」智能去重。
- **应用内直接更新**：发现新版本可一键下载并安装，自动按设备架构选包、带进度与权限引导，无需跳转浏览器。
- **每日惊喜**：随时间切换的黄昏天空 Banner + 推荐歌曲，首页与详情页内容严格一致。
- **响应式多端适配**：折叠屏（含 iPhone Duo 半折）、平板、分屏、横竖屏自动重排，rpx 尺寸实时重算。
- **霞鹜文楷字体**：全项目统一使用开源字体（SIL OFL 1.1），Android / iOS 双端内置。
- **插件化音源**：沿用上游插件协议，播放 / 搜索 / 歌单 / 歌词 / 评论能力由用户自行安装的插件提供，本体不内置任何音源。

## 与原作的关系

- **来源**：基于 `maotoumao/MusicFree` v0.6.2 源码二次创作，许可证 **AGPL-3.0**。
- **版权**：原代码版权归原作者所有，本项目按协议保留其署名与出处，详见 [`readme.upstream.md`](./readme.upstream.md)。
- **性质**：本项目是独立衍生作品，拥有自己的设计、功能与版本线（1.0.x），不是上游官方版本，也未获得官方背书。
- **改动**：视觉、交互与新增功能以 git 提交记录形式标注，便于追溯。

## 合规与免责（重要）

1. 本项目遵循 **AGPL-3.0**，衍生代码须以同许可证开源，禁止闭源或改授权限制。
2. **不内置任何音乐源插件**：App 仅提供插件协议与框架，音源由用户自行导入，本项目不提供、不分发任何破解 / 付费绕过类插件。
3. 请**合法合规使用**，由此产生的版权数据请自行及时删除。
4. 本项目**不提供破解、VIP 绕过、付费内容解锁**等功能；任何以「破解版 / 收费版」名义分发的行为均与本项目立场相悖。

## 下载与安装

新版本发布在 [GitHub Releases](https://github.com/oynana8023/FreeTune-Player/releases)：

- **arm64-v8a**：骁龙 / 天玑等主流 64 位安卓机型（推荐）
- **universal**：全架构通用，兼容旧设备

安装时如提示「未知来源」，请允许本应用安装。App 内「我的 → 菜单 → 检查更新」可直接下载安装新版本。

## 插件

播放器本体**不集成任何音源**，搜索、播放、歌单导入、歌词、评论等能力均来自用户自行安装的插件。插件开发与格式说明参见 [`readme.upstream.md`](./readme.upstream.md) 与上游文档站 <https://musicfree.catcat.work>。

## 开发文档

- [`DEVELOPMENT_PLAN.md`](./DEVELOPMENT_PLAN.md)：开发计划与路线图
- [`RELEASE_CHECKLIST.md`](./RELEASE_CHECKLIST.md)：上架清单（含双商店差异）
- [`RELEASE_GUIDE_CN.md`](./RELEASE_GUIDE_CN.md)：中文上架操作手册
- [`PRIVACY_POLICY.md`](./PRIVACY_POLICY.md)：隐私政策（中英双语）
- [`docs/STORE_COMPLIANCE.md`](./docs/STORE_COMPLIANCE.md)：商店合规手册
- [`docs/NATIVE_HINGE_MODULE.md`](./docs/NATIVE_HINGE_MODULE.md)：iPhone Duo 铰链原生模块集成指南
- [`docs/HEALTH_CHECK_2026-12-02.md`](./docs/HEALTH_CHECK_2026-12-02.md)：全项目体检报告
- [`docs/UI_PROGRESS.md`](./docs/UI_PROGRESS.md)：UI 改造进度与跨设备适配状态
- [`native-references/`](./native-references/)：原生能力参考实现（不参与构建）
- [`changelog.md`](./changelog.md)：版本变更记录

## 许可

[AGPL-3.0](./LICENSE) © 原作者 猫头猫（上游源码） · FreeTune 二次创作改动
