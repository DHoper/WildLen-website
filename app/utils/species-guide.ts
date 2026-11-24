/**
 * Display thresholds for the computed blocks of a species page (redesign v4 §3.3: "未達最低筆數不顯示").
 * Below a threshold the block is hidden rather than drawn from one or two records.
 */
export const SPECIES_MIN = {
  /** Records in an area before its season row is drawn. */
  seasonRow: 3,
  /** Records with a focal length in their EXIF. */
  focal: 5,
  /** Records with a time that may be tied to a place (exact, wild, not sensitive). */
  hours: 8,
  /** Records at curated places (summed over the listed places). */
  places: 3
} as const

/** Focal-length buckets, shared with the photographer statistics (style.buckets.*). */
export const FOCAL_BUCKETS = [
  { key: 'wide', max: 99 },
  { key: 'mid', max: 299 },
  { key: 'tele', max: 499 },
  { key: 'super', max: 799 },
  { key: 'extreme', max: Infinity }
] as const

export const focalBuckets = (rows: { mm: number; count: number }[]) =>
  FOCAL_BUCKETS.map((b, i) => ({
    key: b.key,
    count: rows.filter((r) => r.mm <= b.max && (i === 0 || r.mm > FOCAL_BUCKETS[i - 1]!.max)).reduce((a, r) => a + r.count, 0)
  }))

/** Median focal length (mm) of the weighted rows. */
export const medianFocal = (rows: { mm: number; count: number }[]) => {
  const total = rows.reduce((a, r) => a + r.count, 0)
  if (!total) return null
  let seen = 0
  for (const r of [...rows].sort((a, b) => a.mm - b.mm)) {
    seen += r.count
    if (seen * 2 >= total) return r.mm
  }
  return null
}
