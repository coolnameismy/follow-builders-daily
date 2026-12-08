import { h } from 'vue'
import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import { cjkMiniSearchOptions, cjkSearchQueryOptions } from '../lib/searchTokenizer'
import BlogHome from './components/BlogHome.vue'
import ArchiveView from './components/ArchiveView.vue'
import TopicsView from './components/TopicsView.vue'
import DigestHeader from './components/DigestHeader.vue'
import './style.css'

export default {
  extends: DefaultTheme,
  Layout() {
    return h(DefaultTheme.Layout, null, {
      'doc-before': () => h(DigestHeader)
    })
  },
  enhanceApp({ app, siteData }) {
    app.component('BlogHome', BlogHome)
    app.component('ArchiveView', ArchiveView)
    app.component('TopicsView', TopicsView)

    // Restore non-serializable tokenizer/query functions stripped during VitePress siteData JSON serialization
    const search = siteData.value.themeConfig?.search
    if (search && search.provider === 'local') {
      search.options = search.options || {}
      search.options.miniSearch = {
        ...search.options.miniSearch,
        options: {
          ...search.options.miniSearch?.options,
          ...cjkMiniSearchOptions
        },
        searchOptions: {
          ...search.options.miniSearch?.searchOptions,
          ...cjkSearchQueryOptions
        }
      }
    }
  }
} satisfies Theme
