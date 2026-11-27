import { success } from '../utils/http.js'

export function monitorController(monitors) {
  return {
    async list(req, res) {
      success(res, await monitors.list(req.user.id, req.input))
    },
    async get(req, res) {
      success(res, { monitor: await monitors.get(req.user.id, req.input.id) })
    },
    async create(req, res) {
      success(res, { monitor: await monitors.create(req.user.id, req.input) }, 201, 'Monitor created.')
    },
    async edit(req, res) {
      const { id, ...changes } = req.input
      success(res, { monitor: await monitors.edit(req.user.id, id, changes) })
    },
    async archive(req, res) {
      await monitors.archive(req.user.id, req.input.id)
      success(res, {}, 200, 'Monitor archived.')
    },
    setActive: (active) => async (req, res) => {
      success(res, { monitor: await monitors.setActive(req.user.id, req.input.id, active) })
    },
  }
}
