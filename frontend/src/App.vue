<script setup>
import { RouterLink, RouterView } from 'vue-router'
</script>

<template>
  <header>
    <nav>
      <RouterLink to="/">博客</RouterLink>
      <RouterLink to="/admin">管理</RouterLink>
    </nav>
  </header>

  <main>
    <RouterView />
  </main>
</template>

<style>
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  color: #333;
  background: #fff;
  line-height: 1.6;
}

header {
  border-bottom: 1px solid #eee;
  padding: 1rem 2rem;
}

nav a {
  margin-right: 1.5rem;
  color: #333;
  text-decoration: none;
  font-weight: 500;
}

nav a:hover {
  color: #42b883;
}

nav a.router-link-exact-active {
  color: #42b883;
}

main {
  max-width: 800px;
  margin: 2rem auto;
  padding: 0 1rem;
}
</style>
