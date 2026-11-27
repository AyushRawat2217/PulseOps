import { describe, expect, it } from 'vitest'
import { isPublicAddress, validatePublicUrl } from '../../src/services/target.js'

describe('monitor targets', () => {
  it.each([
    'http://localhost/', 'http://localhost./', 'http://127.1/', 'http://169.254.169.254/',
    'http://[::1]/', 'http://[::ffff:127.0.0.1]/', 'http://[2001:db8::1]/',
    'http://test.home.arpa/', 'https://user:password@example.com/', 'http://@example.com/',
    'https://example.com:8080/', 'ftp://example.com/', 'http://example.com/#hidden',
    'https://exa\tmple.com/',
  ])('rejects unsupported target %s', (url) => {
    expect(() => validatePublicUrl(url)).toThrow('Enter a public HTTP or HTTPS endpoint')
  })

  it.each(['10.0.0.1', '100.64.0.1', '192.0.0.11', '192.0.2.2', '224.1.1.1', '3fff:abc::1', 'fe80::1', 'fc00::1'])('rejects non-public address %s', (address) => {
    expect(isPublicAddress(address)).toBe(false)
  })

  it('accepts public HTTP and HTTPS targets', () => {
    expect(validatePublicUrl('https://example.com:443/health').href).toBe('https://example.com/health')
    expect(validatePublicUrl('http://8.8.8.8/').hostname).toBe('8.8.8.8')
    expect(validatePublicUrl('https://[2606:4700::1111]/').hostname).toBe('[2606:4700::1111]')
  })
})
