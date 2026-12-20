<script setup lang="ts">
import { computed, ref } from 'vue'
import { withBase } from 'vitepress'
import { data as digestsData } from '../data/digests.data'
import ModuleSubnav from './ModuleSubnav.vue'

const selectedMonth = ref<string>('all')
const selectedCategory = ref<string>('all')
const quickFilter = ref<string>('')
const visibleCount = ref<number>(12)

const latestDigest = computed(() => digestsData.digests[0] ?? null)

const isFiltered = computed(
  () =>
    selectedMonth.value !== 'all' ||
    selectedCategory.value !== 'all' ||
    quickFilter.value.trim().length > 0
)

const filteredDigests = computed(() => {
  const kw = quickFilter.value.trim().toLowerCase()
  return digestsData.digests.filter((digest) => {
    if (selectedMonth.value !== 'all' && digest.monthKey !== selectedMonth.value) {
      return false
    }
    if (selectedCategory.value !== 'all' && !digest.categories.includes(selectedCategory.value)) {
      return false
    }
    if (kw) {
      const haystack = [
        digest.date,
        digest.title,
        digest.summary,
        ...digest.tags,
        ...digest.categories,
        ...digest.items.map((item) => `${item.tag} ${item.title} ${item.excerpt}`)
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(kw)
    }
    return true
  })
})

const displayedDigests = computed(() => {
  if (isFiltered.value) return filteredDigests.value
  return filteredDigests.value.slice(0, visibleCount.value)
})

const hasMore = computed(
  () => !isFiltered.value && visibleCount.value < filteredDigests.value.length
)

function resetFilters() {
  selectedMonth.value = 'all'
  selectedCategory.value = 'all'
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
    <ModuleSubnav module="info" active="home" />

    <section class="fb-hero fb-hero-compact">
      <div class="fb-hero-eyebrow">
        <span class="fb-eyebrow-dot" />
        <span>Info · Follow Builders 资讯日报 · UTC+8</span>
      </div>
      <h1 class="fb-hero-title">Info · 每日 AI 资讯日报</h1>
      <p class="fb-hero-desc">
        每日从 Follow Builders 公开信息源筛选 AI 工具、工程实践、产品更新与播客。保留原始链接，区分已发布的产品消息、个人观点与编辑判断。
      </p>

      <div class="fb-hero-actions">
        <a
          v-if="latestDigest"
          :href="withBase(latestDigest.url)"
          class="fb-btn fb-btn-primary"
        >
          阅读最新一期（{{ latestDigest.date }}）
        </a>
        <a :href="withBase('/archive.html')" class="fb-btn fb-btn-secondary">
          时间线归档
        </a>
        <a :href="withBase('/topics.html')" class="fb-btn fb-btn-secondary">
          按专题浏览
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
          <span class="fb-stat-value">{{ digestsData.stats.totalDigests }}</span>
          <span class="fb-stat-label">期日报</span>
        </div>
        <div class="fb-stat-divider" aria-hidden="true" />
        <div class="fb-stat">
          <span class="fb-stat-value">{{ digestsData.stats.totalItems }}</span>
          <span class="fb-stat-label">条精选条目</span>
        </div>
        <div class="fb-stat-divider" aria-hidden="true" />
        <div class="fb-stat">
          <span class="fb-stat-value">{{ digestsData.months.length }}</span>
          <span class="fb-stat-label">个月度归档</span>
        </div>
        <div class="fb-stat-divider" aria-hidden="true" />
        <div class="fb-stat">
          <span class="fb-stat-value fb-stat-range">
            {{ digestsData.stats.earliestDate }} — {{ digestsData.stats.latestDate }}
          </span>
          <span class="fb-stat-label">收录区间</span>
        </div>
      </div>
    </section>

    <section v-if="latestDigest && !isFiltered" class="fb-spotlight">
      <div class="fb-section-label">最新一期 Info</div>
      <article class="fb-spotlight-card">
        <div class="fb-spotlight-top">
          <div class="fb-spotlight-meta">
            <span class="fb-badge" :class="latestDigest.kind === 'daily' ? 'fb-badge-daily' : 'fb-badge-backfill'">
              {{ latestDigest.kind === 'daily' ? '每日精选' : '历史补录' }}
            </span>
            <time :datetime="latestDigest.date" class="fb-spotlight-date">
              {{ latestDigest.displayDate }} · {{ latestDigest.weekday }}
            </time>
            <span class="fb-meta-dot" aria-hidden="true">·</span>
            <span class="fb-spotlight-reading">约 {{ latestDigest.readingMinutes }} 分钟</span>
          </div>
          <a :href="withBase(latestDigest.url)" class="fb-read-more">
            阅读本期全文 →
          </a>
        </div>

        <h2 class="fb-spotlight-title">
          <a :href="withBase(latestDigest.url)">{{ latestDigest.title }}</a>
        </h2>
        <p v-if="latestDigest.summary" class="fb-spotlight-summary">
          {{ latestDigest.summary }}
        </p>

        <ul class="fb-spotlight-items">
          <li v-for="(item, idx) in latestDigest.items" :key="idx" class="fb-spotlight-item">
            <a :href="withBase(`${latestDigest.url}#${item.anchor}`)" class="fb-spotlight-item-link">
              <span class="fb-item-tag">{{ item.tag }}</span>
              <span class="fb-item-title">{{ item.title }}</span>
            </a>
          </li>
        </ul>
      </article>
    </section>

    <section class="fb-feed-section">
      <div class="fb-feed-header">
        <div>
          <h2 class="fb-section-heading">全部资讯日报</h2>
          <p class="fb-section-sub">
            共匹配 <strong>{{ filteredDigests.length }}</strong> 期日报，按日期倒序排列
          </p>
        </div>

        <div class="fb-quick-filter">
          <input
            v-model="quickFilter"
            type="search"
            class="fb-input"
            placeholder="快速筛选标题、标签或日期…"
            aria-label="快速筛选日报"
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
              全部 ({{ digestsData.digests.length }})
            </button>
            <button
              v-for="month in digestsData.months"
              :key="month.monthKey"
              type="button"
              class="fb-pill"
              :class="{ active: selectedMonth === month.monthKey }"
              @click="selectedMonth = month.monthKey"
            >
              {{ month.monthLabel }} ({{ month.digests.length }})
            </button>
          </div>
        </div>

        <div class="fb-filter-row" role="group" aria-label="按主题筛选">
          <span class="fb-filter-label">主题</span>
          <div class="fb-pill-list">
            <button
              type="button"
              class="fb-pill"
              :class="{ active: selectedCategory === 'all' }"
              @click="selectedCategory = 'all'"
            >
              全部主题
            </button>
            <button
              v-for="cat in digestsData.categories"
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
      </div>

      <div v-if="displayedDigests.length === 0" class="fb-empty">
        <p>没有找到符合当前筛选条件的日报。</p>
        <button type="button" class="fb-btn fb-btn-secondary" @click="resetFilters">
          查看全部日报
        </button>
      </div>

      <div v-else class="fb-digest-list">
        <article
          v-for="digest in displayedDigests"
          :key="digest.date"
          class="fb-digest-card"
        >
          <div class="fb-card-date-col">
            <time :datetime="digest.date" class="fb-card-date">{{ digest.shortDate }}</time>
            <span class="fb-card-year">{{ digest.year }} · {{ digest.weekday }}</span>
            <span class="fb-badge fb-badge-sm" :class="digest.kind === 'daily' ? 'fb-badge-daily' : 'fb-badge-backfill'">
              {{ digest.kind === 'daily' ? '每日精选' : '历史补录' }}
            </span>
          </div>

          <div class="fb-card-body">
            <div class="fb-card-top">
              <h3 class="fb-card-title">
                <a :href="withBase(digest.url)">{{ digest.headline }}</a>
              </h3>
              <span class="fb-card-reading">{{ digest.items.length }} 条 · {{ digest.readingMinutes }} 分钟</span>
            </div>

            <ul class="fb-card-items">
              <li v-for="(item, idx) in digest.items" :key="idx" class="fb-card-item">
                <a :href="withBase(`${digest.url}#${item.anchor}`)" class="fb-card-item-link">
                  <span class="fb-item-tag">{{ item.tag }}</span>
                  <span class="fb-item-text">{{ item.title }}</span>
                </a>
              </li>
            </ul>

            <div class="fb-card-footer">
              <div class="fb-card-cats">
                <a
                  v-for="cat in digest.categories"
                  :key="cat"
                  :href="withBase(`/topics.html?category=${encodeURIComponent(cat)}`)"
                  class="fb-tag-pill fb-tag-pill-sm"
                >
                  {{ cat }}
                </a>
              </div>
              <a :href="withBase(digest.url)" class="fb-card-link">阅读全文 →</a>
            </div>
          </div>
        </article>
      </div>

      <div v-if="hasMore" class="fb-load-more">
        <button
          type="button"
          class="fb-btn fb-btn-secondary"
          @click="visibleCount += 12"
        >
          加载更多（剩余 {{ filteredDigests.length - visibleCount }} 期）
        </button>
        <button
          type="button"
          class="fb-btn fb-btn-ghost"
          @click="visibleCount = filteredDigests.length"
        >
          展开全部 {{ filteredDigests.length }} 期
        </button>
      </div>
    </section>
  </div>
</template>
