import { DataSource } from 'typeorm'
import { UserDBEntity } from '../../common/database/entities/user.entity.js'
import { ProgramRepository } from './program.repository.js'
import { FacultyDBEntity } from '../../common/database/entities/faculty.entity.js'
import { Test } from '@nestjs/testing'
import { createTestDataSource } from '../../../test/common/database/test-database.js'
import { CreateProgramParams } from '../user-cases/create-program.use-case.js'
import { Program, ProgramDegreeLevel } from '../entities/program.entity.js'
import { ProgramDBEntity } from '../../common/database/entities/program.entity.js'
import { AppResult } from '../../common/app-result.js'
import { NotFoundException } from '../../common/app-exception.js'
import {
  PaginatedResult,
  Pagination,
  PaginationResult,
} from '../../common/pagination.js'
import { GetProgramsParams } from '../user-cases/get-programs.use-case.js'
import { UpdateProgramParams } from '../user-cases/update-program.use-case.js'
import { UserRoleDBEntity } from '../../common/database/entities/user-role.entity.js'
import { Role } from '../../authz/entities/role.entity.js'

describe('ProgramRepository', () => {
  let params: CreateProgramParams
  let userDb: UserDBEntity
  let otherUserDb: UserDBEntity
  let facultyDb: FacultyDBEntity
  let dataSource: DataSource
  let programRepository: ProgramRepository

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: DataSource,
          useFactory: createTestDataSource,
        },
        ProgramRepository,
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

    const insertFacultyDb = new FacultyDBEntity()
    insertFacultyDb.name = 'new faculty'
    insertFacultyDb.createdBy = userDb.id
    facultyDb = await dataSource.manager.save(insertFacultyDb)

    programRepository = moduleRef.get(ProgramRepository)
  })

  beforeEach(async () => {
    for (const entity of dataSource.entityMetadatas) {
      if (['users', 'faculties'].includes(entity.tableName)) continue
      await dataSource.query(
        `TRUNCATE TABLE "${entity.tableName}" RESTART IDENTITY CASCADE`,
      )
    }
  })

  describe('save', () => {
    beforeEach(() => {
      params = new CreateProgramParams({
        name: 'program',
        degreeLevel: ProgramDegreeLevel.bachelor,
        facultyId: facultyDb.id,
        createdBy: userDb.id,
      })
    })

    it('should return and save correct program', async () => {
      const result = await programRepository.save(params)

      expect(result.data).not.toBeNull()
      expect(result.data).toMatchObject({
        name: params.name,
        degreeLevel: params.degreeLevel,
        facultyId: params.facultyId,
      })

      const row = await dataSource.manager.findOneBy(ProgramDBEntity, {
        id: result.data!.id,
      })
      expect(row?.name).toBe(params.name)
      expect(row?.degreeLevel).toBe(params.degreeLevel)
      expect(row?.facultyId).toBe(params.facultyId)
      expect(row?.createdBy).toBe(userDb.id)
    })

    it('should return failed with NotFoundException when user is not found', async () => {
      const result = await programRepository.save(
        new CreateProgramParams({
          name: params.name,
          degreeLevel: params.degreeLevel,
          facultyId: params.facultyId,
          createdBy: 'not-found',
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException('Fakultas atau pengguna tidak ditemukan.'),
        ),
      )
    })

    it('should return failed with NotFoundException when faculty is not found', async () => {
      const result = await programRepository.save(
        new CreateProgramParams({
          name: params.name,
          degreeLevel: params.degreeLevel,
          facultyId: 'not-found',
          createdBy: params.createdBy,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException('Fakultas atau pengguna tidak ditemukan.'),
        ),
      )
    })
  })

  describe('getAll', () => {
    let expected: Program[] = []

    beforeEach(async () => {
      const newData: Program[] = []
      for (var i = 0; i < 5; i++) {
        const programInsertDB = new ProgramDBEntity()
        programInsertDB.name = `program ${i}`
        programInsertDB.createdBy = userDb.id
        programInsertDB.createdAt = new Date(2026, 11, 1 + i)
        programInsertDB.facultyId = facultyDb.id
        programInsertDB.degreeLevel = ProgramDegreeLevel.bachelor
        const programDB = await dataSource.manager.save(programInsertDB)
        newData.unshift(programDB.toDomain())
      }
      expected = newData
    })

    it('should return correct programs', async () => {
      const result = await programRepository.getAll()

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

    it('should return correct paginated programs', async () => {
      const result = await programRepository.getAll(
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

    it('should return correct filtered programs by facultyId', async () => {
      const result = await programRepository.getAll(
        new GetProgramsParams({ facultyId: 'id' }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: [],
            pagination: new PaginationResult({
              page: 1,
              pageSize: 10,
              total: 0,
            }),
          }),
        ),
      )
    })

    it('should return correct filtered programs by search case-insensitively', async () => {
      const result = await programRepository.getAll(
        new GetProgramsParams({ search: 'PROGRAM 0' }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: [expected[4]],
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
    let savedProgram: ProgramDBEntity

    beforeEach(async () => {
      savedProgram = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Informatics',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: facultyDb.id,
          createdBy: userDb.id,
        }),
      )
    })

    it('should return program when found', async () => {
      const result = await programRepository.getById(savedProgram.id)

      expect(result).toStrictEqual(AppResult.success(savedProgram.toDomain()))
    })

    it('should return NotFoundException when program is not found', async () => {
      const result = await programRepository.getById('not-found')

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException('Program studi tidak ditemukan.'),
        ),
      )
    })

    it('should return NotFoundException when program is soft-deleted', async () => {
      await dataSource.manager.softRemove(savedProgram)

      const result = await programRepository.getById(savedProgram.id)

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException('Program studi tidak ditemukan.'),
        ),
      )
    })
  })

  describe('update', () => {
    let secondFacultyDb: FacultyDBEntity
    let savedProgram: ProgramDBEntity

    beforeAll(async () => {
      const insertSecondFacultyDb = new FacultyDBEntity()
      insertSecondFacultyDb.name = 'second faculty'
      insertSecondFacultyDb.createdBy = userDb.id
      secondFacultyDb = await dataSource.manager.save(insertSecondFacultyDb)
    })

    beforeEach(async () => {
      savedProgram = await dataSource.manager.save(
        new ProgramDBEntity({
          name: 'Informatics',
          degreeLevel: ProgramDegreeLevel.bachelor,
          facultyId: facultyDb.id,
          createdBy: userDb.id,
        }),
      )
    })

    it('should update and return updated program', async () => {
      const result = await programRepository.update(
        new UpdateProgramParams({
          id: savedProgram.id,
          name: 'Computer Science',
          degreeLevel: ProgramDegreeLevel.master,
          facultyId: secondFacultyDb.id,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new Program({
            id: savedProgram.id,
            name: 'Computer Science',
            degreeLevel: ProgramDegreeLevel.master,
            facultyId: secondFacultyDb.id,
          }),
        ),
      )

      const row = await dataSource.manager.findOneBy(ProgramDBEntity, {
        id: savedProgram.id,
      })
      expect(row?.name).toBe('Computer Science')
      expect(row?.degreeLevel).toBe(ProgramDegreeLevel.master)
      expect(row?.facultyId).toBe(secondFacultyDb.id)
    })

    it('should return NotFoundException when program is not found', async () => {
      const result = await programRepository.update(
        new UpdateProgramParams({
          id: 'not-found',
          name: 'Computer Science',
          degreeLevel: ProgramDegreeLevel.master,
          facultyId: facultyDb.id,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException('Program studi tidak ditemukan.'),
        ),
      )
    })

    it('should return NotFoundException when program is soft-deleted', async () => {
      await dataSource.manager.softRemove(savedProgram)

      const result = await programRepository.update(
        new UpdateProgramParams({
          id: savedProgram.id,
          name: 'Computer Science',
          degreeLevel: ProgramDegreeLevel.master,
          facultyId: facultyDb.id,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException('Program studi tidak ditemukan.'),
        ),
      )
    })

    it('should return NotFoundException when faculty is not found', async () => {
      const result = await programRepository.update(
        new UpdateProgramParams({
          id: savedProgram.id,
          name: 'Computer Science',
          degreeLevel: ProgramDegreeLevel.master,
          facultyId: 'not-found',
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(new NotFoundException('Fakultas tidak ditemukan.')),
      )
    })
  })

  describe('deleteById', () => {
    let toBeDeleted: ProgramDBEntity
    let otherProgram: ProgramDBEntity

    beforeEach(async () => {
      for (var i = 0; i < 5; i++) {
        const programInsertDB = new ProgramDBEntity()
        programInsertDB.name = `program ${i}`
        programInsertDB.degreeLevel = ProgramDegreeLevel.bachelor
        programInsertDB.createdBy = userDb.id
        programInsertDB.facultyId = facultyDb.id
        const programDB = await dataSource.manager.save(programInsertDB)
        if (i === 0) {
          otherProgram = programDB
        }
        if (i === 4) {
          toBeDeleted = programDB
        }
      }
    })

    it('should soft remove correct program', async () => {
      const result = await programRepository.deleteById(toBeDeleted.id)

      expect(result).toStrictEqual(AppResult.success(null))

      const rows = await dataSource.manager.find(ProgramDBEntity, {
        withDeleted: true,
      })
      expect(rows.map((it) => it.id).includes(toBeDeleted.id)).toBeTruthy()
    })

    it('should soft remove program-scoped user roles without affecting unrelated roles', async () => {
      const deletedProgramRole = await dataSource.manager.save(
        dataSource.manager.create(UserRoleDBEntity, {
          userId: userDb.id,
          role: Role.adminProgram,
          facultyId: null,
          programId: toBeDeleted.id,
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
      const facultyAdminRole = await dataSource.manager.save(
        dataSource.manager.create(UserRoleDBEntity, {
          userId: userDb.id,
          role: Role.adminFaculty,
          facultyId: facultyDb.id,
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

      await programRepository.deleteById(toBeDeleted.id)

      const activeRoles = await dataSource.manager.find(UserRoleDBEntity)
      expect(activeRoles).toHaveLength(3)
      expect(activeRoles.map((it) => it.id).sort()).toEqual(
        [globalAdminRole.id, facultyAdminRole.id, otherProgramRole.id].sort(),
      )

      const deletedRole = await dataSource.manager.findOne(UserRoleDBEntity, {
        where: { id: deletedProgramRole.id },
        withDeleted: true,
      })
      expect(deletedRole?.deletedAt).not.toBeNull()
    })
  })
})
