import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { checkHttp, classifyResponse } from '../../src/services/checkHttp.js'

const monitor = {
  target_url: 'https://example.com/health', http_method: 'HEAD', timeout_ms: 25,
  expected_status_min: 200, expected_status_max: 299, latency_threshold_ms: 10,
}
const publicDns = () => [{ address: '1.1.1.1', family: 4 }]

function mockRequest(status, onRequest = () => {}) {
  return (url, options, callback) => {
    const request = new EventEmitter()
    request.end = () => {
      onRequest(url, options)
      callback({ statusCode: status, destroy: vi.fn() })
    }
    return request
  }
}

describe('secure HTTP observations', () => {
  it('rejects an entire DNS answer when one address is prohibited', async () => {
    const request = vi.fn()
    const result = await checkHttp(monitor, {
      resolve: async () => [...publicDns(), { address: '10.2.3.4', family: 4 }],
      request,
    })
    expect(result.outcome).toBe('BLOCKED_TARGET')
    expect(request).not.toHaveBeenCalled()
  })

  it('pins the connection lookup to an approved address while preserving the hostname and TLS verification', async () => {
    const resolve = vi.fn(publicDns)
    const request = mockRequest(204, (url, options) => {
      expect(url.hostname).toBe('example.com')
      expect(options.method).toBe('HEAD')
      expect(options.rejectUnauthorized).toBe(true)
      expect(options.agent).toBe(false)
      options.lookup(url.hostname, {}, (error, address, family) => {
        expect([error, address, family]).toEqual([null, '1.1.1.1', 4])
      })
    })
    expect(await checkHttp(monitor, { resolve, request })).toMatchObject({ outcome: 'UP', httpStatus: 204 })
    expect(resolve).toHaveBeenCalledExactlyOnceWith('example.com', { all: true, verbatim: true })
  })

  it('classifies an HTTP error as a valid failed observation', async () => {
    const result = await checkHttp(monitor, { resolve: publicDns, request: mockRequest(503) })
    expect(result).toMatchObject({ outcome: 'UNEXPECTED_STATUS', httpStatus: 503 })
    expect(classifyResponse(200, 24, monitor).outcome).toBe('DEGRADED')
  })

  it('classifies a request deadline and keeps infrastructure errors retryable', async () => {
    function neverResponds(url, { signal }) {
      const request = new EventEmitter()
      request.end = () => {
        // This timer keeps the mock transport alive until its abort signal fires.
        const openConnection = setTimeout(() => {}, 500)
        signal.addEventListener('abort', () => {
          clearTimeout(openConnection)
          request.emit('error', Object.assign(new Error('Aborted'), { code: 'ABORT_ERR' }))
        }, { once: true })
      }
      return request
    }
    expect((await checkHttp(monitor, { resolve: publicDns, request: neverResponds })).outcome).toBe('TIMEOUT')
    await expect(checkHttp(monitor, {
      resolve: async () => { throw Object.assign(new Error('Temporary DNS failure'), { code: 'EAI_AGAIN' }) },
    })).rejects.toMatchObject({ code: 'EAI_AGAIN' })
  })
})
