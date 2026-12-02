import { AuthzUser } from './authz-user.js'
import { Role, UserRole } from './role.entity.js'

describe('AuthzUser', () => {
  describe('isA', () => {
    it('should return false when roles is empty', () => {
      const user = new AuthzUser({
        id: 'id',
        name: 'name',
        email: 'email',
        roles: [],
      })

      expect(user.isA(Role.admin)).toBeFalsy()
      expect(user.isA(Role.adminFaculty)).toBeFalsy()
      expect(user.isA(Role.adminProgram)).toBeFalsy()
    })

    it('should return true only for assigned roles', () => {
      const user = new AuthzUser({
        id: 'id',
        name: 'name',
        email: 'email',
        roles: [
          new UserRole({ role: Role.adminFaculty, facultyId: 'fac-1' }),
          new UserRole({ role: Role.adminProgram, programId: 'prog-1' }),
        ],
      })

      expect(user.isA(Role.admin)).toBeFalsy()
      expect(user.isA(Role.adminFaculty)).toBeTruthy()
      expect(user.isA(Role.adminProgram)).toBeTruthy()
    })
  })

  describe('isAdminFaculty', () => {
    it('should check admin-faculty role and optional facultyId', () => {
      const user = new AuthzUser({
        id: 'id',
        name: 'name',
        email: 'email',
        roles: [new UserRole({ role: Role.adminFaculty, facultyId: 'fac-1' })],
      })

      expect(user.isAdminFaculty()).toBeTruthy()
      expect(user.isAdminFaculty('fac-1')).toBeTruthy()
      expect(user.isAdminFaculty('fac-2')).toBeFalsy()
    })

    it('should return false when user does not have admin-faculty role', () => {
      const user = new AuthzUser({
        id: 'id',
        name: 'name',
        email: 'email',
        roles: [new UserRole({ role: Role.admin })],
      })

      expect(user.isAdminFaculty()).toBeFalsy()
      expect(user.isAdminFaculty('fac-1')).toBeFalsy()
    })
  })

  describe('isAdminProgram', () => {
    it('should check admin-program role and optional programId', () => {
      const user = new AuthzUser({
        id: 'id',
        name: 'name',
        email: 'email',
        roles: [new UserRole({ role: Role.adminProgram, programId: 'prog-1' })],
      })

      expect(user.isAdminProgram()).toBeTruthy()
      expect(user.isAdminProgram('prog-1')).toBeTruthy()
      expect(user.isAdminProgram('prog-2')).toBeFalsy()
    })

    it('should return false when user does not have admin-program role', () => {
      const user = new AuthzUser({
        id: 'id',
        name: 'name',
        email: 'email',
        roles: [new UserRole({ role: Role.admin })],
      })

      expect(user.isAdminProgram()).toBeFalsy()
      expect(user.isAdminProgram('prog-1')).toBeFalsy()
    })
  })
})
