import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type DefaultTheme } from 'vitepress'
import { groupDigestsByMonth, loadAllDigests } from './lib/digests'
import { cjkMiniSearchOptions, cjkSearchQueryOptions } from './lib/searchTokenizer'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')

function normalizeBase(raw?: string): string {
  if (!raw || raw === '/') return '/'
  const withLeading = raw.startsWith('/') ? raw : `/${raw}`
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`
}

function truncateText(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= maxLen) return clean
  return `${clean.slice(0, maxLen - 1)}…`
}

const base = normalizeBase(
  process.env.SITE_BASE !== undefined ? process.env.SITE_BASE : '/follow-builders-daily/'
)

const digests = loadAllDigests(rootDir)
const monthGroups = groupDigestsByMonth(digests)
const digestIndexByRelPath = new Map(digests.map((d, idx) => [d.relativePath, idx]))
const latestDigest = digests[0]

const digestSidebar: DefaultTheme.SidebarItem[] = monthGroups.map((group, groupIdx) => ({
  text: `${group.monthLabel} (${group.digests.length})`,
  collapsed: groupIdx >= 2,
  items: group.digests.map((digest) => ({
    text: `${digest.shortDate} · ${truncateText(digest.headline, 18)}`,
    link: digest.routePath
  }))
}))

export default defineConfig({
  lang: 'zh-CN',
  title: 'Follow Builders 日报',
  titleTemplate: ':title · Follow Builders 日报',
  description: '每日精选 AI 工具、工程实践、产品更新与播客摘要（UTC+8）',
  base,
  srcExclude: ['README.md'],
  appearance: true,
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: `${base}favicon.svg` }],
    ['meta', { name: 'theme-color', content: '#2563eb' }]
  ],

  markdown: {
    theme: {
      light: 'github-light',
      dark: 'github-dark'
    }
  },

  transformPageData(pageData) {
    const idx = digestIndexByRelPath.get(pageData.relativePath)
    if (idx === undefined) return

    const current = digests[idx]
    const older = digests[idx + 1]
    const newer = digests[idx - 1]

    pageData.title = `${current.date} · ${truncateText(current.headline, 26)}`
    pageData.description = current.summary || current.headline
    pageData.frontmatter.prev = older
      ? {
          text: `${older.date} · ${truncateText(older.headline, 22)}`,
          link: older.routePath
        }
      : false
    pageData.frontmatter.next = newer
      ? {
          text: `${newer.date} · ${truncateText(newer.headline, 22)}`,
          link: newer.routePath
        }
      : false
  },

  themeConfig: {
    siteTitle: 'Follow Builders 日报',
    logo: '/favicon.svg',
    nav: [
      { text: '首页', link: '/' },
      ...(latestDigest ? [{ text: '最新一期', link: latestDigest.routePath }] : []),
      { text: '时间线', link: '/archive' },
      { text: '专题分类', link: '/topics' }
    ],
    sidebar: {
      '/digests/': digestSidebar
    },
    outline: {
      level: [2, 3],
      label: '本页目录'
    },
    docFooter: {
      prev: '上一期',
      next: '下一期'
    },
    darkModeSwitchLabel: '外观',
    lightModeSwitchTitle: '切换到浅色模式',
    darkModeSwitchTitle: '切换到深色模式',
    sidebarMenuLabel: '历史日报',
    returnToTopLabel: '回到顶部',
    externalLinkIcon: true,
    socialLinks: [
      { icon: 'github', link: 'https://github.com/coolnameismy/follow-builders-daily' }
    ],
    footer: {
      message: '内容整理自 Follow Builders 公开信息源，以 UTC+8 记日期',
      copyright: 'Follow Builders 日报'
    },
    search: {
      provider: 'local',
      options: {
        detailedView: true,
        miniSearch: {
          options: cjkMiniSearchOptions,
          searchOptions: cjkSearchQueryOptions
        },
        translations: {
          button: {
            buttonText: '搜索日报',
            buttonAriaLabel: '搜索日报'
          },
          modal: {
            displayDetails: '显示摘要详情',
            resetButtonTitle: '清除搜索词',
            backButtonTitle: '关闭搜索',
            noResultsText: '未找到相关日报内容',
            footer: {
              selectText: '打开',
              selectKeyAriaLabel: '回车打开',
              navigateText: '切换',
              navigateUpKeyAriaLabel: '向上切换',
              navigateDownKeyAriaLabel: '向下切换',
              closeText: '关闭',
              closeKeyAriaLabel: '退出搜索'
            }
          }
        }
      }
    }
  }
})
