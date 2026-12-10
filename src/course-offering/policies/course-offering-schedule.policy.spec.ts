import { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role, UserRole } from '../../authz/entities/role.entity.js'
import { CourseOfferingSchedulePolicy } from './course-offering-schedule.policy.js'

describe('CourseOfferingSchedulePolicy', () => {
  const policy = new CourseOfferingSchedulePolicy()
  const admin = new AuthzUser({
    id: 'admin-1',
    name: 'Admin',
    email: 'admin@university.ac.id',
    roles: [new UserRole({ role: Role.admin })],
  })
  const facultyAdmin = new AuthzUser({
    id: 'fac-admin-1',
    name: 'Faculty Admin',
    email: 'fac@university.ac.id',
    roles: [new UserRole({ role: Role.adminFaculty, facultyId: 'fac-1' })],
  })
  const programAdmin = new AuthzUser({
    id: 'prog-admin-1',
    name: 'Program Admin',
    email: 'prog@university.ac.id',
    roles: [new UserRole({ role: Role.adminProgram, programId: 'prog-1' })],
  })

  it('should deny all actions when user is null', () => {
    expect(policy.create(null)).toBe(false)
    expect(policy.update(null)).toBe(false)
    expect(policy.delete(null)).toBe(false)
  })

  it('should allow create, update, and delete for admin, admin-faculty, and admin-program', () => {
    for (const actor of [admin, facultyAdmin, programAdmin]) {
      expect(policy.create(actor)).toBe(true)
      expect(policy.update(actor)).toBe(true)
      expect(policy.delete(actor)).toBe(true)
    }
  })
})
