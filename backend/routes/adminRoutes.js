import { Router } from 'express'
import countryRoutes from './admin/countryRoutes.js'
import curriculumRoutes from './admin/curriculumRoutes.js'
import dashboardRoutes from './admin/dashboardRoutes.js'
import gradeRoutes from './admin/gradeRoutes.js'
import questionRoutes from './admin/questionRoutes.js'
import roleRoutes from './admin/roleRoutes.js'
import settingsRoutes from './admin/settingsRoutes.js'
import studentRoutes from './admin/studentRoutes.js'
import subjectRoutes from './admin/subjectRoutes.js'
import attemptReviewRoutes from './admin/attemptReviewRoutes.js'
import testSeriesRoutes from './admin/testSeriesRoutes.js'
import topicRoutes from './admin/topicRoutes.js'
import teacherRoutes from './admin/teacherRoutes.js'
import userProvisioningRoutes from './admin/userProvisioningRoutes.js'
import { requireAdminAccessDuringMaintenance } from '../middleware/websiteAvailability.js'

const router = Router()

router.use(requireAdminAccessDuringMaintenance)
router.use('/', dashboardRoutes)
router.use('/countries', countryRoutes)
router.use('/grades', gradeRoutes)
router.use('/curriculums', curriculumRoutes)
router.use('/subjects', subjectRoutes)
router.use('/topics', topicRoutes)
router.use('/test-series', testSeriesRoutes)
router.use('/questions', questionRoutes)
router.use('/roles', roleRoutes)
router.use('/settings', settingsRoutes)
router.use('/students', studentRoutes)
router.use('/teachers', teacherRoutes)
router.use('/users', userProvisioningRoutes)
router.use('/attempt-reviews', attemptReviewRoutes)

export default router
