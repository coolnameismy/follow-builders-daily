const ASCII_WORD_RE = /[a-zA-Z0-9]+(?:[._-][a-zA-Z0-9]+)*/g
const CJK_RUN_RE = /[\u4e00-\u9fff\u3400-\u4dbf]+/g
const ASCII_ONLY_RE = /^[a-z0-9]+$/i

export function tokenizeCjkText(text: string, fieldName?: string): string[] {
  const tokens: string[] = []
  if (!text) return tokens

  const asciiMatches = text.match(ASCII_WORD_RE)
  if (asciiMatches) {
    for (const word of asciiMatches) {
      const lower = word.toLowerCase()
      tokens.push(lower)
      const parts = lower.split(/[._-]+/).filter(Boolean)
      if (parts.length > 1) {
        for (const part of parts) {
          tokens.push(part)
        }
      }
    }
  }

  const cjkRuns = text.match(CJK_RUN_RE)
  if (cjkRuns) {
    const isIndexing = fieldName !== undefined
    for (const run of cjkRuns) {
      if (isIndexing) {
        for (let i = 0; i < run.length; i++) {
          tokens.push(run[i])
          if (i + 1 < run.length) {
            tokens.push(run.slice(i, i + 2))
          }
        }
      } else if (run.length === 1) {
        tokens.push(run)
      } else {
        for (let i = 0; i < run.length - 1; i++) {
          tokens.push(run.slice(i, i + 2))
        }
      }
    }
  }

  return tokens
}

export const cjkMiniSearchOptions = {
  tokenize: tokenizeCjkText
}

export const cjkSearchQueryOptions = {
  combineWith: 'AND' as const,
  boost: { title: 4, text: 2, titles: 1 },
  prefix: (term: string) => ASCII_ONLY_RE.test(term),
  fuzzy: (term: string) => (term.length > 3 && ASCII_ONLY_RE.test(term) ? 0.2 : false)
}
