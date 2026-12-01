import { createAdminAccountController } from './userAccountController.js'
import AdminRole from '../../models/AdminRole.js'
import { createHttpError } from '../../utils/adminRequest.js'

const controller = createAdminAccountController({
  role: 'tutor',
  singular: 'teacher',
  resolveAdminRole: async () => {
    const role = await AdminRole.findOne({ defaultForTeachers: true, status: 'active' })
      .select('_id')
      .lean()
    if (!role) {
      throw createHttpError(409, 'Set an active default teacher role before creating teacher accounts.')
    }
    return role._id
  },
})

export const listTeachers = controller.list
export const createTeacher = controller.create
export const updateTeacher = controller.update
export const deleteTeacher = controller.remove
