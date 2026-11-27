import { transaction } from '../config/db.js'
import * as repo from '../repositories/incidents.js'
import { ApiError } from '../utils/http.js'

const missing = () => new ApiError(404, 'INCIDENT_NOT_FOUND', 'Incident not found.')

export function incidentService(db, publish) {
  return {
    list: (userId, filters) => repo.listIncidents(db, userId, filters),
    async get(userId, id) {
      const incident = await repo.findIncident(db, userId, id)
      if (!incident) throw missing()
      return { incident, timeline: await repo.incidentTimeline(db, id) }
    },
    async acknowledge(userId, id) {
      const changed = await transaction(db, async (client) => {
        const incident = await repo.findIncident(client, userId, id, true)
        if (!incident) throw missing()
        if (incident.status === 'ACKNOWLEDGED') return false
        if (incident.status === 'RESOLVED') throw new ApiError(409, 'INCIDENT_RESOLVED', 'This incident is already resolved.')
        await repo.acknowledgeIncident(client, id, userId)
        return true
      })
      if (changed) await publish(userId, 'incident:updated', { incidentId: id })
    },
    async note(userId, id, message) {
      await transaction(db, async (client) => {
        if (!await repo.findIncident(client, userId, id, true)) throw missing()
        await repo.addIncidentEvent(client, id, 'NOTE', message, userId)
      })
      await publish(userId, 'incident:updated', { incidentId: id })
    },
  }
}
