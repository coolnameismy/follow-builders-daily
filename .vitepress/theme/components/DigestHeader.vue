<script setup lang="ts">
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'
import { data as digestsData } from '../data/digests.data'

const { page } = useData()

const currentDigest = computed(() => {
  const relPath = page.value.relativePath
  if (!relPath || !relPath.startsWith('digests/')) return null
  return digestsData.digests.find((d) => d.relativePath === relPath) ?? null
})
</script>

<template>
  <div v-if="currentDigest" class="fb-digest-header">
    <nav class="fb-breadcrumb" aria-label="页面路径">
      <a :href="withBase('/')">首页</a>
      <span class="fb-breadcrumb-sep">/</span>
      <a :href="withBase('/info.html')">Info</a>
      <span class="fb-breadcrumb-sep">/</span>
      <a :href="withBase(`/archive.html#month-${currentDigest.monthKey}`)">
        {{ currentDigest.monthLabel }}
      </a>
      <span class="fb-breadcrumb-sep">/</span>
      <span class="fb-breadcrumb-current">{{ currentDigest.date }}</span>
    </nav>

    <div class="fb-digest-meta-row">
      <span class="fb-badge" :class="currentDigest.kind === 'daily' ? 'fb-badge-daily' : 'fb-badge-backfill'">
        {{ currentDigest.kind === 'daily' ? '每日精选' : '历史补录' }}
      </span>
      <span class="fb-meta-item">
        {{ currentDigest.displayDate }} · {{ currentDigest.weekday }}（UTC+8）
      </span>
      <span class="fb-meta-dot" aria-hidden="true">·</span>
      <span class="fb-meta-item">{{ currentDigest.items.length }} 条内容</span>
      <span class="fb-meta-dot" aria-hidden="true">·</span>
      <span class="fb-meta-item">约 {{ currentDigest.readingMinutes }} 分钟阅读</span>
    </div>

    <div v-if="currentDigest.categories.length" class="fb-digest-tags">
      <a
        v-for="cat in currentDigest.categories"
        :key="cat"
        :href="withBase(`/topics.html?category=${encodeURIComponent(cat)}`)"
        class="fb-tag-pill"
      >
        {{ cat }}
      </a>
    </div>
  </div>
</template>
