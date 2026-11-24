import type { Delta, DeltaOp } from '@/api'

/**
 * Minimal, safe Quill Delta → HTML renderer.
 *
 * All text is HTML-escaped and only an allow-list of formats is emitted, so stored
 * content can't inject markup. (We deliberately don't use Quill's own HTML export.)
 */
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

const safeUrl = (raw: unknown): string | null => {
  if (typeof raw !== 'string') return null
  try {
    const u = new URL(raw, window.location.origin)
    return ['http:', 'https:', 'mailto:'].includes(u.protocol) ? u.toString() : null
  } catch {
    return null
  }
}

const renderInline = (op: DeltaOp): string => {
  if (typeof op.insert === 'object' && op.insert) {
    const src = safeUrl(op.insert.image)
    return src ? `<img src="${esc(src)}" alt="" loading="lazy" />` : ''
  }
  let html = esc(String(op.insert ?? ''))
  const a = op.attributes ?? {}
  if (a.code) html = `<code>${html}</code>`
  if (a.bold) html = `<strong>${html}</strong>`
  if (a.italic) html = `<em>${html}</em>`
  if (a.underline) html = `<u>${html}</u>`
  if (a.strike) html = `<s>${html}</s>`
  const href = safeUrl(a.link)
  if (href) html = `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer nofollow">${html}</a>`
  return html
}

interface Line {
  html: string
  attrs: Record<string, unknown>
}

/** Splits ops into lines; in Delta, block formats live on the trailing "\n". */
const toLines = (delta: Delta): Line[] => {
  const lines: Line[] = []
  let current = ''
  for (const op of delta.ops) {
    if (typeof op.insert !== 'string') {
      current += renderInline(op)
      continue
    }
    const parts = op.insert.split('\n')
    parts.forEach((part, i) => {
      if (part) current += renderInline({ ...op, insert: part })
      if (i < parts.length - 1) {
        lines.push({ html: current, attrs: op.attributes ?? {} })
        current = ''
      }
    })
  }
  if (current) lines.push({ html: current, attrs: {} })
  return lines
}

export const deltaToHtml = (delta: Delta | null | undefined): string => {
  if (!delta?.ops) return ''
  const out: string[] = []
  let list: 'ul' | 'ol' | null = null
  let code: string[] | null = null

  const closeList = () => {
    if (list) out.push(`</${list}>`)
    list = null
  }
  const closeCode = () => {
    if (code) out.push(`<pre><code>${code.join('\n')}</code></pre>`)
    code = null
  }

  for (const { html, attrs } of toLines(delta)) {
    if (attrs['code-block']) {
      closeList()
      ;(code ??= []).push(html)
      continue
    }
    closeCode()

    const listType = attrs.list === 'ordered' ? 'ol' : attrs.list === 'bullet' ? 'ul' : null
    if (listType) {
      if (list !== listType) {
        closeList()
        out.push(`<${listType}>`)
        list = listType
      }
      out.push(`<li>${html}</li>`)
      continue
    }
    closeList()

    if (attrs.header === 1 || attrs.header === 2) out.push(`<h2>${html}</h2>`)
    else if (attrs.header === 3) out.push(`<h3>${html}</h3>`)
    else if (attrs.blockquote) out.push(`<blockquote>${html}</blockquote>`)
    else if (html) out.push(`<p>${html}</p>`)
  }
  closeList()
  closeCode()
  return out.join('')
}

/** Rough reading time for CJK + latin text. */
export const readingMinutes = (delta: Delta | null | undefined) => {
  const text = (delta?.ops ?? []).map((o) => (typeof o.insert === 'string' ? o.insert : '')).join('')
  return Math.max(1, Math.round(text.replace(/\s/g, '').length / 400))
}

export const isDeltaEmpty = (delta: Delta | null | undefined) =>
  !delta?.ops?.some((o) => (typeof o.insert === 'string' ? o.insert.trim() : !!o.insert))
