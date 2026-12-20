<script setup lang="ts">
import { withBase } from 'vitepress'

defineProps<{
  module: 'info' | 'repo'
  active: 'home' | 'archive' | 'categories'
}>()
</script>

<template>
  <nav class="fb-module-subnav" :aria-label="module === 'info' ? 'Info 频道导航' : 'Repo 频道导航'">
    <div class="fb-subnav-tabs">
      <template v-if="module === 'info'">
        <a
          :href="withBase('/info.html')"
          class="fb-subnav-tab"
          :class="{ active: active === 'home' }"
        >
          Info 每日列表
        </a>
        <a
          :href="withBase('/archive.html')"
          class="fb-subnav-tab"
          :class="{ active: active === 'archive' }"
        >
          时间线归档
        </a>
        <a
          :href="withBase('/topics.html')"
          class="fb-subnav-tab"
          :class="{ active: active === 'categories' }"
        >
          专题分类
        </a>
      </template>

      <template v-else>
        <a
          :href="withBase('/repos/')"
          class="fb-subnav-tab"
          :class="{ active: active === 'home' }"
        >
          Repo 每日推荐
        </a>
        <a
          :href="withBase('/repos/archive.html')"
          class="fb-subnav-tab"
          :class="{ active: active === 'archive' }"
        >
          时间线归档
        </a>
        <a
          :href="withBase('/repos/categories.html')"
          class="fb-subnav-tab"
          :class="{ active: active === 'categories' }"
        >
          项目分类
        </a>
      </template>
    </div>

    <a
      :href="withBase(module === 'info' ? '/repos/' : '/info.html')"
      class="fb-subnav-switch"
    >
      {{ module === 'info' ? '切换到 Repo 开源项目 →' : '切换到 Info 资讯日报 →' }}
    </a>
  </nav>
</template>
