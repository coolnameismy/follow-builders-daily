#!/usr/bin/env node

import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const reposRootDir = path.join(rootDir, 'repos')

export const REPO_CATEGORIES = [
  'Agent 框架',
  '编码与开发代理',
  '工作流与编排',
  '工具与 MCP/协议',
  '记忆与评测'
]

const CATEGORY_DESCRIPTIONS = {
  'Agent 框架': '多智能体运行时、Agent SDK 与核心开发框架',
  '编码与开发代理': 'AI 编程助手、CLI Coding Agent 与代码工程自动化代理',
  '工作流与编排': 'Agent 任务编排、可视化流程与自动化执行流水线',
  '工具与 MCP/协议': 'MCP 协议生态、浏览器/桌面控制与外部工具连接层',
  '记忆与评测': 'Agent 长期记忆、上下文管理、沙箱隔离与评测可观测性'
}

function getUtc8DateString(now = new Date()) {
  const utc8 = new Date(now.getTime() + 8 * 60 * 60 * 1000)
  return utc8.toISOString().slice(0, 10)
}

function shiftDate(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0))
  return dt.toISOString().slice(0, 10)
}

function enumerateDates(fromDate, toDate) {
  if (fromDate > toDate) {
    throw new Error(`--from (${fromDate}) must not be after --to (${toDate}).`)
  }
  const dates = []
  let cur = fromDate
  while (cur <= toDate) {
    dates.push(cur)
    cur = shiftDate(cur, 1)
  }
  return dates
}

function parseArgs(argv) {
  const opts = {
    date: getUtc8DateString(),
    from: '',
    to: '',
    count: 6,
    force: false,
    dryRun: false
  }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--date' && argv[i + 1]) {
      opts.date = argv[++i]
    } else if (arg.startsWith('--date=')) {
      opts.date = arg.slice('--date='.length)
    } else if (arg === '--from' && argv[i + 1]) {
      opts.from = argv[++i]
    } else if (arg.startsWith('--from=')) {
      opts.from = arg.slice('--from='.length)
    } else if (arg === '--to' && argv[i + 1]) {
      opts.to = argv[++i]
    } else if (arg.startsWith('--to=')) {
      opts.to = arg.slice('--to='.length)
    } else if (arg === '--count' && argv[i + 1]) {
      opts.count = Number(argv[++i])
    } else if (arg.startsWith('--count=')) {
      opts.count = Number(arg.slice('--count='.length))
    } else if (arg === '--force') {
      opts.force = true
    } else if (arg === '--dry-run') {
      opts.dryRun = true
    }
  }

  const dateRe = /^\d{4}-\d{2}-\d{2}$/
  if (!dateRe.test(opts.date)) {
    throw new Error(`Invalid --date format: "${opts.date}". Expected YYYY-MM-DD.`)
  }
  if (opts.from && !dateRe.test(opts.from)) {
    throw new Error(`Invalid --from format: "${opts.from}". Expected YYYY-MM-DD.`)
  }
  if (opts.to && !dateRe.test(opts.to)) {
    throw new Error(`Invalid --to format: "${opts.to}". Expected YYYY-MM-DD.`)
  }
  if ((opts.from && !opts.to) || (!opts.from && opts.to)) {
    throw new Error('Both --from and --to must be provided together for date-range backfill.')
  }
  if (!Number.isInteger(opts.count) || opts.count < 1 || opts.count > 15) {
    throw new Error(`Invalid --count value: "${opts.count}". Expected integer 1..15.`)
  }
  return opts
}

function walkDailyRepoFiles(dir) {
  if (!fs.existsSync(dir)) return []
  const files = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...walkDailyRepoFiles(full))
    } else if (entry.isFile() && /^\d{4}-\d{2}-\d{2}\.md$/.test(entry.name)) {
      files.push(full)
    }
  }
  return files
}

function collectHistoricalRepos(excludePaths = new Set()) {
  const seen = new Set()
  const files = walkDailyRepoFiles(reposRootDir)
  const githubRepoRe = /https?:\/\/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)/gi

  for (const file of files) {
    if (excludePaths.has(path.resolve(file))) {
      continue
    }
    const content = fs.readFileSync(file, 'utf-8')
    let match
    while ((match = githubRepoRe.exec(content)) !== null) {
      const normalized = match[1].replace(/[).,:;\]]+$/, '').toLowerCase()
      seen.add(normalized)
    }
  }
  return seen
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

let ghCliAvailableCache = null

async function isGhCliAvailable() {
  if (ghCliAvailableCache !== null) return ghCliAvailableCache
  try {
    await execFileAsync('gh', ['auth', 'status'], { timeout: 5000 })
    ghCliAvailableCache = true
  } catch {
    ghCliAvailableCache = false
  }
  return ghCliAvailableCache
}

async function fetchGitHubSearchViaGh(query, { sort = 'stars', perPage = 30, page = 1 } = {}) {
  const params = new URLSearchParams({
    q: query,
    sort,
    order: 'desc',
    per_page: String(perPage),
    page: String(page)
  })
  const endpoint = `search/repositories?${params.toString()}`
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const { stdout } = await execFileAsync(
        'gh',
        ['api', '-X', 'GET', endpoint],
        { maxBuffer: 20 * 1024 * 1024, timeout: 30000 }
      )
      const json = JSON.parse(stdout)
      return Array.isArray(json.items) ? json.items : []
    } catch (err) {
      const msg = String(err.stderr || err.message || '')
      const isRateLimit = /403|429|rate limit/i.test(msg)
      if (isRateLimit && attempt < 3) {
        const waitMs = attempt * 6000
        console.warn(`[warn] gh api rate-limited, retrying in ${waitMs}ms...`)
        await sleep(waitMs)
        continue
      }
      throw new Error(`gh api search error for query "${query}": ${msg.slice(0, 300)}`)
    }
  }
  return []
}

async function fetchGitHubSearch(
  query,
  { sort = 'stars', perPage = 30, page = 1, token = '' } = {}
) {
  if (!token && (await isGhCliAvailable())) {
    return fetchGitHubSearchViaGh(query, { sort, perPage, page })
  }

  const url = new URL('https://api.github.com/search/repositories')
  url.searchParams.set('q', query)
  url.searchParams.set('sort', sort)
  url.searchParams.set('order', 'desc')
  url.searchParams.set('per_page', String(perPage))
  url.searchParams.set('page', String(page))

  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'follow-builders-daily-repo-collector/1.0',
    'X-GitHub-Api-Version': '2022-11-28'
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(url, { headers })
    if (res.ok) {
      const json = await res.json()
      return Array.isArray(json.items) ? json.items : []
    }

    const bodyText = await res.text()
    const isRateLimit = res.status === 403 || res.status === 429
    if (isRateLimit && attempt < 3) {
      const resetEpoch = Number(res.headers.get('x-ratelimit-reset') || 0)
      const waitMs = resetEpoch
        ? Math.min(Math.max(resetEpoch * 1000 - Date.now() + 1000, 2000), 20000)
        : attempt * 4000
      console.warn(`[warn] GitHub API rate-limited (${res.status}), retrying in ${waitMs}ms...`)
      await sleep(waitMs)
      continue
    }

    throw new Error(
      `GitHub Search API error (${res.status}) for query "${query}": ${bodyText.slice(0, 300)}`
    )
  }
  return []
}

function cleanText(raw) {
  if (!raw) return ''
  return raw
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const EXCLUDED_NAME_RE =
  /(^|[-_])(awesome|curated|papers?|tutorials?|courses?|roadmap|interview|prompts?|cheatsheet|handbook|guide|learn|examples?|from-scratch|books?|checklists?|illustrations?|collections?|resources?)([-_]|$)/i
const EXCLUDED_DESC_RE =
  /^(a\s+)?(curated\s+)?list\s+of\b|\bawesome\s+list\b|\bcollection\s+of\s+(awesome|papers|links|resources|prompts|tools)\b|\blearning\s+resources\b|\binterview\s+questions\b|^learn\s+(ai|llm|agent|machine\s+learning)\b/i
const STRONG_AGENT_SIGNAL_RE =
  /\b(ai[\s-]?agents?|llm[\s-]?agents?|coding[\s-]?agents?|code[\s-]?agents?|swe[\s-]?agents?|multi[\s-]?agents?|autonomous[\s-]?agents?|agentic|agent\s+(framework|sdk|runtime|workflow|orchestrat|memory|sandbox|eval|benchmark|observability|protocol|tools?)|model[\s-]?context[\s-]?protocol|mcp[\s-]?(server|client|gateway|sdk|protocol)?|browser[\s-]?use|computer[\s-]?use|a2a\s+protocol|langgraph|crewai|autogen|pydantic[\s-]?ai|claude[\s-]?code|openclaw|opencode)\b/i
const DIRECT_AGENT_TEXT_RE =
  /\b(agents?|agentic|mcp|model[\s-]?context[\s-]?protocol|claude[\s-]?code|codex|opencode|browser[\s-]?use|computer[\s-]?use|a2a|ai\s+workflow|workflow\s+automation\s+platform\s+with\s+native\s+ai)\b/i

function isEligibleAgentRepo(repo) {
  if (!repo || !repo.full_name || !repo.html_url) return false
  if (repo.archived || repo.fork || repo.disabled || repo.private) return false

  const desc = cleanText(repo.description)
  if (desc.length < 15) return false

  const name = repo.name || ''
  if (EXCLUDED_NAME_RE.test(name) || EXCLUDED_DESC_RE.test(desc)) {
    return false
  }

  const topics = Array.isArray(repo.topics) ? repo.topics : []
  const directText = `${repo.full_name} ${desc}`
  if (!DIRECT_AGENT_TEXT_RE.test(directText)) {
    return false
  }

  const combined = `${directText} ${topics.join(' ')}`
  if (!STRONG_AGENT_SIGNAL_RE.test(combined)) {
    return false
  }

  return true
}

const CATEGORY_RULES = [
  {
    category: '编码与开发代理',
    topicPatterns: [
      /^coding-agent$/,
      /^code-agent$/,
      /^swe-agent$/,
      /^ai-coding$/,
      /^claude-code$/,
      /^codex$/,
      /^code-review$/,
      /^developer-tools$/,
      /^cli-agent$/
    ],
    textPatterns: [
      /\bcoding\s+agent\b/i,
      /\bcode\s+agent\b/i,
      /\bswe[- ]?(agent|bench)\b/i,
      /\bai\s+(coding|programming|software\s+engineer|developer|code\s+editor|ide)\b/i,
      /\b(claude\s*code|codex|aider|cline|opencode|cursor)\b/i,
      /\b(code\s+review|pull\s+request|codebase|refactor|terminal\s+agent|cli\s+agent)\b/i
    ]
  },
  {
    category: '工具与 MCP/协议',
    topicPatterns: [
      /^mcp$/,
      /^mcp-server$/,
      /^mcp-client$/,
      /^model-context-protocol$/,
      /^browser-use$/,
      /^computer-use$/,
      /^a2a$/,
      /^tool-use$/,
      /^function-calling$/
    ],
    textPatterns: [
      /\bmodel[\s-]?context[\s-]?protocol\b/i,
      /\bmcp\b/i,
      /\b(browser[\s-]?use|computer[\s-]?use|browser\s+automation|gui\s+agent|web\s+agent)\b/i,
      /\b(a2a|agent[- ]to[- ]agent|tool[\s-]?calling|function[\s-]?calling|tool\s+use|mcp\s+gateway)\b/i,
      /\b(playwright|puppeteer|chromium)\b/i
    ]
  },
  {
    category: '记忆与评测',
    topicPatterns: [
      /^agent-memory$/,
      /^memory$/,
      /^long-term-memory$/,
      /^evals?$/,
      /^evaluation$/,
      /^benchmark$/,
      /^observability$/,
      /^tracing$/,
      /^sandbox$/,
      /^guardrails?$/
    ],
    textPatterns: [
      /\b(agent\s+memory|long[- ]term\s+memory|memory\s+layer|episodic\s+memory|knowledge\s+graph\s+memory|mem0|context\s+engineering)\b/i,
      /\b(eval(uation)?s?|benchmark(ing)?|observability|tracing|telemetry|monitoring|guardrails?)\b/i,
      /\b(sandbox(es|ed|ing)?|code\s+execution\s+environment|microvm|isolated\s+execution)\b/i
    ]
  },
  {
    category: '工作流与编排',
    topicPatterns: [
      /^workflow$/,
      /^agent-workflow$/,
      /^orchestration$/,
      /^automation$/,
      /^pipeline$/,
      /^low-code$/,
      /^no-code$/
    ],
    textPatterns: [
      /\b(agent(ic)?\s+workflow|workflow\s+(engine|builder|automation|orchestration))\b/i,
      /\b(orchestrat(e|ion|or)|task\s+queue|scheduler|dag|visual\s+(workflow|builder)|pipeline)\b/i,
      /\b(low[- ]code|no[- ]code|drag[- ]and[- ]drop)\b/i
    ]
  },
  {
    category: 'Agent 框架',
    topicPatterns: [
      /^ai-agent$/,
      /^ai-agents$/,
      /^llm-agent$/,
      /^agent-framework$/,
      /^multi-agent$/,
      /^autonomous-agents?$/,
      /^agentic$/
    ],
    textPatterns: [
      /\b(agent\s+framework|multi[- ]agent\s+(framework|system|sdk|platform)|autonomous\s+agent)\b/i,
      /\b(agent\s+sdk|agent\s+runtime|agentic\s+framework|build(ing)?\s+(ai\s+)?agents?)\b/i
    ]
  }
]

function classifyRepo(repo) {
  const topics = (Array.isArray(repo.topics) ? repo.topics : []).map((t) => t.toLowerCase())
  const text = `${repo.name || ''} ${cleanText(repo.description)}`

  let bestCategory = 'Agent 框架'
  let bestScore = -1

  for (const rule of CATEGORY_RULES) {
    let score = 0
    for (const topic of topics) {
      if (rule.topicPatterns.some((re) => re.test(topic))) {
        score += 5
      }
    }
    for (const re of rule.textPatterns) {
      if (re.test(text)) {
        score += 3
      }
    }
    if (rule.category !== 'Agent 框架' && score > 0) {
      score += 0.5
    }
    if (score > bestScore) {
      bestScore = score
      bestCategory = rule.category
    }
  }

  return bestCategory
}

function formatUtc8Date(isoStr, fallbackDate) {
  if (!isoStr) return fallbackDate
  const ts = Date.parse(isoStr)
  if (Number.isNaN(ts)) return fallbackDate
  const d = new Date(ts + 8 * 60 * 60 * 1000)
  return d.toISOString().slice(0, 10)
}

function scoreRepo(repo, targetDateStr) {
  const targetMs = Date.parse(`${targetDateStr}T12:00:00Z`)
  const stars = Number(repo.stargazers_count ?? repo.stars ?? 0)
  const pushedIso = repo.pushed_at || repo.pushedAt || repo.updated_at || targetDateStr
  const createdIso = repo.created_at || repo.createdAt || '2020-01-01T00:00:00Z'
  const pushedMs = Date.parse(pushedIso)
  const createdMs = Date.parse(createdIso)

  const absPushDiffDays = Math.abs((targetMs - pushedMs) / (1000 * 60 * 60 * 24))
  const ageDays = Math.max(1, (targetMs - createdMs) / (1000 * 60 * 60 * 24))

  let score = Math.log10(Math.max(stars, 10)) * 18

  if (absPushDiffDays <= 3) score += 14
  else if (absPushDiffDays <= 7) score += 10
  else if (absPushDiffDays <= 14) score += 6
  else if (absPushDiffDays <= 30) score += 3

  const velocity = stars / ageDays
  score += Math.min(20, Math.log10(1 + velocity * 10) * 10)
  if (ageDays <= 180 && stars >= 150) score += 12
  else if (ageDays <= 365 && stars >= 300) score += 7

  const spdx = typeof repo.license === 'string' ? repo.license : repo.license?.spdx_id
  if (spdx && spdx !== 'NOASSERTION') score += 3
  if (Array.isArray(repo.topics) && repo.topics.length >= 2) score += 4
  if (repo.language) score += 2
  if (repo.homepage) score += 1

  return score
}

function normalizeCandidate(repo, refDate) {
  const key = repo.full_name.toLowerCase()
  return {
    fullName: repo.full_name,
    fullNameLower: key,
    ownerLower: (repo.owner?.login || repo.full_name.split('/')[0]).toLowerCase(),
    name: repo.name,
    htmlUrl: repo.html_url,
    cleanDescription: cleanText(repo.description),
    stars: Number(repo.stargazers_count || 0),
    language: repo.language || '',
    license: repo.license?.spdx_id || '',
    homepage: repo.homepage || '',
    topics: Array.isArray(repo.topics) ? repo.topics : [],
    pushedAt: repo.pushed_at || repo.updated_at || '',
    createdAt: repo.created_at || '',
    createdDateUtc8: formatUtc8Date(repo.created_at, '2020-01-01'),
    pushedDateUtc8: formatUtc8Date(repo.pushed_at || repo.updated_at, refDate),
    category: classifyRepo(repo),
    score: scoreRepo(repo, refDate)
  }
}

function selectDiverseRepos(candidates, count) {
  const sorted = [...candidates].sort((a, b) => b.score - a.score)
  const selected = []
  const usedOwners = new Set()
  const usedFullNames = new Set()

  for (const cat of REPO_CATEGORIES) {
    if (selected.length >= count) break
    const pick = sorted.find(
      (item) =>
        item.category === cat &&
        !usedFullNames.has(item.fullNameLower) &&
        !usedOwners.has(item.ownerLower)
    )
    if (pick) {
      selected.push(pick)
      usedFullNames.add(pick.fullNameLower)
      usedOwners.add(pick.ownerLower)
    }
  }

  for (const item of sorted) {
    if (selected.length >= count) break
    if (usedFullNames.has(item.fullNameLower) || usedOwners.has(item.ownerLower)) continue
    selected.push(item)
    usedFullNames.add(item.fullNameLower)
    usedOwners.add(item.ownerLower)
  }

  for (const item of sorted) {
    if (selected.length >= count) break
    if (usedFullNames.has(item.fullNameLower)) continue
    selected.push(item)
    usedFullNames.add(item.fullNameLower)
  }

  return selected.sort((a, b) => {
    const catDiff = REPO_CATEGORIES.indexOf(a.category) - REPO_CATEGORIES.indexOf(b.category)
    if (catDiff !== 0) return catDiff
    return b.score - a.score
  })
}

function allocateAcrossDates(candidates, targetDates, countPerDay) {
  // Newest date first gets top picks; remaining dates receive round-robin category-balanced allocation
  // so every day has strong, diverse repositories created on or before that day.
  const orderedDates = [...targetDates].sort((a, b) => b.localeCompare(a))
  const usedGlobal = new Set()
  const plan = new Map(orderedDates.map((d) => [d, []]))
  const ownersPerDate = new Map(orderedDates.map((d) => [d, new Set()]))

  const pickBestForDate = (dateStr, categoryFilter, allowOwnerReuse = false) => {
    const dayOwners = ownersPerDate.get(dateStr)
    let best = null
    let bestScore = -Infinity

    for (const item of candidates) {
      if (usedGlobal.has(item.fullNameLower)) continue
      if (item.createdDateUtc8 > dateStr) continue
      if (categoryFilter && item.category !== categoryFilter) continue
      if (!allowOwnerReuse && dayOwners.has(item.ownerLower)) continue

      const dayScore = scoreRepo(item, dateStr)
      if (dayScore > bestScore) {
        bestScore = dayScore
        best = item
      }
    }

    if (best) {
      usedGlobal.add(best.fullNameLower)
      dayOwners.add(best.ownerLower)
      plan.get(dateStr).push({ ...best, score: bestScore })
      return true
    }
    return false
  }

  // Round-robin by category across dates so every date covers all 5 categories evenly
  for (let round = 0; round < REPO_CATEGORIES.length; round++) {
    const cat = REPO_CATEGORIES[round]
    // Alternate direction each round (snake draft) for balanced quality across the whole date range
    const passDates = round % 2 === 0 ? orderedDates : [...orderedDates].reverse()
    for (const dateStr of passDates) {
      if (plan.get(dateStr).length >= countPerDay) continue
      pickBestForDate(dateStr, cat, false)
    }
  }

  // Fill remaining slots per date from any category
  let slotRound = 0
  while (orderedDates.some((d) => plan.get(d).length < countPerDay)) {
    const passDates = slotRound % 2 === 0 ? [...orderedDates].reverse() : orderedDates
    let progress = false
    for (const dateStr of passDates) {
      if (plan.get(dateStr).length >= countPerDay) continue
      const picked =
        pickBestForDate(dateStr, null, false) || pickBestForDate(dateStr, null, true)
      if (picked) progress = true
    }
    if (!progress) break
    slotRound++
  }

  // Sort each day's items cleanly by category order then score desc
  for (const [dateStr, list] of plan.entries()) {
    list.sort((a, b) => {
      const catDiff = REPO_CATEGORIES.indexOf(a.category) - REPO_CATEGORIES.indexOf(b.category)
      if (catDiff !== 0) return catDiff
      return b.score - a.score
    })
    plan.set(dateStr, list)
  }

  return plan
}

function hasChinese(str) {
  return /[\u4e00-\u9fff]/.test(str)
}

function buildFallbackIntro(item) {
  const desc = item.cleanDescription
  const langNote = item.language ? `基于 ${item.language} 构建` : '跨语言开源项目'
  const catNote = CATEGORY_DESCRIPTIONS[item.category] || item.category

  if (hasChinese(desc)) {
    return `${desc}${/[。！？.!?]$/.test(desc) ? '' : '。'}（${langNote}，归属「${item.category}」方向。）`
  }

  const trimmedDesc = desc.replace(/[。．.\s]+$/, '')
  return `面向「${item.category}」（${catNote}），${langNote}。项目官方简介：${trimmedDesc}。`
}

async function generateIntrosWithOptionalLLM(items) {
  const apiKey = process.env.OPENAI_API_KEY?.trim()
  if (!apiKey) {
    return new Map(items.map((item) => [item.fullName, buildFallbackIntro(item)]))
  }

  const baseUrl = (process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '')
  const model = process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini'

  const payload = items.map((item) => ({
    repo: item.fullName,
    category: item.category,
    language: item.language || 'Unknown',
    stars: item.stars,
    topics: item.topics.slice(0, 6),
    description: item.cleanDescription
  }))

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              '你是 AI 开源项目编辑。根据给定的 GitHub 仓库元数据，为每个项目写一段 1-2 句简洁、客观、克制的中文介绍（45-100 字），说明核心定位和适用场景；严禁编造元数据之外的功能或评测数据。返回 JSON：{"items": {"owner/repo": "中文介绍"}}。'
          },
          {
            role: 'user',
            content: JSON.stringify(payload)
          }
        ]
      })
    })

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`)
    }

    const data = await res.json()
    const content = data?.choices?.[0]?.message?.content
    const parsed = JSON.parse(content || '{}')
    const map = new Map()
    for (const item of items) {
      const generated = parsed?.items?.[item.fullName]
      if (typeof generated === 'string' && generated.trim().length >= 16) {
        map.set(item.fullName, cleanText(generated))
      } else {
        map.set(item.fullName, buildFallbackIntro(item))
      }
    }
    return map
  } catch (err) {
    console.warn(`[warn] Optional LLM summary failed (${err.message}), falling back to deterministic intros.`)
    return new Map(items.map((item) => [item.fullName, buildFallbackIntro(item)]))
  }
}

function formatNumber(n) {
  return Number(n || 0).toLocaleString('en-US')
}

function renderMarkdown({ date, items, introMap, usedLlm }) {
  const categoriesCovered = Array.from(new Set(items.map((i) => i.category)))
  const lines = [
    `# Agent 开源项目日报 · ${date}`,
    '',
    `本期按 UTC+8 编排，从 GitHub 近期活跃的 Agent 生态开源项目中精选 ${items.length} 个项目（已对历史收录去重），覆盖 ${categoriesCovered.join('、')} 等方向。项目数据采集自 GitHub Search API${usedLlm ? '，中文摘要经模型整理' : ''}。`,
    '',
    '## 今日精选项目',
    ''
  ]

  for (const item of items) {
    const license =
      item.license && item.license !== 'NOASSERTION' ? item.license : '未标注'
    const language = item.language || '多语言'
    const updatedDate = formatUtc8Date(item.pushedAt, date)
    const displayTopics = item.topics.slice(0, 5)
    const intro = introMap.get(item.fullName) || buildFallbackIntro(item)

    lines.push(`### ${item.category}｜${item.fullName}`)
    lines.push('')
    lines.push(`- **GitHub 地址**：[${item.htmlUrl}](${item.htmlUrl})`)
    lines.push(`- **分类**：${item.category}`)
    lines.push(
      `- **项目数据**：⭐ ${formatNumber(item.stars)} · 语言：${language} · 协议：${license} · 最近更新：${updatedDate}`
    )
    if (displayTopics.length > 0) {
      lines.push(`- **标签**：${displayTopics.map((t) => `\`${t}\``).join(' · ')}`)
    }
    lines.push(`- **介绍**：${intro}`)
    lines.push('')
  }

  return `${lines.join('\n').trimEnd()}\n`
}

async function fetchCandidatePool({ refDate, historicalRepos, token, isBatch }) {
  const pushed30d = shiftDate(refDate, -30)
  const pushed90d = shiftDate(refDate, -90)

  const queries = isBatch
    ? [
        {
          label: 'Agent 框架与核心生态 (stars)',
          q: `topic:ai-agent pushed:>=${pushed90d} stars:>=100 archived:false fork:false`,
          sort: 'stars',
          perPage: 100
        },
        {
          label: 'Agent 框架与核心生态 (updated)',
          q: `topic:ai-agents pushed:>=${pushed30d} stars:>=80 archived:false fork:false`,
          sort: 'updated',
          perPage: 100
        },
        {
          label: '多智能体与 Agent Framework',
          q: `"agent framework" OR "multi-agent" in:name,description,topics pushed:>=${pushed90d} stars:>=80 archived:false fork:false`,
          sort: 'stars',
          perPage: 100
        },
        {
          label: '编码与开发代理 (Coding Agent)',
          q: `"coding agent" OR "code agent" OR "swe-agent" in:name,description,topics pushed:>=${pushed90d} stars:>=60 archived:false fork:false`,
          sort: 'stars',
          perPage: 100
        },
        {
          label: '编码代理生态 (Claude Code / Codex / CLI)',
          q: `topic:claude-code pushed:>=${pushed90d} stars:>=80 archived:false fork:false`,
          sort: 'stars',
          perPage: 100
        },
        {
          label: '工作流与编排 (Workflow & Orchestration)',
          q: `"agent workflow" OR "agentic workflow" OR "agent orchestration" in:name,description,topics pushed:>=${pushed90d} stars:>=50 archived:false fork:false`,
          sort: 'stars',
          perPage: 100
        },
        {
          label: 'MCP 协议生态 (topic:mcp)',
          q: `topic:mcp pushed:>=${pushed90d} stars:>=80 archived:false fork:false`,
          sort: 'stars',
          perPage: 100
        },
        {
          label: 'MCP Server 与协议工具',
          q: `"model-context-protocol" OR "mcp server" in:name,description,topics pushed:>=${pushed90d} stars:>=80 archived:false fork:false`,
          sort: 'stars',
          perPage: 100
        },
        {
          label: '浏览器与桌面代理 (Browser/Computer Use)',
          q: `"browser use" OR "computer use" OR "gui agent" in:name,description,topics pushed:>=${pushed90d} stars:>=60 archived:false fork:false`,
          sort: 'stars',
          perPage: 100
        },
        {
          label: 'Agent 记忆与上下文工程',
          q: `"agent memory" OR "long-term memory" OR "context engineering" in:name,description,topics pushed:>=${pushed90d} stars:>=40 archived:false fork:false`,
          sort: 'stars',
          perPage: 100
        },
        {
          label: 'Agent 评测、沙箱与可观测性',
          q: `"agent eval" OR "agent benchmark" OR "agent sandbox" OR "agent observability" in:name,description,topics pushed:>=${pushed90d} stars:>=40 archived:false fork:false`,
          sort: 'stars',
          perPage: 100
        }
      ]
    : [
        {
          label: 'Agent 框架与生态',
          q: `topic:ai-agent pushed:>=${pushed30d} stars:>=120 archived:false fork:false`,
          sort: 'updated',
          perPage: 30
        },
        {
          label: 'MCP 与协议生态',
          q: `topic:mcp pushed:>=${pushed30d} stars:>=80 archived:false fork:false`,
          sort: 'stars',
          perPage: 30
        },
        {
          label: '编码与开发代理',
          q: `"coding agent" OR "code agent" in:name,description,topics pushed:>=${pushed30d} stars:>=80 archived:false fork:false`,
          sort: 'stars',
          perPage: 30
        },
        {
          label: '工作流与多 Agent 编排',
          q: `"agent workflow" OR "multi-agent" in:name,description,topics pushed:>=${pushed30d} stars:>=100 archived:false fork:false`,
          sort: 'stars',
          perPage: 30
        },
        {
          label: '记忆、沙箱、评测与浏览器代理',
          q: `"agent memory" OR "browser use" OR "agent sandbox" OR "agent eval" in:name,description,topics pushed:>=${pushed30d} stars:>=60 archived:false fork:false`,
          sort: 'stars',
          perPage: 30
        }
      ]

  const candidateMap = new Map()
  const pauseMs = isBatch ? 700 : 400

  for (const entry of queries) {
    console.log(`[fetch] Searching: ${entry.label}`)
    const items = await fetchGitHubSearch(entry.q, {
      sort: entry.sort,
      perPage: entry.perPage,
      token
    })
    for (const repo of items) {
      const key = repo.full_name?.toLowerCase()
      if (!key || candidateMap.has(key) || historicalRepos.has(key)) continue
      if (!isEligibleAgentRepo(repo)) continue
      candidateMap.set(key, normalizeCandidate(repo, refDate))
    }
    await sleep(pauseMs)
  }

  return candidateMap
}

async function runRangeBackfill(opts) {
  const allDates = enumerateDates(opts.from, opts.to)
  const targetDates = []
  const excludePaths = new Set()

  for (const dateStr of allDates) {
    const [year, month] = dateStr.split('-')
    const targetFile = path.join(reposRootDir, year, month, `${dateStr}.md`)
    if (!opts.dryRun && !opts.force && fs.existsSync(targetFile)) {
      console.log(`[skip] ${path.relative(rootDir, targetFile)} already exists, preserving unchanged.`)
      continue
    }
    targetDates.push(dateStr)
    if (opts.force) {
      excludePaths.add(path.resolve(targetFile))
    }
  }

  if (targetDates.length === 0) {
    console.log('[done] All dates in range already exist.')
    return
  }

  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || ''
  const historicalRepos = collectHistoricalRepos(excludePaths)
  console.log(
    `[info] Backfill range: ${opts.from}..${opts.to} (${targetDates.length} dates to generate), historical repos excluded: ${historicalRepos.size}`
  )

  const candidateMap = await fetchCandidatePool({
    refDate: opts.to,
    historicalRepos,
    token,
    isBatch: true
  })

  const candidates = Array.from(candidateMap.values())
  const byCat = new Map()
  for (const c of candidates) {
    byCat.set(c.category, (byCat.get(c.category) || 0) + 1)
  }
  console.log(
    `[info] Eligible deduplicated candidate pool: ${candidates.length} (${Array.from(byCat.entries())
      .map(([k, v]) => `${k}:${v}`)
      .join(', ')})`
  )

  const needed = targetDates.length * opts.count
  if (candidates.length < needed) {
    throw new Error(
      `Insufficient candidates (${candidates.length}) for ${targetDates.length} dates x ${opts.count} items = ${needed}.`
    )
  }

  const plan = allocateAcrossDates(candidates, targetDates, opts.count)
  const usedLlm = Boolean(process.env.OPENAI_API_KEY?.trim())

  for (const dateStr of targetDates) {
    const items = plan.get(dateStr) || []
    if (items.length < opts.count) {
      throw new Error(`Date ${dateStr} only received ${items.length}/${opts.count} items.`)
    }
    const introMap = await generateIntrosWithOptionalLLM(items)
    const markdown = renderMarkdown({ date: dateStr, items, introMap, usedLlm })

    const [year, month] = dateStr.split('-')
    const targetDir = path.join(reposRootDir, year, month)
    const targetFile = path.join(targetDir, `${dateStr}.md`)

    if (opts.dryRun) {
      console.log(`[dry-run] ${path.relative(rootDir, targetFile)}: ${items.map((i) => `${i.category}:${i.fullName}`).join(' | ')}`)
    } else {
      fs.mkdirSync(targetDir, { recursive: true })
      fs.writeFileSync(targetFile, markdown, 'utf-8')
      console.log(`[done] Wrote ${items.length} Agent repos to ${path.relative(rootDir, targetFile)}`)
    }
  }
}

async function runSingleDay(opts) {
  const [year, month] = opts.date.split('-')
  const targetDir = path.join(reposRootDir, year, month)
  const targetFile = path.join(targetDir, `${opts.date}.md`)

  if (!opts.dryRun && !opts.force && fs.existsSync(targetFile)) {
    console.log(`[skip] ${path.relative(rootDir, targetFile)} already exists. Pass --force to regenerate.`)
    return
  }

  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || ''
  const excludePaths = opts.force ? new Set([path.resolve(targetFile)]) : new Set()
  const historicalRepos = collectHistoricalRepos(excludePaths)
  console.log(`[info] Target date (UTC+8): ${opts.date}, historical repos excluded: ${historicalRepos.size}`)

  const candidateMap = await fetchCandidatePool({
    refDate: opts.date,
    historicalRepos,
    token,
    isBatch: false
  })

  if (candidateMap.size < opts.count) {
    const pushed90d = shiftDate(opts.date, -90)
    console.log(`[fetch] Candidate pool (${candidateMap.size}) below target (${opts.count}), running fallback query...`)
    const fallbackItems = await fetchGitHubSearch(
      `"llm-agent" OR "autonomous-agents" in:name,description,topics pushed:>=${pushed90d} stars:>=50 archived:false fork:false`,
      { sort: 'updated', perPage: 50, token }
    )
    for (const repo of fallbackItems) {
      const key = repo.full_name?.toLowerCase()
      if (!key || candidateMap.has(key) || historicalRepos.has(key)) continue
      if (!isEligibleAgentRepo(repo)) continue
      candidateMap.set(key, normalizeCandidate(repo, opts.date))
    }
  }

  const candidates = Array.from(candidateMap.values()).filter(
    (item) => item.createdDateUtc8 <= opts.date
  )
  console.log(`[info] Eligible deduplicated candidates: ${candidates.length}`)

  if (candidates.length === 0) {
    throw new Error('No eligible new Agent repositories found from GitHub Search API.')
  }

  const selected = selectDiverseRepos(candidates, opts.count)
  const usedLlm = Boolean(process.env.OPENAI_API_KEY?.trim())
  const introMap = await generateIntrosWithOptionalLLM(selected)
  const markdown = renderMarkdown({
    date: opts.date,
    items: selected,
    introMap,
    usedLlm
  })

  if (opts.dryRun) {
    console.log('\n--- DRY RUN OUTPUT ---\n')
    console.log(markdown)
    return
  }

  fs.mkdirSync(targetDir, { recursive: true })
  fs.writeFileSync(targetFile, markdown, 'utf-8')
  console.log(`[done] Wrote ${selected.length} Agent repos to ${path.relative(rootDir, targetFile)}`)
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  if (opts.from && opts.to) {
    await runRangeBackfill(opts)
  } else {
    await runSingleDay(opts)
  }
}

main().catch((err) => {
  console.error(`[error] ${err.message}`)
  process.exit(1)
})
