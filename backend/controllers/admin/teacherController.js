import { createAdminAccountController } from './userAccountController.js'

const controller = createAdminAccountController({ role: 'tutor', singular: 'teacher' })

export const listTeachers = controller.list
export const createTeacher = controller.create
export const updateTeacher = controller.update
export const deleteTeacher = controller.remove
