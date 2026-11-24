/**
 * Returns a resized rendition of an image URL when the host supports on-the-fly
 * transforms (Cloudinary, Unsplash) or fixed renditions (iNaturalist). Other URLs are returned unchanged.
 */
export const sized = (url: string | null | undefined, width: number): string => {
  if (!url) return ''
  if (url.includes('res.cloudinary.com') && url.includes('/upload/')) {
    return url.replace('/upload/', `/upload/c_limit,w_${width},q_auto,f_auto/`)
  }
  // iNaturalist photos come in fixed renditions: small 240, medium 500, large 1024, original 2048 px.
  if (/inaturalist-open-data\.s3\.amazonaws\.com\/photos\/|static\.inaturalist\.org\/photos\//.test(url)) {
    const size = width <= 240 ? 'small' : width <= 500 ? 'medium' : width <= 1024 ? 'large' : 'original'
    return url.replace(/\/(square|small|medium|large|original)\.(\w+)(\?.*)?$/, `/${size}.$2`)
  }
  if (url.includes('images.unsplash.com')) {
    const u = new URL(url)
    u.searchParams.set('w', String(width))
    u.searchParams.set('auto', 'format')
    return u.toString()
  }
  return url
}

/** srcset for responsive <img>. */
export const srcset = (url: string | null | undefined, widths = [480, 800, 1200, 1800]) =>
  url ? widths.map((w) => `${sized(url, w)} ${w}w`).join(', ') : undefined
