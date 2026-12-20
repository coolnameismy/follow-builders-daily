<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { withBase } from 'vitepress'
import { data as reposData } from '../data/repos.data'
import ModuleSubnav from './ModuleSubnav.vue'

const selectedCategory = ref<string>('all')
const selectedLanguage = ref<string>('all')
const selectedTag = ref<string>('all')
const keyword = ref<string>('')

onMounted(() => {
  if (typeof window === 'undefined') return
  const params = new URLSearchParams(window.location.search)
  const cat = params.get('category')
  const lang = params.get('language')
  const tag = params.get('tag')
  if (cat && reposData.categories.some((c) => c.name === cat)) {
    selectedCategory.value = cat
  }
  if (lang && reposData.languages.some((l) => l.name === lang)) {
    selectedLanguage.value = lang
  }
  if (tag && reposData.tags.some((t) => t.name === tag)) {
    selectedTag.value = tag
  }
})

const availableTags = computed(() => {
  if (selectedCategory.value === 'all') return reposData.tags.slice(0, 18)
  const tagCounts = new Map<string, number>()
  for (const repo of reposData.repos) {
    if (repo.category !== selectedCategory.value) continue
    for (const tag of repo.tags) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1)
    }
  }
  return Array.from(tagCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 18)
})

const filteredRepos = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return reposData.repos.filter((repo) => {
    if (selectedCategory.value !== 'all' && repo.category !== selectedCategory.value) {
      return false
    }
    if (selectedLanguage.value !== 'all' && repo.language !== selectedLanguage.value) {
      return false
    }
    if (selectedTag.value !== 'all' && !repo.tags.includes(selectedTag.value)) {
      return false
    }
    if (kw) {
      const hay = `${repo.name} ${repo.description} ${repo.category} ${repo.language} ${repo.tags.join(' ')} ${repo.date}`.toLowerCase()
      return hay.includes(kw)
    }
    return true
  })
})

function selectCategory(cat: string) {
  selectedCategory.value = cat
  selectedTag.value = 'all'
}

function resetAll() {
  selectedCategory.value = 'all'
  selectedLanguage.value = 'all'
  selectedTag.value = 'all'
  keyword.value = ''
}
</script>

<template>
  <div class="fb-page">
    <ModuleSubnav module="repo" active="categories" />

    <header class="fb-subpage-header">
      <div class="fb-hero-eyebrow fb-hero-eyebrow-repo">
        <span class="fb-eyebrow-dot fb-eyebrow-dot-repo" />
        <span>Repo · 跨期 Agent 开源项目索引</span>
      </div>
      <h1 class="fb-subpage-title">Agent 项目分类</h1>
      <p class="fb-subpage-desc">
        将全部 <strong>{{ reposData.stats.totalDays }}</strong> 期推荐中的 <strong>{{ reposData.stats.totalRepos }}</strong> 个 Agent 开源项目按技术方向归类，支持按分类、语言、标签和关键词即时检索，一键直达 GitHub。
      </p>
    </header>

    <section class="fb-cat-grid" aria-label="Agent 项目主要分类">
      <button
        type="button"
        class="fb-cat-card fb-cat-card-repo"
        :class="{ active: selectedCategory === 'all' }"
        @click="selectCategory('all')"
      >
        <span class="fb-cat-name">全部分类</span>
        <span class="fb-cat-count">{{ reposData.repos.length }} 个项目</span>
      </button>
      <button
        v-for="cat in reposData.categories"
        :key="cat.name"
        type="button"
        class="fb-cat-card fb-cat-card-repo"
        :class="{ active: selectedCategory === cat.name }"
        @click="selectCategory(cat.name)"
      >
        <span class="fb-cat-name">{{ cat.name }}</span>
        <span class="fb-cat-count">{{ cat.count }} 个项目</span>
      </button>
    </section>

    <section class="fb-topic-toolbar">
      <div v-if="reposData.languages.length" class="fb-filter-row">
        <span class="fb-filter-label">语言</span>
        <div class="fb-pill-list">
          <button
            type="button"
            class="fb-pill"
            :class="{ active: selectedLanguage === 'all' }"
            @click="selectedLanguage = 'all'"
          >
            全部语言
          </button>
          <button
            v-for="lang in reposData.languages.slice(0, 12)"
            :key="lang.name"
            type="button"
            class="fb-pill"
            :class="{ active: selectedLanguage === lang.name }"
            @click="selectedLanguage = lang.name"
          >
            {{ lang.name }} ({{ lang.count }})
          </button>
        </div>
      </div>

      <div v-if="availableTags.length" class="fb-filter-row">
        <span class="fb-filter-label">热门标签</span>
        <div class="fb-pill-list">
          <button
            type="button"
            class="fb-pill"
            :class="{ active: selectedTag === 'all' }"
            @click="selectedTag = 'all'"
          >
            全部标签
          </button>
          <button
            v-for="tag in availableTags"
            :key="tag.name"
            type="button"
            class="fb-pill"
            :class="{ active: selectedTag === tag.name }"
            @click="selectedTag = tag.name"
          >
            #{{ tag.name }} ({{ tag.count }})
          </button>
        </div>
      </div>

      <div class="fb-topic-search-row">
        <span class="fb-section-sub">
          当前显示 <strong>{{ filteredRepos.length }}</strong> 个开源项目
        </span>
        <div class="fb-quick-filter">
          <input
            v-model="keyword"
            type="search"
            class="fb-input"
            placeholder="搜索项目名、介绍、标签或语言…"
            aria-label="在项目分类内搜索"
          />
          <button
            v-if="selectedCategory !== 'all' || selectedLanguage !== 'all' || selectedTag !== 'all' || keyword"
            type="button"
            class="fb-reset-btn"
            @click="resetAll"
          >
            重置
          </button>
        </div>
      </div>
    </section>

    <div v-if="filteredRepos.length === 0" class="fb-empty">
      <p>当前条件下没有匹配的 Agent 开源项目。</p>
      <button type="button" class="fb-btn fb-btn-secondary" @click="resetAll">
        显示全部项目
      </button>
    </div>

    <div v-else class="fb-topic-list">
      <article
        v-for="repo in filteredRepos"
        :key="`${repo.date}-${repo.name}`"
        class="fb-topic-card fb-repo-grid-card"
      >
        <div class="fb-topic-meta">
          <span class="fb-item-tag fb-item-tag-repo">{{ repo.category }}</span>
          <span v-if="repo.language" class="fb-repo-lang">{{ repo.language }}</span>
          <span v-if="repo.starsFormatted" class="fb-repo-stars">⭐ {{ repo.starsFormatted }}</span>
          <a :href="withBase(repo.dailyUrl)" class="fb-topic-date">
            {{ repo.date }}
          </a>
        </div>
        <h3 class="fb-topic-title fb-repo-card-name">
          <a :href="withBase(`${repo.dailyUrl}#${repo.anchor}`)">
            {{ repo.name }}
          </a>
        </h3>
        <p v-if="repo.description" class="fb-topic-excerpt">
          {{ repo.description }}
        </p>
        <div v-if="repo.tags.length" class="fb-repo-card-tags">
          <button
            v-for="tag in repo.tags.slice(0, 4)"
            :key="tag"
            type="button"
            class="fb-repo-chip fb-repo-chip-btn"
            @click="selectedTag = selectedTag === tag ? 'all' : tag"
          >
            #{{ tag }}
          </button>
        </div>
        <div class="fb-repo-card-bottom">
          <a :href="withBase(`${repo.dailyUrl}#${repo.anchor}`)" class="fb-card-link">
            查看收录详情 →
          </a>
          <a
            v-if="repo.githubUrl"
            :href="repo.githubUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="fb-repo-gh-btn"
          >
            GitHub ↗
          </a>
        </div>
      </article>
    </div>
  </div>
</template>
