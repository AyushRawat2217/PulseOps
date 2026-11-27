export function log(level, event, fields = {}) {
  console[level](JSON.stringify({ at: new Date().toISOString(), level, event, ...fields }))
}
