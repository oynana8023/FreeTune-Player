# FreeTune Player

> 基于 [maotoumao/MusicFree](https://github.com/maotoumao/MusicFree) 源码的二次创作版本（AGPL-3.0）

FreeTune 是基于原作者源码进行二次创作的音乐播放器。相比原版，我们重新设计并优化了整体界面 UI，拓展了榜单等功能板块，并统一美化了字体与视觉呈现——仅此而已，不喧宾夺主。

## 与原作的关系

- **来源**：基于 `maotoumao/MusicFree` v0.6.2 源码二创，许可证 **AGPL-3.0**。
- **版权**：原代码版权归原作者所有，本项目按协议保留其署名与出处，详见[上游仓库](https://github.com/maotoumao/MusicFree)。
- **性质**：本项目是独立衍生作品，不是上游官方版本，也未获得官方背书。
- **改动**：具体优化与功能变更以 git 提交记录和 [`changelog.md`](./changelog.md) 为准。

## 合规与免责

1. 本项目遵循 **AGPL-3.0**，衍生代码须以同许可证开源，禁止闭源或改授权限制。
2. **不内置任何音乐源插件**：App 仅提供插件协议与框架，音源由用户自行导入，本项目不提供、不分发任何破解 / 付费绕过类插件。
3. 请**合法合规使用**，由此产生的版权数据请自行及时删除。
4. 本项目**不提供破解、VIP 绕过、付费内容解锁**等功能；任何以「破解版 / 收费版」名义分发的行为均与本项目立场相悖。

## 下载与安装

新版本发布在 [GitHub Releases](https://github.com/oynana8023/FreeTune-Player/releases)：

- **arm64-v8a**：主流 64 位安卓机型（推荐）
- **universal**：全架构通用

App 内「我的 → 菜单 → 检查更新」可直接下载安装新版本。

## 插件

播放器本体**不集成任何音源**，播放 / 搜索 / 歌单 / 歌词 / 评论等能力来自用户自行安装的插件。插件格式说明参见[上游项目文档](https://github.com/maotoumao/MusicFree)。

## 开发文档

- [`changelog.md`](./changelog.md)：版本变更记录
- [`DEVELOPMENT_PLAN.md`](./DEVELOPMENT_PLAN.md)：开发计划
- [`docs/HEALTH_CHECK_2026-12-02.md`](./docs/HEALTH_CHECK_2026-12-02.md)：全项目体检报告
- [`RELEASE_GUIDE_CN.md`](./RELEASE_GUIDE_CN.md)：中文上架手册
- [`PRIVACY_POLICY.md`](./PRIVACY_POLICY.md)：隐私政策（中英双语）
- [`docs/STORE_COMPLIANCE.md`](./docs/STORE_COMPLIANCE.md)：商店合规手册
- [`native-references/`](./native-references/)：原生能力参考实现（不参与构建）

## 许可

[AGPL-3.0](./LICENSE) © 原作者 猫头猫（上游源码） · FreeTune 二创改动
