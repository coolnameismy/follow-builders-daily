import fs from 'node:fs'
import path from 'node:path'

export interface DigestItem {
  tag: string
  category: string
  title: string
  excerpt: string
  anchor: string
}

export interface DigestEntry {
  /** e.g. "2026-12-08" */
  date: string
  /** e.g. "2026" */
  year: string
  /** e.g. "2026-12" */
  monthKey: string
  /** e.g. "2026 年 12 月" */
  monthLabel: string
  /** e.g. "12-08" */
  shortDate: string
  /** e.g. "2026 年 12 月 8 日" */
  displayDate: string
  /** e.g. "星期二" */
  weekday: string
  /** e.g. "Follow Builders 日报 · 2026-12-08" */
  title: string
  /** First highlight headline used as compact preview */
  headline: string
  /** Lead paragraph */
  summary: string
  /** "daily" | "backfill" */
  kind: 'daily' | 'backfill'
  /** Relative markdown path e.g. "digests/2026/12/2026-12-08.md" */
  relativePath: string
  /** Route path without base e.g. "/digests/2026/12/2026-12-08.html" */
  url: string
  /** Route path without extension e.g. "/digests/2026/12/2026-12-08" */
  routePath: string
  /** Estimated reading time in minutes */
  readingMinutes: number
  /** Character count (non-whitespace) */
  wordCount: number
  /** Curated items inside the digest */
  items: DigestItem[]
  /** Unique high-level categories for this digest */
  categories: string[]
  /** Unique raw tags for this digest */
  tags: string[]
}

export interface MonthGroup {
  monthKey: string
  monthLabel: string
  digests: DigestEntry[]
}

export const CATEGORY_ORDER = [
  '工程实践',
  '产品与工具',
  '播客与演讲',
  '开源与项目',
  '观点与趋势'
] as const

const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']

const rControl = /[\u0000-\u001f]/g
const rSpecial = /[\s~`!@#$%^&*()\-_+=[\]{}|\\;:"'“”‘’<>,.?/]+/g
const rCombining = /[\u0300-\u036F]/g

/** Matches VitePress / @mdit-vue/shared slugify exactly so deep anchors resolve */
export function slugifyHeading(str: string): string {
  return str
    .normalize('NFKD')
    .replace(rCombining, '')
    .replace(rControl, '')
    .replace(rSpecial, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/^(\d)/, '_$1')
    .toLowerCase()
}

export function mapTagToCategory(rawTag: string): string {
  const tag = rawTag.trim()
  if (/播客|演讲|访谈/.test(tag)) return '播客与演讲'
  if (/开源|项目|创作案例/.test(tag)) return '开源与项目'
  if (/产品|工具|模型|使用体验|使用技巧/.test(tag)) return '产品与工具'
  if (/工程|评测|部署|企业应用|开发/.test(tag)) return '工程实践'
  if (/观点|行业|团队|设计|交互|内容|组织|交付|传播/.test(tag)) return '观点与趋势'
  return '观点与趋势'
}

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
  // Construct UTC date at noon to avoid timezone drift across hosts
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

function walkMarkdownFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return []
  const results: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...walkMarkdownFiles(fullPath))
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      results.push(fullPath)
    }
  }
  return results
}

function parseDigestFile(rootDir: string, fullPath: string): DigestEntry {
  const raw = fs.readFileSync(fullPath, 'utf-8').replace(/\r\n/g, '\n')
  const relPath = path.relative(rootDir, fullPath).split(path.sep).join('/')
  const baseName = path.basename(fullPath, '.md')
  const dateMatch = baseName.match(/\d{4}-\d{2}-\d{2}/)
  const date = dateMatch ? dateMatch[0] : baseName
  const dateMeta = formatDateMeta(date)

  const lines = raw.split('\n')
  const h1Line = lines.find((line) => line.startsWith('# '))
  const title = h1Line ? h1Line.replace(/^#\s+/, '').trim() : `Follow Builders 日报 · ${date}`

  // Extract lead paragraph (first non-empty, non-heading, non-list paragraph after H1)
  let summary = ''
  const h1Index = h1Line ? lines.indexOf(h1Line) : -1
  for (let i = h1Index + 1; i < lines.length; i++) {
    const trimmed = lines[i].trim()
    if (!trimmed) continue
    if (trimmed.startsWith('#') || trimmed.startsWith('- ') || trimmed.startsWith('* ')) break
    summary = stripMarkdown(trimmed)
    break
  }

  const kind: 'daily' | 'backfill' = raw.includes('历史补录') ? 'backfill' : 'daily'

  const items: DigestItem[] = []
  let currentH2 = ''
  let currentH2Anchor = ''

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()

    if (line.startsWith('## ')) {
      currentH2 = line.replace(/^##\s+/, '').trim()
      currentH2Anchor = slugifyHeading(currentH2)
      continue
    }

    if (line.startsWith('### ')) {
      const headingText = line.replace(/^###\s+/, '').trim()
      const anchor = slugifyHeading(headingText)
      const splitIdx = headingText.search(/[｜|]/)
      let tag = currentH2 || '精选'
      let itemTitle = headingText
      if (splitIdx > 0) {
        tag = headingText.slice(0, splitIdx).trim()
        itemTitle = headingText.slice(splitIdx + 1).trim()
      }

      // Grab following paragraph as excerpt
      const excerptParts: string[] = []
      for (let j = i + 1; j < lines.length; j++) {
        const nextLine = lines[j].trim()
        if (!nextLine) {
          if (excerptParts.length > 0) break
          continue
        }
        if (nextLine.startsWith('#') || nextLine.startsWith('上游历史快照')) break
        excerptParts.push(nextLine)
      }
      const excerpt = stripMarkdown(excerptParts.join(' '))

      items.push({
        tag,
        category: mapTagToCategory(tag),
        title: itemTitle,
        excerpt,
        anchor
      })
      continue
    }

    // Bullet item under an H2 section (used in daily live format, e.g. 2026-12-08)
    if (currentH2 && /^-\s+\*\*(.+?)\*\*/.test(line)) {
      const boldMatch = line.match(/^-\s+\*\*(.+?)\*\*\s*(.*)$/)
      if (boldMatch) {
        const rawTitle = boldMatch[1].replace(/[。．.]+$/, '').trim()
        const rest = stripMarkdown(boldMatch[2] || '')
        items.push({
          tag: currentH2,
          category: mapTagToCategory(currentH2),
          title: rawTitle,
          excerpt: rest,
          anchor: currentH2Anchor
        })
      }
    }
  }

  const tags = Array.from(new Set(items.map((item) => item.tag)))
  const categories = Array.from(new Set(items.map((item) => item.category)))
  const plainText = stripMarkdown(raw)
  const wordCount = plainText.replace(/\s+/g, '').length
  const readingMinutes = Math.max(1, Math.round(wordCount / 380))
  const routePath = `/${relPath.replace(/\.md$/, '')}`
  const url = `${routePath}.html`
  const headline = items[0]?.title || summary || title

  return {
    date,
    ...dateMeta,
    title,
    headline,
    summary,
    kind,
    relativePath: relPath,
    url,
    routePath,
    readingMinutes,
    wordCount,
    items,
    categories,
    tags
  }
}

export function loadAllDigests(rootDir: string): DigestEntry[] {
  const digestsDir = path.join(rootDir, 'digests')
  const files = walkMarkdownFiles(digestsDir)
  return files
    .map((file) => parseDigestFile(rootDir, file))
    .sort((a, b) => b.date.localeCompare(a.date))
}

export function groupDigestsByMonth(digests: DigestEntry[]): MonthGroup[] {
  const map = new Map<string, MonthGroup>()
  for (const digest of digests) {
    let group = map.get(digest.monthKey)
    if (!group) {
      group = {
        monthKey: digest.monthKey,
        monthLabel: digest.monthLabel,
        digests: []
      }
      map.set(digest.monthKey, group)
    }
    group.digests.push(digest)
  }
  return Array.from(map.values()).sort((a, b) => b.monthKey.localeCompare(a.monthKey))
}
