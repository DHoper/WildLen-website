import type { Exif } from '@/api'

export interface PhotoMeta {
  takenAt: Date | null
  lat: number | null
  lng: number | null
  exif: Exif | null
}

const fmtShutter = (t?: number) => {
  if (!t) return undefined
  return t >= 1 ? `${+t.toFixed(1)}s` : `1/${Math.round(1 / t)}s`
}

const clean = (s?: string) => s?.replace(/\0/g, '').trim() || undefined

/**
 * Reads capture time, GPS and camera settings from the ORIGINAL file (before it is
 * resized / stripped for upload). Returns nulls when the file has no metadata.
 */
export async function readPhotoMeta(file: File): Promise<PhotoMeta> {
  const empty: PhotoMeta = { takenAt: null, lat: null, lng: null, exif: null }
  try {
    const exifr = (await import('exifr')).default
    // tiff (camera make/model), exif (exposure, lens, date) and gps (→ latitude/longitude).
    const t = await exifr.parse(file, { tiff: true, exif: true, gps: true, ifd1: false, interop: false, xmp: false, icc: false, iptc: false })
    if (!t) return empty

    const make = clean(t.Make)
    const model = clean(t.Model)
    const camera = model ? (make && !model.startsWith(make.split(' ')[0] ?? make) ? `${make} ${model}` : model) : make
    const exif: Exif = {
      camera,
      lens: clean(t.LensModel),
      focalLength: t.FocalLength ? `${Math.round(t.FocalLength)}mm` : undefined,
      aperture: t.FNumber ? `f/${+Number(t.FNumber).toFixed(1)}` : undefined,
      shutterSpeed: fmtShutter(t.ExposureTime),
      iso: typeof t.ISO === 'number' ? t.ISO : undefined
    }
    const hasExif = Object.values(exif).some((v) => v !== undefined)
    const date = t.DateTimeOriginal ?? t.CreateDate
    const takenAt = date instanceof Date && !isNaN(+date) && +date <= Date.now() ? date : null
    const lat = typeof t.latitude === 'number' && Number.isFinite(t.latitude) ? t.latitude : null
    const lng = typeof t.longitude === 'number' && Number.isFinite(t.longitude) ? t.longitude : null
    return { takenAt, lat, lng, exif: hasExif ? exif : null }
  } catch {
    return empty
  }
}

export const exifSummary = (e: Exif | null | undefined) =>
  e ? [e.focalLength, e.aperture, e.shutterSpeed, e.iso ? `ISO ${e.iso}` : undefined].filter(Boolean).join(' · ') : ''
