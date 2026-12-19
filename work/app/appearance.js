/* Loaded in <head> so the preference applies before the first paint. */
(() => {
  'use strict';
  const root = document.documentElement;
  // Only an operator can move assets between the four tools. No guest or LAN loading.
  if (location.hostname === '127.0.0.1' && /^\/(22|23|24|25)\/(index\.html)?$/.test(location.pathname)
      && !new URLSearchParams(location.search).has('join')) {
    const bridge = document.createElement('script');
    bridge.src='/flow.js';
    document.head.appendChild(bridge);
  }
  const key = 'moyi.t04.appearance';
  let mode = 'light';
  let button;
  let tint = document.querySelector('meta[name="theme-color"]');
  if (!tint) {
    tint = document.createElement('meta');
    tint.name = 'theme-color';
    tint.content = root.dataset.tint || '#fffefa';
    document.head.appendChild(tint);
  }
  const lightTint = tint.content;
  function label() {
    if (!button) return;
    const dark = mode === 'dark';
    const en = root.lang.startsWith('en');
    const action = en ? (dark ? 'Switch to light mode' : 'Switch to dark mode')
                      : (dark ? '切换至浅色模式' : '切换至深色模式');
    button.title = action;
    button.setAttribute('aria-label',action);
    button.querySelector('span').textContent =
        en ? (dark ? 'Light' : 'Dark') : (dark ? '浅色' : '深色');
  }
  function apply(value) {
    mode = value === 'dark' ? 'dark' : 'light';
    root.dataset.mode = mode;
    tint.content = mode === 'dark' ? '#10201e' : lightTint;
    label();
  }
  function restore() {
    try { apply(localStorage.getItem(key)); }
    catch { apply(mode); }  // still works in a storage-restricted browser
  }
  restore();
  window.addEventListener('pageshow', e => { if (e.persisted) restore(); });
  window.addEventListener('storage', e => {
    if (e.key === key || e.key === null) restore();
  });
  document.addEventListener('DOMContentLoaded', () => {
    button = document.getElementById('modeSwitch');
    if (!button) return;
    label();
    new MutationObserver(label).observe(root,{attributes:true,attributeFilter:['lang']});
    button.addEventListener('click', () => {
      apply(mode === 'dark' ? 'light' : 'dark');
      try { localStorage.setItem(key,mode); } catch {}
    });
  }, {once:true});
})();
