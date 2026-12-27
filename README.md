# 🚀 2048核基地超级助手（hjd2048）｜自动签到·自动评论·去广告·磁力提取

轻量、明文开源的 **2048核基地（`hjd2048.com` / `2048.cc` / 人人为我论坛）** 浏览器油猴脚本。显式适配主流官方域名并自动兼容各类随机镜像站（含根目录镜像与 `/2048/` 子目录镜像）。

> **快捷导航**：[🏠 2048 永久回家导航（防失联）](https://2048hao.com/go/2048?utm_source=github&utm_medium=userscript_readme&utm_campaign=helper_v1) · [📖 威望/米粒免费获取攻略](https://2048hao.com/articles/2048-free-mili-prestige-guide?utm_source=github&utm_medium=userscript_readme&utm_campaign=helper_v1) · [🛡 新手账号与避坑指南](https://2048hao.com/articles/2048-mili-account-newbie-buying-guide?utm_source=github&utm_medium=userscript_readme&utm_campaign=helper_v1)

---

## ✨ 核心功能

1. **⚡ 自动签到助手（未签提醒 + 自动选心情唤起滑块）**
   - 动态兼容所有镜像站路径，精准检测当日签到状态，未签时顶栏亮起「⚡ 一键去签到」提醒；
   - 点击去签到后自动勾选心情并直接弹出官方腾讯滑块窗口，**只需手动滑动一下即可完成签到**，不绕过验证码、安全合规。
2. **🧹 强力清爽去广告（无损可逆）**
   - 精准屏蔽首页、列表页、帖子页的胶囊横幅广告、推广导航格与纯广告行，保留所有真实版块与「每日签到」等功能入口，支持在面板一键切换。
3. **🧲 特征全码 / rmdown 一键复制磁力链**
   - 自动识别帖子中的 40 位 `【特征全码】`、正文磁力链与 `rmdown.com/link.php?hash=...`（自动还原末尾 40 位 InfoHash），并提取网盘链接及提取码，主楼顶部一键复制或唤起下载器。
4. **🛡 付费帖 / 付费附件余额核对 & 防误扣确认**
   - 拦截付费附件直接下载（论坛原生无二次弹窗即扣费），弹出余额核对确认框，兼容正文出售墙、新式 `.attach-card` 与旧式附件卡片；并在搜索页展示普通会员威望升侠客进度。
5. **📊 实时资产面板 & 侠客升级进度**
   - 顶栏零请求直读金币、威望与当前等级，直观展示距下一等级（如 100 威望侠客无间隔搜索）的剩余进度，支持按需刷新米粒余额。
6. **💬 自动评论助手（开发中）**
   - 面板与帖子快速回复区预留入口，当前为功能预告并附带「聚友客栈」一键直达，方便满足每日签到回帖要求。
7. **🏠 永久防失联导航 & ⬆ 自动新版本提醒**
   - 顶栏胶囊与油猴菜单常驻防失联入口，域名变更时随时找回最新地址；
   - 每天最多静默比对一次线上 `@version`（仅读版本号，不执行远程代码），发现新版本时自动提示并一键打开 Sleazy Fork / GitHub 更新页。

---

## 📦 安装方式

### 方式一：GitHub 直链一键安装（推荐）

先安装 [Tampermonkey](https://www.tampermonkey.net/) 或 [Violentmonkey](https://violentmonkey.github.io/) 浏览器扩展，点击下方链接即可安装：

- **[点击安装 `2048-forum-helper.user.js`](https://raw.githubusercontent.com/Loopws/2048-forum-helper/main/2048-forum-helper.user.js)**

### 方式二：脚本平台安装

- **Sleazy Fork**：[🚀 2048核基地超级助手（Sleazy Fork 主站安装）](https://sleazyfork.org/zh-CN/scripts/613211)
- **OpenUserJS**：[2048核基地超级助手（OpenUserJS 安装）](https://openuserjs.org/scripts/2048vip/%F0%9F%9A%80_2048%E6%A0%B8%E5%9F%BA%E5%9C%B0%E8%B6%85%E7%BA%A7%E5%8A%A9%E6%89%8B%EF%BC%88hjd2048%EF%BC%89%EF%BD%9C%E8%87%AA%E5%8A%A8%E7%AD%BE%E5%88%B0%C2%B7%E8%87%AA%E5%8A%A8%E8%AF%84%E8%AE%BA%C2%B7%E6%B8%85%E7%88%BD%E5%8E%BB%E5%B9%BF%E5%91%8A%C2%B7%E7%A3%81%E5%8A%9B%E6%8F%90%E5%8F%96%C2%B7%E9%98%B2%E8%AF%AF%E6%89%A3)

---

## 🔒 隐私与安全说明

- **100% 明文源码**：无压缩、无混淆、无远程热加载；
- **零账号风险**：不读取密码、不上传 Cookie、不自动发帖回帖、不绕过滑块验证；
- **精准指纹门控**：仅在真实 2048 核基地（人人为我论坛）页面激活，绝不影响其他网站。

## 📄 开源协议

[MIT License](LICENSE)
