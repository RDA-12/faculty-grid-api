import { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role, UserRole } from '../../authz/entities/role.entity.js'
import { AuthPolicy } from './auth.policy.js'

describe('AuthPolicy', () => {
  const policy = new AuthPolicy()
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

  it('should deny register when user is null', () => {
    expect(policy.register(null)).toBe(false)
  })

  it('should allow register for admin, admin-faculty, and admin-program', () => {
    expect(policy.register(admin)).toBe(true)
    expect(policy.register(facultyAdmin)).toBe(true)
    expect(policy.register(programAdmin)).toBe(true)
  })
})
