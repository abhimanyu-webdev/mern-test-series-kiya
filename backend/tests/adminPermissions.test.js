import assert from 'node:assert/strict'
import test from 'node:test'
import { getAssignableAdminPermissions } from '../utils/adminPermissions.js'

test('role access ignores unknown and Super Admin-only permission keys', () => {
  assert.deepEqual(
    getAssignableAdminPermissions([
      'dashboard.view',
      'users.view',
      'users.create',
      'testSeries.assignStudents',
      'unknown.permission',
    ]),
    ['dashboard.view', 'testSeries.assignStudents'],
  )
})
