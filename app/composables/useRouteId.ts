/** Numeric `:id` route param as a reactive value (404 if not a positive integer). */
export const useRouteId = () => {
  const route = useRoute()
  const id = computed(() => Number(route.params.id))
  if (!Number.isInteger(id.value) || id.value <= 0) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found', fatal: true })
  }
  return id
}
