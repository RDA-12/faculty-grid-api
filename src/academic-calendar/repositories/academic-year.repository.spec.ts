import { DataSource } from 'typeorm'
import { Test } from '@nestjs/testing'
import { UserDBEntity } from '../../common/database/entities/user.entity.js'
import { AcademicYearDBEntity } from '../../common/database/entities/academic-year.entity.js'
import { TermDBEntity } from '../../common/database/entities/term.entity.js'
import { formatDateOnly } from '../../common/database/entities/common.entity.js'
import { createTestDataSource } from '../../../test/common/database/test-database.js'
import { AcademicYearRepository } from './academic-year.repository.js'
import {
  AcademicYear,
  AcademicYearStatus,
} from '../entities/academic-year.entity.js'
import { TermStatus } from '../entities/term.entity.js'
import { CreateAcademicYearParams } from '../use-cases/create-academic-year.use-case.js'
import { GetAcademicYearsParams } from '../use-cases/get-academic-years.use-case.js'
import { UpdateAcademicYearParams } from '../use-cases/update-academic-year.use-case.js'
import { AppResult } from '../../common/app-result.js'
import {
  AlreadyExistsException,
  ConflictException,
  NotFoundException,
} from '../../common/app-exception.js'
import {
  PaginatedResult,
  Pagination,
  PaginationResult,
} from '../../common/pagination.js'

describe('AcademicYearRepository', () => {
  let params: CreateAcademicYearParams
  let userDb: UserDBEntity
  let dataSource: DataSource
  let academicYearRepository: AcademicYearRepository

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: DataSource,
          useFactory: createTestDataSource,
        },
        AcademicYearRepository,
      ],
    }).compile()

    dataSource = moduleRef.get(DataSource)
    const insertUserDb = new UserDBEntity()
    insertUserDb.name = 'Admin User'
    insertUserDb.email = 'admin@example.com'
    userDb = await dataSource.manager.save(insertUserDb)

    academicYearRepository = moduleRef.get(AcademicYearRepository)
  })

  beforeEach(async () => {
    await dataSource.query(
      `TRUNCATE TABLE "academic_years" RESTART IDENTITY CASCADE`,
    )
  })

  describe('save', () => {
    beforeEach(() => {
      params = new CreateAcademicYearParams({
        name: '2026/2027',
        startDate: '2026-08-01',
        endDate: '2027-07-31',
        createdBy: userDb.id,
      })
    })

    it('should save academic year with planned status by default', async () => {
      const result = await academicYearRepository.save(params)

      expect(result.data).not.toBeNull()
      expect(result.data).toMatchObject({
        name: params.name,
        startDate: params.startDate,
        endDate: params.endDate,
        status: AcademicYearStatus.planned,
      })

      const row = await dataSource.manager.findOneBy(AcademicYearDBEntity, {
        id: result.data!.id,
      })
      expect(row?.name).toBe(params.name)
      expect(formatDateOnly(row!.startDate)).toBe(params.startDate)
      expect(formatDateOnly(row!.endDate)).toBe(params.endDate)
      expect(row?.status).toBe(AcademicYearStatus.planned)
      expect(row?.createdBy).toBe(userDb.id)
    })

    it('should save academic year with explicit active status', async () => {
      const result = await academicYearRepository.save(
        new CreateAcademicYearParams({
          name: params.name,
          startDate: params.startDate,
          endDate: params.endDate,
          status: AcademicYearStatus.active,
          createdBy: params.createdBy,
        }),
      )

      expect(result.data?.status).toBe(AcademicYearStatus.active)
    })

    it('should return AlreadyExistsException when saving duplicate name', async () => {
      await academicYearRepository.save(params)

      const duplicate = await academicYearRepository.save(
        new CreateAcademicYearParams({
          name: params.name,
          startDate: '2027-08-01',
          endDate: '2028-07-31',
          createdBy: params.createdBy,
        }),
      )

      expect(duplicate).toStrictEqual(
        AppResult.failed(
          new AlreadyExistsException(
            `Tahun akademik dengan nama ${params.name} sudah ada.`,
          ),
        ),
      )
    })

    it('should allow reusing name after soft-deleting previous academic year', async () => {
      const first = await academicYearRepository.save(params)
      await academicYearRepository.deleteById(first.data!.id)

      const second = await academicYearRepository.save(params)

      expect(second.data).not.toBeNull()
      expect(second.data?.id).not.toBe(first.data!.id)
      expect(second.data?.name).toBe(params.name)
    })

    it('should return ConflictException when saving a second active academic year', async () => {
      await academicYearRepository.save(
        new CreateAcademicYearParams({
          name: '2025/2026',
          startDate: '2025-08-01',
          endDate: '2026-07-31',
          status: AcademicYearStatus.active,
          createdBy: userDb.id,
        }),
      )

      const secondActive = await academicYearRepository.save(
        new CreateAcademicYearParams({
          name: '2026/2027',
          startDate: '2026-08-01',
          endDate: '2027-07-31',
          status: AcademicYearStatus.active,
          createdBy: userDb.id,
        }),
      )

      expect(secondActive).toStrictEqual(
        AppResult.failed(
          new ConflictException('Sudah ada tahun akademik yang sedang aktif.'),
        ),
      )
    })

    it('should allow creating a new active academic year after previous active is archived or soft-deleted', async () => {
      const first = await academicYearRepository.save(
        new CreateAcademicYearParams({
          name: '2024/2025',
          startDate: '2024-08-01',
          endDate: '2025-07-31',
          status: AcademicYearStatus.active,
          createdBy: userDb.id,
        }),
      )
      await academicYearRepository.update(
        new UpdateAcademicYearParams({
          id: first.data!.id,
          name: first.data!.name,
          startDate: first.data!.startDate,
          endDate: first.data!.endDate,
          status: AcademicYearStatus.archived,
        }),
      )

      const second = await academicYearRepository.save(
        new CreateAcademicYearParams({
          name: '2025/2026',
          startDate: '2025-08-01',
          endDate: '2026-07-31',
          status: AcademicYearStatus.active,
          createdBy: userDb.id,
        }),
      )
      expect(second.data?.status).toBe(AcademicYearStatus.active)

      await dataSource.manager.softDelete(AcademicYearDBEntity, second.data!.id)

      const third = await academicYearRepository.save(
        new CreateAcademicYearParams({
          name: '2026/2027',
          startDate: '2026-08-01',
          endDate: '2027-07-31',
          status: AcademicYearStatus.active,
          createdBy: userDb.id,
        }),
      )
      expect(third.data?.status).toBe(AcademicYearStatus.active)
    })

    it('should return ConflictException when date range overlaps (partial, containment, or touching endpoint)', async () => {
      await academicYearRepository.save(params)

      const partialOverlap = await academicYearRepository.save(
        new CreateAcademicYearParams({
          name: '2027/2028 Partial',
          startDate: '2027-07-01',
          endDate: '2028-06-30',
          createdBy: userDb.id,
        }),
      )
      expect(partialOverlap.exception).toBeInstanceOf(ConflictException)

      const containedOverlap = await academicYearRepository.save(
        new CreateAcademicYearParams({
          name: '2026/2027 Contained',
          startDate: '2026-09-01',
          endDate: '2027-05-01',
          createdBy: userDb.id,
        }),
      )
      expect(containedOverlap.exception).toBeInstanceOf(ConflictException)

      const touchingEndpoint = await academicYearRepository.save(
        new CreateAcademicYearParams({
          name: '2027/2028 Touching',
          startDate: '2027-07-31',
          endDate: '2028-07-30',
          createdBy: userDb.id,
        }),
      )
      expect(touchingEndpoint.exception).toBeInstanceOf(ConflictException)
    })

    it('should allow adjacent non-overlapping academic years', async () => {
      await academicYearRepository.save(params)

      const adjacent = await academicYearRepository.save(
        new CreateAcademicYearParams({
          name: '2027/2028',
          startDate: '2027-08-01',
          endDate: '2028-07-31',
          createdBy: userDb.id,
        }),
      )

      expect(adjacent.data).not.toBeNull()
      expect(adjacent.data?.name).toBe('2027/2028')
    })

    it('should allow date range overlapping with a soft-deleted academic year', async () => {
      const first = await academicYearRepository.save(params)
      await academicYearRepository.deleteById(first.data!.id)

      const overlappingNew = await academicYearRepository.save(
        new CreateAcademicYearParams({
          name: '2026/2027 Revised',
          startDate: params.startDate,
          endDate: params.endDate,
          createdBy: userDb.id,
        }),
      )

      expect(overlappingNew.data).not.toBeNull()
      expect(overlappingNew.data?.name).toBe('2026/2027 Revised')
    })

    it('should return NotFoundException when createdBy does not exist', async () => {
      const result = await academicYearRepository.save(
        new CreateAcademicYearParams({
          name: params.name,
          startDate: params.startDate,
          endDate: params.endDate,
          createdBy: 'not-found',
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(new NotFoundException('Pengguna tidak ditemukan.')),
      )
    })
  })

  describe('getAll', () => {
    let expected: AcademicYear[] = []

    beforeEach(async () => {
      const specs = [
        {
          name: '2025/2026',
          startDate: '2025-08-01',
          endDate: '2026-07-31',
          status: AcademicYearStatus.archived,
        },
        {
          name: '2027/2028',
          startDate: '2027-08-01',
          endDate: '2028-07-31',
          status: AcademicYearStatus.planned,
        },
        {
          name: '2026/2027',
          startDate: '2026-08-01',
          endDate: '2027-07-31',
          status: AcademicYearStatus.active,
        },
      ]
      const savedList: AcademicYear[] = []
      for (let i = 0; i < specs.length; i++) {
        const db = new AcademicYearDBEntity({
          ...specs[i],
          createdBy: userDb.id,
          createdAt: new Date(2026, 11, 1 + i),
        })
        const saved = await dataSource.manager.save(db)
        savedList.push(saved.toDomain())
      }
      expected = [savedList[1], savedList[2], savedList[0]]
    })

    it('should return all academic years ordered by start_date DESC', async () => {
      const result = await academicYearRepository.getAll()

      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: expected,
            pagination: new PaginationResult({
              page: 1,
              pageSize: 10,
              total: 3,
            }),
          }),
        ),
      )
    })

    it('should return paginated academic years', async () => {
      const result = await academicYearRepository.getAll(
        new Pagination({ page: 2, pageSize: 1 }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: [expected[1]],
            pagination: new PaginationResult({
              page: 2,
              pageSize: 1,
              total: 3,
            }),
          }),
        ),
      )
    })

    it('should filter academic years by status', async () => {
      const filtered = expected.filter(
        (it) => it.status === AcademicYearStatus.active,
      )
      const result = await academicYearRepository.getAll(
        new GetAcademicYearsParams({ status: AcademicYearStatus.active }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: filtered,
            pagination: new PaginationResult({
              page: 1,
              pageSize: 10,
              total: filtered.length,
            }),
          }),
        ),
      )
    })

    it('should filter academic years by search on name', async () => {
      const filtered = expected.filter((it) => it.name === '2026/2027')
      const result = await academicYearRepository.getAll(
        new GetAcademicYearsParams({ search: '2026/2027' }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: filtered,
            pagination: new PaginationResult({
              page: 1,
              pageSize: 10,
              total: filtered.length,
            }),
          }),
        ),
      )
    })

    it('should filter academic years by search case-insensitively', async () => {
      const saved = await dataSource.manager.save(
        new AcademicYearDBEntity({
          name: 'TA 2028/2029',
          startDate: '2028-08-01',
          endDate: '2029-07-31',
          status: AcademicYearStatus.planned,
          createdBy: userDb.id,
        }),
      )
      const result = await academicYearRepository.getAll(
        new GetAcademicYearsParams({ search: 'ta 2028' }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: [saved.toDomain()],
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
    let savedAcademicYear: AcademicYearDBEntity

    beforeEach(async () => {
      savedAcademicYear = await dataSource.manager.save(
        new AcademicYearDBEntity({
          name: '2026/2027',
          startDate: '2026-08-01',
          endDate: '2027-07-31',
          status: AcademicYearStatus.planned,
          createdBy: userDb.id,
        }),
      )
    })

    it('should return academic year when found', async () => {
      const result = await academicYearRepository.getById(savedAcademicYear.id)

      expect(result).toStrictEqual(
        AppResult.success(savedAcademicYear.toDomain()),
      )
    })

    it('should return NotFoundException when academic year is not found', async () => {
      const result = await academicYearRepository.getById('not-found')

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException('Tahun akademik tidak ditemukan.'),
        ),
      )
    })
  })

  describe('update', () => {
    let savedYear: AcademicYearDBEntity
    let otherYear: AcademicYearDBEntity

    beforeEach(async () => {
      savedYear = await dataSource.manager.save(
        new AcademicYearDBEntity({
          name: '2026/2027',
          startDate: '2026-08-01',
          endDate: '2027-07-31',
          status: AcademicYearStatus.planned,
          createdBy: userDb.id,
        }),
      )
      otherYear = await dataSource.manager.save(
        new AcademicYearDBEntity({
          name: '2025/2026',
          startDate: '2025-08-01',
          endDate: '2026-07-31',
          status: AcademicYearStatus.active,
          createdBy: userDb.id,
        }),
      )
    })

    it('should update own record without self-overlap or duplicate-name conflict', async () => {
      const result = await academicYearRepository.update(
        new UpdateAcademicYearParams({
          id: savedYear.id,
          name: savedYear.name,
          startDate: '2026-08-15',
          endDate: '2027-07-15',
          status: AcademicYearStatus.archived,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new AcademicYear({
            id: savedYear.id,
            name: savedYear.name,
            startDate: '2026-08-15',
            endDate: '2027-07-15',
            status: AcademicYearStatus.archived,
          }),
        ),
      )

      const row = await dataSource.manager.findOneBy(AcademicYearDBEntity, {
        id: savedYear.id,
      })
      expect(formatDateOnly(row!.startDate)).toBe('2026-08-15')
      expect(formatDateOnly(row!.endDate)).toBe('2027-07-15')
      expect(row?.status).toBe(AcademicYearStatus.archived)
    })

    it('should allow updating an active record while keeping status active', async () => {
      const result = await academicYearRepository.update(
        new UpdateAcademicYearParams({
          id: otherYear.id,
          name: '2025/2026 Updated',
          startDate: '2025-08-01',
          endDate: '2026-07-31',
          status: AcademicYearStatus.active,
        }),
      )

      expect(result.data).toMatchObject({
        id: otherYear.id,
        name: '2025/2026 Updated',
        status: AcademicYearStatus.active,
      })
    })

    it('should return AlreadyExistsException when updating to duplicate name', async () => {
      const result = await academicYearRepository.update(
        new UpdateAcademicYearParams({
          id: savedYear.id,
          name: otherYear.name,
          startDate: '2026-08-01',
          endDate: '2027-07-31',
          status: AcademicYearStatus.planned,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new AlreadyExistsException(
            `Tahun akademik dengan nama ${otherYear.name} sudah ada.`,
          ),
        ),
      )
    })

    it('should return ConflictException when updating to active while another is already active', async () => {
      const result = await academicYearRepository.update(
        new UpdateAcademicYearParams({
          id: savedYear.id,
          name: savedYear.name,
          startDate: '2026-08-01',
          endDate: '2027-07-31',
          status: AcademicYearStatus.active,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new ConflictException('Sudah ada tahun akademik yang sedang aktif.'),
        ),
      )
    })

    it('should return ConflictException when updating to overlapping date range with another academic year', async () => {
      const result = await academicYearRepository.update(
        new UpdateAcademicYearParams({
          id: savedYear.id,
          name: savedYear.name,
          startDate: '2026-07-15',
          endDate: '2027-07-31',
          status: AcademicYearStatus.planned,
        }),
      )

      expect(result.exception).toBeInstanceOf(ConflictException)
    })

    it('should return NotFoundException when academic year is not found', async () => {
      const result = await academicYearRepository.update(
        new UpdateAcademicYearParams({
          id: 'not-found',
          name: '2028/2029',
          startDate: '2028-08-01',
          endDate: '2029-07-31',
          status: AcademicYearStatus.planned,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException('Tahun akademik tidak ditemukan.'),
        ),
      )
    })

    it('should archive active and planned non-deleted terms when transitioning active -> archived', async () => {
      const activeTerm = await dataSource.manager.save(
        new TermDBEntity({
          academicYearId: otherYear.id,
          name: '2025/2026 Odd',
          startDate: '2025-08-01',
          endDate: '2025-12-31',
          status: TermStatus.active,
          createdBy: userDb.id,
        }),
      )
      const plannedTerm = await dataSource.manager.save(
        new TermDBEntity({
          academicYearId: otherYear.id,
          name: '2025/2026 Even',
          startDate: '2026-01-01',
          endDate: '2026-06-30',
          status: TermStatus.planned,
          createdBy: userDb.id,
        }),
      )
      const archivedTerm = await dataSource.manager.save(
        new TermDBEntity({
          academicYearId: otherYear.id,
          name: '2025/2026 Short',
          startDate: '2026-07-01',
          endDate: '2026-07-31',
          status: TermStatus.archived,
          createdBy: userDb.id,
        }),
      )
      const deletedActiveTerm = await dataSource.manager.save(
        new TermDBEntity({
          academicYearId: otherYear.id,
          name: '2025/2026 Deleted',
          startDate: '2025-08-01',
          endDate: '2025-09-01',
          status: TermStatus.active,
          createdBy: userDb.id,
          deletedAt: new Date(),
        }),
      )
      const otherYearTerm = await dataSource.manager.save(
        new TermDBEntity({
          academicYearId: savedYear.id,
          name: '2026/2027 Odd',
          startDate: '2026-08-01',
          endDate: '2026-12-31',
          status: TermStatus.planned,
          createdBy: userDb.id,
        }),
      )

      const result = await academicYearRepository.update(
        new UpdateAcademicYearParams({
          id: otherYear.id,
          name: otherYear.name,
          startDate: formatDateOnly(otherYear.startDate),
          endDate: formatDateOnly(otherYear.endDate),
          status: AcademicYearStatus.archived,
        }),
      )

      expect(result.data?.status).toBe(AcademicYearStatus.archived)

      const updatedActive = await dataSource.manager.findOneBy(TermDBEntity, {
        id: activeTerm.id,
      })
      const updatedPlanned = await dataSource.manager.findOneBy(TermDBEntity, {
        id: plannedTerm.id,
      })
      const unchangedArchived = await dataSource.manager.findOneBy(
        TermDBEntity,
        { id: archivedTerm.id },
      )
      const unchangedDeleted = await dataSource.manager.findOne(TermDBEntity, {
        where: { id: deletedActiveTerm.id },
        withDeleted: true,
      })
      const unchangedOtherYearTerm = await dataSource.manager.findOneBy(
        TermDBEntity,
        { id: otherYearTerm.id },
      )

      expect(updatedActive?.status).toBe(TermStatus.archived)
      expect(updatedPlanned?.status).toBe(TermStatus.archived)
      expect(unchangedArchived?.status).toBe(TermStatus.archived)
      expect(unchangedDeleted?.status).toBe(TermStatus.active)
      expect(unchangedOtherYearTerm?.status).toBe(TermStatus.planned)
    })

    it('should archive planned terms when transitioning planned -> archived', async () => {
      const plannedTerm = await dataSource.manager.save(
        new TermDBEntity({
          academicYearId: savedYear.id,
          name: '2026/2027 Odd',
          startDate: '2026-08-01',
          endDate: '2026-12-31',
          status: TermStatus.planned,
          createdBy: userDb.id,
        }),
      )

      const result = await academicYearRepository.update(
        new UpdateAcademicYearParams({
          id: savedYear.id,
          name: savedYear.name,
          startDate: formatDateOnly(savedYear.startDate),
          endDate: formatDateOnly(savedYear.endDate),
          status: AcademicYearStatus.archived,
        }),
      )

      expect(result.data?.status).toBe(AcademicYearStatus.archived)

      const updatedTerm = await dataSource.manager.findOneBy(TermDBEntity, {
        id: plannedTerm.id,
      })
      expect(updatedTerm?.status).toBe(TermStatus.archived)
    })

    it('should revert only active terms to planned when transitioning active -> planned', async () => {
      const activeTerm = await dataSource.manager.save(
        new TermDBEntity({
          academicYearId: otherYear.id,
          name: '2025/2026 Odd',
          startDate: '2025-08-01',
          endDate: '2025-12-31',
          status: TermStatus.active,
          createdBy: userDb.id,
        }),
      )
      const plannedTerm = await dataSource.manager.save(
        new TermDBEntity({
          academicYearId: otherYear.id,
          name: '2025/2026 Even',
          startDate: '2026-01-01',
          endDate: '2026-06-30',
          status: TermStatus.planned,
          createdBy: userDb.id,
        }),
      )
      const archivedTerm = await dataSource.manager.save(
        new TermDBEntity({
          academicYearId: otherYear.id,
          name: '2025/2026 Short',
          startDate: '2026-07-01',
          endDate: '2026-07-31',
          status: TermStatus.archived,
          createdBy: userDb.id,
        }),
      )
      const deletedActiveTerm = await dataSource.manager.save(
        new TermDBEntity({
          academicYearId: otherYear.id,
          name: '2025/2026 Deleted',
          startDate: '2025-08-01',
          endDate: '2025-09-01',
          status: TermStatus.active,
          createdBy: userDb.id,
          deletedAt: new Date(),
        }),
      )
      const otherYearArchivedTerm = await dataSource.manager.save(
        new TermDBEntity({
          academicYearId: savedYear.id,
          name: '2026/2027 Odd',
          startDate: '2026-08-01',
          endDate: '2026-12-31',
          status: TermStatus.archived,
          createdBy: userDb.id,
        }),
      )

      const result = await academicYearRepository.update(
        new UpdateAcademicYearParams({
          id: otherYear.id,
          name: otherYear.name,
          startDate: formatDateOnly(otherYear.startDate),
          endDate: formatDateOnly(otherYear.endDate),
          status: AcademicYearStatus.planned,
        }),
      )

      expect(result.data?.status).toBe(AcademicYearStatus.planned)

      const revertedActive = await dataSource.manager.findOneBy(TermDBEntity, {
        id: activeTerm.id,
      })
      const keptPlanned = await dataSource.manager.findOneBy(TermDBEntity, {
        id: plannedTerm.id,
      })
      const keptArchived = await dataSource.manager.findOneBy(TermDBEntity, {
        id: archivedTerm.id,
      })
      const unchangedDeleted = await dataSource.manager.findOne(TermDBEntity, {
        where: { id: deletedActiveTerm.id },
        withDeleted: true,
      })
      const unchangedOtherYearTerm = await dataSource.manager.findOneBy(
        TermDBEntity,
        { id: otherYearArchivedTerm.id },
      )

      expect(revertedActive?.status).toBe(TermStatus.planned)
      expect(keptPlanned?.status).toBe(TermStatus.planned)
      expect(keptArchived?.status).toBe(TermStatus.archived)
      expect(unchangedDeleted?.status).toBe(TermStatus.active)
      expect(unchangedOtherYearTerm?.status).toBe(TermStatus.archived)
    })

    it('should not change term statuses when keeping status active or transitioning planned -> active', async () => {
      const activeTerm = await dataSource.manager.save(
        new TermDBEntity({
          academicYearId: otherYear.id,
          name: '2025/2026 Odd',
          startDate: '2025-08-01',
          endDate: '2025-12-31',
          status: TermStatus.active,
          createdBy: userDb.id,
        }),
      )
      const plannedTerm = await dataSource.manager.save(
        new TermDBEntity({
          academicYearId: otherYear.id,
          name: '2025/2026 Even',
          startDate: '2026-01-01',
          endDate: '2026-06-30',
          status: TermStatus.planned,
          createdBy: userDb.id,
        }),
      )

      await academicYearRepository.update(
        new UpdateAcademicYearParams({
          id: otherYear.id,
          name: '2025/2026 Renamed',
          startDate: formatDateOnly(otherYear.startDate),
          endDate: formatDateOnly(otherYear.endDate),
          status: AcademicYearStatus.active,
        }),
      )

      expect(
        (
          await dataSource.manager.findOneBy(TermDBEntity, {
            id: activeTerm.id,
          })
        )?.status,
      ).toBe(TermStatus.active)
      expect(
        (
          await dataSource.manager.findOneBy(TermDBEntity, {
            id: plannedTerm.id,
          })
        )?.status,
      ).toBe(TermStatus.planned)

      await academicYearRepository.update(
        new UpdateAcademicYearParams({
          id: otherYear.id,
          name: '2025/2026 Renamed',
          startDate: formatDateOnly(otherYear.startDate),
          endDate: formatDateOnly(otherYear.endDate),
          status: AcademicYearStatus.archived,
        }),
      )

      const savedYearPlannedTerm = await dataSource.manager.save(
        new TermDBEntity({
          academicYearId: savedYear.id,
          name: '2026/2027 Odd',
          startDate: '2026-08-01',
          endDate: '2026-12-31',
          status: TermStatus.planned,
          createdBy: userDb.id,
        }),
      )
      const savedYearArchivedTerm = await dataSource.manager.save(
        new TermDBEntity({
          academicYearId: savedYear.id,
          name: '2026/2027 Short',
          startDate: '2027-07-01',
          endDate: '2027-07-31',
          status: TermStatus.archived,
          createdBy: userDb.id,
        }),
      )

      await academicYearRepository.update(
        new UpdateAcademicYearParams({
          id: savedYear.id,
          name: savedYear.name,
          startDate: formatDateOnly(savedYear.startDate),
          endDate: formatDateOnly(savedYear.endDate),
          status: AcademicYearStatus.active,
        }),
      )

      expect(
        (
          await dataSource.manager.findOneBy(TermDBEntity, {
            id: savedYearPlannedTerm.id,
          })
        )?.status,
      ).toBe(TermStatus.planned)
      expect(
        (
          await dataSource.manager.findOneBy(TermDBEntity, {
            id: savedYearArchivedTerm.id,
          })
        )?.status,
      ).toBe(TermStatus.archived)
    })

    it('should not modify term statuses when academic year update fails', async () => {
      const activeTerm = await dataSource.manager.save(
        new TermDBEntity({
          academicYearId: otherYear.id,
          name: '2025/2026 Odd',
          startDate: '2025-08-01',
          endDate: '2025-12-31',
          status: TermStatus.active,
          createdBy: userDb.id,
        }),
      )

      const result = await academicYearRepository.update(
        new UpdateAcademicYearParams({
          id: otherYear.id,
          name: savedYear.name,
          startDate: formatDateOnly(otherYear.startDate),
          endDate: formatDateOnly(otherYear.endDate),
          status: AcademicYearStatus.archived,
        }),
      )

      expect(result.exception).toBeInstanceOf(AlreadyExistsException)
      const unchangedTerm = await dataSource.manager.findOneBy(TermDBEntity, {
        id: activeTerm.id,
      })
      expect(unchangedTerm?.status).toBe(TermStatus.active)
    })
  })

  describe('deleteById', () => {
    let toBeDeleted: AcademicYearDBEntity

    beforeEach(async () => {
      toBeDeleted = await dataSource.manager.save(
        new AcademicYearDBEntity({
          name: '2026/2027',
          startDate: '2026-08-01',
          endDate: '2027-07-31',
          status: AcademicYearStatus.planned,
          createdBy: userDb.id,
        }),
      )
    })

    it('should soft remove correct academic year', async () => {
      const result = await academicYearRepository.deleteById(toBeDeleted.id)

      expect(result).toStrictEqual(AppResult.success(null))

      const activeRow = await dataSource.manager.findOneBy(
        AcademicYearDBEntity,
        {
          id: toBeDeleted.id,
        },
      )
      expect(activeRow).toBeNull()

      const deletedRow = await dataSource.manager.findOne(
        AcademicYearDBEntity,
        {
          where: { id: toBeDeleted.id },
          withDeleted: true,
        },
      )
      expect(deletedRow?.deletedAt).not.toBeNull()
    })

    it('should return success when deleting non-existing academic year', async () => {
      const result = await academicYearRepository.deleteById('not-found')

      expect(result).toStrictEqual(AppResult.success(null))
    })

    it('should return ConflictException and not delete when academic year is active', async () => {
      const activeYear = await dataSource.manager.save(
        new AcademicYearDBEntity({
          name: '2025/2026',
          startDate: '2025-08-01',
          endDate: '2026-07-31',
          status: AcademicYearStatus.active,
          createdBy: userDb.id,
        }),
      )

      const result = await academicYearRepository.deleteById(activeYear.id)

      expect(result).toStrictEqual(
        AppResult.failed(
          new ConflictException(
            'Hanya tahun akademik berstatus direncanakan yang dapat dihapus.',
          ),
        ),
      )

      const row = await dataSource.manager.findOneBy(AcademicYearDBEntity, {
        id: activeYear.id,
      })
      expect(row).not.toBeNull()
      expect(row?.deletedAt).toBeNull()
    })

    it('should return ConflictException and not delete when academic year is archived', async () => {
      const archivedYear = await dataSource.manager.save(
        new AcademicYearDBEntity({
          name: '2024/2025',
          startDate: '2024-08-01',
          endDate: '2025-07-31',
          status: AcademicYearStatus.archived,
          createdBy: userDb.id,
        }),
      )

      const result = await academicYearRepository.deleteById(archivedYear.id)

      expect(result).toStrictEqual(
        AppResult.failed(
          new ConflictException(
            'Hanya tahun akademik berstatus direncanakan yang dapat dihapus.',
          ),
        ),
      )

      const row = await dataSource.manager.findOneBy(AcademicYearDBEntity, {
        id: archivedYear.id,
      })
      expect(row).not.toBeNull()
      expect(row?.deletedAt).toBeNull()
    })

    it('should soft remove all non-deleted terms of the deleted planned academic year without affecting other years or already deleted terms', async () => {
      const earlierDeletedAt = new Date('2026-01-01T00:00:00.000Z')
      const plannedTerm = await dataSource.manager.save(
        new TermDBEntity({
          academicYearId: toBeDeleted.id,
          name: '2026/2027 Odd',
          startDate: '2026-08-01',
          endDate: '2026-12-31',
          status: TermStatus.planned,
          createdBy: userDb.id,
        }),
      )
      const archivedTerm = await dataSource.manager.save(
        new TermDBEntity({
          academicYearId: toBeDeleted.id,
          name: '2026/2027 Even',
          startDate: '2027-01-01',
          endDate: '2027-06-30',
          status: TermStatus.archived,
          createdBy: userDb.id,
        }),
      )
      const alreadyDeletedTerm = await dataSource.manager.save(
        new TermDBEntity({
          academicYearId: toBeDeleted.id,
          name: '2026/2027 Deleted',
          startDate: '2027-07-01',
          endDate: '2027-07-31',
          status: TermStatus.planned,
          createdBy: userDb.id,
          deletedAt: earlierDeletedAt,
        }),
      )
      const savedAlreadyDeleted = await dataSource.manager.findOne(
        TermDBEntity,
        {
          where: { id: alreadyDeletedTerm.id },
          withDeleted: true,
        },
      )

      const otherYear = await dataSource.manager.save(
        new AcademicYearDBEntity({
          name: '2025/2026',
          startDate: '2025-08-01',
          endDate: '2026-07-31',
          status: AcademicYearStatus.planned,
          createdBy: userDb.id,
        }),
      )
      const otherYearTerm = await dataSource.manager.save(
        new TermDBEntity({
          academicYearId: otherYear.id,
          name: '2025/2026 Odd',
          startDate: '2025-08-01',
          endDate: '2025-12-31',
          status: TermStatus.planned,
          createdBy: userDb.id,
        }),
      )

      const result = await academicYearRepository.deleteById(toBeDeleted.id)

      expect(result).toStrictEqual(AppResult.success(null))

      const deletedYear = await dataSource.manager.findOne(
        AcademicYearDBEntity,
        {
          where: { id: toBeDeleted.id },
          withDeleted: true,
        },
      )
      expect(deletedYear?.deletedAt).not.toBeNull()

      expect(
        await dataSource.manager.findOneBy(TermDBEntity, {
          id: plannedTerm.id,
        }),
      ).toBeNull()
      expect(
        await dataSource.manager.findOneBy(TermDBEntity, {
          id: archivedTerm.id,
        }),
      ).toBeNull()

      const deletedPlannedTerm = await dataSource.manager.findOne(
        TermDBEntity,
        {
          where: { id: plannedTerm.id },
          withDeleted: true,
        },
      )
      const deletedArchivedTerm = await dataSource.manager.findOne(
        TermDBEntity,
        {
          where: { id: archivedTerm.id },
          withDeleted: true,
        },
      )
      const preservedDeletedTerm = await dataSource.manager.findOne(
        TermDBEntity,
        {
          where: { id: alreadyDeletedTerm.id },
          withDeleted: true,
        },
      )
      const untouchedOtherTerm = await dataSource.manager.findOneBy(
        TermDBEntity,
        { id: otherYearTerm.id },
      )

      expect(deletedPlannedTerm?.deletedAt).not.toBeNull()
      expect(deletedArchivedTerm?.deletedAt).not.toBeNull()
      expect(preservedDeletedTerm?.deletedAt?.getTime()).toBe(
        savedAlreadyDeleted?.deletedAt?.getTime(),
      )
      expect(untouchedOtherTerm).not.toBeNull()
      expect(untouchedOtherTerm?.deletedAt).toBeNull()
    })

    it('should not delete terms when deletion is rejected for non-planned academic year', async () => {
      const activeYear = await dataSource.manager.save(
        new AcademicYearDBEntity({
          name: '2025/2026',
          startDate: '2025-08-01',
          endDate: '2026-07-31',
          status: AcademicYearStatus.active,
          createdBy: userDb.id,
        }),
      )
      const activeYearActiveTerm = await dataSource.manager.save(
        new TermDBEntity({
          academicYearId: activeYear.id,
          name: '2025/2026 Odd',
          startDate: '2025-08-01',
          endDate: '2025-12-31',
          status: TermStatus.active,
          createdBy: userDb.id,
        }),
      )
      const activeYearPlannedTerm = await dataSource.manager.save(
        new TermDBEntity({
          academicYearId: activeYear.id,
          name: '2025/2026 Even',
          startDate: '2026-01-01',
          endDate: '2026-06-30',
          status: TermStatus.planned,
          createdBy: userDb.id,
        }),
      )

      const archivedYear = await dataSource.manager.save(
        new AcademicYearDBEntity({
          name: '2024/2025',
          startDate: '2024-08-01',
          endDate: '2025-07-31',
          status: AcademicYearStatus.archived,
          createdBy: userDb.id,
        }),
      )
      const archivedYearTerm = await dataSource.manager.save(
        new TermDBEntity({
          academicYearId: archivedYear.id,
          name: '2024/2025 Odd',
          startDate: '2024-08-01',
          endDate: '2024-12-31',
          status: TermStatus.archived,
          createdBy: userDb.id,
        }),
      )

      const activeResult = await academicYearRepository.deleteById(
        activeYear.id,
      )
      const archivedResult = await academicYearRepository.deleteById(
        archivedYear.id,
      )

      expect(activeResult.exception).toBeInstanceOf(ConflictException)
      expect(archivedResult.exception).toBeInstanceOf(ConflictException)

      expect(
        (
          await dataSource.manager.findOneBy(TermDBEntity, {
            id: activeYearActiveTerm.id,
          })
        )?.deletedAt,
      ).toBeNull()
      expect(
        (
          await dataSource.manager.findOneBy(TermDBEntity, {
            id: activeYearPlannedTerm.id,
          })
        )?.deletedAt,
      ).toBeNull()
      expect(
        (
          await dataSource.manager.findOneBy(TermDBEntity, {
            id: archivedYearTerm.id,
          })
        )?.deletedAt,
      ).toBeNull()
    })
  })
})
