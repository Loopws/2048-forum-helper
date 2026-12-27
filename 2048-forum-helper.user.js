// ==UserScript==
// @name         🚀 2048核基地超级助手（hjd2048）｜自动签到·自动评论·清爽去广告·磁力提取·防误扣
// @name:en      🚀 2048 Forum Super Helper (hjd2048) | Auto Check-in, AdBlock, Magnet & Pay Guard
// @namespace    https://github.com/Loopws/2048-forum-helper
// @version      1.2.0
// @description  ✨ 专为 2048核基地（hjd2048 / 人人为我论坛）打造的轻量全能脚本，兼容主站与各类随机镜像域名：①⚡自动签到助手（未签提醒+自动选心情一键唤起滑块）②🧹强力去广告（屏蔽横幅广告与推广导航）③🧲特征全码/rmdown 一键复制磁力链 ④🛡付费帖/附件余额核对与防误扣确认 ⑤📊实时威望/金币/侠客升级进度 ⑥💬自动评论助手（开发中）⑦🏠永久防失联导航。
// @description:en ✨ All-in-one lightweight helper for 2048 Forum (hjd2048): auto check-in helper (pre-select mood & open captcha), strong ad-cleaner, one-click magnet copy, paid attachment guard, level progress, auto-comment (coming soon), and anti-lost portal.
// @author       Loopws
// @copyright    2026, Loopws (https://github.com/Loopws)
// @license      MIT
// @match        *://*.hjd2048.com/*
// @match        *://*.2048.cc/*
// @match        *://*.hjd2048a.com/*
// @match        *://*.hjd2048b.com/*
// @match        *://*.hjd2048c.com/*
// @match        *://*.2048.info/*
// @match        *://*.jiuose.com/*
// @match        *://*/2048/*
// @match        *://*/*read.php*
// @match        *://*/*thread.php*
// @match        *://*/*hack.php*
// @match        *://*/*search.php*
// @match        *://*/*userpay.php*
// @match        *://*/*u.php*
// @match        *://*/*profile.php*
// @match        *://*/*index.php*
// @match        *://*/
// @match        *://*/?*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_setClipboard
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      raw.githubusercontent.com
// @run-at       document-end
// @homepageURL  https://github.com/Loopws/2048-forum-helper
// @supportURL   https://github.com/Loopws/2048-forum-helper/issues
// ==/UserScript==

(function () {
  'use strict';

  const SCRIPT_VERSION = '1.2.0';
  const PAGE_WINDOW = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;

  const UPDATE_META_URL =
    'https://raw.githubusercontent.com/Loopws/2048-forum-helper/main/2048-forum-helper.user.js';
  const UPDATE_PAGE_URL = 'https://sleazyfork.org/zh-CN/scripts/613211';
  const UPDATE_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

  const STORAGE_KEYS = {
    SETTINGS: 'hjd_helper_settings_v1',
    SIGNIN_CACHE: 'hjd_helper_signin_v3',
    RICE_CACHE: 'hjd_helper_rice_v1',
    LAST_HOST: 'hjd_helper_last_host_v1',
    UPDATE_CACHE: 'hjd_helper_update_v1',
  };

  const DEFAULT_SETTINGS = {
    adClean: true,
    magnetBar: true,
    payGuard: true,
    signinRemind: true,
    autoOpenCaptcha: true,
    topbarBadge: true,
  };

  // 官方等级阈值（综合积分 = 威望 * 1）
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

  // 外部帮助与导航链接（统一挂 UTM）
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
  // 1. 站点指纹检测与动态路径解析（支持主站与任意根目录/子目录镜像站）
  // ============================================================
  function is2048ForumPage() {
    const title = document.title || '';
    const hasTitle = /人人为我论坛|2048核基地|hjd2048/i.test(title);
    const hasHeader = !!document.querySelector('.header_up_sign, #header, #user-wrap');
    const hasQiandaoOrPay = !!document.querySelector(
      'a[href*="hack.php?H_name=qiandao"], a[href*="userpay.php"], a[href*="hack.php?H_name=vipcardcenter"]'
    );
    const hasPhpwindVars =
      typeof PAGE_WINDOW.winduid !== 'undefined' ||
      typeof PAGE_WINDOW.verifyhash !== 'undefined' ||
      !!document.querySelector('#pw_box, #menu_userinfomore');

    if (hasTitle && (hasHeader || hasPhpwindVars)) return true;
    if (hasHeader && hasQiandaoOrPay && hasPhpwindVars) return true;
    return false;
  }

  if (!is2048ForumPage()) {
    return;
  }

  // 动态解析当前镜像站的论坛根路径（兼容 /2048/ 子目录与根目录镜像站）
  function getForumBaseUrl() {
    const probeLink = document.querySelector(
      'a[href*="hack.php?H_name=qiandao"], a[href*="thread.php?fid="], a[href*="u.php?action=show"], a[href*="index.php"]'
    );
    if (probeLink) {
      try {
        const abs = new URL(probeLink.getAttribute('href'), location.href);
        const dirPath = abs.pathname.replace(/[^/]*$/, '');
        return abs.origin + dirPath;
      } catch (_) {}
    }
    const subMatch = location.pathname.match(/^(\/2048\/)/i);
    if (subMatch) {
      return location.origin + subMatch[1];
    }
    return location.origin + location.pathname.replace(/[^/]*$/, '');
  }

  const FORUM_BASE = getForumBaseUrl();

  function forumUrl(relativePath) {
    return new URL(relativePath, FORUM_BASE).toString();
  }

  try {
    GM_setValue(STORAGE_KEYS.LAST_HOST, FORUM_BASE);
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

  function showToast(msg, type = 'info', duration = 2600) {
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
    }, duration);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ============================================================
  // 3. 样式注入（独立命名空间）
  // ============================================================
  GM_addStyle(`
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

    .hjd-helper-panel {
      position: fixed;
      top: 38px;
      right: 16px;
      width: 320px;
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
    .hjd-helper-qd-row {
      margin-top: 6px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11.5px;
      color: #5a7084;
      gap: 6px;
    }
    .hjd-helper-mini-link {
      color: #15598a !important;
      text-decoration: underline !important;
      cursor: pointer;
      background: none;
      border: none;
      padding: 0;
      font-size: 11.5px;
      white-space: nowrap;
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
    .hjd-helper-beta-tag {
      display: inline-block;
      padding: 0 5px;
      font-size: 10px;
      border-radius: 4px;
      background: #eef4fa;
      color: #506c85;
      border: 1px solid #d0e1f0;
      margin-left: 4px;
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
      cursor: pointer;
    }
    .hjd-helper-link-chip:hover {
      background: #e1effa;
    }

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
      width: 400px;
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

    .hjd-helper-qd-tip {
      clear: both;
      display: block;
      margin: 0;
      padding: 9px 12px;
      background: #eef7fe;
      border: 1px solid #b5d6f0;
      border-radius: 6px;
      font-size: 12.5px;
      color: #154e78;
      text-align: left;
      line-height: 1.55;
      box-sizing: border-box;
    }
    .hjd-helper-qd-highlight {
      box-shadow: 0 0 0 3px rgba(27, 114, 175, 0.35) !important;
      font-weight: 700 !important;
    }

    #hjd-helper-toast-wrap {
      position: fixed;
      bottom: 22px;
      right: 22px;
      z-index: 100002;
      display: flex;
      flex-direction: column;
      gap: 8px;
      pointer-events: none;
    }
    .hjd-helper-toast {
      background: #17344d;
      color: #ffffff;
      padding: 9px 14px;
      border-radius: 6px;
      font-size: 12.5px;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.2);
      transition: opacity 0.25s ease, transform 0.25s ease;
      max-width: 360px;
    }
    .hjd-helper-toast-ok { background: #19743b; }
    .hjd-helper-toast-warn { background: #b55400; }
    .hjd-helper-toast-hide { opacity: 0; transform: translateY(6px); }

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
    const rawUid =
      (typeof PAGE_WINDOW.winduid === 'string' && /^\d+$/.test(PAGE_WINDOW.winduid) && PAGE_WINDOW.winduid) ||
      (document.body.innerHTML.match(/var\s+winduid\s*=\s*'(\d+)'/) || [])[1] ||
      '';
    const isLoggedIn = !!quitLink || (rawUid !== '' && rawUid !== '0');
    const usernameEl = document.querySelector('#td_userinfomore');
    let username =
      (typeof PAGE_WINDOW.windid === 'string' && PAGE_WINDOW.windid) ||
      (document.body.innerHTML.match(/var\s+windid\s*=\s*'([^']+)'/) || [])[1] ||
      (usernameEl ? usernameEl.textContent.trim() : '');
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
      uid: rawUid,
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
      const resp = await fetch(forumUrl('userpay.php'), { credentials: 'include' });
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
  // 5. 每日签到状态探测 + 一键预选心情拉起滑块弹窗（滑块由用户手动完成）
  // ============================================================
  function getSigninCache(uid) {
    if (!uid) return null;
    try {
      const cache = GM_getValue(STORAGE_KEYS.SIGNIN_CACHE, null);
      if (cache && cache.uid === uid && cache.date === getTodayKey() && (cache.status === 'signed' || cache.status === 'unsigned')) {
        return cache;
      }
    } catch (_) {}
    return null;
  }

  function saveSigninCache(uid, parsed) {
    if (!uid || (parsed.status !== 'signed' && parsed.status !== 'unsigned')) {
      return;
    }
    try {
      GM_setValue(STORAGE_KEYS.SIGNIN_CACHE, {
        uid,
        date: getTodayKey(),
        ts: Date.now(),
        ...parsed,
      });
    } catch (_) {}
  }

  function parseSigninHtml(html) {
    try {
      const doc = new DOMParser().parseFromString(html, 'text/html');

      // 优先精准定位「签到服务台」标题行紧邻的下一个 <tr>，彻底隔离下方的「签到月天数排行榜」
      let serviceText = '';
      for (const tr of doc.querySelectorAll('tr')) {
        const headerText = (tr.textContent || '').replace(/\s+/g, ' ').trim();
        if (headerText === '签到服务台' || (/^签到服务台\b/.test(headerText) && headerText.length <= 20)) {
          const nextTr = tr.nextElementSibling;
          if (nextTr) {
            serviceText = (nextTr.textContent || '').replace(/\s+/g, ' ').trim();
            break;
          }
        }
      }

      // 兜底：若页面是签到提交后的纯提示页（无「签到服务台」表头），移除排行榜表格后再读提示文案
      if (!serviceText) {
        const clone = doc.body ? doc.body.cloneNode(true) : null;
        if (clone) {
          clone.querySelectorAll('script, style').forEach((el) => el.remove());
          // 移除所有排行榜数据行（含“总天数 / 月天数 / 签到月天数排行榜”的表）
          clone.querySelectorAll('table').forEach((tbl) => {
            if (/签到月天数排行榜|签到总天数排行榜/.test(tbl.textContent || '')) {
              tbl.remove();
            }
          });
          serviceText = (clone.textContent || '').replace(/\s+/g, ' ').trim();
        }
      }

      const totalDays = (serviceText.match(/累计已签到\s*[:：]?\s*(\d+)\s*天/) || [])[1] || '';
      const lastTime =
        (serviceText.match(/上次签到(?:时间)?\s*[:：]?\s*(\d{4}-\d{2}-\d{2}(?:\s+\d{2}:\d{2})?)/) || [])[1] || '';

      if (/从未签到过|从未签到|今天未签到|今日未签到|您今天还没有签到/.test(serviceText)) {
        return { status: 'unsigned', totalDays, lastTime };
      }
      if (/今天已签到|今日已签到|已经签到|签到成功|恭喜您签到/.test(serviceText)) {
        return { status: 'signed', totalDays, lastTime };
      }
      if (doc.querySelector('form[name="form2"] input[name="qdxq"], form[name="form_mobile"] input[name="qdxq"]')) {
        return { status: 'unsigned', totalDays, lastTime };
      }
    } catch (_) {}
    return { status: 'unknown', totalDays: '', lastTime: '' };
  }

  async function checkSigninStatus(uid, force = false) {
    if (!uid) return { status: 'unknown', totalDays: '', lastTime: '' };

    // 如果当前就在签到页，直接解析当前页面 DOM，零额外请求
    if (/H_name=qiandao/i.test(location.search)) {
      const parsed = parseSigninHtml(document.documentElement.outerHTML);
      if (parsed.status !== 'unknown') {
        saveSigninCache(uid, parsed);
        return { uid, date: getTodayKey(), ts: Date.now(), ...parsed };
      }
    }

    const cached = getSigninCache(uid);
    if (!force && cached) {
      if (cached.status === 'signed' || Date.now() - cached.ts < 5 * 60 * 1000) {
        return cached;
      }
    }

    try {
      const resp = await fetch(forumUrl('hack.php?H_name=qiandao'), { credentials: 'include' });
      if (!resp.ok) return { status: 'unknown', totalDays: '', lastTime: '' };
      const html = await resp.text();
      const parsed = parseSigninHtml(html);
      saveSigninCache(uid, parsed);
      return { uid, date: getTodayKey(), ts: Date.now(), ...parsed };
    } catch (_) {
      return { status: 'unknown', totalDays: '', lastTime: '' };
    }
  }

  function pickVisibleCheckinButton() {
    const pcBtn = document.querySelector('#submit_bbb');
    const mobBtn = document.querySelector('#submit_aaa');
    const isVisible = (el) => !!el && !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
    if (isVisible(pcBtn)) return { btn: pcBtn, form: pcBtn.closest('form'), mode: 'pc' };
    if (isVisible(mobBtn)) return { btn: mobBtn, form: mobBtn.closest('form'), mode: 'mobile' };
    if (pcBtn) return { btn: pcBtn, form: pcBtn.closest('form'), mode: 'pc' };
    if (mobBtn) return { btn: mobBtn, form: mobBtn.closest('form'), mode: 'mobile' };
    return null;
  }

  function triggerCheckinCaptchaPopup(target) {
    if (!target || !target.btn) return;
    let attempts = 0;
    const maxAttempts = 25; // 最多等 5 秒待腾讯滑块脚本加载就绪
    const timer = setInterval(() => {
      attempts += 1;
      const ready = typeof PAGE_WINDOW.TencentCaptcha === 'function' || typeof PAGE_WINDOW.qdCaptchaStart === 'function';
      if (ready || attempts >= maxAttempts) {
        clearInterval(timer);
        if (!ready) {
          showToast('滑块组件加载较慢，请手动点击「开始签到」按钮', 'warn', 3500);
          return;
        }
        try {
          target.btn.click();
          showToast('✅ 已自动选好心情并打开滑块，手动滑动一下即可完成签到！', 'ok', 4200);
        } catch (_) {
          showToast('已选好心情，请手动点击「开始签到」完成滑块验证', 'info', 3500);
        }
      }
    }, 200);
  }

  function enhanceQiandaoPage(userState, settings) {
    if (!/H_name=qiandao/i.test(location.search)) return;

    const parsed = parseSigninHtml(document.documentElement.outerHTML);
    if (userState.uid && parsed.status !== 'unknown') {
      saveSigninCache(userState.uid, parsed);
    }

    if (parsed.status !== 'unsigned') return;

    // 自动预选默认心情「开心」(kx)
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
            '<strong>⚡ 自动签到助手：</strong>已为你自动勾选「开心」心情并准备就绪，只需<strong>手动滑动一下滑块</strong>即可完成签到！（签到前需先在 <a href="' +
            escapeHtml(forumUrl('thread.php?fid=57')) +
            '" style="color:#15598a;text-decoration:underline;font-weight:600;">聚友客栈</a> 正常回复 1 帖）';
          const table = form.querySelector('table');
          if (table) {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.style.cssText = 'padding: 6px 12px 12px; border: none; background: transparent;';
            td.appendChild(tip);
            tr.appendChild(td);
            (table.tBodies[0] || table).appendChild(tr);
          } else {
            form.appendChild(tip);
          }
        }
      }
    }

    // 来自顶栏「去签到/今日未签」的意图（#hjd-auto-checkin）或开启自动拉起时，自动点击签到按钮弹出官方滑块窗口
    const wantAutoPopup = location.hash === '#hjd-auto-checkin' || settings.autoOpenCaptcha;
    const guardKey = `hjd_qd_popup_${getTodayKey()}_${userState.uid || 'guest'}`;
    const alreadyTriggered = location.hash !== '#hjd-auto-checkin' && sessionStorage.getItem(guardKey) === '1';

    if (wantAutoPopup && !alreadyTriggered) {
      sessionStorage.setItem(guardKey, '1');
      if (location.hash === '#hjd-auto-checkin') {
        try {
          history.replaceState(null, '', location.pathname + location.search);
        } catch (_) {}
      }
      const target = pickVisibleCheckinButton();
      if (target) {
        triggerCheckinCaptchaPopup(target);
      }
    }
  }

  // ============================================================
  // 6. 自动评论助手（功能预告占位，暂未开发）
  // ============================================================
  function showAutoCommentComingSoonModal() {
    document.querySelector('.hjd-helper-modal-mask')?.remove();
    const mask = document.createElement('div');
    mask.className = 'hjd-helper-modal-mask';

    const modal = document.createElement('div');
    modal.className = 'hjd-helper-modal';
    modal.innerHTML = `
      <h4>💬 自动评论助手（功能暂未开发）</h4>
      <p style="margin:0 0 8px;">自动评论 / 自动回复功能当前<strong>暂未开放</strong>，正在评估与适配论坛防灌水风控规则，避免误触禁言风险，敬请期待后续版本更新。</p>
      <p style="margin:0;font-size:12px;color:#526a80;">💡 提示：每日签到前只需前往「聚友客栈」认真手动回复 1 帖即可满足签到条件。</p>
      <div class="hjd-helper-modal-actions">
        <a class="hjd-helper-btn hjd-helper-btn-ghost" href="${escapeHtml(forumUrl('thread.php?fid=57'))}">去聚友客栈回帖</a>
        <button type="button" class="hjd-helper-btn" data-act="close">我知道了</button>
      </div>
    `;

    mask.appendChild(modal);
    mask.addEventListener('click', (e) => {
      if (e.target === mask || e.target.closest('[data-act="close"]')) {
        mask.remove();
      }
    });
    document.body.appendChild(mask);
  }

  function mountAutoCommentPlaceholderOnThread() {
    if (!/read\.php/i.test(location.pathname)) return;
    const replyForm = document.querySelector('form[name="FORM"]');
    if (!replyForm || replyForm.querySelector('.hjd-helper-autocomment-btn')) return;

    const submitBtn = replyForm.querySelector('input[type="submit"], button[type="submit"]');
    if (!submitBtn || !submitBtn.parentElement) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hjd-helper-btn hjd-helper-btn-ghost hjd-helper-autocomment-btn';
    btn.style.marginLeft = '8px';
    btn.textContent = '💬 自动评论（开发中）';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      showAutoCommentComingSoonModal();
    });
    submitBtn.insertAdjacentElement('afterend', btn);
  }

  // ============================================================
  // 7. 清爽去广告（精准隐藏 AD_MANA 广告位，可无损还原）
  // ============================================================
  const AD_COMMENT_BLOCKLIST = [
    /^index_fid\d+_(td|th)$/i,
    /^thread_recs$/i,
    /^tmc_nav_\d+$/i,
    /^read_recs_\d+$/i,
    /^read_nav$/i,
  ];

  function markAdNodesOnce() {
    document.querySelectorAll('a[name="temp_ad_adcontrol"]').forEach((a) => {
      const container = a.closest('.nav-container') || a.closest('.nav-item') || a;
      container.classList.add('hjd-helper-ad-hidden');
    });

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
      if (/^index_fid\d+_/i.test(item.name)) {
        const tr = item.node.parentElement?.closest('tr');
        if (tr && !tr.querySelector('a[href*="thread.php?fid="]')) {
          tr.classList.add('hjd-helper-ad-hidden');
        }
      }
    }

    document.querySelectorAll('.new_topbar_right li a').forEach((a) => {
      const txt = (a.textContent || '').trim();
      const href = a.getAttribute('href') || '';
      const isUtility = /地址发布|发布页|发布器|APP|下载/i.test(txt);
      const isExternal = /^https?:\/\//i.test(href) && !href.startsWith(location.origin);
      if (isExternal && !isUtility) {
        (a.closest('li') || a).classList.add('hjd-helper-ad-hidden');
      }
    });
  }

  function applyAdClean(enabled) {
    document.documentElement.classList.toggle('hjd-helper-adclean', !!enabled);
  }

  // ============================================================
  // 8. 帖子页：BT 特征全码 / rmdown 一键磁力链 & 网盘提取
  // ============================================================
  function extractThreadResources() {
    const contentEl = document.querySelector('#read_tpc, .tpc_content');
    if (!contentEl) return { magnets: [], pans: [] };

    const rawText = contentEl.textContent || '';
    const magnetMap = new Map();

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

    const hashPatterns = [
      /(?:特征全码|特征码|特徵全碼|Hash|BTIH)[^a-fA-F0-9]{0,12}([a-fA-F0-9]{40})(?![a-fA-F0-9])/gi,
      /(?<![a-fA-F0-9=])([a-fA-F0-9]{40})(?![a-fA-F0-9])/gm,
    ];
    for (const re of hashPatterns) {
      for (const m of rawText.matchAll(re)) {
        const hash = m[1].toUpperCase();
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
  // 9. 付费帖 / 付费附件余额核对 + 防误扣确认 + 搜索页威望进度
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
      <h4>付费附件防误扣确认</h4>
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

    const pageHasRicePrice =
      /米粒/.test(document.querySelector('#wmsjsell_new_hide')?.textContent || '') ||
      [...document.querySelectorAll('.attach-card, ignore_js_op[id^="att_"]')].some((el) =>
        /米粒/.test(el.textContent || '')
      );
    if (pageHasRicePrice && userState.isLoggedIn && userState.rice == null) {
      userState.rice = await fetchRiceBalance(userState.uid);
    }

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
  // 10. 自动版本检测（仅比对 @version 字符串，不加载远程代码）与更新页
  // ============================================================
  function compareSemver(remote, local) {
    const r = String(remote || '').split('.').map((n) => parseInt(n, 10) || 0);
    const l = String(local || '').split('.').map((n) => parseInt(n, 10) || 0);
    const len = Math.max(r.length, l.length);
    for (let i = 0; i < len; i++) {
      const rv = r[i] || 0;
      const lv = l[i] || 0;
      if (rv > lv) return 1;
      if (rv < lv) return -1;
    }
    return 0;
  }

  function getCachedUpdateInfo() {
    try {
      const cache = GM_getValue(STORAGE_KEYS.UPDATE_CACHE, null);
      if (cache && typeof cache === 'object' && cache.ts) {
        return cache;
      }
    } catch (_) {}
    return null;
  }

  function fetchRemoteVersion() {
    return new Promise((resolve) => {
      const extract = (text) => {
        const head = String(text || '').slice(0, 1500);
        const m = head.match(/^\s*\/\/\s*@version\s+([0-9]+(?:\.[0-9]+)*)/m);
        return m ? m[1] : null;
      };

      if (typeof GM_xmlhttpRequest === 'function') {
        try {
          GM_xmlhttpRequest({
            method: 'GET',
            url: `${UPDATE_META_URL}?t=${Date.now()}`,
            timeout: 8000,
            onload: (res) => {
              if (res.status >= 200 && res.status < 300) {
                resolve(extract(res.responseText));
              } else {
                resolve(null);
              }
            },
            onerror: () => resolve(null),
            ontimeout: () => resolve(null),
          });
          return;
        } catch (_) {}
      }
      resolve(null);
    });
  }

  async function checkScriptUpdate(force = false) {
    const cached = getCachedUpdateInfo();
    if (!force && cached && Date.now() - cached.ts < UPDATE_CHECK_INTERVAL_MS) {
      const hasUpdate = !!cached.remoteVersion && compareSemver(cached.remoteVersion, SCRIPT_VERSION) > 0;
      return { checked: true, remoteVersion: cached.remoteVersion || SCRIPT_VERSION, hasUpdate };
    }

    const remoteVersion = await fetchRemoteVersion();
    if (!remoteVersion) {
      return { checked: false, remoteVersion: cached?.remoteVersion || null, hasUpdate: false };
    }

    const record = { remoteVersion, ts: Date.now() };
    try {
      GM_setValue(STORAGE_KEYS.UPDATE_CACHE, record);
    } catch (_) {}

    return {
      checked: true,
      remoteVersion,
      hasUpdate: compareSemver(remoteVersion, SCRIPT_VERSION) > 0,
    };
  }

  function openUpdatePage() {
    window.open(UPDATE_PAGE_URL, '_blank', 'noopener,noreferrer');
  }

  function showUpdateModal(remoteVersion) {
    document.querySelector('.hjd-helper-modal-mask')?.remove();
    const mask = document.createElement('div');
    mask.className = 'hjd-helper-modal-mask';

    const modal = document.createElement('div');
    modal.className = 'hjd-helper-modal';
    modal.innerHTML = `
      <h4>🆕 发现新版本 v${escapeHtml(remoteVersion)}</h4>
      <p style="margin:0 0 8px;">当前已安装版本：<strong>v${escapeHtml(SCRIPT_VERSION)}</strong> → 最新可用版本：<strong style="color:#19743b;">v${escapeHtml(remoteVersion)}</strong></p>
      <p style="margin:0;font-size:12px;color:#526a80;">你可以前往 Sleazy Fork 主页查看更新日志并一键升级，或直接通过 GitHub Raw 链接唤起油猴更新窗口。</p>
      <div class="hjd-helper-modal-actions">
        <button type="button" class="hjd-helper-btn hjd-helper-btn-ghost" data-act="close">稍后</button>
        <a class="hjd-helper-btn hjd-helper-btn-ghost" href="${escapeHtml(UPDATE_META_URL)}" target="_blank" rel="noopener noreferrer">GitHub 直链更新</a>
        <a class="hjd-helper-btn" href="${escapeHtml(UPDATE_PAGE_URL)}" target="_blank" rel="noopener noreferrer">打开 Sleazy Fork 更新页</a>
      </div>
    `;

    mask.appendChild(modal);
    mask.addEventListener('click', (e) => {
      if (e.target === mask || e.target.closest('[data-act="close"]')) {
        mask.remove();
      }
    });
    document.body.appendChild(mask);
  }

  // ============================================================
  // 11. 顶栏轻胶囊 + 设置/资产面板 + 油猴菜单
  // ============================================================
  function mountTopbarAndPanel(userState, settings, signinState, updateState) {
    const topbarLeft = document.querySelector('.new_topbar_left');
    if (!topbarLeft || !settings.topbarBadge) return { refreshUpdateUi: () => {} };
    if (topbarLeft.querySelector('.hjd-helper-pill-group')) return { refreshUpdateUi: () => {} };

    const checkinAutoUrl = forumUrl('hack.php?H_name=qiandao') + '#hjd-auto-checkin';

    const group = document.createElement('span');
    group.className = 'hjd-helper-pill-group';

    let qdPill = null;
    function updateQdPill() {
      if (!qdPill) return;
      qdPill.href = checkinAutoUrl;
      if (signinState.status === 'unsigned') {
        qdPill.className = 'hjd-helper-pill hjd-helper-pill-warn';
        qdPill.innerHTML = '<span class="hjd-helper-dot"></span>⚡ 一键去签到';
        qdPill.title = '点击自动预选心情并拉起滑块，滑动一下即可签到';
      } else if (signinState.status === 'signed') {
        qdPill.className = 'hjd-helper-pill hjd-helper-pill-ok hjd-helper-hide-sm';
        qdPill.textContent = '✓ 已签';
        qdPill.title = signinState.totalDays ? `累计已签到 ${signinState.totalDays} 天` : '今日已完成签到';
      } else {
        qdPill.className = 'hjd-helper-pill hjd-helper-hide-sm';
        qdPill.textContent = '⚡ 去签到';
        qdPill.title = '点击前往签到页并自动预选心情拉起滑块';
      }
    }

    if (userState.isLoggedIn && settings.signinRemind) {
      qdPill = document.createElement('a');
      qdPill.id = 'hjd-helper-qd-pill';
      updateQdPill();
      group.appendChild(qdPill);
    }

    if (userState.isLoggedIn && userState.gold != null) {
      const prog = getLevelProgress(userState.prestige);
      const assetPill = document.createElement('button');
      assetPill.type = 'button';
      assetPill.className = 'hjd-helper-pill hjd-helper-hide-sm';
      const tierHint = prog.next ? `距${prog.next.name}差${prog.remain}` : prog.current.name;
      assetPill.textContent = `💰${userState.gold} · ⭐${userState.prestige ?? 0} (${tierHint})`;
      assetPill.title = '点击展开 2048 超级助手面板';
      assetPill.addEventListener('click', (e) => {
        e.stopPropagation();
        togglePanel();
      });
      group.appendChild(assetPill);
    }

    const homePill = document.createElement('a');
    homePill.className = 'hjd-helper-pill hjd-helper-hide-sm';
    homePill.href = LINKS.homePortal('topbar_home');
    homePill.target = '_blank';
    homePill.rel = 'noopener noreferrer';
    homePill.textContent = '🏠 防失联';
    homePill.title = '打开 2048 永久回家导航页（域名变更不失联）';
    group.appendChild(homePill);

    // 发现新版本时才显示的顶栏更新胶囊（平时隐藏不占空间）
    const updatePill = document.createElement('button');
    updatePill.type = 'button';
    updatePill.id = 'hjd-helper-update-pill';
    updatePill.className = 'hjd-helper-pill hjd-helper-pill-warn';
    updatePill.style.display = 'none';
    updatePill.addEventListener('click', (e) => {
      e.stopPropagation();
      if (updateState.remoteVersion && updateState.hasUpdate) {
        showUpdateModal(updateState.remoteVersion);
      } else {
        openUpdatePage();
      }
    });
    group.appendChild(updatePill);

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

    const panel = document.createElement('div');
    panel.className = 'hjd-helper-panel';
    panel.id = 'hjd-helper-panel';
    panel.addEventListener('click', (e) => e.stopPropagation());
    document.body.appendChild(panel);

    document.addEventListener('click', () => {
      panel.classList.remove('open');
    });

    function refreshUpdateUi() {
      if (updateState.hasUpdate && updateState.remoteVersion) {
        updatePill.style.display = 'inline-flex';
        updatePill.textContent = `🆕 v${updateState.remoteVersion}`;
        updatePill.title = `发现新版本 v${updateState.remoteVersion}，点击打开更新页`;
      } else {
        updatePill.style.display = 'none';
      }
      if (panel.classList.contains('open')) {
        renderPanelContent();
      }
    }

    async function runManualUpdateCheck() {
      showToast('正在检查新版本...', 'info', 1500);
      const res = await checkScriptUpdate(true);
      Object.assign(updateState, res);
      refreshUpdateUi();
      if (!res.checked) {
        showToast('版本检查失败，正在为你打开更新页...', 'warn', 2600);
        openUpdatePage();
      } else if (res.hasUpdate) {
        showUpdateModal(res.remoteVersion);
      } else {
        showToast(`当前已是最新版本 v${SCRIPT_VERSION}`, 'ok');
      }
    }

    function getSigninSummaryHtml() {
      if (signinState.status === 'signed') {
        const extra = signinState.totalDays ? `（累计 ${escapeHtml(signinState.totalDays)} 天）` : '';
        return `<span>签到状态：<strong style="color:#19743b;">今日已签到</strong>${extra}</span>` +
          `<button type="button" class="hjd-helper-mini-link" data-act="refresh-qd">刷新</button>`;
      }
      if (signinState.status === 'unsigned') {
        return `<span>签到状态：<strong style="color:#b55400;">今日未签到</strong></span>` +
          `<a class="hjd-helper-mini-link" href="${escapeHtml(checkinAutoUrl)}">⚡ 一键去签到</a>`;
      }
      return `<span>签到状态：待检测</span>` +
        `<button type="button" class="hjd-helper-mini-link" data-act="refresh-qd">重新检测</button>`;
    }

    function renderPanelContent() {
      const prog = getLevelProgress(userState.prestige);
      const riceText = userState.rice != null ? String(userState.rice) : '点击查';
      const updateBadgeHtml =
        updateState.hasUpdate && updateState.remoteVersion
          ? `<button type="button" class="hjd-helper-pill hjd-helper-pill-warn" style="padding:0 6px;font-size:11px;" data-act="open-update">🆕 v${escapeHtml(updateState.remoteVersion)} 去更新</button>`
          : `<button type="button" class="hjd-helper-mini-link" data-act="check-update" title="立即检查脚本新版本">检查更新</button>`;

      panel.innerHTML = `
        <div class="hjd-helper-panel-hd">
          <span style="display:inline-flex;align-items:center;gap:6px;">
            <span>🚀 2048 超级助手 v${SCRIPT_VERSION}</span>
            ${updateBadgeHtml}
          </span>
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
            <div class="hjd-helper-qd-row" id="hjd-helper-qd-row">${getSigninSummaryHtml()}</div>
          </div>
        `
            : `<div style="margin-bottom:10px;color:#5a7084;">当前未登录，登录后可自动展示资产与升级进度。</div>`
        }
        <div class="hjd-helper-switches">
          <label class="hjd-helper-switch">
            <span>🧹 清爽去广告（屏蔽横幅广告与推广导航）</span>
            <input type="checkbox" data-setting="adClean" ${settings.adClean ? 'checked' : ''} />
          </label>
          <label class="hjd-helper-switch">
            <span>⚡ 去签到自动选心情并打开滑块弹窗</span>
            <input type="checkbox" data-setting="autoOpenCaptcha" ${settings.autoOpenCaptcha ? 'checked' : ''} />
          </label>
          <label class="hjd-helper-switch">
            <span>🧲 帖子页一键磁力链 / 网盘提取条</span>
            <input type="checkbox" data-setting="magnetBar" ${settings.magnetBar ? 'checked' : ''} />
          </label>
          <label class="hjd-helper-switch">
            <span>🛡 付费附件防误扣二次确认</span>
            <input type="checkbox" data-setting="payGuard" ${settings.payGuard ? 'checked' : ''} />
          </label>
          <label class="hjd-helper-switch" data-act="auto-comment-soon">
            <span>💬 自动评论助手<span class="hjd-helper-beta-tag">开发中</span></span>
            <input type="checkbox" />
          </label>
        </div>
        <div class="hjd-helper-panel-links">
          <a class="hjd-helper-link-chip" href="${escapeHtml(LINKS.homePortal('panel_home'))}" target="_blank" rel="noopener noreferrer">🏠 永久回家导航</a>
          <a class="hjd-helper-link-chip" href="${escapeHtml(LINKS.freeGuide('panel_guide'))}" target="_blank" rel="noopener noreferrer">📖 威望/米粒攻略</a>
          <a class="hjd-helper-link-chip" href="${escapeHtml(LINKS.shopHome('panel_shop'))}" target="_blank" rel="noopener noreferrer">⚡ 账号与金币参考</a>
          <a class="hjd-helper-link-chip" href="${escapeHtml(UPDATE_PAGE_URL)}" target="_blank" rel="noopener noreferrer">⬆ 打开更新页</a>
        </div>
      `;

      panel.querySelector('[data-act="close"]')?.addEventListener('click', () => {
        panel.classList.remove('open');
      });

      panel.querySelector('[data-act="open-update"]')?.addEventListener('click', () => {
        panel.classList.remove('open');
        showUpdateModal(updateState.remoteVersion);
      });

      panel.querySelector('[data-act="check-update"]')?.addEventListener('click', () => {
        runManualUpdateCheck();
      });

      panel.querySelector('[data-act="load-rice"]')?.addEventListener('click', async () => {
        const valEl = panel.querySelector('#hjd-helper-rice-val');
        if (valEl) valEl.textContent = '...';
        const rice = await fetchRiceBalance(userState.uid, true);
        userState.rice = rice;
        if (valEl) valEl.textContent = rice != null ? String(rice) : '获取失败';
      });

      const bindRefreshQd = () => {
        panel.querySelector('[data-act="refresh-qd"]')?.addEventListener('click', async () => {
          const rowEl = panel.querySelector('#hjd-helper-qd-row');
          if (rowEl) rowEl.innerHTML = '<span>签到状态：检测中...</span>';
          const fresh = await checkSigninStatus(userState.uid, true);
          Object.assign(signinState, fresh);
          updateQdPill();
          if (rowEl) {
            rowEl.innerHTML = getSigninSummaryHtml();
            bindRefreshQd();
          }
        });
      };
      bindRefreshQd();

      panel.querySelector('[data-act="auto-comment-soon"] input')?.addEventListener('change', (e) => {
        e.target.checked = false;
        panel.classList.remove('open');
        showAutoCommentComingSoonModal();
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
            showToast('设置已保存', 'ok');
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
        if (userState.isLoggedIn && signinState.status === 'unknown') {
          checkSigninStatus(userState.uid, true).then((fresh) => {
            Object.assign(signinState, fresh);
            updateQdPill();
            if (panel.classList.contains('open')) {
              renderPanelContent();
            }
          });
        }
      }
      panel.classList.toggle('open', willOpen);
    }

    refreshUpdateUi();
    return { refreshUpdateUi, runManualUpdateCheck };
  }

  function registerMenus(userState, settings, onManualCheckUpdate) {
    if (typeof GM_registerMenuCommand !== 'function') return;

    GM_registerMenuCommand('🏠 打开 2048 永久回家导航（防失联）', () => {
      window.open(LINKS.homePortal('menu_home'), '_blank', 'noopener,noreferrer');
    });
    GM_registerMenuCommand('⚡ 一键前往每日签到（自动选心情拉起滑块）', () => {
      window.location.href = forumUrl('hack.php?H_name=qiandao') + '#hjd-auto-checkin';
    });
    GM_registerMenuCommand('💬 自动评论助手（开发中）', () => {
      showAutoCommentComingSoonModal();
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
    GM_registerMenuCommand('⬆ 检查脚本更新', () => {
      onManualCheckUpdate();
    });
    GM_registerMenuCommand('🌐 打开脚本更新页（Sleazy Fork）', () => {
      openUpdatePage();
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
  // 12. 启动入口
  // ============================================================
  async function bootstrap() {
    const settings = loadSettings();
    const userState = readInlineUserState();

    markAdNodesOnce();
    applyAdClean(settings.adClean);

    const cachedRice = getCachedRice(userState.uid);
    if (cachedRice) {
      userState.rice = cachedRice.rice;
    }

    const updateState = { checked: false, remoteVersion: null, hasUpdate: false };
    let uiHandle = { refreshUpdateUi: () => {}, runManualUpdateCheck: null };

    const manualUpdateHandler = async () => {
      if (uiHandle.runManualUpdateCheck) {
        await uiHandle.runManualUpdateCheck();
        return;
      }
      const res = await checkScriptUpdate(true);
      Object.assign(updateState, res);
      if (!res.checked) {
        openUpdatePage();
      } else if (res.hasUpdate) {
        showUpdateModal(res.remoteVersion);
      } else {
        showToast(`当前已是最新版本 v${SCRIPT_VERSION}`, 'ok');
      }
    };

    registerMenus(userState, settings, manualUpdateHandler);

    enhanceQiandaoPage(userState, settings);
    renderMagnetBar(settings);
    enhanceSearchNotice(userState);
    mountAutoCommentPlaceholderOnThread();

    const signinPromise = userState.isLoggedIn
      ? checkSigninStatus(userState.uid)
      : Promise.resolve({ status: 'unknown', totalDays: '', lastTime: '' });

    const [signinState] = await Promise.all([
      signinPromise,
      enhancePaidAreas(userState, settings),
    ]);

    uiHandle = mountTopbarAndPanel(userState, settings, signinState, updateState);

    // 后台非阻塞静默查版本（24 小时最多 1 次）
    checkScriptUpdate(false).then((res) => {
      Object.assign(updateState, res);
      uiHandle.refreshUpdateUi();
    });
  }

  bootstrap();
})();
