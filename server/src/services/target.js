import ipaddr from 'ipaddr.js'
import { ApiError } from '../utils/http.js'

export function isPublicAddress(address) {
  if (!ipaddr.isValid(address)) return false
  const parsed = ipaddr.parse(address)
  if (parsed.range() !== 'unicast') return false

  if (parsed.kind() === 'ipv6') {
    // Restrict IPv6 to global unicast space and exclude IETF special-use assignments.
    return parsed.match(ipaddr.parse('2000::'), 3) &&
      !parsed.match(ipaddr.parse('2001::'), 23) &&
      !parsed.match(ipaddr.parse('3fff::'), 20)
  }

  return parsed.toString() !== '168.63.129.16' && !parsed.match(ipaddr.parse('192.0.0.0'), 24) &&
    !parsed.match(ipaddr.parse('192.88.99.0'), 24)
}

export function validatePublicUrl(value) {
  const invalid = () => new ApiError(422, 'INVALID_MONITOR_URL', 'Enter a public HTTP or HTTPS endpoint on its default port.')
  // URL parsing silently removes some control characters. Reject them before parsing.
  // eslint-disable-next-line no-control-regex
  if (typeof value !== 'string' || value.length > 2048 || /[\\\s\x00-\x1f\x7f]/.test(value) || !/^https?:\/\//i.test(value)) throw invalid()
  const authority = value.slice(value.indexOf('//') + 2).split(/[/?#]/, 1)[0]
  if (!authority || authority.includes('@')) throw invalid()

  let url
  try {
    url = new URL(value)
  } catch {
    throw invalid()
  }
  const host = url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '')
  if (url.username || url.password || url.port || url.hash || !host.includes('.') && !host.includes(':') ||
      ['localhost', 'local', 'internal', 'home.arpa'].some((suffix) => host === suffix || host.endsWith(`.${suffix}`)) ||
      (ipaddr.isValid(host) && !isPublicAddress(host))) throw invalid()
  if (url.href.length > 2048) throw invalid()
  return url
}
