<script setup>
import { RouterLink, RouterView, useRoute } from 'vue-router'
import { computed } from 'vue'

const route = useRoute()
const isAdmin = computed(() => route.path.startsWith('/admin'))
</script>

<template>
  <div class="site-wrapper">
    <!-- 背景装饰 -->
    <div class="bg-ink" aria-hidden="true">
      <div class="ink-blob ink-blob-1"></div>
      <div class="ink-blob ink-blob-2"></div>
      <div class="ink-grain"></div>
    </div>

    <header class="site-header" :class="{ 'header-admin': isAdmin }">
      <div class="header-inner">
        <RouterLink to="/" class="site-logo">
          <span class="logo-mark">墨</span>
          <span class="logo-text">INKLOG</span>
        </RouterLink>
        <nav class="site-nav">
          <RouterLink to="/" class="nav-link" active-class="nav-link--active" exact>首页</RouterLink>
          <RouterLink to="/admin" class="nav-link nav-link--admin" active-class="nav-link--active">
            <span class="admin-dot"></span>管理
          </RouterLink>
        </nav>
      </div>
    </header>

    <RouterView v-slot="{ Component }">
      <Transition name="page" mode="out-in">
        <component :is="Component" />
      </Transition>
    </RouterView>

    <footer class="site-footer">
      <div class="footer-inner">
        <span class="footer-mark">墨</span>
        <span class="footer-copy">用文字留存思想 · Powered by Cloudflare</span>
      </div>
    </footer>
  </div>
</template>

<style>
/* ── Google Fonts ── */
@import url('https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@300;400;600&family=EB+Garamond:ital,wght@0,400;0,600;1,400&family=Courier+Prime&display=swap');

/* ── CSS 变量 ── */
:root {
  --ink:        #1a1814;
  --ink-soft:   #2d2b26;
  --ink-muted:  #5c5850;
  --ink-faint:  #9c9890;
  --paper:      #f5f2eb;
  --paper-warm: #ede9df;
  --paper-mid:  #e0dbd0;
  --gold:       #b8932a;
  --gold-light: #d4aa4a;
  --red-seal:   #c0392b;
  --line:       rgba(26,24,20,.12);
  --shadow:     0 2px 24px rgba(26,24,20,.08);
  --shadow-lg:  0 8px 48px rgba(26,24,20,.14);
  --r:          2px;
  --serif-cn:   'Noto Serif SC', 'STSong', '宋体', serif;
  --serif-en:   'EB Garamond', Georgia, serif;
  --mono:       'Courier Prime', 'Courier New', monospace;
}

/* ── Reset ── */
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

html {
  font-size: 16px;
  scroll-behavior: smooth;
  -webkit-font-smoothing: antialiased;
}

body {
  font-family: var(--serif-cn);
  background: var(--paper);
  color: var(--ink);
  min-height: 100vh;
  overflow-x: hidden;
}

a { color: inherit; text-decoration: none; }
img { max-width: 100%; display: block; }
button { cursor: pointer; font-family: inherit; }

/* ── 背景层 ── */
.site-wrapper {
  position: relative;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.bg-ink {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  overflow: hidden;
}

.ink-blob {
  position: absolute;
  border-radius: 50%;
  filter: blur(80px);
  opacity: .04;
}

.ink-blob-1 {
  width: 600px; height: 600px;
  background: var(--ink);
  top: -200px; right: -100px;
}

.ink-blob-2 {
  width: 400px; height: 400px;
  background: var(--gold);
  bottom: -100px; left: -80px;
  opacity: .06;
}

.ink-grain {
  position: absolute;
  inset: 0;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='1'/%3E%3C/svg%3E");
  opacity: .025;
  mix-blend-mode: multiply;
}

/* ── Header ── */
.site-header {
  position: relative;
  z-index: 10;
  border-bottom: 1px solid var(--line);
  background: rgba(245,242,235,.92);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  position: sticky;
  top: 0;
}

.header-inner {
  max-width: 1100px;
  margin: 0 auto;
  padding: 0 2rem;
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.site-logo {
  display: flex;
  align-items: center;
  gap: .75rem;
  text-decoration: none;
  transition: opacity .2s;
}

.site-logo:hover { opacity: .75; }

.logo-mark {
  width: 38px; height: 38px;
  background: var(--ink);
  color: var(--paper);
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--serif-cn);
  font-size: 1.2rem;
  font-weight: 600;
  border-radius: 4px;
  position: relative;
  box-shadow: 2px 2px 0 var(--gold);
}

.logo-text {
  font-family: var(--serif-en);
  font-size: 1.1rem;
  letter-spacing: .2em;
  color: var(--ink);
  font-weight: 400;
}

.site-nav {
  display: flex;
  align-items: center;
  gap: 2rem;
}

.nav-link {
  font-size: .85rem;
  letter-spacing: .1em;
  color: var(--ink-muted);
  transition: color .2s;
  display: flex;
  align-items: center;
  gap: .4rem;
  position: relative;
}

.nav-link::after {
  content: '';
  position: absolute;
  bottom: -4px; left: 0; right: 0;
  height: 1px;
  background: var(--gold);
  transform: scaleX(0);
  transform-origin: left;
  transition: transform .25s;
}

.nav-link:hover { color: var(--ink); }
.nav-link:hover::after,
.nav-link--active::after { transform: scaleX(1); }
.nav-link--active { color: var(--ink); }

.admin-dot {
  width: 6px; height: 6px;
  border-radius: 50%;
  background: var(--gold);
  display: inline-block;
}

/* ── Footer ── */
.site-footer {
  position: relative;
  z-index: 1;
  margin-top: auto;
  border-top: 1px solid var(--line);
  padding: 2rem;
}

.footer-inner {
  max-width: 1100px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  gap: 1rem;
  color: var(--ink-faint);
  font-size: .8rem;
  letter-spacing: .05em;
}

.footer-mark {
  font-size: 1rem;
  color: var(--ink-muted);
}

/* ── 页面过渡 ── */
.page-enter-active,
.page-leave-active {
  transition: opacity .25s, transform .25s;
}

.page-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

.page-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

/* ── 通用内容区 ── */
.page-container {
  position: relative;
  z-index: 1;
  max-width: 1100px;
  margin: 0 auto;
  padding: 3rem 2rem 4rem;
  flex: 1;
}

/* ── 分页 ── */
.pagination {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-top: 3rem;
  justify-content: center;
}

.btn-page {
  padding: .5rem 1.25rem;
  border: 1px solid var(--line);
  background: var(--paper);
  color: var(--ink-muted);
  font-family: var(--serif-cn);
  font-size: .85rem;
  letter-spacing: .05em;
  border-radius: var(--r);
  transition: all .2s;
}

.btn-page:hover:not(:disabled) {
  border-color: var(--ink);
  color: var(--ink);
  background: var(--paper-warm);
}

.btn-page:disabled {
  opacity: .3;
  cursor: default;
}

.page-info {
  font-size: .8rem;
  color: var(--ink-faint);
  letter-spacing: .1em;
  min-width: 4rem;
  text-align: center;
}

/* ── 通用按钮 ── */
.btn {
  display: inline-flex;
  align-items: center;
  gap: .5rem;
  padding: .55rem 1.25rem;
  font-family: var(--serif-cn);
  font-size: .85rem;
  letter-spacing: .08em;
  border-radius: var(--r);
  transition: all .2s;
  border: 1px solid transparent;
}

.btn-ink {
  background: var(--ink);
  color: var(--paper);
  border-color: var(--ink);
}
.btn-ink:hover { background: var(--ink-soft); box-shadow: 3px 3px 0 var(--gold); }

.btn-gold {
  background: var(--gold);
  color: var(--paper);
  border-color: var(--gold);
}
.btn-gold:hover { background: var(--gold-light); }

.btn-ghost {
  background: transparent;
  color: var(--ink-muted);
  border-color: var(--line);
}
.btn-ghost:hover { border-color: var(--ink-muted); color: var(--ink); }

.btn-danger {
  background: transparent;
  color: var(--red-seal);
  border-color: rgba(192,57,43,.2);
}
.btn-danger:hover { background: rgba(192,57,43,.06); border-color: var(--red-seal); }

.btn:disabled { opacity: .4; cursor: default; }

/* ── 状态提示 ── */
.state-msg {
  text-align: center;
  padding: 4rem 2rem;
  color: var(--ink-faint);
  font-size: .95rem;
  letter-spacing: .05em;
}

.state-msg .state-icon {
  font-size: 2rem;
  margin-bottom: 1rem;
  display: block;
}

.error-msg {
  color: var(--red-seal);
  font-size: .85rem;
  padding: .6rem .9rem;
  background: rgba(192,57,43,.06);
  border-left: 2px solid var(--red-seal);
  border-radius: var(--r);
}

/* ── 响应式 ── */
@media (max-width: 640px) {
  .header-inner { padding: 0 1.25rem; }
  .page-container { padding: 2rem 1.25rem 3rem; }
  .logo-text { display: none; }
}
</style>
