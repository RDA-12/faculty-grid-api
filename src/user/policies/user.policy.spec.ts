import { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role, UserRole } from '../../authz/entities/role.entity.js'
import { UserPolicy } from './user.policy.js'

describe('UserPolicy', () => {
  const policy = new UserPolicy()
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
    expect(policy.update(null)).toBe(false)
    expect(policy.delete(null)).toBe(false)
  })

  it('should allow update and delete for admin and admin-faculty', () => {
    expect(policy.update(admin)).toBe(true)
    expect(policy.delete(admin)).toBe(true)
    expect(policy.update(facultyAdmin)).toBe(true)
    expect(policy.delete(facultyAdmin)).toBe(true)
  })

  it('should deny update and delete for admin-program', () => {
    expect(policy.update(programAdmin)).toBe(false)
    expect(policy.delete(programAdmin)).toBe(false)
  })
})
