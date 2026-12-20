<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { withBase } from 'vitepress'
import { data as digestsData } from '../data/digests.data'
import { data as reposData } from '../data/repos.data'

const activeChannel = ref<'info' | 'repo'>('info')

// Info filters
const selectedInfoMonth = ref<string>('all')
const selectedInfoCategory = ref<string>('all')
const infoQuickFilter = ref<string>('')
const infoVisibleCount = ref<number>(12)

// Repo filters
const selectedRepoMonth = ref<string>('all')
const selectedRepoCategory = ref<string>('all')
const repoQuickFilter = ref<string>('')
const repoVisibleCount = ref<number>(12)

const latestDigest = computed(() => digestsData.digests[0] ?? null)
const latestRepoEntry = computed(() => reposData.entries[0] ?? null)

onMounted(() => {
  if (typeof window === 'undefined') return
  const params = new URLSearchParams(window.location.search)
  if (params.get('channel') === 'repo') {
    activeChannel.value = 'repo'
  }
})

function switchChannel(ch: 'info' | 'repo') {
  activeChannel.value = ch
  if (typeof window !== 'undefined') {
    const url = new URL(window.location.href)
    if (ch === 'repo') {
      url.searchParams.set('channel', 'repo')
    } else {
      url.searchParams.delete('channel')
    }
    window.history.replaceState({}, '', url.toString())
  }
}

const isInfoFiltered = computed(
  () =>
    selectedInfoMonth.value !== 'all' ||
    selectedInfoCategory.value !== 'all' ||
    infoQuickFilter.value.trim().length > 0
)

const filteredDigests = computed(() => {
  const kw = infoQuickFilter.value.trim().toLowerCase()
  return digestsData.digests.filter((digest) => {
    if (selectedInfoMonth.value !== 'all' && digest.monthKey !== selectedInfoMonth.value) {
      return false
    }
    if (selectedInfoCategory.value !== 'all' && !digest.categories.includes(selectedInfoCategory.value)) {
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
  if (isInfoFiltered.value) return filteredDigests.value
  return filteredDigests.value.slice(0, infoVisibleCount.value)
})

const hasMoreInfo = computed(
  () => !isInfoFiltered.value && infoVisibleCount.value < filteredDigests.value.length
)

const isRepoFiltered = computed(
  () =>
    selectedRepoMonth.value !== 'all' ||
    selectedRepoCategory.value !== 'all' ||
    repoQuickFilter.value.trim().length > 0
)

const filteredRepoEntries = computed(() => {
  const kw = repoQuickFilter.value.trim().toLowerCase()
  return reposData.entries
    .filter((entry) => {
      if (selectedRepoMonth.value !== 'all' && entry.monthKey !== selectedRepoMonth.value) {
        return false
      }
      if (selectedRepoCategory.value !== 'all' && !entry.categories.includes(selectedRepoCategory.value)) {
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
      if (!isRepoFiltered.value) return entry
      const matchingItems = entry.items.filter((item) => {
        if (selectedRepoCategory.value !== 'all' && item.category !== selectedRepoCategory.value) {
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

const displayedRepoEntries = computed(() => {
  if (isRepoFiltered.value) return filteredRepoEntries.value
  return filteredRepoEntries.value.slice(0, repoVisibleCount.value)
})

const hasMoreRepo = computed(
  () => !isRepoFiltered.value && repoVisibleCount.value < filteredRepoEntries.value.length
)

function resetInfoFilters() {
  selectedInfoMonth.value = 'all'
  selectedInfoCategory.value = 'all'
  infoQuickFilter.value = ''
}

function resetRepoFilters() {
  selectedRepoMonth.value = 'all'
  selectedRepoCategory.value = 'all'
  repoQuickFilter.value = ''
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
    <section class="fb-hero">
      <div class="fb-hero-eyebrow">
        <span class="fb-eyebrow-dot" />
        <span>AI 建造者双频道日报 · Info + Repo · UTC+8</span>
      </div>
      <h1 class="fb-hero-title">Follow Builders 日报</h1>
      <p class="fb-hero-desc">
        两大并列频道持续沉淀每日 AI 一线信号：<strong>Info</strong> 聚焦 Follow Builders 资讯与工程观点，<strong>Repo</strong> 每日精选并去重收录 GitHub Agent 生态开源项目。
      </p>

      <div class="fb-hero-actions">
        <a :href="withBase('/info.html')" class="fb-btn fb-btn-primary">
          进入 Info 频道
        </a>
        <a :href="withBase('/repos/')" class="fb-btn fb-btn-repo">
          进入 Repo 频道
        </a>
        <button type="button" class="fb-search-trigger" @click="openGlobalSearch">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <span>全站搜索（Info &amp; Repo）</span>
          <kbd>⌘K</kbd>
        </button>
      </div>

      <div class="fb-channel-grid">
        <article class="fb-channel-card fb-channel-card-info">
          <div class="fb-channel-head">
            <span class="fb-badge fb-badge-daily">Info · 资讯日报</span>
            <span v-if="latestDigest" class="fb-channel-date">更新于 {{ latestDigest.date }}</span>
          </div>
          <h2 class="fb-channel-title">
            <a :href="withBase('/info.html')">AI 工具、工程实践与播客摘要</a>
          </h2>
          <p class="fb-channel-meta">
            已收录 <strong>{{ digestsData.stats.totalDigests }}</strong> 期 · <strong>{{ digestsData.stats.totalItems }}</strong> 条精选内容
          </p>
          <p v-if="latestDigest" class="fb-channel-latest">
            最新：<a :href="withBase(latestDigest.url)">{{ latestDigest.headline }}</a>
          </p>
          <div class="fb-channel-links">
            <a v-if="latestDigest" :href="withBase(latestDigest.url)" class="fb-read-more">阅读最新一期 →</a>
            <a :href="withBase('/archive.html')" class="fb-channel-sublink">时间线</a>
            <a :href="withBase('/topics.html')" class="fb-channel-sublink">专题分类</a>
          </div>
        </article>

        <article class="fb-channel-card fb-channel-card-repo">
          <div class="fb-channel-head">
            <span class="fb-badge fb-badge-repo">Repo · Agent 开源项目</span>
            <span v-if="latestRepoEntry" class="fb-channel-date">更新于 {{ latestRepoEntry.date }}</span>
          </div>
          <h2 class="fb-channel-title">
            <a :href="withBase('/repos/')">每日 Agent 开源项目推荐</a>
          </h2>
          <p class="fb-channel-meta">
            已收录 <strong>{{ reposData.stats.totalDays }}</strong> 期 · <strong>{{ reposData.stats.totalRepos }}</strong> 个开源项目 · <strong>{{ reposData.stats.totalCategories }}</strong> 个分类
          </p>
          <p v-if="latestRepoEntry" class="fb-channel-latest">
            最新：<a :href="withBase(latestRepoEntry.url)">{{ latestRepoEntry.headline }}</a>
          </p>
          <div class="fb-channel-links">
            <a v-if="latestRepoEntry" :href="withBase(latestRepoEntry.url)" class="fb-read-more fb-read-more-repo">查看最新一期 →</a>
            <a :href="withBase('/repos/archive.html')" class="fb-channel-sublink">时间线</a>
            <a :href="withBase('/repos/categories.html')" class="fb-channel-sublink">项目分类</a>
          </div>
        </article>
      </div>
    </section>

    <section class="fb-channel-switcher-wrap">
      <div class="fb-channel-tabs" role="tablist" aria-label="切换首页内容频道">
        <button
          type="button"
          role="tab"
          :aria-selected="activeChannel === 'info'"
          class="fb-channel-tab"
          :class="{ active: activeChannel === 'info' }"
          @click="switchChannel('info')"
        >
          <span class="fb-channel-tab-name">Info · 资讯日报</span>
          <span class="fb-channel-tab-count">{{ digestsData.stats.totalDigests }} 期</span>
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeChannel === 'repo'"
          class="fb-channel-tab fb-channel-tab-repo"
          :class="{ active: activeChannel === 'repo' }"
          @click="switchChannel('repo')"
        >
          <span class="fb-channel-tab-name">Repo · Agent 开源项目</span>
          <span class="fb-channel-tab-count">{{ reposData.stats.totalDays }} 期 · {{ reposData.stats.totalRepos }} 项目</span>
        </button>
      </div>
    </section>

    <!-- ==================== Info Tab Panel ==================== -->
    <template v-if="activeChannel === 'info'">
      <section v-if="latestDigest && !isInfoFiltered" class="fb-spotlight">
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
            <h2 class="fb-section-heading">Info · 全部资讯日报</h2>
            <p class="fb-section-sub">
              共匹配 <strong>{{ filteredDigests.length }}</strong> 期日报，按日期倒序排列
            </p>
          </div>

          <div class="fb-quick-filter">
            <input
              v-model="infoQuickFilter"
              type="search"
              class="fb-input"
              placeholder="快速筛选标题、标签或日期…"
              aria-label="快速筛选 Info 日报"
            />
            <button
              v-if="isInfoFiltered"
              type="button"
              class="fb-reset-btn"
              @click="resetInfoFilters"
            >
              重置筛选
            </button>
          </div>
        </div>

        <div class="fb-filter-groups">
          <div class="fb-filter-row" role="group" aria-label="按月份筛选 Info">
            <span class="fb-filter-label">月份</span>
            <div class="fb-pill-list">
              <button
                type="button"
                class="fb-pill"
                :class="{ active: selectedInfoMonth === 'all' }"
                @click="selectedInfoMonth = 'all'"
              >
                全部 ({{ digestsData.digests.length }})
              </button>
              <button
                v-for="month in digestsData.months"
                :key="month.monthKey"
                type="button"
                class="fb-pill"
                :class="{ active: selectedInfoMonth === month.monthKey }"
                @click="selectedInfoMonth = month.monthKey"
              >
                {{ month.monthLabel }} ({{ month.digests.length }})
              </button>
            </div>
          </div>

          <div class="fb-filter-row" role="group" aria-label="按主题筛选 Info">
            <span class="fb-filter-label">主题</span>
            <div class="fb-pill-list">
              <button
                type="button"
                class="fb-pill"
                :class="{ active: selectedInfoCategory === 'all' }"
                @click="selectedInfoCategory = 'all'"
              >
                全部主题
              </button>
              <button
                v-for="cat in digestsData.categories"
                :key="cat.name"
                type="button"
                class="fb-pill"
                :class="{ active: selectedInfoCategory === cat.name }"
                @click="selectedInfoCategory = cat.name"
              >
                {{ cat.name }} ({{ cat.count }})
              </button>
            </div>
          </div>
        </div>

        <div v-if="displayedDigests.length === 0" class="fb-empty">
          <p>没有找到符合当前筛选条件的日报。</p>
          <button type="button" class="fb-btn fb-btn-secondary" @click="resetInfoFilters">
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

        <div v-if="hasMoreInfo" class="fb-load-more">
          <button
            type="button"
            class="fb-btn fb-btn-secondary"
            @click="infoVisibleCount += 12"
          >
            加载更多（剩余 {{ filteredDigests.length - infoVisibleCount }} 期）
          </button>
          <button
            type="button"
            class="fb-btn fb-btn-ghost"
            @click="infoVisibleCount = filteredDigests.length"
          >
            展开全部 {{ filteredDigests.length }} 期
          </button>
        </div>
      </section>
    </template>

    <!-- ==================== Repo Tab Panel ==================== -->
    <template v-else>
      <section v-if="latestRepoEntry && !isRepoFiltered" class="fb-spotlight">
        <div class="fb-section-label fb-section-label-repo">最新一期 Repo</div>
        <article class="fb-spotlight-card">
          <div class="fb-spotlight-top">
            <div class="fb-spotlight-meta">
              <span class="fb-badge fb-badge-repo">Agent 开源精选</span>
              <time :datetime="latestRepoEntry.date" class="fb-spotlight-date">
                {{ latestRepoEntry.displayDate }} · {{ latestRepoEntry.weekday }}
              </time>
              <span class="fb-meta-dot" aria-hidden="true">·</span>
              <span class="fb-spotlight-reading">{{ latestRepoEntry.items.length }} 个项目</span>
            </div>
            <a :href="withBase(latestRepoEntry.url)" class="fb-read-more fb-read-more-repo">
              进入本期详情页 →
            </a>
          </div>

          <h2 class="fb-spotlight-title">
            <a :href="withBase(latestRepoEntry.url)">{{ latestRepoEntry.title }}</a>
          </h2>
          <p v-if="latestRepoEntry.summary" class="fb-spotlight-summary">
            {{ latestRepoEntry.summary }}
          </p>

          <div class="fb-repo-spotlight-grid">
            <div
              v-for="item in latestRepoEntry.items"
              :key="item.name"
              class="fb-repo-mini-card"
            >
              <div class="fb-repo-mini-top">
                <span class="fb-item-tag fb-item-tag-repo">{{ item.category }}</span>
                <span v-if="item.starsFormatted" class="fb-repo-stars">⭐ {{ item.starsFormatted }}</span>
              </div>
              <a :href="withBase(`${latestRepoEntry.url}#${item.anchor}`)" class="fb-repo-mini-name">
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
            <h2 class="fb-section-heading">Repo · 全部 Agent 开源项目推荐</h2>
            <p class="fb-section-sub">
              共匹配 <strong>{{ filteredRepoEntries.length }}</strong> 期推荐，按日期倒序排列 ·
              <a :href="withBase('/repos/categories.html')" class="fb-inline-link">查看全部项目分类索引 →</a>
            </p>
          </div>

          <div class="fb-quick-filter">
            <input
              v-model="repoQuickFilter"
              type="search"
              class="fb-input"
              placeholder="筛选 repo 名称、介绍、分类或语言…"
              aria-label="快速筛选 Repo 开源项目"
            />
            <button
              v-if="isRepoFiltered"
              type="button"
              class="fb-reset-btn"
              @click="resetRepoFilters"
            >
              重置筛选
            </button>
          </div>
        </div>

        <div class="fb-filter-groups">
          <div class="fb-filter-row" role="group" aria-label="按月份筛选 Repo">
            <span class="fb-filter-label">月份</span>
            <div class="fb-pill-list">
              <button
                type="button"
                class="fb-pill"
                :class="{ active: selectedRepoMonth === 'all' }"
                @click="selectedRepoMonth = 'all'"
              >
                全部 ({{ reposData.entries.length }})
              </button>
              <button
                v-for="month in reposData.months"
                :key="month.monthKey"
                type="button"
                class="fb-pill"
                :class="{ active: selectedRepoMonth === month.monthKey }"
                @click="selectedRepoMonth = month.monthKey"
              >
                {{ month.monthLabel }} ({{ month.entries.length }})
              </button>
            </div>
          </div>

          <div class="fb-filter-row" role="group" aria-label="按分类筛选 Repo">
            <span class="fb-filter-label">分类</span>
            <div class="fb-pill-list">
              <button
                type="button"
                class="fb-pill"
                :class="{ active: selectedRepoCategory === 'all' }"
                @click="selectedRepoCategory = 'all'"
              >
                全部分类
              </button>
              <button
                v-for="cat in reposData.categories"
                :key="cat.name"
                type="button"
                class="fb-pill"
                :class="{ active: selectedRepoCategory === cat.name }"
                @click="selectedRepoCategory = cat.name"
              >
                {{ cat.name }} ({{ cat.count }})
              </button>
            </div>
          </div>
        </div>

        <div v-if="displayedRepoEntries.length === 0" class="fb-empty">
          <p>没有找到符合当前筛选条件的 Agent 开源项目。</p>
          <button type="button" class="fb-btn fb-btn-secondary" @click="resetRepoFilters">
            查看全部推荐
          </button>
        </div>

        <div v-else class="fb-digest-list">
          <article
            v-for="entry in displayedRepoEntries"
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

        <div v-if="hasMoreRepo" class="fb-load-more">
          <button
            type="button"
            class="fb-btn fb-btn-secondary"
            @click="repoVisibleCount += 12"
          >
            加载更多（剩余 {{ filteredRepoEntries.length - repoVisibleCount }} 期）
          </button>
          <button
            type="button"
            class="fb-btn fb-btn-ghost"
            @click="repoVisibleCount = filteredRepoEntries.length"
          >
            展开全部 {{ filteredRepoEntries.length }} 期
          </button>
        </div>
      </section>
    </template>
  </div>
</template>
