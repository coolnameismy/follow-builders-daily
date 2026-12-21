<script setup lang="ts">
import { computed, ref } from 'vue'
import { withBase } from 'vitepress'
import { data as reposData } from '../data/repos.data'
import ModuleSubnav from './ModuleSubnav.vue'

const keyword = ref<string>('')

const filteredMonths = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return reposData.months
    .map((group) => ({
      ...group,
      entries: group.entries.filter((entry) => {
        if (!kw) return true
        const hay = [
          entry.date,
          entry.title,
          entry.summary,
          ...entry.categories,
          ...entry.languages,
          ...entry.items.map(
            (item) => `${item.name} ${item.category} ${item.language} ${item.description} ${item.tags.join(' ')}`
          )
        ]
          .join(' ')
          .toLowerCase()
        return hay.includes(kw)
      })
    }))
    .filter((group) => group.entries.length > 0)
})

const totalShown = computed(() =>
  filteredMonths.value.reduce((acc, group) => acc + group.entries.length, 0)
)
</script>

<template>
  <div class="fb-page fb-page-narrow">
    <ModuleSubnav module="repo" active="archive" />

    <header class="fb-subpage-header">
      <div class="fb-hero-eyebrow fb-hero-eyebrow-repo">
        <span class="fb-eyebrow-dot fb-eyebrow-dot-repo" />
        <span>Repo · 按发布时间归档 · UTC+8</span>
      </div>
      <h1 class="fb-subpage-title">Repo 时间线归档</h1>
      <p class="fb-subpage-desc">
        共收录 <strong>{{ reposData.stats.totalDays }}</strong> 期 Agent 开源项目推荐、<strong>{{ reposData.stats.totalRepos }}</strong> 个开源项目<template v-if="reposData.stats.latestDate">，覆盖 {{ reposData.stats.earliestDate }} 至 {{ reposData.stats.latestDate }}</template>。
      </p>

      <div class="fb-archive-controls">
        <div class="fb-quick-filter">
          <input
            v-model="keyword"
            type="search"
            class="fb-input"
            placeholder="按项目名、分类、语言或日期筛选…"
            aria-label="在 Repo 时间线内筛选"
          />
          <button
            v-if="keyword"
            type="button"
            class="fb-reset-btn"
            @click="keyword = ''"
          >
            清除
          </button>
        </div>

        <nav class="fb-month-jumps" aria-label="快速跳转月份">
          <a
            v-for="group in filteredMonths"
            :key="group.monthKey"
            :href="`#month-${group.monthKey}`"
            class="fb-jump-link"
          >
            {{ group.monthLabel }} ({{ group.entries.length }})
          </a>
        </nav>
      </div>
    </header>

    <div v-if="totalShown === 0" class="fb-empty">
      <p>当前筛选条件下暂无开源项目推荐记录。</p>
      <button v-if="keyword" type="button" class="fb-btn fb-btn-secondary" @click="keyword = ''">
        显示全部归档
      </button>
    </div>

    <div v-else class="fb-timeline-months">
      <section
        v-for="group in filteredMonths"
        :id="`month-${group.monthKey}`"
        :key="group.monthKey"
        class="fb-timeline-month"
      >
        <div class="fb-timeline-month-head">
          <h2>{{ group.monthLabel }}</h2>
          <span class="fb-month-count">{{ group.entries.length }} 期</span>
        </div>

        <ol class="fb-timeline-list">
          <li v-for="entry in group.entries" :key="entry.date" class="fb-timeline-item">
            <div class="fb-timeline-dot fb-timeline-dot-repo" aria-hidden="true" />
            <div class="fb-timeline-content">
              <div class="fb-timeline-row">
                <time :datetime="entry.date" class="fb-timeline-date">
                  {{ entry.date }}
                </time>
                <span class="fb-timeline-weekday">{{ entry.weekday }}</span>
                <span class="fb-badge fb-badge-sm fb-badge-repo">Agent 开源</span>
                <span class="fb-timeline-count">{{ entry.items.length }} 个项目</span>
              </div>

              <a :href="withBase(entry.url)" class="fb-timeline-title">
                {{ entry.title }}
              </a>

              <div class="fb-timeline-subitems">
                <div
                  v-for="item in entry.items"
                  :key="item.name"
                  class="fb-timeline-repo-row"
                >
                  <a
                    :href="withBase(`${entry.url}#${item.anchor}`)"
                    class="fb-timeline-chip"
                  >
                    <span class="fb-chip-tag fb-chip-tag-repo">{{ item.category }}</span>
                    <span class="fb-chip-title">{{ item.name }}</span>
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
                </div>
              </div>
            </div>
          </li>
        </ol>
      </section>
    </div>
  </div>
</template>
