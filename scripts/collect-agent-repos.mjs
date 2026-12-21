#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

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

function parseArgs(argv) {
  const opts = {
    date: getUtc8DateString(),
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
  if (!/^\d{4}-\d{2}-\d{2}$/.test(opts.date)) {
    throw new Error(`Invalid --date format: "${opts.date}". Expected YYYY-MM-DD.`)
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

function collectHistoricalRepos(excludePath) {
  const seen = new Set()
  const files = walkDailyRepoFiles(reposRootDir)
  const githubRepoRe = /https?:\/\/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)/gi

  for (const file of files) {
    if (excludePath && path.resolve(file) === path.resolve(excludePath)) {
      continue
    }
    const content = fs.readFileSync(file, 'utf-8')
    let match
    while ((match = githubRepoRe.exec(content)) !== null) {
      const normalized = match[1].replace(/[).,:;]+$/, '').toLowerCase()
      seen.add(normalized)
    }
  }
  return seen
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function fetchGitHubSearch(query, { sort = 'stars', perPage = 30, token = '' } = {}) {
  const url = new URL('https://api.github.com/search/repositories')
  url.searchParams.set('q', query)
  url.searchParams.set('sort', sort)
  url.searchParams.set('order', 'desc')
  url.searchParams.set('per_page', String(perPage))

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
        ? Math.min(Math.max((resetEpoch * 1000 - Date.now()) + 1000, 2000), 15000)
        : attempt * 3000
      console.warn(`[warn] GitHub API rate-limited (${res.status}), retrying in ${waitMs}ms...`)
      await sleep(waitMs)
      continue
    }

    throw new Error(`GitHub Search API error (${res.status}) for query "${query}": ${bodyText.slice(0, 300)}`)
  }
  return []
}

function cleanText(raw) {
  if (!raw) return ''
  return raw
    // Strip leading/trailing decorative symbols & excessive whitespace while preserving readable text
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const EXCLUDED_NAME_RE =
  /(^|[-_])(awesome|curated|papers?|tutorials?|courses?|roadmap|interview|prompts?|cheatsheet|handbook|guide|learn|examples?|from-scratch)([-_]|$)/i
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
    // Slight preference for specific categories over generic "Agent 框架" on ties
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

function scoreRepo(repo, targetDateStr) {
  const targetMs = Date.parse(`${targetDateStr}T12:00:00Z`)
  const stars = Number(repo.stargazers_count || 0)
  const pushedMs = Date.parse(repo.pushed_at || repo.updated_at || targetDateStr)
  const createdMs = Date.parse(repo.created_at || '2020-01-01T00:00:00Z')

  const daysSincePush = Math.max(0, (targetMs - pushedMs) / (1000 * 60 * 60 * 24))
  const ageDays = Math.max(1, (targetMs - createdMs) / (1000 * 60 * 60 * 24))

  // Smooth log score for stars so mature giants don't crowd out rising projects
  let score = Math.log10(Math.max(stars, 10)) * 18

  // Freshness boost
  if (daysSincePush <= 3) score += 14
  else if (daysSincePush <= 7) score += 10
  else if (daysSincePush <= 14) score += 6
  else if (daysSincePush <= 30) score += 3

  // Rising/recent project velocity boost (stars per day)
  const velocity = stars / ageDays
  score += Math.min(20, Math.log10(1 + velocity * 10) * 10)
  if (ageDays <= 180 && stars >= 150) score += 12
  else if (ageDays <= 365 && stars >= 300) score += 7

  // Metadata quality
  if (repo.license?.spdx_id && repo.license.spdx_id !== 'NOASSERTION') score += 3
  if (Array.isArray(repo.topics) && repo.topics.length >= 2) score += 4
  if (repo.language) score += 2
  if (repo.homepage) score += 1

  return score
}

function selectDiverseRepos(candidates, count) {
  const sorted = [...candidates].sort((a, b) => b.score - a.score)
  const selected = []
  const usedOwners = new Set()
  const usedFullNames = new Set()

  // Pass 1: pick top candidate from each category for balanced coverage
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

  // Pass 2: fill remaining slots by highest overall score (max 1 per owner)
  for (const item of sorted) {
    if (selected.length >= count) break
    if (usedFullNames.has(item.fullNameLower) || usedOwners.has(item.ownerLower)) continue
    selected.push(item)
    usedFullNames.add(item.fullNameLower)
    usedOwners.add(item.ownerLower)
  }

  // Pass 3: relax owner constraint only if candidate pool is very small
  for (const item of sorted) {
    if (selected.length >= count) break
    if (usedFullNames.has(item.fullNameLower)) continue
    selected.push(item)
    usedFullNames.add(item.fullNameLower)
  }

  // Order final selection cleanly by category order, then score desc
  return selected.sort((a, b) => {
    const catDiff = REPO_CATEGORIES.indexOf(a.category) - REPO_CATEGORIES.indexOf(b.category)
    if (catDiff !== 0) return catDiff
    return b.score - a.score
  })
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

function formatUpdatedDate(isoStr, fallbackDate) {
  if (!isoStr) return fallbackDate
  const d = new Date(Date.parse(isoStr) + 8 * 60 * 60 * 1000)
  if (Number.isNaN(d.getTime())) return fallbackDate
  return d.toISOString().slice(0, 10)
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
    const updatedDate = formatUpdatedDate(item.pushedAt, date)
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

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  const [year, month] = opts.date.split('-')
  const targetDir = path.join(reposRootDir, year, month)
  const targetFile = path.join(targetDir, `${opts.date}.md`)

  if (!opts.dryRun && !opts.force && fs.existsSync(targetFile)) {
    console.log(`[skip] ${path.relative(rootDir, targetFile)} already exists. Pass --force to regenerate.`)
    return
  }

  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || ''
  const historicalRepos = collectHistoricalRepos(opts.force ? targetFile : null)
  console.log(`[info] Target date (UTC+8): ${opts.date}, historical repos excluded: ${historicalRepos.size}`)

  const pushed30d = shiftDate(opts.date, -30)
  const pushed90d = shiftDate(opts.date, -90)

  const queries = [
    {
      label: 'Agent 框架与生态',
      q: `topic:ai-agent pushed:>=${pushed30d} stars:>=120 archived:false fork:false`,
      sort: 'updated'
    },
    {
      label: 'MCP 与协议生态',
      q: `topic:mcp pushed:>=${pushed30d} stars:>=80 archived:false fork:false`,
      sort: 'stars'
    },
    {
      label: '编码与开发代理',
      q: `"coding agent" OR "code agent" in:name,description,topics pushed:>=${pushed30d} stars:>=80 archived:false fork:false`,
      sort: 'stars'
    },
    {
      label: '工作流与多 Agent 编排',
      q: `"agent workflow" OR "multi-agent" in:name,description,topics pushed:>=${pushed30d} stars:>=100 archived:false fork:false`,
      sort: 'stars'
    },
    {
      label: '记忆、沙箱、评测与浏览器代理',
      q: `"agent memory" OR "browser use" OR "agent sandbox" OR "agent eval" in:name,description,topics pushed:>=${pushed30d} stars:>=60 archived:false fork:false`,
      sort: 'stars'
    }
  ]

  const candidateMap = new Map()

  for (const entry of queries) {
    console.log(`[fetch] Searching: ${entry.label}`)
    const items = await fetchGitHubSearch(entry.q, {
      sort: entry.sort,
      perPage: 30,
      token
    })
    for (const repo of items) {
      const key = repo.full_name?.toLowerCase()
      if (!key || candidateMap.has(key) || historicalRepos.has(key)) continue
      if (!isEligibleAgentRepo(repo)) continue

      const category = classifyRepo(repo)
      const score = scoreRepo(repo, opts.date)
      candidateMap.set(key, {
        fullName: repo.full_name,
        fullNameLower: key,
        ownerLower: (repo.owner?.login || repo.full_name.split('/')[0]).toLowerCase(),
        name: repo.name,
        htmlUrl: repo.html_url,
        cleanDescription: cleanText(repo.description),
        stars: Number(repo.stargazers_count || 0),
        language: repo.language || '',
        license: repo.license?.spdx_id || '',
        topics: Array.isArray(repo.topics) ? repo.topics : [],
        pushedAt: repo.pushed_at || repo.updated_at || '',
        createdAt: repo.created_at || '',
        category,
        score
      })
    }
    // Gentle pause between search requests to respect secondary rate limits
    await sleep(400)
  }

  // Fallback wider window if historical deduplication reduced pool below target count
  if (candidateMap.size < opts.count) {
    console.log(`[fetch] Candidate pool (${candidateMap.size}) below target (${opts.count}), running fallback query...`)
    const fallbackItems = await fetchGitHubSearch(
      `topic:llm-agent OR topic:autonomous-agents pushed:>=${pushed90d} stars:>=50 archived:false fork:false`,
      { sort: 'updated', perPage: 50, token }
    )
    for (const repo of fallbackItems) {
      const key = repo.full_name?.toLowerCase()
      if (!key || candidateMap.has(key) || historicalRepos.has(key)) continue
      if (!isEligibleAgentRepo(repo)) continue
      candidateMap.set(key, {
        fullName: repo.full_name,
        fullNameLower: key,
        ownerLower: (repo.owner?.login || repo.full_name.split('/')[0]).toLowerCase(),
        name: repo.name,
        htmlUrl: repo.html_url,
        cleanDescription: cleanText(repo.description),
        stars: Number(repo.stargazers_count || 0),
        language: repo.language || '',
        license: repo.license?.spdx_id || '',
        topics: Array.isArray(repo.topics) ? repo.topics : [],
        pushedAt: repo.pushed_at || repo.updated_at || '',
        createdAt: repo.created_at || '',
        category: classifyRepo(repo),
        score: scoreRepo(repo, opts.date)
      })
    }
  }

  const candidates = Array.from(candidateMap.values())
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

main().catch((err) => {
  console.error(`[error] ${err.message}`)
  process.exit(1)
})
