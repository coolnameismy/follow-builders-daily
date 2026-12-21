<script setup lang="ts">
import { computed, ref } from 'vue'
import { withBase } from 'vitepress'
import { data as digestsData } from '../data/digests.data'
import ModuleSubnav from './ModuleSubnav.vue'

const kindFilter = ref<'all' | 'daily' | 'backfill'>('all')

const filteredMonths = computed(() => {
  return digestsData.months
    .map((group) => ({
      ...group,
      digests: group.digests.filter((d) =>
        kindFilter.value === 'all' ? true : d.kind === kindFilter.value
      )
    }))
    .filter((group) => group.digests.length > 0)
})

const totalShown = computed(() =>
  filteredMonths.value.reduce((acc, g) => acc + g.digests.length, 0)
)
</script>

<template>
  <div class="fb-page fb-page-narrow">
    <ModuleSubnav module="info" active="archive" />
    <header class="fb-subpage-header">
      <div class="fb-hero-eyebrow">
        <span class="fb-eyebrow-dot" />
        <span>按发布时间归档 · UTC+8</span>
      </div>
      <h1 class="fb-subpage-title">时间线归档</h1>
      <p class="fb-subpage-desc">
        共收录 <strong>{{ digestsData.stats.totalDigests }}</strong> 期日报、<strong>{{ digestsData.stats.totalItems }}</strong> 条精选内容，覆盖 {{ digestsData.stats.earliestDate }} 至 {{ digestsData.stats.latestDate }}。
      </p>

      <div class="fb-archive-controls">
        <div class="fb-pill-list" role="group" aria-label="按期别类型筛选">
          <button
            type="button"
            class="fb-pill"
            :class="{ active: kindFilter === 'all' }"
            @click="kindFilter = 'all'"
          >
            全部 ({{ digestsData.stats.totalDigests }})
          </button>
          <button
            type="button"
            class="fb-pill"
            :class="{ active: kindFilter === 'daily' }"
            @click="kindFilter = 'daily'"
          >
            每日精选
          </button>
          <button
            type="button"
            class="fb-pill"
            :class="{ active: kindFilter === 'backfill' }"
            @click="kindFilter = 'backfill'"
          >
            历史补录
          </button>
        </div>

        <nav class="fb-month-jumps" aria-label="快速跳转月份">
          <a
            v-for="group in filteredMonths"
            :key="group.monthKey"
            :href="`#month-${group.monthKey}`"
            class="fb-jump-link"
          >
            {{ group.monthLabel }} ({{ group.digests.length }})
          </a>
        </nav>
      </div>
    </header>

    <div v-if="totalShown === 0" class="fb-empty">
      <p>当前筛选条件下暂无日报记录。</p>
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
          <span class="fb-month-count">{{ group.digests.length }} 期</span>
        </div>

        <ol class="fb-timeline-list">
          <li v-for="digest in group.digests" :key="digest.date" class="fb-timeline-item">
            <div class="fb-timeline-dot" aria-hidden="true" />
            <div class="fb-timeline-content">
              <div class="fb-timeline-row">
                <time :datetime="digest.date" class="fb-timeline-date">
                  {{ digest.date }}
                </time>
                <span class="fb-timeline-weekday">{{ digest.weekday }}</span>
                <span
                  class="fb-badge fb-badge-sm"
                  :class="digest.kind === 'daily' ? 'fb-badge-daily' : 'fb-badge-backfill'"
                >
                  {{ digest.kind === 'daily' ? '每日精选' : '历史补录' }}
                </span>
                <span class="fb-timeline-count">{{ digest.items.length }} 条</span>
              </div>

              <a :href="withBase(digest.url)" class="fb-timeline-title">
                {{ digest.headline }}
              </a>

              <div class="fb-timeline-subitems">
                <a
                  v-for="(item, idx) in digest.items"
                  :key="idx"
                  :href="withBase(`${digest.url}#${item.anchor}`)"
                  class="fb-timeline-chip"
                >
                  <span class="fb-chip-tag">{{ item.tag }}</span>
                  <span class="fb-chip-title">{{ item.title }}</span>
                </a>
              </div>
            </div>
          </li>
        </ol>
      </section>
    </div>
  </div>
</template>
