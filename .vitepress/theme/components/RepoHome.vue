<script setup lang="ts">
import { computed, ref } from 'vue'
import { withBase } from 'vitepress'
import { data as reposData } from '../data/repos.data'
import ModuleSubnav from './ModuleSubnav.vue'

const viewMode = ref<'daily' | 'cards'>('daily')
const selectedMonth = ref<string>('all')
const selectedCategory = ref<string>('all')
const selectedLanguage = ref<string>('all')
const quickFilter = ref<string>('')
const visibleCount = ref<number>(12)

const latestEntry = computed(() => reposData.entries[0] ?? null)

const isFiltered = computed(
  () =>
    selectedMonth.value !== 'all' ||
    selectedCategory.value !== 'all' ||
    selectedLanguage.value !== 'all' ||
    quickFilter.value.trim().length > 0
)

const filteredEntries = computed(() => {
  const kw = quickFilter.value.trim().toLowerCase()
  return reposData.entries
    .filter((entry) => {
      if (selectedMonth.value !== 'all' && entry.monthKey !== selectedMonth.value) {
        return false
      }
      if (selectedCategory.value !== 'all' && !entry.categories.includes(selectedCategory.value)) {
        return false
      }
      if (selectedLanguage.value !== 'all' && !entry.languages.includes(selectedLanguage.value)) {
        return false
      }
      if (kw) {
        const hay = [
          entry.date,
          entry.title,
          entry.summary,
          ...entry.categories,
          ...entry.languages,
          ...entry.tags,
          ...entry.items.map(
            (item) => `${item.name} ${item.category} ${item.language} ${item.description} ${item.tags.join(' ')}`
          )
        ]
          .join(' ')
          .toLowerCase()
        return hay.includes(kw)
      }
      return true
    })
    .map((entry) => {
      if (!isFiltered.value) return entry
      const matchingItems = entry.items.filter((item) => {
        if (selectedCategory.value !== 'all' && item.category !== selectedCategory.value) {
          return false
        }
        if (selectedLanguage.value !== 'all' && item.language !== selectedLanguage.value) {
          return false
        }
        if (kw) {
          const itemHay = `${entry.date} ${item.name} ${item.category} ${item.language} ${item.description} ${item.tags.join(' ')}`.toLowerCase()
          return itemHay.includes(kw)
        }
        return true
      })
      return {
        ...entry,
        items: matchingItems.length > 0 ? matchingItems : entry.items
      }
    })
})

const filteredRepos = computed(() => {
  const kw = quickFilter.value.trim().toLowerCase()
  return reposData.repos.filter((repo) => {
    if (selectedMonth.value !== 'all' && repo.monthKey !== selectedMonth.value) {
      return false
    }
    if (selectedCategory.value !== 'all' && repo.category !== selectedCategory.value) {
      return false
    }
    if (selectedLanguage.value !== 'all' && repo.language !== selectedLanguage.value) {
      return false
    }
    if (kw) {
      const hay = `${repo.date} ${repo.name} ${repo.category} ${repo.language} ${repo.description} ${repo.tags.join(' ')}`.toLowerCase()
      return hay.includes(kw)
    }
    return true
  })
})

const displayedEntries = computed(() => {
  if (isFiltered.value) return filteredEntries.value
  return filteredEntries.value.slice(0, visibleCount.value)
})

const hasMore = computed(
  () =>
    viewMode.value === 'daily' &&
    !isFiltered.value &&
    visibleCount.value < filteredEntries.value.length
)

function resetFilters() {
  selectedMonth.value = 'all'
  selectedCategory.value = 'all'
  selectedLanguage.value = 'all'
  quickFilter.value = ''
}

function openGlobalSearch() {
  if (typeof document === 'undefined') return
  const btn = document.querySelector<HTMLButtonElement>('.DocSearch-Button')
  if (btn) {
    btn.click()
  }
}
</script>

<template>
  <div class="fb-page">
    <ModuleSubnav module="repo" active="home" />

    <section class="fb-hero fb-hero-compact">
      <div class="fb-hero-eyebrow fb-hero-eyebrow-repo">
        <span class="fb-eyebrow-dot fb-eyebrow-dot-repo" />
        <span>Repo · Agent 开源项目每日推荐 · UTC+8</span>
      </div>
      <h1 class="fb-hero-title">Repo · Agent 开源项目每日推荐</h1>
      <p class="fb-hero-desc">
        每日从 GitHub 活跃生态中筛选并去重推荐 Agent 相关开源项目，涵盖 Agent 框架、编码与开发代理、工作流与编排、工具与 MCP/协议、记忆与评测等核心方向。
      </p>

      <div class="fb-hero-actions">
        <a
          v-if="latestEntry"
          :href="withBase(latestEntry.url)"
          class="fb-btn fb-btn-repo"
        >
          查看最新一期（{{ latestEntry.date }}）
        </a>
        <a :href="withBase('/repos/archive.html')" class="fb-btn fb-btn-secondary">
          时间线归档
        </a>
        <a :href="withBase('/repos/categories.html')" class="fb-btn fb-btn-secondary">
          按分类浏览
        </a>
        <button type="button" class="fb-search-trigger" @click="openGlobalSearch">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <span>全站搜索</span>
          <kbd>⌘K</kbd>
        </button>
      </div>

      <div class="fb-stats-bar">
        <div class="fb-stat">
          <span class="fb-stat-value">{{ reposData.stats.totalDays }}</span>
          <span class="fb-stat-label">期推荐</span>
        </div>
        <div class="fb-stat-divider" aria-hidden="true" />
        <div class="fb-stat">
          <span class="fb-stat-value">{{ reposData.stats.totalRepos }}</span>
          <span class="fb-stat-label">个开源项目</span>
        </div>
        <div class="fb-stat-divider" aria-hidden="true" />
        <div class="fb-stat">
          <span class="fb-stat-value">{{ reposData.stats.totalCategories }}</span>
          <span class="fb-stat-label">个核心分类</span>
        </div>
        <div v-if="reposData.stats.latestDate" class="fb-stat-divider" aria-hidden="true" />
        <div v-if="reposData.stats.latestDate" class="fb-stat">
          <span class="fb-stat-value fb-stat-range">
            {{ reposData.stats.earliestDate }} — {{ reposData.stats.latestDate }}
          </span>
          <span class="fb-stat-label">收录区间</span>
        </div>
      </div>
    </section>

    <section v-if="latestEntry && !isFiltered" class="fb-spotlight">
      <div class="fb-section-label fb-section-label-repo">最新一期 Repo</div>
      <article class="fb-spotlight-card">
        <div class="fb-spotlight-top">
          <div class="fb-spotlight-meta">
            <span class="fb-badge fb-badge-repo">Agent 开源精选</span>
            <time :datetime="latestEntry.date" class="fb-spotlight-date">
              {{ latestEntry.displayDate }} · {{ latestEntry.weekday }}
            </time>
            <span class="fb-meta-dot" aria-hidden="true">·</span>
            <span class="fb-spotlight-reading">{{ latestEntry.items.length }} 个项目</span>
          </div>
          <a :href="withBase(latestEntry.url)" class="fb-read-more">
            进入本期详情页 →
          </a>
        </div>

        <h2 class="fb-spotlight-title">
          <a :href="withBase(latestEntry.url)">{{ latestEntry.title }}</a>
        </h2>
        <p v-if="latestEntry.summary" class="fb-spotlight-summary">
          {{ latestEntry.summary }}
        </p>

        <div class="fb-repo-spotlight-grid">
          <div
            v-for="item in latestEntry.items"
            :key="item.name"
            class="fb-repo-mini-card"
          >
            <div class="fb-repo-mini-top">
              <span class="fb-item-tag fb-item-tag-repo">{{ item.category }}</span>
              <span v-if="item.starsFormatted" class="fb-repo-stars">⭐ {{ item.starsFormatted }}</span>
            </div>
            <a :href="withBase(`${latestEntry.url}#${item.anchor}`)" class="fb-repo-mini-name">
              {{ item.name }}
            </a>
            <p class="fb-repo-mini-desc">{{ item.description }}</p>
            <div class="fb-repo-mini-footer">
              <span v-if="item.language" class="fb-repo-lang">{{ item.language }}</span>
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
      </article>
    </section>

    <section class="fb-feed-section">
      <div class="fb-feed-header">
        <div>
          <h2 class="fb-section-heading">全部开源项目推荐</h2>
          <p class="fb-section-sub">
            <template v-if="viewMode === 'daily'">
              共匹配 <strong>{{ filteredEntries.length }}</strong> 期推荐，累计 <strong>{{ filteredRepos.length }}</strong> 个项目
            </template>
            <template v-else>
              共匹配 <strong>{{ filteredRepos.length }}</strong> 个 Agent 开源项目，按收录日期倒序排列
            </template>
          </p>
        </div>

        <div class="fb-repo-controls-right">
          <div class="fb-view-toggle" role="group" aria-label="切换浏览视图">
            <button
              type="button"
              class="fb-view-btn"
              :class="{ active: viewMode === 'daily' }"
              @click="viewMode = 'daily'"
            >
              按每日列表
            </button>
            <button
              type="button"
              class="fb-view-btn"
              :class="{ active: viewMode === 'cards' }"
              @click="viewMode = 'cards'"
            >
              按项目卡片
            </button>
          </div>

          <div class="fb-quick-filter">
            <input
              v-model="quickFilter"
              type="search"
              class="fb-input"
              placeholder="筛选 repo 名称、介绍、标签或语言…"
              aria-label="关键词筛选 Agent 开源项目"
            />
            <button
              v-if="isFiltered"
              type="button"
              class="fb-reset-btn"
              @click="resetFilters"
            >
              重置筛选
            </button>
          </div>
        </div>
      </div>

      <div class="fb-filter-groups">
        <div class="fb-filter-row" role="group" aria-label="按月份筛选">
          <span class="fb-filter-label">月份</span>
          <div class="fb-pill-list">
            <button
              type="button"
              class="fb-pill"
              :class="{ active: selectedMonth === 'all' }"
              @click="selectedMonth = 'all'"
            >
              全部 ({{ reposData.entries.length }})
            </button>
            <button
              v-for="month in reposData.months"
              :key="month.monthKey"
              type="button"
              class="fb-pill"
              :class="{ active: selectedMonth === month.monthKey }"
              @click="selectedMonth = month.monthKey"
            >
              {{ month.monthLabel }} ({{ month.entries.length }})
            </button>
          </div>
        </div>

        <div class="fb-filter-row" role="group" aria-label="按分类筛选">
          <span class="fb-filter-label">分类</span>
          <div class="fb-pill-list">
            <button
              type="button"
              class="fb-pill"
              :class="{ active: selectedCategory === 'all' }"
              @click="selectedCategory = 'all'"
            >
              全部分类
            </button>
            <button
              v-for="cat in reposData.categories"
              :key="cat.name"
              type="button"
              class="fb-pill"
              :class="{ active: selectedCategory === cat.name }"
              @click="selectedCategory = cat.name"
            >
              {{ cat.name }} ({{ cat.count }})
            </button>
          </div>
        </div>

        <div v-if="reposData.languages.length > 0" class="fb-filter-row" role="group" aria-label="按语言筛选">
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
      </div>

      <div
        v-if="(viewMode === 'daily' && displayedEntries.length === 0) || (viewMode === 'cards' && filteredRepos.length === 0)"
        class="fb-empty"
      >
        <p>没有找到符合当前筛选条件的 Agent 开源项目。</p>
        <button type="button" class="fb-btn fb-btn-secondary" @click="resetFilters">
          查看全部推荐
        </button>
      </div>

      <div v-else-if="viewMode === 'daily'" class="fb-digest-list">
        <article
          v-for="entry in displayedEntries"
          :key="entry.date"
          class="fb-digest-card"
        >
          <div class="fb-card-date-col">
            <time :datetime="entry.date" class="fb-card-date">{{ entry.shortDate }}</time>
            <span class="fb-card-year">{{ entry.year }} · {{ entry.weekday }}</span>
            <span class="fb-badge fb-badge-sm fb-badge-repo">Agent 开源</span>
          </div>

          <div class="fb-card-body">
            <div class="fb-card-top">
              <h3 class="fb-card-title">
                <a :href="withBase(entry.url)">{{ entry.title }}</a>
              </h3>
              <span class="fb-card-reading">{{ entry.items.length }} 个项目 · {{ entry.readingMinutes }} 分钟</span>
            </div>

            <ul class="fb-card-items fb-repo-card-items">
              <li v-for="item in entry.items" :key="item.name" class="fb-repo-inline-item">
                <a :href="withBase(`${entry.url}#${item.anchor}`)" class="fb-card-item-link fb-repo-inline-main">
                  <span class="fb-item-tag fb-item-tag-repo">{{ item.category }}</span>
                  <span class="fb-repo-inline-name">{{ item.name }}</span>
                  <span v-if="item.language" class="fb-repo-inline-lang">{{ item.language }}</span>
                  <span v-if="item.starsFormatted" class="fb-repo-inline-stars">⭐ {{ item.starsFormatted }}</span>
                </a>
                <a
                  v-if="item.githubUrl"
                  :href="item.githubUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="fb-repo-gh-link"
                >
                  GitHub ↗
                </a>
              </li>
            </ul>

            <div class="fb-card-footer">
              <div class="fb-card-cats">
                <a
                  v-for="cat in entry.categories"
                  :key="cat"
                  :href="withBase(`/repos/categories.html?category=${encodeURIComponent(cat)}`)"
                  class="fb-tag-pill fb-tag-pill-sm fb-tag-pill-repo"
                >
                  {{ cat }}
                </a>
              </div>
              <a :href="withBase(entry.url)" class="fb-card-link">查看本期详情 →</a>
            </div>
          </div>
        </article>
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
            <span v-for="tag in repo.tags.slice(0, 4)" :key="tag" class="fb-repo-chip">
              #{{ tag }}
            </span>
          </div>
          <div class="fb-repo-card-bottom">
            <a :href="withBase(`${repo.dailyUrl}#${repo.anchor}`)" class="fb-card-link">
              本期详情 →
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

      <div v-if="hasMore" class="fb-load-more">
        <button
          type="button"
          class="fb-btn fb-btn-secondary"
          @click="visibleCount += 12"
        >
          加载更多（剩余 {{ filteredEntries.length - visibleCount }} 期）
        </button>
        <button
          type="button"
          class="fb-btn fb-btn-ghost"
          @click="visibleCount = filteredEntries.length"
        >
          展开全部 {{ filteredEntries.length }} 期
        </button>
      </div>
    </section>
  </div>
</template>
