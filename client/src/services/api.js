let csrfToken
let csrfRequest

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message)
    this.status = status
    this.details = details
  }
}

export async function api(path, { method = 'GET', body, signal } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  if (!['GET', 'HEAD'].includes(method)) {
    if (!csrfToken) {
      csrfRequest ??= api('/auth/csrf').then(({ token }) => {
        csrfToken = token
      }).finally(() => { csrfRequest = undefined })
      await csrfRequest
    }
    headers['X-CSRF-Token'] = csrfToken
  }

  let response
  let payload
  try {
    response = await fetch(`/api/v1${path}`, { method, headers, signal, body: body === undefined ? undefined : JSON.stringify(body) })
    payload = await response.json()
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new ApiError('The PulseOps API is unavailable. Try again shortly.', 503)
  }

  if (!response.ok) {
    if (payload.error?.code === 'INVALID_CSRF_TOKEN') csrfToken = undefined
    throw new ApiError(payload.error?.message || 'The request could not be completed.', response.status, payload.error?.details)
  }

  return payload.data
}
