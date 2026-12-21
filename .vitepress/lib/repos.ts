import fs from 'node:fs'
import path from 'node:path'
import { slugifyHeading } from './digests'

export interface RepoItem {
  /** e.g. "paperclipai/paperclip" */
  name: string
  owner: string
  repoName: string
  githubUrl: string
  category: string
  description: string
  stars: number | null
  starsFormatted: string
  language: string
  license: string
  updatedDate: string
  tags: string[]
  anchor: string
}

export interface RepoDailyEntry {
  date: string
  year: string
  monthKey: string
  monthLabel: string
  shortDate: string
  displayDate: string
  weekday: string
  title: string
  headline: string
  summary: string
  relativePath: string
  url: string
  routePath: string
  readingMinutes: number
  wordCount: number
  items: RepoItem[]
  categories: string[]
  languages: string[]
  tags: string[]
}

export interface RepoMonthGroup {
  monthKey: string
  monthLabel: string
  entries: RepoDailyEntry[]
}

export const REPO_CATEGORY_ORDER = [
  'Agent 框架',
  '编码与开发代理',
  '工作流与编排',
  '工具与 MCP/协议',
  '记忆与评测'
] as const

const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
const DAILY_FILE_RE = /^\d{4}-\d{2}-\d{2}\.md$/

function stripMarkdown(input: string): string {
  return input
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function formatDateMeta(dateStr: string) {
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) {
    return {
      year: '未知',
      monthKey: '0000-00',
      monthLabel: '未分组',
      shortDate: dateStr,
      displayDate: dateStr,
      weekday: ''
    }
  }
  const [, year, month, day] = match
  const mNum = Number(month)
  const dNum = Number(day)
  const d = new Date(Date.UTC(Number(year), mNum - 1, dNum, 12, 0, 0))
  return {
    year,
    monthKey: `${year}-${month}`,
    monthLabel: `${year} 年 ${mNum} 月`,
    shortDate: `${month}-${day}`,
    displayDate: `${year} 年 ${mNum} 月 ${dNum} 日`,
    weekday: WEEKDAYS[d.getUTCDay()] ?? ''
  }
}

function walkDailyRepoFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return []
  const results: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...walkDailyRepoFiles(fullPath))
    } else if (entry.isFile() && DAILY_FILE_RE.test(entry.name)) {
      results.push(fullPath)
    }
  }
  return results
}

function parseRepoSection(headingText: string, bodyLines: string[]): RepoItem {
  const anchor = slugifyHeading(headingText)
  const splitIdx = headingText.search(/[｜|]/)
  let category = 'Agent 框架'
  let name = headingText.trim()

  if (splitIdx > 0) {
    category = headingText.slice(0, splitIdx).trim()
    name = headingText.slice(splitIdx + 1).trim()
  }

  let githubUrl = ''
  let description = ''
  let stars: number | null = null
  let starsFormatted = ''
  let language = ''
  let license = ''
  let updatedDate = ''
  const tags: string[] = []
  const fallbackDescLines: string[] = []

  for (const rawLine of bodyLines) {
    const line = rawLine.trim()
    if (!line || line === '---') continue

    const fieldMatch = line.match(/^-\s+\*\*(.+?)\*\*[：:]\s*(.+)$/)
    if (fieldMatch) {
      const key = fieldMatch[1].trim()
      const val = fieldMatch[2].trim()

      if (/GitHub|地址|链接/i.test(key)) {
        const mdLinkMatch = val.match(/\]\((https?:\/\/github\.com\/[^\s)]+)\)/i)
        const urlMatch = mdLinkMatch ? mdLinkMatch[1] : val.match(/https?:\/\/github\.com\/[^\s)\]]+/i)?.[0]
        if (urlMatch) {
          githubUrl = urlMatch.replace(/[).,:;\]]+$/, '')
        }
      } else if (key === '分类') {
        category = stripMarkdown(val) || category
      } else if (key === '项目数据' || key === '指标' || key === '数据') {
        const starMatch = val.match(/⭐\s*([\d,]+)/)
        if (starMatch) {
          starsFormatted = starMatch[1]
          stars = Number(starMatch[1].replace(/,/g, ''))
        }
        const langMatch = val.match(/语言[：:]\s*([^·]+)/)
        if (langMatch) {
          language = langMatch[1].trim()
        }
        const licMatch = val.match(/协议[：:]\s*([^·]+)/)
        if (licMatch) {
          license = licMatch[1].trim()
        }
        const updMatch = val.match(/最近更新[：:]\s*([0-9-]+)/)
        if (updMatch) {
          updatedDate = updMatch[1].trim()
        }
      } else if (key === '标签' || key === 'Topics') {
        const codeMatches = val.match(/`([^`]+)`/g)
        if (codeMatches) {
          for (const m of codeMatches) {
            const tag = m.slice(1, -1).trim()
            if (tag && !tags.includes(tag)) tags.push(tag)
          }
        } else {
          for (const part of val.split(/[·,，、]/)) {
            const tag = stripMarkdown(part)
            if (tag && !tags.includes(tag)) tags.push(tag)
          }
        }
      } else if (key === '介绍' || key === '简介' || key === '说明') {
        description = stripMarkdown(val)
      }
      continue
    }

    if (!githubUrl) {
      const mdLinkMatch = line.match(/\]\((https?:\/\/github\.com\/[^\s)]+)\)/i)
      const inlineUrl = mdLinkMatch ? mdLinkMatch[1] : line.match(/https?:\/\/github\.com\/[^\s)\]]+/i)?.[0]
      if (inlineUrl) {
        githubUrl = inlineUrl.replace(/[).,:;\]]+$/, '')
      }
    }
    if (!line.startsWith('- ')) {
      fallbackDescLines.push(line)
    }
  }

  if (!githubUrl && /^[^/\s]+\/[^/\s]+$/.test(name)) {
    githubUrl = `https://github.com/${name}`
  }

  if (!description && fallbackDescLines.length > 0) {
    description = stripMarkdown(fallbackDescLines.join(' '))
  }

  const [owner = '', repoName = name] = name.includes('/') ? name.split('/') : ['', name]

  return {
    name,
    owner,
    repoName,
    githubUrl,
    category,
    description,
    stars,
    starsFormatted,
    language,
    license,
    updatedDate,
    tags,
    anchor
  }
}

function parseRepoDailyFile(rootDir: string, fullPath: string): RepoDailyEntry {
  const raw = fs.readFileSync(fullPath, 'utf-8').replace(/\r\n/g, '\n')
  const relPath = path.relative(rootDir, fullPath).split(path.sep).join('/')
  const baseName = path.basename(fullPath, '.md')
  const dateMatch = baseName.match(/\d{4}-\d{2}-\d{2}/)
  const date = dateMatch ? dateMatch[0] : baseName
  const dateMeta = formatDateMeta(date)

  const lines = raw.split('\n')
  const h1Line = lines.find((line) => line.startsWith('# '))
  const title = h1Line ? h1Line.replace(/^#\s+/, '').trim() : `Agent 开源项目日报 · ${date}`

  let summary = ''
  const h1Index = h1Line ? lines.indexOf(h1Line) : -1
  for (let i = h1Index + 1; i < lines.length; i++) {
    const trimmed = lines[i].trim()
    if (!trimmed) continue
    if (trimmed.startsWith('#') || trimmed.startsWith('- ') || trimmed.startsWith('* ')) break
    summary = stripMarkdown(trimmed)
    break
  }

  const items: RepoItem[] = []
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim()
    if (!trimmed.startsWith('### ')) continue

    const headingText = trimmed.replace(/^###\s+/, '').trim()
    const bodyLines: string[] = []
    for (let j = i + 1; j < lines.length; j++) {
      const next = lines[j].trim()
      if (next.startsWith('## ') || next.startsWith('### ')) break
      bodyLines.push(lines[j])
    }
    items.push(parseRepoSection(headingText, bodyLines))
  }

  const categories = Array.from(new Set(items.map((item) => item.category).filter(Boolean)))
  const languages = Array.from(
    new Set(items.map((item) => item.language).filter((l) => Boolean(l) && l !== '多语言'))
  )
  const tags = Array.from(new Set(items.flatMap((item) => item.tags)))
  const plainText = stripMarkdown(raw)
  const wordCount = plainText.replace(/\s+/g, '').length
  const readingMinutes = Math.max(1, Math.round(wordCount / 380))
  const routePath = `/${relPath.replace(/\.md$/, '')}`
  const url = `${routePath}.html`
  const headline =
    items.length > 0
      ? items
          .slice(0, 3)
          .map((it) => it.repoName || it.name)
          .join(' · ')
      : summary || title

  return {
    date,
    ...dateMeta,
    title,
    headline,
    summary,
    relativePath: relPath,
    url,
    routePath,
    readingMinutes,
    wordCount,
    items,
    categories,
    languages,
    tags
  }
}

export function loadAllRepoDailies(rootDir: string): RepoDailyEntry[] {
  const reposDir = path.join(rootDir, 'repos')
  const files = walkDailyRepoFiles(reposDir)
  return files
    .map((file) => parseRepoDailyFile(rootDir, file))
    .sort((a, b) => b.date.localeCompare(a.date))
}

export function groupRepoDailiesByMonth(entries: RepoDailyEntry[]): RepoMonthGroup[] {
  const map = new Map<string, RepoMonthGroup>()
  for (const entry of entries) {
    let group = map.get(entry.monthKey)
    if (!group) {
      group = {
        monthKey: entry.monthKey,
        monthLabel: entry.monthLabel,
        entries: []
      }
      map.set(entry.monthKey, group)
    }
    group.entries.push(entry)
  }
  return Array.from(map.values()).sort((a, b) => b.monthKey.localeCompare(a.monthKey))
}
