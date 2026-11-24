/** After hydration, keep the shared "now" used for relative times moving. */
export default defineNuxtPlugin(() => {
  const now = useState('render-now', () => Date.now())
  onNuxtReady(() => {
    now.value = Date.now()
    setInterval(() => (now.value = Date.now()), 30_000)
  })
})
