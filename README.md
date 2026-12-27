# 2048 核基地效率与资产助手（Tampermonkey / Violentmonkey 油猴脚本）

轻量、明文开源的 **2048 核基地（人人为我论坛 / hjd2048）** 浏览器增强脚本。专注解决日常逛论坛的五个高频痛点，兼容所有 `/2048/` 镜像域名。

> **快捷导航**：[2048 永久回家导航（防失联）](https://2048hao.com/go/2048?utm_source=github&utm_medium=userscript_readme&utm_campaign=helper_v1) · [威望/米粒免费获取攻略](https://2048hao.com/articles/2048-free-mili-prestige-guide?utm_source=github&utm_medium=userscript_readme&utm_campaign=helper_v1) · [新手账号与避坑指南](https://2048hao.com/articles/2048-mili-account-newbie-buying-guide?utm_source=github&utm_medium=userscript_readme&utm_campaign=helper_v1)

---

## 核心功能

1. **顶栏实时资产 & 侠客升级进度看板**
   - 直接读取页面内嵌状态（零额外请求），实时显示金币、威望、距离下一等级（如 `100 威望 · 侠客` 无限制搜索）还差多少威望；
   - 点击顶栏 `⚙ 助手` 面板可查看完整资产（支持按需刷新米粒余额）及全部功能开关。
2. **每日签到提醒 & 签到页心情预选**
   - 全站按当日缓存检测签到状态，未签时顶栏亮起「今日未签」提醒；
   - 进入签到页后自动默认勾选心情并高亮签到按钮，**把滑块验证完全交由用户手动完成**，安全合规。
3. **特征全码 / rmdown 一键复制磁力链**
   - 自动识别帖子正文中的 40 位 `【特征全码】`、已有磁力链与 `rmdown.com/link.php?hash=...`（自动截取末尾 40 位还原标准 InfoHash）；
   - 自动提取常见网盘链接与邻近提取码，主楼顶部生成清爽的一键复制/唤起下载器工具条。
4. **付费帖 / 付费附件余额核对 & 防手滑二次确认**
   - 论坛点击付费附件默认**无弹窗直接扣费**；开启防误扣后，脚本会拦截点击并弹出轻量确认框，清晰展示售价、当前余额及扣除后剩余；
   - 兼容正文出售墙、新式 `.attach-card` 与旧式附件模板；在搜索页也会为威望不足 100 的普通会员展示侠客升级进度。
5. **清爽去广告模式 & 永久回家防失联**
   - 精准隐藏列表页/帖子页的博彩胶囊横幅、推广网格与首页纯广告位，**绝不误伤每日签到与版块导航**，可随时一键无损切换；
   - 顶栏与油猴扩展菜单内置「永久回家导航」入口，域名变更时随时找回入口。

---

## 安装方式

### 方式一：GitHub 直链一键安装（推荐）

先安装浏览器扩展 [Tampermonkey](https://www.tampermonkey.net/) 或 [Violentmonkey](https://violentmonkey.github.io/)，然后点击下方链接即可弹出安装页：

- **[点击安装 `2048-forum-helper.user.js`](https://raw.githubusercontent.com/Loopws/2048-forum-helper/main/2048-forum-helper.user.js)**

### 方式二：脚本平台安装

- **Sleazy Fork**：搜索 `2048 核基地效率与资产助手`（待同步发布后补充直链）
- **OpenUserJS**：搜索 `2048-forum-helper`（待同步发布后补充直链）

---

## 隐私与安全说明

- **100% 明文源码**：无压缩、无混淆、无远程热加载脚本；
- **零账号风险**：不读取密码、不上传 Cookie、不自动发帖回帖、不尝试绕过任何验证码/滑块；
- **多镜像兼容**：通过 `*://*/2048/*` 配合 DOM 指纹识别，只在真实 2048 论坛页面激活，绝不影响其他网站。

## 开源协议

[MIT License](LICENSE)
