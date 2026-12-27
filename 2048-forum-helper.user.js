// ==UserScript==
// @name         2048 核基地效率与资产助手
// @name:en      2048 Forum Helper (Assets, Magnet & Ad-Clean)
// @namespace    https://github.com/Loopws/2048-forum-helper
// @version      1.0.0
// @description  2048 核基地（人人为我论坛）轻量效率增强：顶栏实时资产与侠客升级进度、每日签到状态提醒与心情预选、特征全码/rmdown 一键复制磁力链、付费帖/附件余额核对与防误扣确认、清爽去广告、防失联回家导航。明文开源、支持多镜像域名。
// @description:en Lightweight helper for 2048 Forum: topbar credit & level progress, daily check-in reminder, one-click magnet copy from InfoHash/rmdown, paid attachment confirmation, clean ad-filter, and anti-lost portal.
// @author       Loopws
// @license      MIT
// @match        *://*/2048/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_setClipboard
// @grant        GM_addStyle
// @run-at       document-end
// @homepageURL  https://github.com/Loopws/2048-forum-helper
// @supportURL   https://github.com/Loopws/2048-forum-helper/issues
// ==/UserScript==

(function () {
  'use strict';

  const SCRIPT_VERSION = '1.0.0';
  const STORAGE_KEYS = {
    SETTINGS: 'hjd_helper_settings_v1',
    SIGNIN_CACHE: 'hjd_helper_signin_v1',
    RICE_CACHE: 'hjd_helper_rice_v1',
    LAST_HOST: 'hjd_helper_last_host_v1',
  };

  const DEFAULT_SETTINGS = {
    adClean: true,
    magnetBar: true,
    payGuard: true,
    signinRemind: true,
    topbarBadge: true,
  };

  // 官方实测等级阈值（综合积分 = 威望 * 1）
  const LEVEL_TIERS = [
    { name: '正式会员', min: 0 },
    { name: '侠客', min: 100 },
    { name: '骑士', min: 300 },
    { name: '圣骑士', min: 600 },
    { name: '精灵王', min: 1000 },
    { name: '风云使者', min: 5000 },
    { name: '光明使者', min: 10000 },
    { name: '天使', min: 50000 },
  ];

  // 外部帮助与导航链接（统一挂 UTM 便于统计）
  const BASE_SITE = 'https://2048hao.com';
  function buildHelpUrl(path, contentTag) {
    const url = new URL(path, BASE_SITE);
    url.searchParams.set('utm_source', 'userscript');
    url.searchParams.set('utm_medium', 'sleazyfork');
    url.searchParams.set('utm_campaign', 'helper_v1');
    if (contentTag) {
      url.searchParams.set('utm_content', contentTag);
    }
    return url.toString();
  }

  const LINKS = {
    homePortal: (tag) => buildHelpUrl('/go/2048', tag),
    freeGuide: (tag) => buildHelpUrl('/articles/2048-free-mili-prestige-guide', tag),
    buyGuide: (tag) => buildHelpUrl('/articles/2048-mili-account-newbie-buying-guide', tag),
    goldTopup: (tag) => buildHelpUrl('/products/68118d36a7111cd7b1877ebb', tag),
    xiakeAccount: (tag) => buildHelpUrl('/products/67b4a47e6b7ac36286a81c45', tag),
    shopHome: (tag) => buildHelpUrl('/', tag),
  };

  // ============================================================
  // 1. 站点指纹检测（兼容所有镜像域名，零误伤非 2048 站点）
  // ============================================================
  function is2048ForumPage() {
    if (!/^\/2048(\/|$)/i.test(location.pathname)) {
      return false;
    }
    const hasTitle = /人人为我论坛|2048/i.test(document.title || '');
    const hasTopbar = !!document.querySelector('.header_up_sign, #header, #user-wrap');
    const hasForumAnchor = !!document.querySelector(
      'a[href*="hack.php?H_name=qiandao"], a[href*="userpay.php"], a[href*="thread.php?fid="], a[href*="read.php?tid="]'
    );
    return (hasTitle && hasTopbar) || (hasTopbar && hasForumAnchor);
  }

  if (!is2048ForumPage()) {
    return;
  }

  // 记录最近可用镜像域
  try {
    GM_setValue(STORAGE_KEYS.LAST_HOST, location.origin + '/2048/');
  } catch (_) {}

  // ============================================================
  // 2. 基础工具与配置读写
  // ============================================================
  function loadSettings() {
    try {
      const raw = GM_getValue(STORAGE_KEYS.SETTINGS, null);
      if (raw && typeof raw === 'object') {
        return { ...DEFAULT_SETTINGS, ...raw };
      }
    } catch (_) {}
    return { ...DEFAULT_SETTINGS };
  }

  function saveSettings(next) {
    try {
      GM_setValue(STORAGE_KEYS.SETTINGS, next);
    } catch (_) {}
  }

  function getTodayKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseIntSafe(str, fallback = 0) {
    if (str == null) return fallback;
    const cleaned = String(str).replace(/,/g, '').trim();
    const n = parseInt(cleaned, 10);
    return Number.isFinite(n) ? n : fallback;
  }

  function copyText(text) {
    try {
      if (typeof GM_setClipboard === 'function') {
        GM_setClipboard(text, 'text');
        return Promise.resolve(true);
      }
    } catch (_) {}
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0;';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (_) {}
    ta.remove();
    return ok;
  }

  function showToast(msg, type = 'info') {
    let container = document.getElementById('hjd-helper-toast-wrap');
    if (!container) {
      container = document.createElement('div');
      container.id = 'hjd-helper-toast-wrap';
      document.body.appendChild(container);
    }
    const item = document.createElement('div');
    item.className = `hjd-helper-toast hjd-helper-toast-${type}`;
    item.textContent = msg;
    container.appendChild(item);
    setTimeout(() => {
      item.classList.add('hjd-helper-toast-hide');
      setTimeout(() => item.remove(), 260);
    }, 2400);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ============================================================
  // 3. 样式注入（独立命名空间，不污染原站样式）
  // ============================================================
  GM_addStyle(`
    /* 顶栏轻胶囊 */
    .hjd-helper-pill-group {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin-left: 8px;
      vertical-align: middle;
      font-size: 12px;
      line-height: 1.4;
      position: relative;
    }
    .hjd-helper-pill {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 1px 7px;
      border-radius: 999px;
      border: 1px solid #b9d7ee;
      background: #eef7fe;
      color: #15598a !important;
      font-size: 12px;
      text-decoration: none !important;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.15s ease, border-color 0.15s ease;
    }
    .hjd-helper-pill:hover {
      background: #dceefb;
      border-color: #7eb6e0;
    }
    .hjd-helper-pill-warn {
      background: #fff5e6;
      border-color: #f4b76a;
      color: #b55400 !important;
      font-weight: 600;
    }
    .hjd-helper-pill-warn:hover {
      background: #ffe8c7;
    }
    .hjd-helper-pill-ok {
      background: #ecf9f0;
      border-color: #9dd8b0;
      color: #19743b !important;
    }
    .hjd-helper-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #e86c00;
      display: inline-block;
    }
    @media screen and (max-width: 720px) {
      .hjd-helper-hide-sm { display: none !important; }
    }

    /* 下拉面板 */
    .hjd-helper-panel {
      position: fixed;
      top: 38px;
      right: 16px;
      width: 310px;
      max-width: calc(100vw - 24px);
      background: #ffffff;
      border: 1px solid #c5dcf0;
      border-radius: 10px;
      box-shadow: 0 10px 28px rgba(15, 45, 74, 0.16);
      z-index: 99999;
      padding: 12px 14px;
      font-size: 12.5px;
      color: #243647;
      text-align: left;
      display: none;
    }
    .hjd-helper-panel.open {
      display: block;
    }
    .hjd-helper-panel-hd {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 8px;
      margin-bottom: 10px;
      border-bottom: 1px solid #e6f0f8;
      font-weight: 700;
      color: #124870;
    }
    .hjd-helper-close-btn {
      border: none;
      background: transparent;
      font-size: 16px;
      line-height: 1;
      color: #6b7d8e;
      cursor: pointer;
      padding: 2px 4px;
    }
    .hjd-helper-stats {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px;
      margin-bottom: 10px;
    }
    .hjd-helper-stat-box {
      background: #f5faff;
      border: 1px solid #e0eef9;
      border-radius: 6px;
      padding: 6px 8px;
      text-align: center;
    }
    .hjd-helper-stat-label {
      display: block;
      font-size: 11px;
      color: #60768a;
    }
    .hjd-helper-stat-val {
      display: block;
      font-size: 14px;
      font-weight: 700;
      color: #144d78;
      margin-top: 2px;
    }
    .hjd-helper-progress-wrap {
      margin-bottom: 10px;
      background: #f8fbfd;
      border: 1px solid #e3eef6;
      border-radius: 6px;
      padding: 7px 9px;
    }
    .hjd-helper-progress-row {
      display: flex;
      justify-content: space-between;
      font-size: 11.5px;
      margin-bottom: 5px;
      color: #355069;
    }
    .hjd-helper-progress-bar {
      height: 6px;
      background: #dcebf7;
      border-radius: 999px;
      overflow: hidden;
    }
    .hjd-helper-progress-fill {
      height: 100%;
      background: linear-gradient(90deg, #1b72af, #399ce2);
      border-radius: 999px;
    }
    .hjd-helper-switches {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-bottom: 10px;
    }
    .hjd-helper-switch {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      cursor: pointer;
      user-select: none;
    }
    .hjd-helper-switch input {
      accent-color: #1b72af;
      cursor: pointer;
    }
    .hjd-helper-panel-links {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      padding-top: 8px;
      border-top: 1px solid #e6f0f8;
    }
    .hjd-helper-link-chip {
      display: inline-block;
      padding: 3px 8px;
      border-radius: 5px;
      background: #f1f7fc;
      border: 1px solid #d4e6f5;
      color: #15598a !important;
      font-size: 11.5px;
      text-decoration: none !important;
    }
    .hjd-helper-link-chip:hover {
      background: #e1effa;
    }

    /* 磁力/资源工具条 */
    .hjd-helper-magnet-bar {
      margin: 10px 0 14px;
      padding: 10px 12px;
      background: #f4fafe;
      border: 1px solid #c2def5;
      border-left: 4px solid #1b72af;
      border-radius: 6px;
      font-size: 13px;
      color: #1d3549;
    }
    .hjd-helper-magnet-hd {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
      font-weight: 700;
      color: #124d78;
    }
    .hjd-helper-magnet-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .hjd-helper-magnet-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      background: #ffffff;
      border: 1px solid #ddebf6;
      border-radius: 5px;
      padding: 6px 8px;
    }
    .hjd-helper-magnet-code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 12px;
      color: #29465e;
      word-break: break-all;
      flex: 1 1 240px;
    }
    .hjd-helper-btn {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 3px 9px;
      border-radius: 4px;
      border: 1px solid #1b72af;
      background: #1b72af;
      color: #ffffff !important;
      font-size: 12px;
      cursor: pointer;
      text-decoration: none !important;
      white-space: nowrap;
    }
    .hjd-helper-btn:hover {
      background: #145b8d;
    }
    .hjd-helper-btn-ghost {
      background: #ffffff;
      color: #1b72af !important;
    }
    .hjd-helper-btn-ghost:hover {
      background: #eef6fc;
    }

    /* 余额核对 & 温和提示条 */
    .hjd-helper-balance-note {
      margin-top: 8px;
      padding: 7px 10px;
      border-radius: 5px;
      font-size: 12.5px;
      line-height: 1.5;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }
    .hjd-helper-balance-ok {
      background: #eef9f1;
      border: 1px solid #b5e2c3;
      color: #1a6635;
    }
    .hjd-helper-balance-short {
      background: #fff7eb;
      border: 1px solid #f2ca8f;
      color: #9a4b00;
    }
    .hjd-helper-balance-note a {
      color: #15598a !important;
      text-decoration: underline !important;
      font-weight: 600;
    }

    /* 付费附件防误扣确认弹层 */
    .hjd-helper-modal-mask {
      position: fixed;
      inset: 0;
      background: rgba(15, 30, 46, 0.48);
      z-index: 100000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .hjd-helper-modal {
      width: 390px;
      max-width: 100%;
      background: #ffffff;
      border-radius: 10px;
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.24);
      padding: 16px 18px;
      color: #203445;
      font-size: 13px;
      line-height: 1.6;
    }
    .hjd-helper-modal h4 {
      margin: 0 0 8px !important;
      font-size: 15px !important;
      color: #124870;
    }
    .hjd-helper-modal-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 14px;
      flex-wrap: wrap;
    }

    /* 签到页高亮提示 */
    .hjd-helper-qd-tip {
      margin: 8px auto 10px;
      padding: 8px 12px;
      max-width: 560px;
      background: #eef7fe;
      border: 1px solid #b5d6f0;
      border-radius: 6px;
      font-size: 12.5px;
      color: #154e78;
      text-align: left;
    }
    .hjd-helper-qd-highlight {
      box-shadow: 0 0 0 3px rgba(27, 114, 175, 0.35) !important;
      font-weight: 700 !important;
    }

    /* Toast */
    #hjd-helper-toast-wrap {
      position: fixed;
      bottom: 22px;
      right: 22px;
      z-index: 100001;
      display: flex;
      flex-direction: column;
      gap: 8px;
      pointer-events: none;
    }
    .hjd-helper-toast {
      background: #17344d;
      color: #ffffff;
      padding: 8px 14px;
      border-radius: 6px;
      font-size: 12.5px;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.2);
      transition: opacity 0.25s ease, transform 0.25s ease;
    }
    .hjd-helper-toast-ok { background: #19743b; }
    .hjd-helper-toast-warn { background: #b55400; }
    .hjd-helper-toast-hide { opacity: 0; transform: translateY(6px); }

    /* 清爽去广告（可无损切换） */
    html.hjd-helper-adclean .recs-wrapper,
    html.hjd-helper-adclean .hjd-helper-ad-hidden {
      display: none !important;
    }
  `);

  // ============================================================
  // 4. 实时资产解析（零请求读取 #menu_userinfomore + 低频补充米粒）
  // ============================================================
  function readInlineUserState() {
    const quitLink = document.querySelector('a[href*="login.php?action=quit"]');
    const isLoggedIn = !!quitLink || (typeof window.winduid === 'string' && /^\d+$/.test(window.winduid) && window.winduid !== '0');
    const uid =
      (typeof window.winduid === 'string' && /^\d+$/.test(window.winduid) && window.winduid) ||
      (document.body.innerHTML.match(/var\s+winduid\s*=\s*'(\d+)'/) || [])[1] ||
      '';
    const usernameEl = document.querySelector('#td_userinfomore');
    let username =
      (typeof window.windid === 'string' && window.windid) ||
      (document.body.innerHTML.match(/var\s+windid\s*=\s*'([^']+)'/) || [])[1] ||
      (usernameEl ? usernameEl.textContent.trim() : '');
    // 兼容顶栏重复输出用户名
    if (username && username.length % 2 === 0) {
      const half = username.slice(0, username.length / 2);
      if (half + half === username) username = half;
    }

    const infoMap = {};
    document.querySelectorAll('#menu_userinfomore li').forEach((li) => {
      const txt = (li.textContent || '').replace(/\s+/g, ' ').trim();
      const m = txt.match(/^([^:：]+)[:：]\s*(.+)$/);
      if (m) infoMap[m[1].trim()] = m[2].trim();
    });
    const fallbackText = (document.querySelector('#menu_userinfomore')?.textContent || '').replace(/\s+/g, ' ');
    const pickNum = (key, re) => {
      const raw = infoMap[key] || (fallbackText.match(re) || [])[1];
      const num = raw ? (raw.match(/(\d+)/) || [])[1] : null;
      return num != null ? parseIntSafe(num, null) : null;
    };

    return {
      isLoggedIn,
      uid,
      username,
      level: infoMap['等级'] || (fallbackText.match(/等级[:：]\s*([^\s:：]+)/) || [])[1] || '',
      posts: pickNum('帖子', /帖子[:：]\s*(\d+)/),
      todayPosts: pickNum('今日', /今日[:：]\s*(\d+)/),
      prestige: pickNum('威望', /威望[:：]\s*(\d+)/),
      gold: pickNum('金币', /金币[:：]\s*(\d+)/),
      contribution: pickNum('貢獻值', /貢獻值[:：]\s*(\d+)/),
      rice: null,
    };
  }

  function getCachedRice(uid) {
    if (!uid) return null;
    try {
      const cache = GM_getValue(STORAGE_KEYS.RICE_CACHE, null);
      if (cache && cache.uid === uid && Date.now() - cache.ts < 30 * 60 * 1000) {
        return cache;
      }
    } catch (_) {}
    return null;
  }

  async function fetchRiceBalance(uid, force = false) {
    if (!uid) return null;
    if (!force) {
      const cached = getCachedRice(uid);
      if (cached) return cached.rice;
    }
    try {
      const resp = await fetch('/2048/userpay.php', { credentials: 'include' });
      if (!resp.ok) return null;
      const html = await resp.text();
      const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
      const m = text.match(/米粒\s*[:：]?\s*(\d+)/);
      const rice = m ? parseIntSafe(m[1], 0) : 0;
      GM_setValue(STORAGE_KEYS.RICE_CACHE, { uid, rice, ts: Date.now() });
      return rice;
    } catch (_) {
      return null;
    }
  }

  function getLevelProgress(prestige) {
    const p = typeof prestige === 'number' ? prestige : 0;
    let current = LEVEL_TIERS[0];
    let next = null;
    for (let i = 0; i < LEVEL_TIERS.length; i++) {
      if (p >= LEVEL_TIERS[i].min) {
        current = LEVEL_TIERS[i];
        next = LEVEL_TIERS[i + 1] || null;
      }
    }
    if (!next) {
      return { current, next: null, remain: 0, percent: 100 };
    }
    const span = Math.max(1, next.min - current.min);
    const percent = Math.min(100, Math.max(0, Math.round(((p - current.min) / span) * 100)));
    return {
      current,
      next,
      remain: Math.max(0, next.min - p),
      percent,
    };
  }

  // ============================================================
  // 5. 每日签到状态探测（按日缓存 + 签到页自动预选心情）
  // ============================================================
  function getSigninCache(uid) {
    if (!uid) return null;
    try {
      const cache = GM_getValue(STORAGE_KEYS.SIGNIN_CACHE, null);
      if (cache && cache.uid === uid && cache.date === getTodayKey()) {
        return cache;
      }
    } catch (_) {}
    return null;
  }

  function parseSigninHtml(html) {
    const clean = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ');
    const text = clean.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    // 签到服务台区域在排行榜之前，避免误匹配排行榜中的 "今天已签到"
    const panelSlice = text.split('签到月天数排行榜')[0] || text;
    const isUnsigned = /今天未签到/.test(panelSlice);
    const isSigned = !isUnsigned && (/今天已签到|已经签到|签到成功/.test(panelSlice));
    const totalDays = (panelSlice.match(/累计已签到\s*[:：]?\s*(\d+)\s*天/) || [])[1] || '';
    const lastTime = (panelSlice.match(/上次签到(?:时间)?\s*[:：]?\s*(\d{4}-\d{2}-\d{2}(?:\s+\d{2}:\d{2})?)/) || [])[1] || '';
    return {
      status: isSigned ? 'signed' : isUnsigned ? 'unsigned' : 'unknown',
      totalDays,
      lastTime,
    };
  }

  async function checkSigninStatus(uid, force = false) {
    if (!uid) return { status: 'unknown' };
    const cached = getSigninCache(uid);
    if (!force && cached) {
      // 如果今天已签，当天不再重复请求；如果未签，每 5 分钟允许刷新一次
      if (cached.status === 'signed' || Date.now() - cached.ts < 5 * 60 * 1000) {
        return cached;
      }
    }
    try {
      const resp = await fetch('/2048/hack.php?H_name=qiandao', { credentials: 'include' });
      if (!resp.ok) return { status: 'unknown' };
      const html = await resp.text();
      const parsed = parseSigninHtml(html);
      const record = { uid, date: getTodayKey(), ts: Date.now(), ...parsed };
      GM_setValue(STORAGE_KEYS.SIGNIN_CACHE, record);
      return record;
    } catch (_) {
      return { status: 'unknown' };
    }
  }

  function enhanceQiandaoPage(userState) {
    if (!/H_name=qiandao/i.test(location.search)) return;

    const parsed = parseSigninHtml(document.body.innerHTML);
    if (userState.uid && parsed.status !== 'unknown') {
      GM_setValue(STORAGE_KEYS.SIGNIN_CACHE, {
        uid: userState.uid,
        date: getTodayKey(),
        ts: Date.now(),
        ...parsed,
      });
    }

    if (parsed.status !== 'unsigned') return;

    // 自动预选一个默认心情（kx），绝不触碰或绕过滑块验证码
    const forms = [
      document.querySelector('form[name="form2"]'),
      document.querySelector('form[name="form_mobile"]'),
    ].filter(Boolean);

    for (const form of forms) {
      const checked = form.querySelector('input[name="qdxq"]:checked');
      if (!checked) {
        const defaultRadio =
          form.querySelector('input[name="qdxq"][value="kx"]') ||
          form.querySelector('input[name="qdxq"]');
        if (defaultRadio) {
          defaultRadio.checked = true;
        }
      }
      const btn = form.querySelector('#submit_bbb, #submit_aaa');
      if (btn) {
        btn.classList.add('hjd-helper-qd-highlight');
        if (!form.querySelector('.hjd-helper-qd-tip')) {
          const tip = document.createElement('div');
          tip.className = 'hjd-helper-qd-tip';
          tip.innerHTML =
            '<strong>助手提示：</strong>已为你默认勾选「开心」心情。请点击上方「开始签到」并<strong>手动完成滑块验证</strong>即可（当日签到前需先在「聚友客栈」正常回复一次）。';
          btn.parentElement?.appendChild(tip);
        }
      }
    }
  }

  // ============================================================
  // 6. 清爽去广告（精准隐藏 AD_MANA 广告位，可无损还原）
  // ============================================================
  const AD_COMMENT_BLOCKLIST = [
    /^index_fid\d+_(td|th)$/i,
    /^thread_recs$/i,
    /^tmc_nav_\d+$/i,
    /^read_recs_\d+$/i,
    /^read_nav$/i,
  ];

  function markAdNodesOnce() {
    // 1) 包含 temp_ad_adcontrol 的导航广告容器（列表页 & 帖子页）
    document.querySelectorAll('a[name="temp_ad_adcontrol"]').forEach((a) => {
      const container = a.closest('.nav-container') || a.closest('.nav-item') || a;
      container.classList.add('hjd-helper-ad-hidden');
    });

    // 2) 精准按 AD_MANA 注释标记首页纯广告区块（绝不触碰 header_top_links / index_easy_domain / footer_quick_links）
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_COMMENT);
    const beginComments = [];
    let node;
    while ((node = walker.nextNode())) {
      const m = (node.nodeValue || '').trim().match(/^AD_MANA:BEGIN:([^\s]+)$/);
      if (m && AD_COMMENT_BLOCKLIST.some((re) => re.test(m[1]))) {
        beginComments.push({ node, name: m[1] });
      }
    }
    for (const item of beginComments) {
      let cur = item.node.nextSibling;
      while (cur) {
        if (cur.nodeType === Node.COMMENT_NODE) {
          const endMatch = (cur.nodeValue || '').trim().match(/^AD_MANA:END:([^\s]+)$/);
          if (endMatch && endMatch[1] === item.name) break;
        }
        if (cur.nodeType === Node.ELEMENT_NODE) {
          cur.classList.add('hjd-helper-ad-hidden');
        }
        cur = cur.nextSibling;
      }
      // 首页若整行 <tr> 都是纯广告（不含任何真实版块链接 thread.php?fid=），顺手隐藏空行避免留白
      if (/^index_fid\d+_/i.test(item.name)) {
        const tr = item.node.parentElement?.closest('tr');
        if (tr && !tr.querySelector('a[href*="thread.php?fid="]')) {
          tr.classList.add('hjd-helper-ad-hidden');
        }
      }
    }

    // 3) 顶栏右侧纯第三方广告项（保留地址发布页与工具项）
    document.querySelectorAll('.new_topbar_right li a').forEach((a) => {
      const txt = (a.textContent || '').trim();
      const href = a.getAttribute('href') || '';
      if (/一键脱衣|ai2048\.cc|赌场|棋牌|娱乐城/i.test(txt + ' ' + href)) {
        (a.closest('li') || a).classList.add('hjd-helper-ad-hidden');
      }
    });
  }

  function applyAdClean(enabled) {
    document.documentElement.classList.toggle('hjd-helper-adclean', !!enabled);
  }

  // ============================================================
  // 7. 帖子页：BT 特征全码 / rmdown 一键磁力链 & 网盘提取
  // ============================================================
  function extractThreadResources() {
    const contentEl = document.querySelector('#read_tpc, .tpc_content');
    if (!contentEl) return { magnets: [], pans: [] };

    const rawText = contentEl.textContent || '';
    const magnetMap = new Map(); // upperHash -> { magnet, source }

    // 1) 已有磁力链
    for (const m of rawText.matchAll(/magnet:\?xt=urn:btih:([a-fA-F0-9]{40}|[a-zA-Z2-7]{32})([^\s<>"']*)/gi)) {
      const hash = m[1].toUpperCase();
      if (!magnetMap.has(hash)) {
        magnetMap.set(hash, {
          hash,
          magnet: `magnet:?xt=urn:btih:${hash}`,
          source: '正文磁力',
        });
      }
    }

    // 2) rmdown 链接（实测 43 位 hash 前 3 位为站方前缀，后 40 位为标准 InfoHash）
    const addRmdownHash = (rawHash) => {
      if (!rawHash || rawHash.length < 40) return;
      const realHash = rawHash.slice(-40).toUpperCase();
      if (!magnetMap.has(realHash)) {
        magnetMap.set(realHash, {
          hash: realHash,
          magnet: `magnet:?xt=urn:btih:${realHash}`,
          source: 'rmdown 转换',
        });
      }
    };
    contentEl.querySelectorAll('a[href*="rmdown.com"]').forEach((a) => {
      const m = (a.getAttribute('href') || '').match(/hash=([a-fA-F0-9]{40,46})/i);
      if (m) addRmdownHash(m[1]);
    });
    for (const m of rawText.matchAll(/rmdown\.com\/link\.php\?[^\s]*hash=([a-fA-F0-9]{40,46})/gi)) {
      addRmdownHash(m[1]);
    }

    // 3) 特征全码 / 独立 40 位 Hex InfoHash（严格前后非 Hex 边界，防止截断 43 位 rmdown hash）
    const hashPatterns = [
      /(?:特征全码|特征码|特徵全碼|Hash|BTIH)[^a-fA-F0-9]{0,12}([a-fA-F0-9]{40})(?![a-fA-F0-9])/gi,
      /(?<![a-fA-F0-9=])([a-fA-F0-9]{40})(?![a-fA-F0-9])/gm,
    ];
    for (const re of hashPatterns) {
      for (const m of rawText.matchAll(re)) {
        const hash = m[1].toUpperCase();
        // 排除全 0 或纯数字误判
        if (/^0+$/.test(hash) || /^\d{40}$/.test(hash)) continue;
        if (!magnetMap.has(hash)) {
          magnetMap.set(hash, {
            hash,
            magnet: `magnet:?xt=urn:btih:${hash}`,
            source: '特征全码',
          });
        }
      }
    }

    // 4) 常见网盘链接与邻近提取码
    const panMap = new Map();
    const panRegex = /(pan\.baidu\.com|pan\.quark\.cn|115\.com|115cdn\.com|alipan\.com|aliyundrive\.com|mypikpak\.com|drive\.uc\.cn)/i;
    contentEl.querySelectorAll('a[href^="http"]').forEach((a) => {
      const href = a.getAttribute('href') || '';
      if (!panRegex.test(href) || panMap.has(href)) return;
      const nearby = (a.parentElement?.textContent || '').slice(0, 240);
      const pwdMatch = nearby.match(/(?:提取码|密码|访问码|提取碼|密碼)\s*[:：]?\s*([a-zA-Z0-9]{4,8})/);
      panMap.set(href, {
        url: href,
        code: pwdMatch ? pwdMatch[1] : '',
      });
    });

    return {
      magnets: [...magnetMap.values()],
      pans: [...panMap.values()],
      contentEl,
    };
  }

  function renderMagnetBar(settings) {
    if (!settings.magnetBar || !/read\.php/i.test(location.pathname)) return;
    if (document.querySelector('.hjd-helper-magnet-bar')) return;

    const { magnets, pans, contentEl } = extractThreadResources();
    if (!contentEl || (magnets.length === 0 && pans.length === 0)) return;

    const bar = document.createElement('div');
    bar.className = 'hjd-helper-magnet-bar';

    const titleParts = [];
    if (magnets.length) titleParts.push(`磁力链 ×${magnets.length}`);
    if (pans.length) titleParts.push(`网盘 ×${pans.length}`);

    const hd = document.createElement('div');
    hd.className = 'hjd-helper-magnet-hd';
    hd.innerHTML = `<span>🧲 2048 助手 · 已提取 ${escapeHtml(titleParts.join(' / '))}</span>`;

    if (magnets.length > 1) {
      const copyAllBtn = document.createElement('button');
      copyAllBtn.type = 'button';
      copyAllBtn.className = 'hjd-helper-btn hjd-helper-btn-ghost';
      copyAllBtn.textContent = '复制全部磁力';
      copyAllBtn.addEventListener('click', async () => {
        const ok = await copyText(magnets.map((m) => m.magnet).join('\n'));
        showToast(ok ? `已复制 ${magnets.length} 条磁力链` : '复制失败，请手动复制', ok ? 'ok' : 'warn');
      });
      hd.appendChild(copyAllBtn);
    }

    const list = document.createElement('div');
    list.className = 'hjd-helper-magnet-list';

    for (const item of magnets) {
      const row = document.createElement('div');
      row.className = 'hjd-helper-magnet-row';
      row.innerHTML = `<span class="hjd-helper-magnet-code" title="${escapeHtml(item.source)}">${escapeHtml(item.magnet)}</span>`;

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'hjd-helper-btn';
      copyBtn.textContent = '复制磁力';
      copyBtn.addEventListener('click', async () => {
        const ok = await copyText(item.magnet);
        if (ok) {
          copyBtn.textContent = '已复制 ✓';
          showToast('磁力链已复制到剪贴板', 'ok');
          setTimeout(() => {
            copyBtn.textContent = '复制磁力';
          }, 1800);
        }
      });

      const openBtn = document.createElement('a');
      openBtn.className = 'hjd-helper-btn hjd-helper-btn-ghost';
      openBtn.href = item.magnet;
      openBtn.textContent = '唤起下载器';

      row.appendChild(copyBtn);
      row.appendChild(openBtn);
      list.appendChild(row);
    }

    for (const pan of pans) {
      const row = document.createElement('div');
      row.className = 'hjd-helper-magnet-row';
      const label = pan.code ? `${pan.url}  (提取码: ${pan.code})` : pan.url;
      row.innerHTML = `<span class="hjd-helper-magnet-code">${escapeHtml(label)}</span>`;

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'hjd-helper-btn hjd-helper-btn-ghost';
      copyBtn.textContent = pan.code ? '复制链接+码' : '复制链接';
      copyBtn.addEventListener('click', async () => {
        const text = pan.code ? `${pan.url} 提取码: ${pan.code}` : pan.url;
        const ok = await copyText(text);
        showToast(ok ? '网盘信息已复制' : '复制失败', ok ? 'ok' : 'warn');
      });

      row.appendChild(copyBtn);
      list.appendChild(row);
    }

    bar.appendChild(hd);
    bar.appendChild(list);
    contentEl.prepend(bar);
  }

  // ============================================================
  // 8. 付费帖 / 付费附件余额核对 + 防误扣确认 + 搜索页威望进度
  // ============================================================
  function parsePriceFromText(text) {
    const clean = (text || '').replace(/\s+/g, ' ');
    const m = clean.match(/(?:所需|售价|支付)\s*[:：]?\s*(\d+)\s*(金币|金幣|米粒|威望)/);
    if (m) {
      return {
        amount: parseIntSafe(m[1], 0),
        currency: m[2] === '金幣' ? '金币' : m[2],
      };
    }
    const m2 = clean.match(/(\d+)\s*(金币|金幣|米粒|威望)/);
    if (m2) {
      return {
        amount: parseIntSafe(m2[1], 0),
        currency: m2[2] === '金幣' ? '金币' : m2[2],
      };
    }
    return null;
  }

  function getBalanceByCurrency(userState, currency) {
    if (currency === '金币') return userState.gold;
    if (currency === '米粒') return userState.rice;
    if (currency === '威望') return userState.prestige;
    return null;
  }

  function buildBalanceNoteElement(price, currentBalance, utmTag) {
    const note = document.createElement('div');
    if (currentBalance == null) {
      note.className = 'hjd-helper-balance-note hjd-helper-balance-ok';
      note.innerHTML = `<span>本项需支付 <strong>${price.amount} ${escapeHtml(price.currency)}</strong>（登录后可自动核对余额）</span>`;
      return note;
    }

    if (currentBalance >= price.amount) {
      const left = currentBalance - price.amount;
      note.className = 'hjd-helper-balance-note hjd-helper-balance-ok';
      note.innerHTML = `<span>✓ 余额充足：当前 <strong>${currentBalance} ${escapeHtml(price.currency)}</strong>，扣除后剩余 <strong>${left} ${escapeHtml(price.currency)}</strong></span>`;
      return note;
    }

    const diff = price.amount - currentBalance;
    note.className = 'hjd-helper-balance-note hjd-helper-balance-short';
    const guideLink = `<a href="${escapeHtml(LINKS.freeGuide(utmTag))}" target="_blank" rel="noopener noreferrer">免费赚分攻略</a>`;
    const supplementLink =
      price.currency === '金币'
        ? `<a href="${escapeHtml(LINKS.goldTopup(utmTag))}" target="_blank" rel="noopener noreferrer">自助金币补充参考</a>`
        : `<a href="${escapeHtml(LINKS.buyGuide(utmTag))}" target="_blank" rel="noopener noreferrer">米粒/威望避坑指南</a>`;
    note.innerHTML = `<span>⚠ 当前 <strong>${currentBalance} ${escapeHtml(price.currency)}</strong>，还差 <strong>${diff} ${escapeHtml(price.currency)}</strong>。可参考：${guideLink} · ${supplementLink}</span>`;
    return note;
  }

  function showPayConfirmModal({ filename, price, currentBalance, downloadHref }) {
    document.querySelector('.hjd-helper-modal-mask')?.remove();
    const mask = document.createElement('div');
    mask.className = 'hjd-helper-modal-mask';

    const modal = document.createElement('div');
    modal.className = 'hjd-helper-modal';

    const isShort = currentBalance != null && currentBalance < price.amount;
    const balanceLine =
      currentBalance == null
        ? '当前余额：未读取'
        : isShort
          ? `当前余额：<strong style="color:#b55400;">${currentBalance} ${escapeHtml(price.currency)}（差 ${price.amount - currentBalance}）</strong>`
          : `当前余额：<strong>${currentBalance} ${escapeHtml(price.currency)}</strong>（扣除后剩 ${currentBalance - price.amount}）`;

    const helpLine = isShort
      ? `<p style="margin:8px 0 0;font-size:12px;color:#8a4500;">余额不足时直接点击下载会提示失败。你可以先看 <a href="${escapeHtml(LINKS.freeGuide('attach_modal_guide'))}" target="_blank" rel="noopener noreferrer" style="color:#15598a;text-decoration:underline;">免费获取攻略</a> 或 <a href="${escapeHtml(price.currency === '金币' ? LINKS.goldTopup('attach_modal_topup') : LINKS.buyGuide('attach_modal_guide'))}" target="_blank" rel="noopener noreferrer" style="color:#15598a;text-decoration:underline;">自助补充通道</a>。</p>`
      : '';

    modal.innerHTML = `
      <h4>🛡 付费附件防误扣确认</h4>
      <div>附件：<strong>${escapeHtml(filename)}</strong></div>
      <div>所需费用：<strong style="color:#c93b00;">${price.amount} ${escapeHtml(price.currency)}</strong>（论坛下载无二次弹窗，点击即扣费）</div>
      <div>${balanceLine}</div>
      ${helpLine}
      <div class="hjd-helper-modal-actions">
        <button type="button" class="hjd-helper-btn hjd-helper-btn-ghost" data-act="cancel">取消</button>
        <button type="button" class="hjd-helper-btn" data-act="confirm">${isShort ? '仍然尝试下载' : '确认扣除并下载'}</button>
      </div>
    `;

    mask.appendChild(modal);
    mask.addEventListener('click', (e) => {
      if (e.target === mask || e.target.closest('[data-act="cancel"]')) {
        mask.remove();
      } else if (e.target.closest('[data-act="confirm"]')) {
        mask.remove();
        window.location.href = downloadHref;
      }
    });
    document.body.appendChild(mask);
  }

  async function enhancePaidAreas(userState, settings) {
    if (!/read\.php/i.test(location.pathname)) return;

    // 检查页面是否涉及「米粒」消费，需要时补充拉取米粒余额
    const pageHasRicePrice =
      /米粒/.test(document.querySelector('#wmsjsell_new_hide')?.textContent || '') ||
      [...document.querySelectorAll('.attach-card, ignore_js_op[id^="att_"]')].some((el) =>
        /米粒/.test(el.textContent || '')
      );
    if (pageHasRicePrice && userState.isLoggedIn && userState.rice == null) {
      userState.rice = await fetchRiceBalance(userState.uid);
    }

    // 1) 正文出售购买墙 (#wmsjsell_new_hide .sell_content)
    const sellBox = document.querySelector('#wmsjsell_new_hide .sell_content');
    if (sellBox && !sellBox.querySelector('.hjd-helper-balance-note')) {
      const priceEl = sellBox.querySelector('.label-warning') || sellBox;
      const price = parsePriceFromText(priceEl.textContent || '');
      if (price && price.amount > 0) {
        const balance = getBalanceByCurrency(userState, price.currency);
        const note = buildBalanceNoteElement(price, balance, 'sellwall_shortage');
        const payBtnWrap = sellBox.querySelector('.pay_button');
        if (payBtnWrap) {
          payBtnWrap.insertAdjacentElement('afterend', note);
        } else {
          sellBox.appendChild(note);
        }
      }
    }

    // 2) 付费附件（同时兼容新式 .attach-card 与旧式 ignore_js_op[id^="att_"]）
    const attachEls = [
      ...document.querySelectorAll('.attach-card[id^="att_"]'),
      ...document.querySelectorAll('ignore_js_op[id^="att_"]'),
    ];

    for (const el of attachEls) {
      if (el.dataset.hjdHelperBound === '1') continue;
      const text = el.textContent || '';
      const price = parsePriceFromText(text);
      if (!price || price.amount <= 0) continue;

      el.dataset.hjdHelperBound = '1';
      const balance = getBalanceByCurrency(userState, price.currency);
      const note = buildBalanceNoteElement(price, balance, 'attach_shortage');
      const attachTarget = el.querySelector('.attach-main') || el;
      attachTarget.appendChild(note);

      // 拦截付费附件下载，增加防手滑二次确认
      const downloadLinks = el.querySelectorAll('a[href*="job.php?action=download"]');
      downloadLinks.forEach((link) => {
        link.addEventListener('click', (e) => {
          if (!settings.payGuard) return;
          e.preventDefault();
          const filename = (link.textContent || '未知附件').trim();
          const latestBalance = getBalanceByCurrency(userState, price.currency);
          showPayConfirmModal({
            filename,
            price,
            currentBalance: latestBalance,
            downloadHref: link.href,
          });
        });
      });
    }
  }

  function enhanceSearchNotice(userState) {
    if (!/search\.php/i.test(location.pathname)) return;
    if (!userState.isLoggedIn || userState.prestige == null || userState.prestige >= 100) return;

    const notice = document.querySelector('.sn-text');
    if (!notice || notice.querySelector('.hjd-helper-balance-note')) return;

    const remain = 100 - userState.prestige;
    const note = document.createElement('div');
    note.className = 'hjd-helper-balance-note hjd-helper-balance-short';
    note.innerHTML =
      `<span>📊 助手进度：你当前威望 <strong>${userState.prestige} / 100</strong>，距离「侠客」无间隔搜索还差 <strong>${remain} 威望</strong>。` +
      ` <a href="${escapeHtml(LINKS.freeGuide('search_limit_guide'))}" target="_blank" rel="noopener noreferrer">威望免费获取攻略</a>` +
      ` · <a href="${escapeHtml(LINKS.xiakeAccount('search_limit_xiake'))}" target="_blank" rel="noopener noreferrer">100威望侠客号参考</a></span>`;
    notice.appendChild(note);
  }

  // ============================================================
  // 9. 顶栏轻胶囊 + 设置/资产面板 + 油猴菜单
  // ============================================================
  function mountTopbarAndPanel(userState, settings, signinState) {
    const topbarLeft = document.querySelector('.new_topbar_left');
    if (!topbarLeft || !settings.topbarBadge) return;
    if (topbarLeft.querySelector('.hjd-helper-pill-group')) return;

    const group = document.createElement('span');
    group.className = 'hjd-helper-pill-group';

    // 签到状态徽章
    if (userState.isLoggedIn && settings.signinRemind) {
      const qdPill = document.createElement('a');
      qdPill.href = '/2048/hack.php?H_name=qiandao';
      qdPill.id = 'hjd-helper-qd-pill';
      if (signinState.status === 'unsigned') {
        qdPill.className = 'hjd-helper-pill hjd-helper-pill-warn';
        qdPill.innerHTML = '<span class="hjd-helper-dot"></span>今日未签';
        qdPill.title = '点击前往每日签到（已自动帮你预选心情，手动划滑块即可）';
      } else if (signinState.status === 'signed') {
        qdPill.className = 'hjd-helper-pill hjd-helper-pill-ok hjd-helper-hide-sm';
        qdPill.textContent = '✓ 已签';
        qdPill.title = signinState.totalDays ? `累计已签到 ${signinState.totalDays} 天` : '今日已完成签到';
      } else {
        qdPill.className = 'hjd-helper-pill hjd-helper-hide-sm';
        qdPill.textContent = '去签到';
      }
      group.appendChild(qdPill);
    }

    // 资产摘要（桌面端展示）
    if (userState.isLoggedIn && userState.gold != null) {
      const prog = getLevelProgress(userState.prestige);
      const assetPill = document.createElement('button');
      assetPill.type = 'button';
      assetPill.className = 'hjd-helper-pill hjd-helper-hide-sm';
      const tierHint = prog.next ? `距${prog.next.name}差${prog.remain}` : prog.current.name;
      assetPill.textContent = `💰${userState.gold} · ⭐${userState.prestige ?? 0} (${tierHint})`;
      assetPill.title = '点击展开 2048 效率助手面板';
      assetPill.addEventListener('click', (e) => {
        e.stopPropagation();
        togglePanel();
      });
      group.appendChild(assetPill);
    }

    // 永久回家防失联入口
    const homePill = document.createElement('a');
    homePill.className = 'hjd-helper-pill hjd-helper-hide-sm';
    homePill.href = LINKS.homePortal('topbar_home');
    homePill.target = '_blank';
    homePill.rel = 'noopener noreferrer';
    homePill.textContent = '🏠 防失联';
    homePill.title = '打开 2048 永久回家导航页（域名变更不失联）';
    group.appendChild(homePill);

    // 助手按钮
    const gearPill = document.createElement('button');
    gearPill.type = 'button';
    gearPill.className = 'hjd-helper-pill';
    gearPill.textContent = '⚙ 助手';
    gearPill.addEventListener('click', (e) => {
      e.stopPropagation();
      togglePanel();
    });
    group.appendChild(gearPill);

    topbarLeft.appendChild(group);

    // 面板本体
    const panel = document.createElement('div');
    panel.className = 'hjd-helper-panel';
    panel.id = 'hjd-helper-panel';
    panel.addEventListener('click', (e) => e.stopPropagation());
    document.body.appendChild(panel);

    document.addEventListener('click', () => {
      panel.classList.remove('open');
    });

    function renderPanelContent() {
      const prog = getLevelProgress(userState.prestige);
      const riceText = userState.rice != null ? String(userState.rice) : '点击查';
      const qdSummary =
        signinState.status === 'signed'
          ? `今日已签${signinState.totalDays ? `（累计 ${signinState.totalDays} 天）` : ''}`
          : signinState.status === 'unsigned'
            ? '今日未签到（点顶栏去签到）'
            : '状态未知';

      panel.innerHTML = `
        <div class="hjd-helper-panel-hd">
          <span>2048 效率与资产助手 v${SCRIPT_VERSION}</span>
          <button type="button" class="hjd-helper-close-btn" data-act="close" title="关闭">×</button>
        </div>
        ${
          userState.isLoggedIn
            ? `
          <div class="hjd-helper-stats">
            <div class="hjd-helper-stat-box">
              <span class="hjd-helper-stat-label">金币</span>
              <span class="hjd-helper-stat-val">${userState.gold ?? '-'}</span>
            </div>
            <div class="hjd-helper-stat-box">
              <span class="hjd-helper-stat-label">威望</span>
              <span class="hjd-helper-stat-val">${userState.prestige ?? '-'}</span>
            </div>
            <div class="hjd-helper-stat-box" style="cursor:pointer;" data-act="load-rice" title="点击刷新米粒余额">
              <span class="hjd-helper-stat-label">米粒</span>
              <span class="hjd-helper-stat-val" id="hjd-helper-rice-val">${escapeHtml(riceText)}</span>
            </div>
          </div>
          <div class="hjd-helper-progress-wrap">
            <div class="hjd-helper-progress-row">
              <span>当前：<strong>${escapeHtml(userState.level || prog.current.name)}</strong></span>
              <span>${prog.next ? `距 ${escapeHtml(prog.next.name)} 还差 ${prog.remain} 威望` : '已达最高档'}</span>
            </div>
            <div class="hjd-helper-progress-bar">
              <div class="hjd-helper-progress-fill" style="width:${prog.percent}%"></div>
            </div>
            <div style="margin-top:5px;font-size:11px;color:#5a7084;">签到状态：${escapeHtml(qdSummary)}</div>
          </div>
        `
            : `<div style="margin-bottom:10px;color:#5a7084;">当前未登录，登录后可自动展示资产与升级进度。</div>`
        }
        <div class="hjd-helper-switches">
          <label class="hjd-helper-switch">
            <span>清爽去广告（隐藏博彩横幅与推广格）</span>
            <input type="checkbox" data-setting="adClean" ${settings.adClean ? 'checked' : ''} />
          </label>
          <label class="hjd-helper-switch">
            <span>帖子页一键磁力链 / 网盘提取条</span>
            <input type="checkbox" data-setting="magnetBar" ${settings.magnetBar ? 'checked' : ''} />
          </label>
          <label class="hjd-helper-switch">
            <span>付费附件防误扣二次确认</span>
            <input type="checkbox" data-setting="payGuard" ${settings.payGuard ? 'checked' : ''} />
          </label>
          <label class="hjd-helper-switch">
            <span>每日签到红点提醒与预选心情</span>
            <input type="checkbox" data-setting="signinRemind" ${settings.signinRemind ? 'checked' : ''} />
          </label>
        </div>
        <div class="hjd-helper-panel-links">
          <a class="hjd-helper-link-chip" href="${escapeHtml(LINKS.homePortal('panel_home'))}" target="_blank" rel="noopener noreferrer">🏠 永久回家导航</a>
          <a class="hjd-helper-link-chip" href="${escapeHtml(LINKS.freeGuide('panel_guide'))}" target="_blank" rel="noopener noreferrer">📖 威望/米粒攻略</a>
          <a class="hjd-helper-link-chip" href="${escapeHtml(LINKS.shopHome('panel_shop'))}" target="_blank" rel="noopener noreferrer">⚡ 账号与金币参考</a>
        </div>
      `;

      panel.querySelector('[data-act="close"]')?.addEventListener('click', () => {
        panel.classList.remove('open');
      });

      panel.querySelector('[data-act="load-rice"]')?.addEventListener('click', async () => {
        const valEl = panel.querySelector('#hjd-helper-rice-val');
        if (valEl) valEl.textContent = '...';
        const rice = await fetchRiceBalance(userState.uid, true);
        userState.rice = rice;
        if (valEl) valEl.textContent = rice != null ? String(rice) : '获取失败';
      });

      panel.querySelectorAll('input[data-setting]').forEach((input) => {
        input.addEventListener('change', () => {
          const key = input.dataset.setting;
          settings[key] = input.checked;
          saveSettings(settings);
          if (key === 'adClean') {
            applyAdClean(settings.adClean);
            showToast(settings.adClean ? '已开启清爽去广告' : '已恢复原站显示', 'ok');
          } else {
            showToast('设置已保存，刷新页面后完全生效', 'ok');
          }
        });
      });
    }

    function togglePanel() {
      const willOpen = !panel.classList.contains('open');
      if (willOpen) {
        renderPanelContent();
        if (userState.isLoggedIn && userState.rice == null) {
          fetchRiceBalance(userState.uid).then((rice) => {
            if (rice != null) {
              userState.rice = rice;
              const valEl = panel.querySelector('#hjd-helper-rice-val');
              if (valEl) valEl.textContent = String(rice);
            }
          });
        }
      }
      panel.classList.toggle('open', willOpen);
    }
  }

  function registerMenus(userState, settings) {
    if (typeof GM_registerMenuCommand !== 'function') return;

    GM_registerMenuCommand('🏠 打开 2048 永久回家导航（防失联）', () => {
      window.open(LINKS.homePortal('menu_home'), '_blank', 'noopener,noreferrer');
    });
    GM_registerMenuCommand('📖 查看 2048 威望/米粒获取攻略', () => {
      window.open(LINKS.freeGuide('menu_guide'), '_blank', 'noopener,noreferrer');
    });
    GM_registerMenuCommand(`🧹 切换清爽去广告（当前：${settings.adClean ? '开' : '关'}）`, () => {
      settings.adClean = !settings.adClean;
      saveSettings(settings);
      applyAdClean(settings.adClean);
      showToast(settings.adClean ? '已开启清爽去广告' : '已关闭清爽去广告', 'ok');
    });
    GM_registerMenuCommand(`🛡 切换付费防误扣（当前：${settings.payGuard ? '开' : '关'}）`, () => {
      settings.payGuard = !settings.payGuard;
      saveSettings(settings);
      showToast(settings.payGuard ? '已开启付费附件防误扣' : '已关闭付费附件防误扣', 'ok');
    });
    if (userState.isLoggedIn) {
      GM_registerMenuCommand('🔄 刷新签到与米粒缓存', async () => {
        await Promise.all([
          checkSigninStatus(userState.uid, true),
          fetchRiceBalance(userState.uid, true),
        ]);
        showToast('缓存已刷新，重新加载页面生效', 'ok');
      });
    }
  }

  // ============================================================
  // 10. 启动入口
  // ============================================================
  async function bootstrap() {
    const settings = loadSettings();
    const userState = readInlineUserState();

    // 优先应用去广告，减少闪烁
    markAdNodesOnce();
    applyAdClean(settings.adClean);

    // 预先读本地缓存的米粒
    const cachedRice = getCachedRice(userState.uid);
    if (cachedRice) {
      userState.rice = cachedRice.rice;
    }

    // 注册扩展菜单
    registerMenus(userState, settings);

    // 同步执行页面级增强
    enhanceQiandaoPage(userState);
    renderMagnetBar(settings);
    enhanceSearchNotice(userState);

    // 异步执行签到状态与付费区余额核对
    const signinPromise =
      userState.isLoggedIn && settings.signinRemind
        ? checkSigninStatus(userState.uid)
        : Promise.resolve({ status: 'unknown' });

    const [signinState] = await Promise.all([
      signinPromise,
      enhancePaidAreas(userState, settings),
    ]);

    mountTopbarAndPanel(userState, settings, signinState);
  }

  bootstrap();
})();
