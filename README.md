# FreeTune Player

> 社区独立维护版 · 基于 [maotoumao/MusicFree](https://github.com/maotoumao/MusicFree)（AGPL-3.0）
>
> ⚠️ **非官方项目**：本项目与原作者「猫头猫」无关联，不代表上游官方立场。

一个插件化、定制化、无广告的免费音乐播放器。**本项目是 MusicFree 的社区独立维护分支**，目标是延续上游停更后的维护，并聚焦新系统 / 新形态设备的适配与功能增强。

## 与上游的关系

- **来源**：基于 `maotoumao/MusicFree` v0.6.2 源码二次开发，许可证 **AGPL-3.0**。
- **版权**：原代码版权归原作者所有，本项目保留其版权声明与出处，详见 [`readme.upstream.md`](./readme.upstream.md)。
- **修改**：本项目在上游基础上做响应式布局重构、新系统适配与功能增强，改动以 git 提交记录形式标注。
- **非官方**：本项目不是上游的官方延续，也未获得原作者背书。

## 合规与免责（重要）

1. 本项目遵循 **AGPL-3.0**，衍生代码须以同许可证开源，禁止闭源或改授权限制。
2. **不内置任何音乐源插件**：App 仅提供插件协议与框架，音源由用户自行导入，本项目不提供、不分发任何破解/付费绕过类插件。
3. 请**合法合规使用**，不得用于商业用途（沿用上游约定），由此产生的版权数据请自行及时删除。
4. 本项目**不提供破解、VIP 绕过、付费内容解锁**等功能；任何以「破解版/收费版」名义分发本项目或上游软件的行为均与本项目的立场相悖。

## 项目目标（路线图）

详见 [`DEVELOPMENT_PLAN.md`](./DEVELOPMENT_PLAN.md)，摘要：

- **响应式骨架重构**：适配折叠屏（含 iPhone Duo）、阔直板宽屏、小屏外屏；
- **新系统适配**：iOS 27.1（铰链 / Reserved Region / 分屏）、Android targetSdk 34+；
- **功能增强**：评论区 UI、歌单导入入口等（基于上游已有的插件协议能力）；
- **界面简洁化**：与响应式重构合并进行。

> 说明：评论区、歌单导入、"我喜欢"等功能上游已完整实现，本项目予以保留并做响应式适配，不做重复开发。

## 开发进度与文档

- [`DEVELOPMENT_PLAN.md`](./DEVELOPMENT_PLAN.md)：完整开发计划与路线图
- [`RELEASE_CHECKLIST.md`](./RELEASE_CHECKLIST.md)：上架清单（已完成项 / 上架前必做项，含双商店差异）
- [`RELEASE_GUIDE_CN.md`](./RELEASE_GUIDE_CN.md)：**中文上架操作手册**（账号、签名、构建、提审、截图规格、拒审对策）
- [`PRIVACY_POLICY.md`](./PRIVACY_POLICY.md)：**隐私政策**（中英双语，可直接发布为商店所需 URL）
- [`docs/STORE_COMPLIANCE.md`](./docs/STORE_COMPLIANCE.md)：**商店合规手册**（数据安全表单、隐私营养标签、敏感权限政策）
- [`docs/NATIVE_HINGE_MODULE.md`](./docs/NATIVE_HINGE_MODULE.md)：iPhone Duo 铰链原生模块集成指南
- [`docs/HEALTH_CHECK_2026-12-02.md`](./docs/HEALTH_CHECK_2026-12-02.md)：**全项目体检报告**（代码质量、功能完整性、测试覆盖与边界说明）
- [`docs/UI_PROGRESS.md`](./docs/UI_PROGRESS.md)：UI 改造进度与跨设备适配状态
- [`native-references/`](./native-references/)：原生能力参考实现（不参与构建，需手动集成）
- [`changelog.md`](./changelog.md)：版本变更记录

> 本项目为社区业余维护，更新频率不保证，请谨慎使用。

## 插件

本项目沿用上游的插件机制：播放器本身**不集成任何音源**，搜索、播放、歌单导入、歌词、评论等能力均来自用户自行安装的插件。插件开发与格式说明参见 [`readme.upstream.md`](./readme.upstream.md) 与上游文档站 <https://musicfree.catcat.work>。

## 许可

[AGPL-3.0](./LICENSE) © 原作者 猫头猫（上游） · 社区维护分支改动
