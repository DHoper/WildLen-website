export const AVATAR_COUNT = 12
// Muted, earthy tones for monogram avatars (bg / fg), indexed 1..AVATAR_COUNT.
const AVATAR_TONES: [string, string][] = [
  ['#dfe8df', '#2f4a3a'], ['#e9e0d0', '#6b4f2a'], ['#dbe5ea', '#2c4a5a'], ['#ecdcd5', '#7a3f2c'],
  ['#e3e4d2', '#4f5426'], ['#e5dde9', '#54406a'], ['#d6e6e2', '#22524a'], ['#efe3c8', '#6e5214'],
  ['#e2dfda', '#4a443c'], ['#dfe3ef', '#37436b'], ['#e8d9dc', '#6b3343'], ['#d9e4d1', '#3b5a2a']
]
export const avatarTone = (index: number) => {
  const [bg, fg] = AVATAR_TONES[(Math.max(index, 1) - 1) % AVATAR_COUNT]!
  return { bg, fg }
}
