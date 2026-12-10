import { Test } from '@nestjs/testing'
import { UserRepository } from './user.repository.js'
import { DataSource } from 'typeorm'
import { createTestDataSource } from '../../../test/common/database/test-database.js'
import { CreateUserParams } from '../use-cases/create-user.use-case.js'
import { UserDBEntity } from '../../common/database/entities/user.entity.js'
import { User } from '../entities/user.entity.js'
import { AppResult } from '../../common/app-result.js'
import {
  AlreadyExistsException,
  NotFoundException,
} from '../../common/app-exception.js'
import { FacultyDBEntity } from '../../common/database/entities/faculty.entity.js'
import { ProgramDBEntity } from '../../common/database/entities/program.entity.js'
import { ProgramDegreeLevel } from '../../organization/entities/program.entity.js'
import { UserRoleDBEntity } from '../../common/database/entities/user-role.entity.js'
import { Role, UserRole } from '../../authz/entities/role.entity.js'
import { AuthzUser } from '../../authz/entities/authz-user.js'
import { PaginatedResult, PaginationResult } from '../../common/pagination.js'
import { GetUsersParams } from '../use-cases/get-users.use-case.js'
import { UpdateUserParams } from '../use-cases/update-user.use-case.js'
import { UpdateMeParams } from '../use-cases/update-me.use-case.js'
import { UserCredentialDBEntity } from '../../common/database/entities/user-credential.entity.js'
import { RefreshTokenDBEntity } from '../../common/database/entities/refresh-token.entity.js'

describe('UserRepository', () => {
  let dataSource: DataSource
  let userRespository: UserRepository

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: DataSource,
          useFactory: createTestDataSource,
        },
        UserRepository,
      ],
    }).compile()

    dataSource = moduleRef.get(DataSource)
    userRespository = moduleRef.get(UserRepository)
  })

  beforeEach(async () => {
    for (const entity of dataSource.entityMetadatas) {
      await dataSource.query(
        `TRUNCATE TABLE "${entity.tableName}" RESTART IDENTITY CASCADE`,
      )
    }
  })

  describe('save', () => {
    const params = new CreateUserParams({
      name: 'name',
      email: 'email@email.com',
    })

    it('should save return and correct user when success', async () => {
      const result = await userRespository.save(params)

      expect(result.data).not.toBeNull()
      expect(result.data).toMatchObject({
        name: params.name,
        email: params.email,
      })

      const row = await dataSource
        .getRepository(UserDBEntity)
        .findOneBy({ id: result.data!.id })

      expect(row).not.toBeNull()
      expect(row).toMatchObject({
        name: params.name,
        email: params.email,
      })
    })

    it('should return failed with AlreadyExistException when saving same email', async () => {
      const result = await userRespository.save(params)
      expect(result.data).not.toBeNull()

      const result2 = await userRespository.save(params)
      expect(result2.data).toBeNull()
      expect(result2.exception).toStrictEqual(
        new AlreadyExistsException(
          `Pengguna dengan email ${params.email} sudah terdaftar.`,
        ),
      )
    })

    it('should allow saving same email after previous user is soft-deleted', async () => {
      const firstResult = await userRespository.save(params)
      expect(firstResult.data).not.toBeNull()

      const existing = await dataSource.manager.findOneBy(UserDBEntity, {
        id: firstResult.data!.id,
      })
      await dataSource.manager.softRemove(existing!)

      const secondResult = await userRespository.save(params)
      expect(secondResult.exception).toBeNull()
      expect(secondResult.data).toMatchObject({
        name: params.name,
        email: params.email,
      })
    })
  })

  describe('getByEmail', () => {
    let user: User

    beforeEach(async () => {
      const db = new UserDBEntity()
      db.name = 'name'
      db.email = 'email'
      const result = await dataSource.manager.save(db)
      user = result.toDomain()
    })

    it('should return correct user', async () => {
      const result = await userRespository.getByEmail(user.email)

      expect(result).toStrictEqual(AppResult.success(user))
    })

    it('should return failed with NotFoundException when user not found', async () => {
      const result = await userRespository.getByEmail('not-exists')

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException(
            'Pengguna dengan email not-exists tidak ditemukan.',
          ),
        ),
      )
    })
  })

  describe('getById', () => {
    let authzUser: AuthzUser

    beforeEach(async () => {
      const db = new UserDBEntity()
      db.name = 'name'
      db.email = 'email'
      const result = await dataSource.manager.save(db)

      const fac = new FacultyDBEntity()
      fac.name = 'Faculty'
      fac.createdBy = result.id
      const savedFac = await dataSource.manager.save(fac)

      await dataSource.manager.save(UserRoleDBEntity, {
        id: 'get-by-id-active-role',
        userId: result.id,
        role: Role.admin,
      })
      const deletedRole = dataSource.manager.create(UserRoleDBEntity, {
        id: 'get-by-id-deleted-role',
        userId: result.id,
        role: Role.adminFaculty,
        facultyId: savedFac.id,
      })
      await dataSource.manager.save(deletedRole)
      await dataSource.manager.softRemove(deletedRole)

      authzUser = new AuthzUser({
        id: result.id,
        name: result.name,
        email: result.email,
        roles: [new UserRole({ role: Role.admin })],
      })
    })

    it('should return AuthzUser with active roles and exclude soft-deleted roles', async () => {
      const result = await userRespository.getById(authzUser.id)

      expect(result).toStrictEqual(AppResult.success(authzUser))
    })

    it('should return failed with NotFoundException when user not found', async () => {
      const result = await userRespository.getById('not-exists')

      expect(result).toStrictEqual(
        AppResult.failed(new NotFoundException('Pengguna tidak ditemukan.')),
      )
    })
  })

  describe('getAll', () => {
    let faculty1: FacultyDBEntity
    let faculty2: FacultyDBEntity
    let program1: ProgramDBEntity
    let program2: ProgramDBEntity
    let adminUser: UserDBEntity
    let multiRoleUser: UserDBEntity
    let programAdminUser: UserDBEntity
    let noRoleUser: UserDBEntity

    beforeEach(async () => {
      const u1 = new UserDBEntity()
      u1.name = 'Admin Global'
      u1.email = 'admin@university.ac.id'
      u1.createdAt = new Date('2026-01-01T00:00:00.000Z')
      adminUser = await dataSource.manager.save(u1)

      const f1 = new FacultyDBEntity()
      f1.name = 'Fakultas Teknik'
      f1.createdBy = adminUser.id
      faculty1 = await dataSource.manager.save(f1)

      const f2 = new FacultyDBEntity()
      f2.name = 'Fakultas Ekonomi'
      f2.createdBy = adminUser.id
      faculty2 = await dataSource.manager.save(f2)

      program1 = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Teknik Informatika',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: faculty1.id,
          createdBy: adminUser.id,
        }),
      )
      program2 = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Manajemen',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: faculty2.id,
          createdBy: adminUser.id,
        }),
      )

      const u2 = new UserDBEntity()
      u2.name = 'Budi Santoso'
      u2.email = 'budi@university.ac.id'
      u2.createdAt = new Date('2026-01-02T00:00:00.000Z')
      multiRoleUser = await dataSource.manager.save(u2)

      const u3 = new UserDBEntity()
      u3.name = 'Siti Aminah'
      u3.email = 'siti@university.ac.id'
      u3.createdAt = new Date('2026-01-03T00:00:00.000Z')
      programAdminUser = await dataSource.manager.save(u3)

      const u4 = new UserDBEntity()
      u4.name = 'Tanpa Peran'
      u4.email = 'plain@university.ac.id'
      u4.createdAt = new Date('2026-01-04T00:00:00.000Z')
      noRoleUser = await dataSource.manager.save(u4)

      const deletedUser = new UserDBEntity()
      deletedUser.name = 'Deleted User'
      deletedUser.email = 'deleted@university.ac.id'
      const savedDeletedUser = await dataSource.manager.save(deletedUser)
      await dataSource.manager.softRemove(savedDeletedUser)

      await dataSource.manager.save(UserRoleDBEntity, {
        id: 'ur-1',
        userId: adminUser.id,
        role: Role.admin,
      })
      await dataSource.manager.save(UserRoleDBEntity, {
        id: 'ur-2',
        userId: multiRoleUser.id,
        role: Role.adminFaculty,
        facultyId: faculty1.id,
      })
      await dataSource.manager.save(UserRoleDBEntity, {
        id: 'ur-3',
        userId: multiRoleUser.id,
        role: Role.adminProgram,
        programId: program1.id,
      })
      await dataSource.manager.save(UserRoleDBEntity, {
        id: 'ur-4',
        userId: programAdminUser.id,
        role: Role.adminProgram,
        programId: program2.id,
      })

      const softDeletedRole = dataSource.manager.create(UserRoleDBEntity, {
        id: 'ur-5-deleted',
        userId: noRoleUser.id,
        role: Role.adminFaculty,
        facultyId: faculty2.id,
      })
      await dataSource.manager.save(softDeletedRole)
      await dataSource.manager.softRemove(softDeletedRole)
    })

    it('should return paginated users with their active roles and accurate total', async () => {
      const result = await userRespository.getAll(
        new GetUsersParams({ page: 1, pageSize: 2 }),
      )

      expect(result.exception).toBeNull()
      expect(result.data).toStrictEqual(
        new PaginatedResult({
          data: [
            new AuthzUser({
              id: noRoleUser.id,
              name: noRoleUser.name,
              email: noRoleUser.email,
              roles: [],
            }),
            new AuthzUser({
              id: programAdminUser.id,
              name: programAdminUser.name,
              email: programAdminUser.email,
              roles: [
                new UserRole({
                  role: Role.adminProgram,
                  programId: program2.id,
                }),
              ],
            }),
          ],
          pagination: new PaginationResult({
            page: 1,
            pageSize: 2,
            total: 4,
          }),
        }),
      )

      const page2 = await userRespository.getAll(
        new GetUsersParams({ page: 2, pageSize: 2 }),
      )
      expect(page2.data?.data).toHaveLength(2)
      expect(page2.data?.data[0]?.id).toBe(multiRoleUser.id)
      expect(page2.data?.data[0]?.roles).toHaveLength(2)
      expect(page2.data?.data[0]?.roles).toEqual(
        expect.arrayContaining([
          new UserRole({ role: Role.adminFaculty, facultyId: faculty1.id }),
          new UserRole({ role: Role.adminProgram, programId: program1.id }),
        ]),
      )
      expect(page2.data?.pagination).toStrictEqual(
        new PaginationResult({ page: 2, pageSize: 2, total: 4 }),
      )
    })

    it('should filter by search matching name or email case-insensitively', async () => {
      const byName = await userRespository.getAll(
        new GetUsersParams({ search: 'budi' }),
      )
      expect(byName.data?.pagination.total).toBe(1)
      expect(byName.data?.data[0]?.id).toBe(multiRoleUser.id)

      const byEmail = await userRespository.getAll(
        new GetUsersParams({ search: 'SITI@' }),
      )
      expect(byEmail.data?.pagination.total).toBe(1)
      expect(byEmail.data?.data[0]?.id).toBe(programAdminUser.id)
    })

    it('should filter by role, facultyId, programId while returning all active roles of matched users', async () => {
      const byRole = await userRespository.getAll(
        new GetUsersParams({ role: Role.adminProgram }),
      )
      expect(byRole.data?.pagination.total).toBe(2)
      const matchedMulti = byRole.data?.data.find(
        (it) => it.id === multiRoleUser.id,
      )
      expect(matchedMulti?.roles).toHaveLength(2)
      expect(matchedMulti?.roles).toEqual(
        expect.arrayContaining([
          new UserRole({ role: Role.adminFaculty, facultyId: faculty1.id }),
          new UserRole({ role: Role.adminProgram, programId: program1.id }),
        ]),
      )

      const byFaculty = await userRespository.getAll(
        new GetUsersParams({ facultyId: faculty1.id }),
      )
      expect(byFaculty.data?.pagination.total).toBe(1)
      expect(byFaculty.data?.data[0]?.id).toBe(multiRoleUser.id)
      expect(byFaculty.data?.data[0]?.roles).toHaveLength(2)

      const byProgram = await userRespository.getAll(
        new GetUsersParams({ programId: program2.id }),
      )
      expect(byProgram.data?.pagination.total).toBe(1)
      expect(byProgram.data?.data[0]?.id).toBe(programAdminUser.id)

      const softDeletedRoleFilter = await userRespository.getAll(
        new GetUsersParams({ facultyId: faculty2.id }),
      )
      expect(softDeletedRoleFilter.data?.pagination.total).toBe(0)
      expect(softDeletedRoleFilter.data?.data).toStrictEqual([])

      const combined = await userRespository.getAll(
        new GetUsersParams({
          role: Role.adminFaculty,
          facultyId: faculty1.id,
        }),
      )
      expect(combined.data?.pagination.total).toBe(1)
      expect(combined.data?.data[0]?.id).toBe(multiRoleUser.id)
    })
  })

  describe('deleteById', () => {
    it('should soft-delete user, roles, and credentials and revoke refresh tokens without affecting other users', async () => {
      const targetUser = new UserDBEntity()
      targetUser.name = 'Target User'
      targetUser.email = 'target@university.ac.id'
      const savedTarget = await dataSource.manager.save(targetUser)

      const otherUser = new UserDBEntity()
      otherUser.name = 'Other User'
      otherUser.email = 'other@university.ac.id'
      const savedOther = await dataSource.manager.save(otherUser)

      await dataSource.manager.save(UserRoleDBEntity, [
        {
          id: 'del-ur-1',
          userId: savedTarget.id,
          role: Role.admin,
        },
        {
          id: 'del-ur-2',
          userId: savedOther.id,
          role: Role.admin,
        },
      ])

      const targetCred = new UserCredentialDBEntity()
      targetCred.user = savedTarget
      targetCred.hashedPassword = 'hashed-target'
      await dataSource.manager.save(targetCred)

      const otherCred = new UserCredentialDBEntity()
      otherCred.user = savedOther
      otherCred.hashedPassword = 'hashed-other'
      await dataSource.manager.save(otherCred)

      const now = new Date()
      const expiresAt = new Date(now.getTime() + 60_000)
      await dataSource.manager.save(RefreshTokenDBEntity, [
        {
          id: 'rt-target',
          familyId: 'fam-target',
          userId: savedTarget.id,
          createdAt: now,
          expiresAt,
          familyExpiresAt: expiresAt,
          revoked: false,
        },
        {
          id: 'rt-other',
          familyId: 'fam-other',
          userId: savedOther.id,
          createdAt: now,
          expiresAt,
          familyExpiresAt: expiresAt,
          revoked: false,
        },
      ])

      const result = await userRespository.deleteById(savedTarget.id)
      expect(result).toStrictEqual(AppResult.success(null))

      const deletedUserRow = await dataSource
        .getRepository(UserDBEntity)
        .findOne({ where: { id: savedTarget.id }, withDeleted: true })
      expect(deletedUserRow?.deletedAt).not.toBeNull()

      const deletedRoleRow = await dataSource
        .getRepository(UserRoleDBEntity)
        .findOne({ where: { id: 'del-ur-1' }, withDeleted: true })
      expect(deletedRoleRow?.deletedAt).not.toBeNull()

      const deletedCredRow = await dataSource
        .getRepository(UserCredentialDBEntity)
        .findOne({ where: { userId: savedTarget.id }, withDeleted: true })
      expect(deletedCredRow?.deletedAt).not.toBeNull()

      const targetRt = await dataSource
        .getRepository(RefreshTokenDBEntity)
        .findOneBy({ id: 'rt-target' })
      expect(targetRt?.revoked).toBe(true)

      const otherUserRow = await dataSource
        .getRepository(UserDBEntity)
        .findOneBy({ id: savedOther.id })
      expect(otherUserRow?.deletedAt).toBeNull()

      const otherRoleRow = await dataSource
        .getRepository(UserRoleDBEntity)
        .findOneBy({ id: 'del-ur-2' })
      expect(otherRoleRow?.deletedAt).toBeNull()

      const otherCredRow = await dataSource
        .getRepository(UserCredentialDBEntity)
        .findOneBy({ userId: savedOther.id })
      expect(otherCredRow?.deletedAt).toBeNull()

      const otherRt = await dataSource
        .getRepository(RefreshTokenDBEntity)
        .findOneBy({ id: 'rt-other' })
      expect(otherRt?.revoked).toBe(false)
    })

    it('should be idempotent when user is not found', async () => {
      const result = await userRespository.deleteById('not-exists')

      expect(result).toStrictEqual(AppResult.success(null))
    })
  })

  describe('update', () => {
    let adminActor: AuthzUser
    let adminUser: UserDBEntity
    let targetUser: UserDBEntity
    let otherUser: UserDBEntity
    let faculty1: FacultyDBEntity
    let faculty2: FacultyDBEntity
    let program1: ProgramDBEntity

    beforeEach(async () => {
      const u1 = new UserDBEntity()
      u1.name = 'Admin'
      u1.email = 'admin@university.ac.id'
      adminUser = await dataSource.manager.save(u1)
      adminActor = new AuthzUser({
        id: adminUser.id,
        name: adminUser.name,
        email: adminUser.email,
        roles: [new UserRole({ role: Role.admin })],
      })

      const f1 = new FacultyDBEntity()
      f1.name = 'Fakultas Teknik'
      f1.createdBy = adminUser.id
      faculty1 = await dataSource.manager.save(f1)

      const f2 = new FacultyDBEntity()
      f2.name = 'Fakultas Ekonomi'
      f2.createdBy = adminUser.id
      faculty2 = await dataSource.manager.save(f2)

      program1 = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Teknik Informatika',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: faculty1.id,
          createdBy: adminUser.id,
        }),
      )

      const u2 = new UserDBEntity()
      u2.name = 'Target User'
      u2.email = 'target@university.ac.id'
      targetUser = await dataSource.manager.save(u2)

      await dataSource.manager.save(UserRoleDBEntity, [
        {
          id: 'upd-ur-admin',
          userId: targetUser.id,
          role: Role.admin,
        },
        {
          id: 'upd-ur-fac',
          userId: targetUser.id,
          role: Role.adminFaculty,
          facultyId: faculty1.id,
        },
      ])

      const u3 = new UserDBEntity()
      u3.name = 'Other User'
      u3.email = 'other@university.ac.id'
      otherUser = await dataSource.manager.save(u3)
    })

    it('should update name, email, and sync roles (keep, update scope in-place, add, and soft-delete)', async () => {
      const keptAdmin = new UserRole({ role: Role.admin })
      const updatedFaculty = new UserRole({
        role: Role.adminFaculty,
        facultyId: faculty2.id,
      })
      const addedProgram = new UserRole({
        role: Role.adminProgram,
        programId: program1.id,
      })

      // First remove admin, update faculty scope, add program
      const result = await userRespository.update(
        new UpdateUserParams({
          id: targetUser.id,
          actor: adminActor,
          name: 'Target Updated',
          email: 'target.updated@university.ac.id',
          roles: [updatedFaculty, addedProgram],
        }),
      )

      expect(result.exception).toBeNull()
      expect(result.data).toStrictEqual(
        new AuthzUser({
          id: targetUser.id,
          name: 'Target Updated',
          email: 'target.updated@university.ac.id',
          roles: [updatedFaculty, addedProgram],
        }),
      )

      const updatedUserRow = await dataSource
        .getRepository(UserDBEntity)
        .findOneBy({ id: targetUser.id })
      expect(updatedUserRow).toMatchObject({
        name: 'Target Updated',
        email: 'target.updated@university.ac.id',
      })

      // Admin role should be soft-deleted
      const deletedAdminRole = await dataSource
        .getRepository(UserRoleDBEntity)
        .findOne({ where: { id: 'upd-ur-admin' }, withDeleted: true })
      expect(deletedAdminRole?.deletedAt).not.toBeNull()

      // Faculty role should be updated in-place (same row id)
      const updatedFacRole = await dataSource
        .getRepository(UserRoleDBEntity)
        .findOneBy({ id: 'upd-ur-fac' })
      expect(updatedFacRole).toMatchObject({
        facultyId: faculty2.id,
        programId: null,
        deletedAt: null,
      })

      // Active roles check
      const activeRoles = await dataSource
        .getRepository(UserRoleDBEntity)
        .findBy({ userId: targetUser.id })
      expect(activeRoles).toHaveLength(2)

      // Now keep unchanged role and re-add previously soft-deleted admin role
      const reAddResult = await userRespository.update(
        new UpdateUserParams({
          id: targetUser.id,
          actor: adminActor,
          name: 'Target Updated Again',
          email: 'target.updated@university.ac.id',
          roles: [keptAdmin, updatedFaculty],
        }),
      )
      expect(reAddResult.exception).toBeNull()
      expect(reAddResult.data?.roles).toEqual(
        expect.arrayContaining([keptAdmin, updatedFaculty]),
      )
    })

    it('should allow keeping the same email and reusing a soft-deleted user email', async () => {
      const deletedUser = new UserDBEntity()
      deletedUser.name = 'Deleted User'
      deletedUser.email = 'deleted@university.ac.id'
      const savedDeleted = await dataSource.manager.save(deletedUser)
      await dataSource.manager.softRemove(savedDeleted)

      const sameEmailRes = await userRespository.update(
        new UpdateUserParams({
          id: targetUser.id,
          actor: adminActor,
          name: 'Renamed Only',
          email: targetUser.email,
          roles: [new UserRole({ role: Role.admin })],
        }),
      )
      expect(sameEmailRes.exception).toBeNull()
      expect(sameEmailRes.data?.name).toBe('Renamed Only')
      expect(sameEmailRes.data?.email).toBe(targetUser.email)

      const reuseDeletedEmailRes = await userRespository.update(
        new UpdateUserParams({
          id: targetUser.id,
          actor: adminActor,
          name: 'Reused Email',
          email: 'deleted@university.ac.id',
          roles: [new UserRole({ role: Role.admin })],
        }),
      )
      expect(reuseDeletedEmailRes.exception).toBeNull()
      expect(reuseDeletedEmailRes.data?.email).toBe('deleted@university.ac.id')
    })

    it('should return NotFoundException when user does not exist or is soft-deleted', async () => {
      const missingRes = await userRespository.update(
        new UpdateUserParams({
          id: 'non-existent',
          actor: adminActor,
          name: 'Name',
          email: 'new@university.ac.id',
          roles: [new UserRole({ role: Role.admin })],
        }),
      )
      expect(missingRes).toStrictEqual(
        AppResult.failed(new NotFoundException('Pengguna tidak ditemukan.')),
      )

      await dataSource.manager.softRemove(targetUser)
      const softDeletedRes = await userRespository.update(
        new UpdateUserParams({
          id: targetUser.id,
          actor: adminActor,
          name: 'Name',
          email: 'new@university.ac.id',
          roles: [new UserRole({ role: Role.admin })],
        }),
      )
      expect(softDeletedRes).toStrictEqual(
        AppResult.failed(new NotFoundException('Pengguna tidak ditemukan.')),
      )
    })

    it('should return AlreadyExistsException on duplicate email and roll back transaction', async () => {
      const result = await userRespository.update(
        new UpdateUserParams({
          id: targetUser.id,
          actor: adminActor,
          name: 'Should Rollback',
          email: otherUser.email,
          roles: [
            new UserRole({ role: Role.adminProgram, programId: program1.id }),
          ],
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new AlreadyExistsException(
            `Pengguna dengan email ${otherUser.email} sudah terdaftar.`,
          ),
        ),
      )

      const unchangedUser = await dataSource
        .getRepository(UserDBEntity)
        .findOneBy({ id: targetUser.id })
      expect(unchangedUser?.name).toBe('Target User')
      expect(unchangedUser?.email).toBe('target@university.ac.id')

      const unchangedRoles = await dataSource
        .getRepository(UserRoleDBEntity)
        .findBy({ userId: targetUser.id })
      expect(unchangedRoles).toHaveLength(2)
    })
  })

  describe('updateProfile', () => {
    let adminUser: UserDBEntity
    let targetUser: UserDBEntity
    let otherUser: UserDBEntity
    let faculty1: FacultyDBEntity

    beforeEach(async () => {
      const u1 = new UserDBEntity()
      u1.name = 'Admin'
      u1.email = 'admin@university.ac.id'
      adminUser = await dataSource.manager.save(u1)

      const f1 = new FacultyDBEntity()
      f1.name = 'Fakultas Teknik'
      f1.createdBy = adminUser.id
      faculty1 = await dataSource.manager.save(f1)

      const u2 = new UserDBEntity()
      u2.name = 'Target User'
      u2.email = 'target@university.ac.id'
      targetUser = await dataSource.manager.save(u2)

      await dataSource.manager.save(UserRoleDBEntity, {
        id: 'prof-ur-fac',
        userId: targetUser.id,
        role: Role.adminFaculty,
        facultyId: faculty1.id,
      })

      const deletedRole = dataSource.manager.create(UserRoleDBEntity, {
        id: 'prof-ur-deleted',
        userId: targetUser.id,
        role: Role.admin,
      })
      await dataSource.manager.save(deletedRole)
      await dataSource.manager.softRemove(deletedRole)

      const u3 = new UserDBEntity()
      u3.name = 'Other User'
      u3.email = 'other@university.ac.id'
      otherUser = await dataSource.manager.save(u3)
    })

    it('should update name and email while leaving active roles untouched and excluding soft-deleted roles', async () => {
      const result = await userRespository.updateProfile(
        new UpdateMeParams({
          id: targetUser.id,
          name: 'Target Renamed',
          email: 'target.renamed@university.ac.id',
        }),
      )

      expect(result.exception).toBeNull()
      expect(result.data).toStrictEqual(
        new AuthzUser({
          id: targetUser.id,
          name: 'Target Renamed',
          email: 'target.renamed@university.ac.id',
          roles: [
            new UserRole({
              role: Role.adminFaculty,
              facultyId: faculty1.id,
            }),
          ],
        }),
      )

      const updatedUserRow = await dataSource
        .getRepository(UserDBEntity)
        .findOneBy({ id: targetUser.id })
      expect(updatedUserRow).toMatchObject({
        name: 'Target Renamed',
        email: 'target.renamed@university.ac.id',
      })

      const activeRoles = await dataSource
        .getRepository(UserRoleDBEntity)
        .findBy({ userId: targetUser.id })
      expect(activeRoles).toHaveLength(1)
      expect(activeRoles[0]?.id).toBe('prof-ur-fac')

      const deletedRoleRow = await dataSource
        .getRepository(UserRoleDBEntity)
        .findOne({ where: { id: 'prof-ur-deleted' }, withDeleted: true })
      expect(deletedRoleRow?.deletedAt).not.toBeNull()
    })

    it('should allow keeping the same email and reusing a soft-deleted user email', async () => {
      const deletedUser = new UserDBEntity()
      deletedUser.name = 'Deleted User'
      deletedUser.email = 'deleted@university.ac.id'
      const savedDeleted = await dataSource.manager.save(deletedUser)
      await dataSource.manager.softRemove(savedDeleted)

      const sameEmailRes = await userRespository.updateProfile(
        new UpdateMeParams({
          id: targetUser.id,
          name: 'Renamed Only',
          email: targetUser.email,
        }),
      )
      expect(sameEmailRes.exception).toBeNull()
      expect(sameEmailRes.data?.name).toBe('Renamed Only')
      expect(sameEmailRes.data?.email).toBe(targetUser.email)

      const reuseDeletedEmailRes = await userRespository.updateProfile(
        new UpdateMeParams({
          id: targetUser.id,
          name: 'Reused Email',
          email: 'deleted@university.ac.id',
        }),
      )
      expect(reuseDeletedEmailRes.exception).toBeNull()
      expect(reuseDeletedEmailRes.data?.email).toBe('deleted@university.ac.id')
    })

    it('should return NotFoundException when user does not exist or is soft-deleted', async () => {
      const missingRes = await userRespository.updateProfile(
        new UpdateMeParams({
          id: 'non-existent',
          name: 'Name',
          email: 'new@university.ac.id',
        }),
      )
      expect(missingRes).toStrictEqual(
        AppResult.failed(new NotFoundException('Pengguna tidak ditemukan.')),
      )

      await dataSource.manager.softRemove(targetUser)
      const softDeletedRes = await userRespository.updateProfile(
        new UpdateMeParams({
          id: targetUser.id,
          name: 'Name',
          email: 'new@university.ac.id',
        }),
      )
      expect(softDeletedRes).toStrictEqual(
        AppResult.failed(new NotFoundException('Pengguna tidak ditemukan.')),
      )
    })

    it('should return AlreadyExistsException on active email collision without modifying user', async () => {
      const result = await userRespository.updateProfile(
        new UpdateMeParams({
          id: targetUser.id,
          name: 'Should Not Save',
          email: otherUser.email,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new AlreadyExistsException(
            `Pengguna dengan email ${otherUser.email} sudah terdaftar.`,
          ),
        ),
      )

      const unchangedUser = await dataSource
        .getRepository(UserDBEntity)
        .findOneBy({ id: targetUser.id })
      expect(unchangedUser?.name).toBe('Target User')
      expect(unchangedUser?.email).toBe('target@university.ac.id')
    })
  })
})
