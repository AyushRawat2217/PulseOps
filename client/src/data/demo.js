export const sampleMonitors = [
  { id: 'gateway', name: 'API Gateway', url: 'https://api.example.com/health', status: 'UP', intervalSeconds: 60, latency: 124, uptime: 100, lastCheck: '18 seconds ago', nextCheck: 'In 42 seconds' },
  { id: 'website', name: 'Website', url: 'https://www.example.com/', status: 'UP', intervalSeconds: 60, latency: 86, uptime: 100, lastCheck: '25 seconds ago', nextCheck: 'In 35 seconds' },
  { id: 'payments', name: 'Payments API', url: 'https://payments.example.com/health', status: 'DEGRADED', intervalSeconds: 60, latency: 382, uptime: 99.69, lastCheck: '34 seconds ago', nextCheck: 'In 26 seconds' },
  { id: 'webhooks', name: 'Webhook Delivery', url: 'https://hooks.example.com/health', status: 'DOWN', intervalSeconds: 60, latency: 208, uptime: 98.61, lastCheck: '45 seconds ago', nextCheck: 'In 15 seconds' },
  { id: 'identity', name: 'Identity Service', url: 'https://identity.example.com/health', status: 'UP', intervalSeconds: 300, latency: 74, uptime: 100, lastCheck: '2 minutes ago', nextCheck: 'In 3 minutes' },
  { id: 'search', name: 'Search API', url: 'https://search.example.com/health', status: 'UP', intervalSeconds: 300, latency: 154, uptime: 100, lastCheck: '3 minutes ago', nextCheck: 'In 2 minutes' },
]

export const sampleIncidents = [
  { id: 'webhook-outage', title: 'Webhook Delivery is unavailable', monitor: 'Webhook Delivery', status: 'OPEN', time: '10:42 UTC', reason: 'Two consecutive checks returned HTTP 503.', duration: 'Ongoing' },
  { id: 'payment-recovery', title: 'Payments API recovered', monitor: 'Payments API', status: 'RESOLVED', time: '08:16 UTC', reason: 'Two consecutive checks succeeded after the outage.', duration: '4 min' },
]

const responseTimes = [138, 124, 149, 117, 112, 143, 124, 152, 214, 152, 136, 161, 149, 190, 133, 124, 172, 151, 211, 257, 174, 141, 154, 132]

export const sampleSeries = responseTimes.map((latency, hour) => ({
  time: `${String(hour).padStart(2, '0')}:00`,
  latency,
  uptime: hour === 10 ? 97.6 : hour === 8 ? 99.2 : 100,
  successful: hour === 10 ? 333 : hour === 8 ? 339 : 344,
  failed: hour === 10 ? 11 : hour === 8 ? 5 : 0,
  incidents: hour === 8 || hour === 10 ? 1 : 0,
}))

export const demoRanges = [
  { key: '24h', label: 'Last 24 hours', series: sampleSeries },
  { key: '1h', label: 'Last hour', series: [
    { time: '22:59', latency: 141, uptime: 100, successful: 87, failed: 0, incidents: 0 },
    { time: '23:14', latency: 154, uptime: 100, successful: 86, failed: 0, incidents: 0 },
    { time: '23:29', latency: 132, uptime: 100, successful: 86, failed: 0, incidents: 0 },
    { time: '23:44', latency: 118, uptime: 100, successful: 85, failed: 0, incidents: 0 },
  ] },
]
