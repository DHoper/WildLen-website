import type { ConservationStatus, LocationPrecision, SpeciesGroup } from '~/api'

/** Labels come from i18n: `species.groups.<value>`, `species.status.<code>`, `precision.<value>`. */
export const GROUPS: { value: SpeciesGroup; emoji: string }[] = [
  { value: 'BIRD', emoji: '🐦' },
  { value: 'MAMMAL', emoji: '🦊' },
  { value: 'REPTILE', emoji: '🐢' },
  { value: 'AMPHIBIAN', emoji: '🐸' },
  { value: 'FISH', emoji: '🐟' },
  { value: 'INSECT', emoji: '🦋' },
  { value: 'OTHER', emoji: '🌿' }
]

/** IUCN Red List category colours. */
export const STATUS_CLASS: Record<ConservationStatus, string> = {
  LC: 'bg-forest-100 text-forest-700',
  NT: 'bg-[#eef0d8] text-[#5f6a1c]',
  VU: 'bg-ochre-100 text-ochre-700',
  EN: 'bg-[#f8dccb] text-[#a2471c]',
  CR: 'bg-rust-100 text-rust-600'
}

export const PRECISIONS: LocationPrecision[] = ['EXACT', 'APPROX', 'HIDDEN']
