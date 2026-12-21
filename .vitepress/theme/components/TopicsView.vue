<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { withBase } from 'vitepress'
import { data as digestsData } from '../data/digests.data'
import ModuleSubnav from './ModuleSubnav.vue'

const selectedCategory = ref<string>('all')
const selectedTag = ref<string>('all')
const keyword = ref<string>('')

onMounted(() => {
  if (typeof window === 'undefined') return
  const params = new URLSearchParams(window.location.search)
  const cat = params.get('category')
  const tag = params.get('tag')
  if (cat && digestsData.categories.some((c) => c.name === cat)) {
    selectedCategory.value = cat
  }
  if (tag && digestsData.tags.some((t) => t.name === tag)) {
    selectedTag.value = tag
  }
})

const availableTags = computed(() => {
  if (selectedCategory.value === 'all') return digestsData.tags.slice(0, 18)
  return digestsData.tags.filter((t) => t.category === selectedCategory.value)
})

const filteredTopics = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return digestsData.topics.filter((topic) => {
    if (selectedCategory.value !== 'all' && topic.category !== selectedCategory.value) {
      return false
    }
    if (selectedTag.value !== 'all' && topic.tag !== selectedTag.value) {
      return false
    }
    if (kw) {
      const hay = `${topic.title} ${topic.excerpt} ${topic.tag} ${topic.category} ${topic.date}`.toLowerCase()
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
  selectedTag.value = 'all'
  keyword.value = ''
}
</script>

<template>
  <div class="fb-page">
    <ModuleSubnav module="info" active="categories" />
    <header class="fb-subpage-header">
      <div class="fb-hero-eyebrow">
        <span class="fb-eyebrow-dot" />
        <span>跨期专题索引</span>
      </div>
      <h1 class="fb-subpage-title">专题分类</h1>
      <p class="fb-subpage-desc">
        将全部 <strong>{{ digestsData.stats.totalDigests }}</strong> 期日报中的 <strong>{{ digestsData.stats.totalItems }}</strong> 条精选内容按主题归类，点击条目可直接跳转到对应日期的原文段落。
      </p>
    </header>

    <section class="fb-cat-grid" aria-label="主要专题分类">
      <button
        type="button"
        class="fb-cat-card"
        :class="{ active: selectedCategory === 'all' }"
        @click="selectCategory('all')"
      >
        <span class="fb-cat-name">全部专题</span>
        <span class="fb-cat-count">{{ digestsData.topics.length }} 条</span>
      </button>
      <button
        v-for="cat in digestsData.categories"
        :key="cat.name"
        type="button"
        class="fb-cat-card"
        :class="{ active: selectedCategory === cat.name }"
        @click="selectCategory(cat.name)"
      >
        <span class="fb-cat-name">{{ cat.name }}</span>
        <span class="fb-cat-count">{{ cat.count }} 条</span>
      </button>
    </section>

    <section class="fb-topic-toolbar">
      <div class="fb-filter-row">
        <span class="fb-filter-label">细分标签</span>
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
            {{ tag.name }} ({{ tag.count }})
          </button>
        </div>
      </div>

      <div class="fb-topic-search-row">
        <span class="fb-section-sub">
          当前显示 <strong>{{ filteredTopics.length }}</strong> 条精选内容
        </span>
        <div class="fb-quick-filter">
          <input
            v-model="keyword"
            type="search"
            class="fb-input"
            placeholder="在当前专题内搜索关键词…"
            aria-label="在当前专题内搜索"
          />
          <button
            v-if="selectedCategory !== 'all' || selectedTag !== 'all' || keyword"
            type="button"
            class="fb-reset-btn"
            @click="resetAll"
          >
            重置
          </button>
        </div>
      </div>
    </section>

    <div v-if="filteredTopics.length === 0" class="fb-empty">
      <p>当前条件下没有匹配的专题条目。</p>
      <button type="button" class="fb-btn fb-btn-secondary" @click="resetAll">
        显示全部条目
      </button>
    </div>

    <div v-else class="fb-topic-list">
      <article
        v-for="(topic, idx) in filteredTopics"
        :key="`${topic.date}-${topic.anchor}-${idx}`"
        class="fb-topic-card"
      >
        <div class="fb-topic-meta">
          <span class="fb-item-tag">{{ topic.tag }}</span>
          <span class="fb-topic-cat">{{ topic.category }}</span>
          <a :href="withBase(topic.digestUrl)" class="fb-topic-date">
            {{ topic.date }}
          </a>
        </div>
        <h3 class="fb-topic-title">
          <a :href="withBase(`${topic.digestUrl}#${topic.anchor}`)">
            {{ topic.title }}
          </a>
        </h3>
        <p v-if="topic.excerpt" class="fb-topic-excerpt">
          {{ topic.excerpt }}
        </p>
      </article>
    </div>
  </div>
</template>
