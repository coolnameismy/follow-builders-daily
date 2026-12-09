import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  CATEGORY_ORDER,
  groupDigestsByMonth,
  loadAllDigests,
  type DigestEntry,
  type MonthGroup
} from '../../lib/digests'

export interface TopicEntry {
  date: string
  shortDate: string
  displayDate: string
  digestUrl: string
  digestTitle: string
  tag: string
  category: string
  title: string
  excerpt: string
  anchor: string
}

export interface DigestsData {
  digests: DigestEntry[]
  months: MonthGroup[]
  topics: TopicEntry[]
  categories: { name: string; count: number }[]
  tags: { name: string; category: string; count: number }[]
  stats: {
    totalDigests: number
    totalItems: number
    earliestDate: string
    latestDate: string
    latestUrl: string
  }
}

declare const data: DigestsData
export { data }

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '../../..')

export default {
  watch: ['../../../digests/**/*.md'],
  load(): DigestsData {
    const digests = loadAllDigests(rootDir)
    const months = groupDigestsByMonth(digests)

    const topics: TopicEntry[] = []
    const categoryCounts = new Map<string, number>()
    const tagMap = new Map<string, { category: string; count: number }>()

    for (const digest of digests) {
      for (const item of digest.items) {
        topics.push({
          date: digest.date,
          shortDate: digest.shortDate,
          displayDate: digest.displayDate,
          digestUrl: digest.url,
          digestTitle: digest.title,
          tag: item.tag,
          category: item.category,
          title: item.title,
          excerpt: item.excerpt,
          anchor: item.anchor
        })
        categoryCounts.set(item.category, (categoryCounts.get(item.category) ?? 0) + 1)
        const existingTag = tagMap.get(item.tag)
        if (existingTag) {
          existingTag.count += 1
        } else {
          tagMap.set(item.tag, { category: item.category, count: 1 })
        }
      }
    }

    const orderedCategories: { name: string; count: number }[] = []
    for (const cat of CATEGORY_ORDER) {
      const count = categoryCounts.get(cat) ?? 0
      if (count > 0) {
        orderedCategories.push({ name: cat, count })
      }
    }
    for (const [name, count] of categoryCounts.entries()) {
      if (!orderedCategories.some((c) => c.name === name)) {
        orderedCategories.push({ name, count })
      }
    }

    const tags = Array.from(tagMap.entries())
      .map(([name, info]) => ({ name, category: info.category, count: info.count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN'))

    return {
      digests,
      months,
      topics,
      categories: orderedCategories,
      tags,
      stats: {
        totalDigests: digests.length,
        totalItems: topics.length,
        earliestDate: digests[digests.length - 1]?.date ?? '',
        latestDate: digests[0]?.date ?? '',
        latestUrl: digests[0]?.url ?? '/'
      }
    }
  }
}
