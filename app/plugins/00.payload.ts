import { ApiError } from '~/api/http'

/** Lets ApiError survive the SSR payload, so failed queries hydrate as failed (e.g. 404 pages). */
export default definePayloadPlugin(() => {
  definePayloadReducer('ApiError', (v) => v instanceof ApiError && [v.status, v.code, v.message, v.details ?? null])
  definePayloadReviver('ApiError', ([status, code, message, details]) => new ApiError(status, code, message, details ?? undefined))
})
