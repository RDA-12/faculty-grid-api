import { Test } from '@nestjs/testing'
import { DataSource } from 'typeorm'
import { createTestDataSource } from '../../../test/common/database/test-database.js'
import { UserDBEntity } from '../../common/database/entities/user.entity.js'
import { AppResult } from '../../common/app-result.js'
import { NotFoundException } from '../../common/app-exception.js'
import { FacultyRepository } from './faculty.repository.js'
import { FacultyDBEntity } from '../../common/database/entities/faculty.entity.js'
import { Faculty } from '../entities/faculty.entity.js'
import {
  PaginatedResult,
  Pagination,
  PaginationResult,
} from '../../common/pagination.js'
import { ProgramDBEntity } from '../../common/database/entities/program.entity.js'
import { ProgramDegreeLevel } from '../entities/program.entity.js'
import { GetFacultiesParams } from '../user-cases/get-faculties.use-case.js'
import { UpdateFacultyParams } from '../user-cases/update-faculty.use-case.js'
import { UserRoleDBEntity } from '../../common/database/entities/user-role.entity.js'
import { Role } from '../../authz/entities/role.entity.js'

describe('FacultyRepository', () => {
  let userDb: UserDBEntity
  let otherUserDb: UserDBEntity
  let dataSource: DataSource
  let facultyRepository: FacultyRepository

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: DataSource,
          useFactory: createTestDataSource,
        },
        FacultyRepository,
      ],
    }).compile()

    dataSource = moduleRef.get(DataSource)
    const insertUserDb = new UserDBEntity()
    insertUserDb.name = 'name'
    insertUserDb.email = 'email'
    userDb = await dataSource.manager.save(insertUserDb)

    const insertOtherUserDb = new UserDBEntity()
    insertOtherUserDb.name = 'other'
    insertOtherUserDb.email = 'other-user@email.com'
    otherUserDb = await dataSource.manager.save(insertOtherUserDb)

    facultyRepository = moduleRef.get(FacultyRepository)
  })

  beforeEach(async () => {
    for (const entity of dataSource.entityMetadatas) {
      if (entity.tableName === 'users') continue
      await dataSource.query(
        `TRUNCATE TABLE "${entity.tableName}" RESTART IDENTITY CASCADE`,
      )
    }
  })

  describe('save', () => {
    it('should return and save correct faculty', async () => {
      const result = await facultyRepository.save('name', userDb.id)

      expect(result.data).not.toBeNull()
      expect(result.data).toMatchObject({
        name: 'name',
      })

      const row = await dataSource.manager.findOneBy(FacultyDBEntity, {
        id: result.data!.id,
      })
      expect(row?.name).toBe('name')
      expect(row?.createdBy).toBe(userDb.id)
    })

    it('should return failed with NotFoundException when user is not found', async () => {
      const result = await facultyRepository.save('name', 'not-found')

      expect(result).toStrictEqual(
        AppResult.failed(new NotFoundException('Pengguna tidak ditemukan.')),
      )
    })
  })

  describe('getAll', () => {
    let expected: Faculty[] = []

    beforeEach(async () => {
      const newData: Faculty[] = []
      for (var i = 0; i < 5; i++) {
        const facultyInsertDB = new FacultyDBEntity()
        facultyInsertDB.name = `faculty ${i}`
        facultyInsertDB.createdBy = userDb.id
        facultyInsertDB.createdAt = new Date(2026, 11, 1 + i)
        const facultyDB = await dataSource.manager.save(facultyInsertDB)
        newData.unshift(facultyDB.toDomain())
      }
      expected = newData
    })

    it('should return correct faculties', async () => {
      const result = await facultyRepository.getAll()

      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: expected,
            pagination: new PaginationResult({
              page: 1,
              pageSize: 10,
              total: 5,
            }),
          }),
        ),
      )
    })

    it('should return correct paginated faculties', async () => {
      const result = await facultyRepository.getAll(
        new Pagination({ pageSize: 1 }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: [expected[0]],
            pagination: new PaginationResult({
              page: 1,
              pageSize: 1,
              total: 5,
            }),
          }),
        ),
      )
    })

    it('should return correct searched faculties case-insensitively', async () => {
      const result = await facultyRepository.getAll(
        new GetFacultiesParams({ search: 'FACULTY 4' }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: [expected[0]],
            pagination: new PaginationResult({
              page: 1,
              pageSize: 10,
              total: 1,
            }),
          }),
        ),
      )
    })
  })

  describe('getById', () => {
    let savedFaculty: FacultyDBEntity

    beforeEach(async () => {
      const facultyInsertDB = new FacultyDBEntity()
      facultyInsertDB.name = 'Faculty of Science'
      facultyInsertDB.createdBy = userDb.id
      savedFaculty = await dataSource.manager.save(facultyInsertDB)
    })

    it('should return faculty when found', async () => {
      const result = await facultyRepository.getById(savedFaculty.id)

      expect(result).toStrictEqual(AppResult.success(savedFaculty.toDomain()))
    })

    it('should return NotFoundException when faculty is not found', async () => {
      const result = await facultyRepository.getById('not-found')

      expect(result).toStrictEqual(
        AppResult.failed(new NotFoundException('Fakultas tidak ditemukan.')),
      )
    })

    it('should return NotFoundException when faculty is soft-deleted', async () => {
      await dataSource.manager.softRemove(savedFaculty)

      const result = await facultyRepository.getById(savedFaculty.id)

      expect(result).toStrictEqual(
        AppResult.failed(new NotFoundException('Fakultas tidak ditemukan.')),
      )
    })
  })

  describe('update', () => {
    let savedFaculty: FacultyDBEntity

    beforeEach(async () => {
      const facultyInsertDB = new FacultyDBEntity()
      facultyInsertDB.name = 'Faculty of Science'
      facultyInsertDB.createdBy = userDb.id
      savedFaculty = await dataSource.manager.save(facultyInsertDB)
    })

    it('should update and return updated faculty', async () => {
      const result = await facultyRepository.update(
        new UpdateFacultyParams({
          id: savedFaculty.id,
          name: 'Updated Faculty',
        }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new Faculty({
            id: savedFaculty.id,
            name: 'Updated Faculty',
          }),
        ),
      )

      const row = await dataSource.manager.findOneBy(FacultyDBEntity, {
        id: savedFaculty.id,
      })
      expect(row?.name).toBe('Updated Faculty')
    })

    it('should return NotFoundException when faculty is not found', async () => {
      const result = await facultyRepository.update(
        new UpdateFacultyParams({
          id: 'not-found',
          name: 'Updated Faculty',
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(new NotFoundException('Fakultas tidak ditemukan.')),
      )
    })

    it('should return NotFoundException when faculty is soft-deleted', async () => {
      await dataSource.manager.softRemove(savedFaculty)

      const result = await facultyRepository.update(
        new UpdateFacultyParams({
          id: savedFaculty.id,
          name: 'Updated Faculty',
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(new NotFoundException('Fakultas tidak ditemukan.')),
      )
    })
  })

  describe('deleteById', () => {
    let toBeDeleted: FacultyDBEntity
    let otherFaculty: FacultyDBEntity

    beforeEach(async () => {
      for (var i = 0; i < 5; i++) {
        const facultyInsertDB = new FacultyDBEntity()
        facultyInsertDB.name = `faculty ${i}`
        facultyInsertDB.createdBy = userDb.id
        const facultyDB = await dataSource.manager.save(facultyInsertDB)
        if (i === 0) {
          otherFaculty = facultyDB
        }
        if (i === 4) {
          toBeDeleted = facultyDB
        }
      }
    })

    it('should soft remove correct faculty', async () => {
      const result = await facultyRepository.deleteById(toBeDeleted.id)

      expect(result).toStrictEqual(AppResult.success(null))

      const rows = await dataSource.manager.find(FacultyDBEntity, {
        withDeleted: true,
      })
      expect(rows.map((it) => it.id).includes(toBeDeleted.id)).toBeTruthy()
    })

    it('should soft remove its programs too', async () => {
      const programDb = new ProgramDBEntity()
      programDb.name = 'program 1'
      programDb.degreeLevel = ProgramDegreeLevel.bachelor
      programDb.facultyId = toBeDeleted.id
      programDb.createdBy = userDb.id
      await dataSource.manager.save(programDb)

      await facultyRepository.deleteById(toBeDeleted.id)

      const rows = await dataSource.manager.find(ProgramDBEntity)
      expect(rows.length).toBe(0)
    })

    it('should soft remove faculty-scoped and child program-scoped user roles without affecting unrelated roles', async () => {
      const deletedProgram = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'deleted program',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: toBeDeleted.id,
          createdBy: userDb.id,
        }),
      )
      const otherProgram = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'other program',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: otherFaculty.id,
          createdBy: userDb.id,
        }),
      )

      const deletedFacultyRole = await dataSource.manager.save(
        dataSource.manager.create(UserRoleDBEntity, {
          userId: userDb.id,
          role: Role.adminFaculty,
          facultyId: toBeDeleted.id,
          programId: null,
        }),
      )
      const deletedProgramRole = await dataSource.manager.save(
        dataSource.manager.create(UserRoleDBEntity, {
          userId: userDb.id,
          role: Role.adminProgram,
          facultyId: null,
          programId: deletedProgram.id,
        }),
      )
      const globalAdminRole = await dataSource.manager.save(
        dataSource.manager.create(UserRoleDBEntity, {
          userId: userDb.id,
          role: Role.admin,
          facultyId: null,
          programId: null,
        }),
      )
      const otherFacultyRole = await dataSource.manager.save(
        dataSource.manager.create(UserRoleDBEntity, {
          userId: otherUserDb.id,
          role: Role.adminFaculty,
          facultyId: otherFaculty.id,
          programId: null,
        }),
      )
      const otherProgramRole = await dataSource.manager.save(
        dataSource.manager.create(UserRoleDBEntity, {
          userId: otherUserDb.id,
          role: Role.adminProgram,
          facultyId: null,
          programId: otherProgram.id,
        }),
      )

      await facultyRepository.deleteById(toBeDeleted.id)

      const activeRoles = await dataSource.manager.find(UserRoleDBEntity)
      expect(activeRoles).toHaveLength(3)
      expect(activeRoles.map((it) => it.id).sort()).toEqual(
        [globalAdminRole.id, otherFacultyRole.id, otherProgramRole.id].sort(),
      )

      const deletedRoles = await dataSource.manager.find(UserRoleDBEntity, {
        where: [{ id: deletedFacultyRole.id }, { id: deletedProgramRole.id }],
        withDeleted: true,
      })
      expect(deletedRoles).toHaveLength(2)
      for (const role of deletedRoles) {
        expect(role.deletedAt).not.toBeNull()
      }
    })
  })
})
