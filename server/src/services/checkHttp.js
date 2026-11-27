import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import http from 'node:http'
import https from 'node:https'
import { isPublicAddress, validatePublicUrl } from './target.js'

const endpointErrors = new Map([
  ['ENOTFOUND', ['DNS_ERROR', 'The hostname did not resolve.']],
  ['ENODATA', ['DNS_ERROR', 'The hostname did not resolve.']],
  ['ECONNREFUSED', ['NETWORK_ERROR', 'The connection was refused.']],
  ['ECONNRESET', ['NETWORK_ERROR', 'The connection was reset.']],
  ['ETIMEDOUT', ['TIMEOUT', 'The request timed out.']],
  ['ABORT_ERR', ['TIMEOUT', 'The request timed out.']],
  ['EHOSTUNREACH', ['NETWORK_ERROR', 'The endpoint was unreachable.']],
  ['ENETUNREACH', ['NETWORK_ERROR', 'The endpoint was unreachable.']],
  ['EPIPE', ['NETWORK_ERROR', 'The connection closed early.']],
])

export function classifyResponse(status, duration, monitor) {
  if (status < monitor.expected_status_min || status > monitor.expected_status_max) {
    return { outcome: 'UNEXPECTED_STATUS', failureReason: `Received HTTP ${status}.` }
  }
  if (monitor.latency_threshold_ms && duration > monitor.latency_threshold_ms) {
    return { outcome: 'DEGRADED', failureReason: 'The response exceeded the latency warning threshold.' }
  }
  return { outcome: 'UP', failureReason: null }
}

async function resolveAddresses(host, resolve, signal) {
  const family = isIP(host)
  if (family) return [{ address: host, family }]

  let abort
  try {
    return await Promise.race([
      resolve(host, { all: true, verbatim: true }),
      new Promise((resolve, reject) => {
        abort = () => reject(Object.assign(new Error('DNS lookup timed out.'), { code: 'DNS_LOOKUP_TIMEOUT' }))
        if (signal.aborted) abort()
        else signal.addEventListener('abort', abort, { once: true })
      }),
    ])
  } finally {
    signal.removeEventListener('abort', abort)
  }
}

function requestStatus(url, address, method, signal, request) {
  return new Promise((resolve, reject) => {
    const client = request(url, {
      agent: false,
      method,
      signal,
      family: address.family,
      autoSelectFamily: false,
      // Node keeps the original hostname for Host, SNI, and certificate verification.
      lookup: (hostname, options, callback) => callback(null, address.address, address.family),
      rejectUnauthorized: true,
      maxHeaderSize: 8192,
      headers: { 'User-Agent': 'PulseOps/0.1 (uptime monitoring)', Accept: '*/*' },
    }, (response) => {
      resolve(response.statusCode)
      response.destroy()
    })
    client.once('error', reject)
    client.end()
  })
}

export async function checkHttp(monitor, {
  resolve = lookup, request, allowedOrigins = null,
} = {}) {
  const startedAt = new Date()
  const start = performance.now()
  const signal = AbortSignal.timeout(monitor.timeout_ms)

  function result(outcome, failureReason, httpStatus = null, responseTimeMs = null) {
    return { startedAt, completedAt: new Date(), outcome, failureReason, httpStatus, responseTimeMs }
  }

  let url
  try {
    url = validatePublicUrl(monitor.target_url)
  } catch {
    return result('BLOCKED_TARGET', 'The endpoint is not an approved public destination.')
  }
  if (allowedOrigins && !allowedOrigins.has(url.origin)) return result('BLOCKED_TARGET', 'The endpoint is outside the allowed monitoring destinations.')

  try {
    const addresses = await resolveAddresses(url.hostname.replace(/^\[|\]$/g, ''), resolve, signal)
    if (!addresses.length) return result('DNS_ERROR', 'The hostname did not resolve.')
    if (addresses.some(({ address, family }) => family !== isIP(address) || !isPublicAddress(address))) {
      return result('BLOCKED_TARGET', 'The hostname resolves to a prohibited address.')
    }
    const transport = url.protocol === 'https:' ? https : http
    const status = await requestStatus(url, addresses[0], monitor.http_method, signal, request || transport.request)
    const duration = Math.round(performance.now() - start)
    const classification = classifyResponse(status, duration, monitor)
    return result(classification.outcome, classification.failureReason, status, duration)
  } catch (error) {
    const observation = endpointErrors.get(error.code)
    if (observation) return result(...observation)
    if (/^(ERR_TLS|ERR_SSL|CERT_|DEPTH_|SELF_SIGNED|UNABLE_TO_)/.test(error.code || '')) {
      return result('TLS_ERROR', 'The endpoint did not complete a verified TLS handshake.')
    }
    if (/^HPE_/.test(error.code || '')) return result('DOWN', 'The endpoint returned an invalid HTTP response.')
    throw error
  }
}
