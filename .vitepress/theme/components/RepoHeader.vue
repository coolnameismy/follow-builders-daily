<script setup lang="ts">
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'
import { data as reposData } from '../data/repos.data'

const { page } = useData()

const currentEntry = computed(() => {
  const relPath = page.value.relativePath
  if (!relPath || !relPath.startsWith('repos/')) return null
  return reposData.entries.find((entry) => entry.relativePath === relPath) ?? null
})
</script>

<template>
  <div v-if="currentEntry" class="fb-digest-header fb-repo-doc-header">
    <nav class="fb-breadcrumb" aria-label="页面路径">
      <a :href="withBase('/')">首页</a>
      <span class="fb-breadcrumb-sep">/</span>
      <a :href="withBase('/repos/')">Repo</a>
      <span class="fb-breadcrumb-sep">/</span>
      <a :href="withBase(`/repos/archive.html#month-${currentEntry.monthKey}`)">
        {{ currentEntry.monthLabel }}
      </a>
      <span class="fb-breadcrumb-sep">/</span>
      <span class="fb-breadcrumb-current">{{ currentEntry.date }}</span>
    </nav>

    <div class="fb-digest-meta-row">
      <span class="fb-badge fb-badge-repo">Agent 开源精选</span>
      <span class="fb-meta-item">
        {{ currentEntry.displayDate }} · {{ currentEntry.weekday }}（UTC+8）
      </span>
      <span class="fb-meta-dot" aria-hidden="true">·</span>
      <span class="fb-meta-item">{{ currentEntry.items.length }} 个开源项目</span>
      <span class="fb-meta-dot" aria-hidden="true">·</span>
      <span class="fb-meta-item">约 {{ currentEntry.readingMinutes }} 分钟阅读</span>
    </div>

    <div v-if="currentEntry.categories.length" class="fb-digest-tags">
      <a
        v-for="cat in currentEntry.categories"
        :key="cat"
        :href="withBase(`/repos/categories.html?category=${encodeURIComponent(cat)}`)"
        class="fb-tag-pill fb-tag-pill-repo"
      >
        {{ cat }}
      </a>
    </div>

    <div v-if="currentEntry.items.length" class="fb-repo-quick-box">
      <div class="fb-repo-quick-label">本期项目速览（点击直达 GitHub 或跳转正文）</div>
      <div class="fb-repo-quick-grid">
        <div v-for="item in currentEntry.items" :key="item.name" class="fb-repo-quick-card">
          <div class="fb-repo-quick-top">
            <span class="fb-item-tag fb-item-tag-repo">{{ item.category }}</span>
            <span v-if="item.starsFormatted" class="fb-repo-stars">⭐ {{ item.starsFormatted }}</span>
          </div>
          <div class="fb-repo-quick-name">{{ item.name }}</div>
          <div class="fb-repo-quick-meta">
            <span v-if="item.language" class="fb-repo-lang">{{ item.language }}</span>
            <span v-if="item.license && item.license !== '未标注'" class="fb-repo-license">{{ item.license }}</span>
          </div>
          <div class="fb-repo-quick-actions">
            <a :href="`#${item.anchor}`" class="fb-repo-action-link">查看介绍 ↓</a>
            <a
              v-if="item.githubUrl"
              :href="item.githubUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="fb-repo-gh-btn"
            >
              GitHub ↗
            </a>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
