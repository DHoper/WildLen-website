/**
 * sitemap.xml with zh-TW (default, unprefixed) and English (/en) alternates for
 * every public page, including species, articles and observations from the API.
 */
interface Paged<T> {
  items: T[]
  totalPages: number
}

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const site = config.public.siteUrl.replace(/\/$/, '')
  const api = (config.apiBaseServer || config.public.apiBase).replace(/\/$/, '')

  const fetchAll = async <T>(path: string, maxPages = 20): Promise<T[]> => {
    const out: T[] = []
    for (let page = 1; page <= maxPages; page++) {
      const res = await $fetch<Paged<T>>(`${api}${path}`, { query: { page, pageSize: 50 } }).catch(() => null)
      if (!res) break
      out.push(...res.items)
      if (page >= res.totalPages) break
    }
    return out
  }

  const [species, articles, photos] = await Promise.all([
    fetchAll<{ id: number }>('/species'),
    fetchAll<{ id: number; updatedAt?: string }>('/articles'),
    fetchAll<{ id: number; createdAt: string }>('/photos', 10)
  ])

  const statics = ['/', '/articles', '/explore', '/species', '/gallery', '/community', '/about', '/guidelines', '/terms', '/privacy']
  const urls: { path: string; lastmod?: string }[] = [
    ...statics.map((path) => ({ path })),
    ...species.map((s) => ({ path: `/species/${s.id}` })),
    ...articles.map((a) => ({ path: `/articles/${a.id}`, lastmod: a.updatedAt })),
    ...photos.map((p) => ({ path: `/gallery/${p.id}`, lastmod: p.createdAt }))
  ]

  const loc = (path: string, en = false) => `${site}${en ? '/en' : ''}${path === '/' && en ? '' : path}`
  const entry = ({ path, lastmod }: { path: string; lastmod?: string }) =>
    [false, true]
      .map(
        (en) => `  <url>
    <loc>${loc(path, en)}</loc>${lastmod ? `\n    <lastmod>${lastmod.slice(0, 10)}</lastmod>` : ''}
    <xhtml:link rel="alternate" hreflang="zh-TW" href="${loc(path)}"/>
    <xhtml:link rel="alternate" hreflang="en" href="${loc(path, true)}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${loc(path)}"/>
  </url>`
      )
      .join('\n')

  setHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
  setHeader(event, 'Cache-Control', 'public, max-age=3600')
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.map(entry).join('\n')}
</urlset>`
})
