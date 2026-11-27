import { transaction } from '../config/db.js'
import * as repo from '../repositories/statusPages.js'
import { ApiError } from '../utils/http.js'

const missing = () => new ApiError(404, 'STATUS_PAGE_NOT_FOUND', 'Status page not found.')
const invalidMonitors = () => new ApiError(422, 'INVALID_COMPONENTS', 'Choose distinct, active or paused monitors from your own workspace.')

function validateComponents(page, components) {
  if (new Set(components.map(({ monitorId }) => monitorId)).size !== components.length) throw invalidMonitors()
  if (page.published && !components.length) throw new ApiError(422, 'MISSING_COMPONENTS', 'Add at least one monitor before publishing.')
}

async function writePage(db, work) {
  try {
    return await transaction(db, work)
  } catch (error) {
    if (error.code === '23505' && error.constraint === 'status_pages_slug_key') {
      throw new ApiError(409, 'SLUG_IN_USE', 'That status page address is already in use.')
    }
    throw error
  }
}

export function overallStatus(components) {
  const statuses = components.map(({ status }) => status)
  if (statuses.includes('DOWN')) return 'Service Disruption'
  if (statuses.includes('DEGRADED')) return 'Partial Service Degradation'
  if (!statuses.length || statuses.includes('PENDING')) return 'Status Unknown'
  if (statuses.includes('PAUSED')) return 'Monitoring Paused'
  return 'All Systems Operational'
}

export function statusPageService(db) {
  return {
    list: (userId) => repo.listStatusPages(db, userId),
    async get(userId, id) {
      const page = await repo.findStatusPage(db, userId, id)
      if (!page) throw missing()
      return { ...page, components: await repo.pageComponents(db, id) }
    },
    create(userId, input) {
      const { components = [], ...page } = { description: '', published: false, ...input }
      validateComponents(page, components)
      return writePage(db, async (client) => {
        await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId])
        if ((await repo.listStatusPages(client, userId)).length >= 10) throw new ApiError(409, 'STATUS_PAGE_LIMIT', 'This account supports up to 10 status pages.')
        const created = await repo.insertStatusPage(client, userId, page)
        if (!await repo.replaceComponents(client, userId, created.id, components)) throw invalidMonitors()
        return { ...created, components: await repo.pageComponents(client, created.id) }
      })
    },
    update(userId, id, input) {
      if (!Object.keys(input).length) throw new ApiError(422, 'EMPTY_UPDATE', 'Provide status page fields to update.')
      return writePage(db, async (client) => {
        const current = await repo.findStatusPage(client, userId, id, true)
        if (!current) throw missing()
        const page = { ...current, ...input }
        const components = input.components ?? (await repo.pageComponents(client, id)).filter(({ archived }) => !archived)
        validateComponents(page, components)
        if (input.components && !await repo.replaceComponents(client, userId, id, components)) throw invalidMonitors()
        const saved = await repo.updateStatusPage(client, userId, id, page)
        return { ...saved, components: await repo.pageComponents(client, id) }
      })
    },
    async remove(userId, id) {
      if (!await repo.deleteStatusPage(db, userId, id)) throw missing()
    },
    async publicView(slug) {
      const page = await transaction(db, (client) => repo.publicPage(client, slug))
      if (!page) throw missing()
      const lastUpdatedAt = new Date(Math.max(page.updatedAt.getTime(), ...page.components.map(({ lastCheckedAt }) => lastCheckedAt?.getTime() ?? 0)))
      return { ...page, lastUpdatedAt, overallStatus: overallStatus(page.components) }
    },
  }
}
