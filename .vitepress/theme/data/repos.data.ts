import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  REPO_CATEGORY_ORDER,
  groupRepoDailiesByMonth,
  loadAllRepoDailies,
  type RepoDailyEntry,
  type RepoItem,
  type RepoMonthGroup
} from '../../lib/repos'

export interface FlatRepoEntry extends RepoItem {
  date: string
  monthKey: string
  shortDate: string
  displayDate: string
  dailyUrl: string
  dailyTitle: string
}

export interface ReposData {
  entries: RepoDailyEntry[]
  months: RepoMonthGroup[]
  repos: FlatRepoEntry[]
  categories: { name: string; count: number }[]
  languages: { name: string; count: number }[]
  tags: { name: string; count: number }[]
  stats: {
    totalDays: number
    totalRepos: number
    totalCategories: number
    earliestDate: string
    latestDate: string
    latestUrl: string
  }
}

declare const data: ReposData
export { data }

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '../../..')

export default {
  watch: ['../../../repos/**/*.md'],
  load(): ReposData {
    const entries = loadAllRepoDailies(rootDir)
    const months = groupRepoDailiesByMonth(entries)

    const repos: FlatRepoEntry[] = []
    const categoryCounts = new Map<string, number>()
    const languageCounts = new Map<string, number>()
    const tagCounts = new Map<string, number>()

    for (const entry of entries) {
      for (const item of entry.items) {
        repos.push({
          ...item,
          date: entry.date,
          monthKey: entry.monthKey,
          shortDate: entry.shortDate,
          displayDate: entry.displayDate,
          dailyUrl: entry.url,
          dailyTitle: entry.title
        })

        categoryCounts.set(item.category, (categoryCounts.get(item.category) ?? 0) + 1)
        if (item.language && item.language !== '多语言') {
          languageCounts.set(item.language, (languageCounts.get(item.language) ?? 0) + 1)
        }
        for (const tag of item.tags) {
          tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1)
        }
      }
    }

    const orderedCategories: { name: string; count: number }[] = []
    for (const cat of REPO_CATEGORY_ORDER) {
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

    const languages = Array.from(languageCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))

    const tags = Array.from(tagCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))

    return {
      entries,
      months,
      repos,
      categories: orderedCategories,
      languages,
      tags,
      stats: {
        totalDays: entries.length,
        totalRepos: repos.length,
        totalCategories: orderedCategories.length,
        earliestDate: entries[entries.length - 1]?.date ?? '',
        latestDate: entries[0]?.date ?? '',
        latestUrl: entries[0]?.url ?? '/repos/'
      }
    }
  }
}
