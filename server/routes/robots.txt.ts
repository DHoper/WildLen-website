export default defineEventHandler((event) => {
  const site = useRuntimeConfig().public.siteUrl.replace(/\/$/, '')
  setHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  return [
    'User-agent: *',
    'Disallow: /settings',
    'Disallow: /bookmarks',
    'Disallow: /feed',
    'Disallow: /*/edit',
    'Disallow: /*/new',
    '',
    `Sitemap: ${site}/sitemap.xml`
  ].join('\n')
})
