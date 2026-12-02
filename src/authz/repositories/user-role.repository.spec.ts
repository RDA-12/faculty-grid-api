import { DataSource } from 'typeorm'
import { UserDBEntity } from '../../common/database/entities/user.entity.js'
import { FacultyDBEntity } from '../../common/database/entities/faculty.entity.js'
import { ProgramDBEntity } from '../../common/database/entities/program.entity.js'
import { ProgramDegreeLevel } from '../../organization/entities/program.entity.js'
import { UserRoleRepository } from './user-role.repository.js'
import { createTestDataSource } from '../../../test/common/database/test-database.js'
import { Test } from '@nestjs/testing'
import { Role, UserRole, UserRoles } from '../entities/role.entity.js'
import { AppResult } from '../../common/app-result.js'
import { UserRoleDBEntity } from '../../common/database/entities/user-role.entity.js'
import {
  AlreadyExistsException,
  NotFoundException,
} from '../../common/app-exception.js'
import { AssignRoleParams } from '../use-cases/assign-role.use-case.js'

describe('UserRoleRepository', () => {
  let userDb: UserDBEntity
  let faculty1: FacultyDBEntity
  let faculty2: FacultyDBEntity
  let program1: ProgramDBEntity
  let program2: ProgramDBEntity
  let dataSource: DataSource
  let userRoleRepository: UserRoleRepository

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: DataSource,
          useFactory: createTestDataSource,
        },
        UserRoleRepository,
      ],
    }).compile()

    dataSource = moduleRef.get(DataSource)
    const insertUserDb = new UserDBEntity()
    insertUserDb.name = 'name'
    insertUserDb.email = 'email'
    userDb = await dataSource.manager.save(insertUserDb)

    const insertFac1 = new FacultyDBEntity()
    insertFac1.name = 'Faculty 1'
    insertFac1.createdBy = userDb.id
    faculty1 = await dataSource.manager.save(insertFac1)

    const insertFac2 = new FacultyDBEntity()
    insertFac2.name = 'Faculty 2'
    insertFac2.createdBy = userDb.id
    faculty2 = await dataSource.manager.save(insertFac2)

    program1 = await dataSource.manager.save(
      new ProgramDBEntity({
        name: 'Program 1',
        degreeLevel: ProgramDegreeLevel.bachelor,
        facultyId: faculty1.id,
        createdBy: userDb.id,
      }),
    )
    program2 = await dataSource.manager.save(
      new ProgramDBEntity({
        name: 'Program 2',
        degreeLevel: ProgramDegreeLevel.bachelor,
        facultyId: faculty2.id,
        createdBy: userDb.id,
      }),
    )

    userRoleRepository = moduleRef.get(UserRoleRepository)
  })

  beforeEach(async () => {
    await dataSource.query(
      'TRUNCATE TABLE "user_roles" RESTART IDENTITY CASCADE',
    )
  })

  describe('save', () => {
    it('should return and save admin user role', async () => {
      const result = await userRoleRepository.save(
        new AssignRoleParams({ userId: userDb.id, role: Role.admin }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new UserRoles({
            userId: userDb.id,
            roles: [new UserRole({ role: Role.admin })],
          }),
        ),
      )

      const row = await dataSource.manager.findOneBy(UserRoleDBEntity, {
        userId: userDb.id,
      })
      expect(row?.userId).toBe(userDb.id)
      expect(row?.role).toBe(Role.admin)
      expect(row?.facultyId).toBeNull()
      expect(row?.programId).toBeNull()
    })

    it('should save admin-faculty and admin-program roles on the same user', async () => {
      const facResult = await userRoleRepository.save(
        new AssignRoleParams({
          userId: userDb.id,
          role: Role.adminFaculty,
          facultyId: faculty1.id,
        }),
      )
      expect(facResult).toStrictEqual(
        AppResult.success(
          new UserRoles({
            userId: userDb.id,
            roles: [
              new UserRole({
                role: Role.adminFaculty,
                facultyId: faculty1.id,
              }),
            ],
          }),
        ),
      )

      const progResult = await userRoleRepository.save(
        new AssignRoleParams({
          userId: userDb.id,
          role: Role.adminProgram,
          programId: program1.id,
        }),
      )
      expect(progResult).toStrictEqual(
        AppResult.success(
          new UserRoles({
            userId: userDb.id,
            roles: [
              new UserRole({
                role: Role.adminFaculty,
                facultyId: faculty1.id,
              }),
              new UserRole({
                role: Role.adminProgram,
                programId: program1.id,
              }),
            ],
          }),
        ),
      )
    })

    it('should be idempotent when saving the same role and scope', async () => {
      await userRoleRepository.save(
        new AssignRoleParams({
          userId: userDb.id,
          role: Role.adminFaculty,
          facultyId: faculty1.id,
        }),
      )

      const result = await userRoleRepository.save(
        new AssignRoleParams({
          userId: userDb.id,
          role: Role.adminFaculty,
          facultyId: faculty1.id,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new UserRoles({
            userId: userDb.id,
            roles: [
              new UserRole({
                role: Role.adminFaculty,
                facultyId: faculty1.id,
              }),
            ],
          }),
        ),
      )
      const rows = await dataSource.manager.findBy(UserRoleDBEntity, {
        userId: userDb.id,
      })
      expect(rows).toHaveLength(1)
    })

    it('should return failed with AlreadyExistsException when assigning same role type with different scope', async () => {
      await userRoleRepository.save(
        new AssignRoleParams({
          userId: userDb.id,
          role: Role.adminFaculty,
          facultyId: faculty1.id,
        }),
      )

      const result = await userRoleRepository.save(
        new AssignRoleParams({
          userId: userDb.id,
          role: Role.adminFaculty,
          facultyId: faculty2.id,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new AlreadyExistsException('Pengguna sudah memiliki peran tersebut.'),
        ),
      )
    })

    it('should allow assigning same role type with new scope after previous one is soft-deleted', async () => {
      await userRoleRepository.save(
        new AssignRoleParams({
          userId: userDb.id,
          role: Role.adminProgram,
          programId: program1.id,
        }),
      )
      const existing = await dataSource.manager.findOneBy(UserRoleDBEntity, {
        userId: userDb.id,
        role: Role.adminProgram,
      })
      await dataSource.manager.softRemove(existing!)

      const result = await userRoleRepository.save(
        new AssignRoleParams({
          userId: userDb.id,
          role: Role.adminProgram,
          programId: program2.id,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new UserRoles({
            userId: userDb.id,
            roles: [
              new UserRole({
                role: Role.adminProgram,
                programId: program2.id,
              }),
            ],
          }),
        ),
      )
    })

    it('should return failed with NotFoundException when user, faculty, or program is not found', async () => {
      const missingUser = await userRoleRepository.save(
        new AssignRoleParams({ userId: 'not-found', role: Role.admin }),
      )
      expect(missingUser).toStrictEqual(
        AppResult.failed(
          new NotFoundException(
            'Pengguna, fakultas, atau program studi tidak ditemukan.',
          ),
        ),
      )

      const missingFaculty = await userRoleRepository.save(
        new AssignRoleParams({
          userId: userDb.id,
          role: Role.adminFaculty,
          facultyId: 'not-found',
        }),
      )
      expect(missingFaculty).toStrictEqual(
        AppResult.failed(
          new NotFoundException(
            'Pengguna, fakultas, atau program studi tidak ditemukan.',
          ),
        ),
      )

      const missingProgram = await userRoleRepository.save(
        new AssignRoleParams({
          userId: userDb.id,
          role: Role.adminProgram,
          programId: 'not-found',
        }),
      )
      expect(missingProgram).toStrictEqual(
        AppResult.failed(
          new NotFoundException(
            'Pengguna, fakultas, atau program studi tidak ditemukan.',
          ),
        ),
      )
    })
  })

  describe('getByUserId', () => {
    beforeEach(async () => {
      await dataSource.manager.save(UserRoleDBEntity, {
        id: 'role-admin',
        userId: userDb.id,
        role: Role.admin,
      })
      await dataSource.manager.save(UserRoleDBEntity, {
        id: 'role-faculty',
        userId: userDb.id,
        role: Role.adminFaculty,
        facultyId: faculty1.id,
      })
      const deletedRole = dataSource.manager.create(UserRoleDBEntity, {
        id: 'role-program-deleted',
        userId: userDb.id,
        role: Role.adminProgram,
        programId: program1.id,
      })
      await dataSource.manager.save(deletedRole)
      await dataSource.manager.softRemove(deletedRole)
    })

    it('should return active scoped user roles', async () => {
      const result = await userRoleRepository.getByUserId(userDb.id)

      expect(result).toStrictEqual(
        AppResult.success(
          new UserRoles({
            userId: userDb.id,
            roles: [
              new UserRole({ role: Role.admin }),
              new UserRole({
                role: Role.adminFaculty,
                facultyId: faculty1.id,
              }),
            ],
          }),
        ),
      )
    })

    it('should return empty roles for non-existing user', async () => {
      const result = await userRoleRepository.getByUserId('not-exists')

      expect(result).toStrictEqual(
        AppResult.success(new UserRoles({ userId: 'not-exists', roles: [] })),
      )
    })
  })
})
