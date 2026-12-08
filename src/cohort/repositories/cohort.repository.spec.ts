import { DataSource } from 'typeorm'
import { Test } from '@nestjs/testing'
import { UserDBEntity } from '../../common/database/entities/user.entity.js'
import { CohortDBEntity } from '../../common/database/entities/cohort.entity.js'
import { createTestDataSource } from '../../../test/common/database/test-database.js'
import { CohortRepository } from './cohort.repository.js'
import { Cohort, CohortStatus } from '../entities/cohort.entity.js'
import { CreateCohortParams } from '../use-cases/create-cohort.use-case.js'
import { GetCohortsParams } from '../use-cases/get-cohorts.use-case.js'
import { UpdateCohortParams } from '../use-cases/update-cohort.use-case.js'
import { AppResult } from '../../common/app-result.js'
import {
  AlreadyExistsException,
  NotFoundException,
} from '../../common/app-exception.js'
import {
  PaginatedResult,
  Pagination,
  PaginationResult,
} from '../../common/pagination.js'

describe('CohortRepository', () => {
  let params: CreateCohortParams
  let userDb: UserDBEntity
  let dataSource: DataSource
  let cohortRepository: CohortRepository

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: DataSource,
          useFactory: createTestDataSource,
        },
        CohortRepository,
      ],
    }).compile()

    dataSource = moduleRef.get(DataSource)
    const insertUserDb = new UserDBEntity()
    insertUserDb.name = 'Admin User'
    insertUserDb.email = 'admin@example.com'
    userDb = await dataSource.manager.save(insertUserDb)

    cohortRepository = moduleRef.get(CohortRepository)
  })

  beforeEach(async () => {
    await dataSource.query(`TRUNCATE TABLE "cohorts" RESTART IDENTITY CASCADE`)
  })

  describe('save', () => {
    beforeEach(() => {
      params = new CreateCohortParams({
        name: 'Angkatan 2024',
        entryYear: 2024,
        createdBy: userDb.id,
      })
    })

    it('should save and return cohort with default active status', async () => {
      const result = await cohortRepository.save(params)

      expect(result.data).not.toBeNull()
      expect(result.data).toMatchObject({
        name: params.name,
        entryYear: params.entryYear,
        status: CohortStatus.active,
      })

      const row = await dataSource.manager.findOneBy(CohortDBEntity, {
        id: result.data!.id,
      })
      expect(row?.name).toBe(params.name)
      expect(row?.entryYear).toBe(params.entryYear)
      expect(row?.status).toBe(CohortStatus.active)
      expect(row?.createdBy).toBe(userDb.id)
    })

    it('should save and return cohort with explicit graduated status', async () => {
      const graduatedParams = new CreateCohortParams({
        name: 'Angkatan 2019',
        entryYear: 2019,
        status: CohortStatus.graduated,
        createdBy: userDb.id,
      })

      const result = await cohortRepository.save(graduatedParams)

      expect(result.data).toMatchObject({
        name: 'Angkatan 2019',
        entryYear: 2019,
        status: CohortStatus.graduated,
      })
    })

    it('should return AlreadyExistsException when saving duplicate active name', async () => {
      await cohortRepository.save(params)

      const duplicateResult = await cohortRepository.save(
        new CreateCohortParams({
          name: params.name,
          entryYear: 2025,
          createdBy: userDb.id,
        }),
      )

      expect(duplicateResult).toStrictEqual(
        AppResult.failed(
          new AlreadyExistsException(
            `Angkatan dengan nama ${params.name} sudah ada.`,
          ),
        ),
      )
    })

    it('should allow reusing name after soft-deleting previous cohort', async () => {
      const first = await cohortRepository.save(params)
      await cohortRepository.deleteById(first.data!.id)

      const second = await cohortRepository.save(params)

      expect(second.data).not.toBeNull()
      expect(second.data?.id).not.toBe(first.data!.id)
      expect(second.data?.name).toBe(params.name)
    })

    it('should return NotFoundException when createdBy does not exist', async () => {
      const result = await cohortRepository.save(
        new CreateCohortParams({
          name: params.name,
          entryYear: params.entryYear,
          createdBy: 'not-found',
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(new NotFoundException('Pengguna tidak ditemukan.')),
      )
    })
  })

  describe('getAll', () => {
    let expected: Cohort[] = []

    beforeEach(async () => {
      const specs = [
        {
          name: 'Angkatan 2022',
          entryYear: 2022,
          status: CohortStatus.graduated,
        },
        {
          name: 'Angkatan 2024',
          entryYear: 2024,
          status: CohortStatus.active,
        },
        {
          name: 'Angkatan 2023',
          entryYear: 2023,
          status: CohortStatus.active,
        },
        {
          name: 'Batch Khusus 2024',
          entryYear: 2024,
          status: CohortStatus.active,
        },
      ]
      const saved: Cohort[] = []
      for (let i = 0; i < specs.length; i++) {
        const db = new CohortDBEntity({
          ...specs[i],
          createdBy: userDb.id,
          createdAt: new Date(2026, 11, 1 + i),
        })
        const row = await dataSource.manager.save(db)
        saved.push(row.toDomain())
      }
      // Ordered by entry_year DESC, created_at DESC
      expected = [saved[3], saved[1], saved[2], saved[0]]
    })

    it('should return all cohorts ordered by entry_year DESC then created_at DESC', async () => {
      const result = await cohortRepository.getAll()

      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: expected,
            pagination: new PaginationResult({
              page: 1,
              pageSize: 10,
              total: 4,
            }),
          }),
        ),
      )
    })

    it('should return correct paginated cohorts', async () => {
      const result = await cohortRepository.getAll(
        new Pagination({ page: 2, pageSize: 2 }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: [expected[2], expected[3]],
            pagination: new PaginationResult({
              page: 2,
              pageSize: 2,
              total: 4,
            }),
          }),
        ),
      )
    })

    it('should filter cohorts by entryYear', async () => {
      const filtered = expected.filter((it) => it.entryYear === 2024)
      const result = await cohortRepository.getAll(
        new GetCohortsParams({ entryYear: 2024 }),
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

    it('should filter cohorts by status', async () => {
      const filtered = expected.filter(
        (it) => it.status === CohortStatus.graduated,
      )
      const result = await cohortRepository.getAll(
        new GetCohortsParams({ status: CohortStatus.graduated }),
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

    it('should filter cohorts by search case-insensitively', async () => {
      const filtered = expected.filter((it) =>
        it.name.toLowerCase().includes('batch khusus'),
      )
      const result = await cohortRepository.getAll(
        new GetCohortsParams({ search: 'batch khusus' }),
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

    it('should combine multiple filters', async () => {
      const filtered = expected.filter(
        (it) =>
          it.entryYear === 2024 &&
          it.status === CohortStatus.active &&
          it.name.toLowerCase().includes('angkatan'),
      )
      const result = await cohortRepository.getAll(
        new GetCohortsParams({
          entryYear: 2024,
          status: CohortStatus.active,
          search: 'angkatan',
        }),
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
  })

  describe('getById', () => {
    let savedCohort: CohortDBEntity

    beforeEach(async () => {
      savedCohort = await dataSource.manager.save(
        new CohortDBEntity({
          name: 'Angkatan 2024',
          entryYear: 2024,
          status: CohortStatus.active,
          createdBy: userDb.id,
        }),
      )
    })

    it('should return cohort when found', async () => {
      const result = await cohortRepository.getById(savedCohort.id)

      expect(result).toStrictEqual(AppResult.success(savedCohort.toDomain()))
    })

    it('should return NotFoundException when cohort is not found', async () => {
      const result = await cohortRepository.getById('not-found')

      expect(result).toStrictEqual(
        AppResult.failed(new NotFoundException('Angkatan tidak ditemukan.')),
      )
    })
  })

  describe('update', () => {
    let savedCohort: CohortDBEntity
    let otherCohort: CohortDBEntity

    beforeEach(async () => {
      savedCohort = await dataSource.manager.save(
        new CohortDBEntity({
          name: 'Angkatan 2024',
          entryYear: 2024,
          status: CohortStatus.active,
          createdBy: userDb.id,
        }),
      )
      otherCohort = await dataSource.manager.save(
        new CohortDBEntity({
          name: 'Angkatan 2023',
          entryYear: 2023,
          status: CohortStatus.active,
          createdBy: userDb.id,
        }),
      )
    })

    it('should update and return updated cohort', async () => {
      const result = await cohortRepository.update(
        new UpdateCohortParams({
          id: savedCohort.id,
          name: 'Angkatan 2020',
          entryYear: 2020,
          status: CohortStatus.graduated,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new Cohort({
            id: savedCohort.id,
            name: 'Angkatan 2020',
            entryYear: 2020,
            status: CohortStatus.graduated,
          }),
        ),
      )

      const row = await dataSource.manager.findOneBy(CohortDBEntity, {
        id: savedCohort.id,
      })
      expect(row?.name).toBe('Angkatan 2020')
      expect(row?.entryYear).toBe(2020)
      expect(row?.status).toBe(CohortStatus.graduated)
    })

    it('should allow updating own record with same name', async () => {
      const result = await cohortRepository.update(
        new UpdateCohortParams({
          id: savedCohort.id,
          name: savedCohort.name,
          entryYear: 2024,
          status: CohortStatus.graduated,
        }),
      )

      expect(result.data).toMatchObject({
        id: savedCohort.id,
        name: savedCohort.name,
        entryYear: 2024,
        status: CohortStatus.graduated,
      })
    })

    it('should return AlreadyExistsException when updating to duplicate name', async () => {
      const result = await cohortRepository.update(
        new UpdateCohortParams({
          id: savedCohort.id,
          name: otherCohort.name,
          entryYear: savedCohort.entryYear,
          status: savedCohort.status,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new AlreadyExistsException(
            `Angkatan dengan nama ${otherCohort.name} sudah ada.`,
          ),
        ),
      )
    })

    it('should return NotFoundException when cohort is not found', async () => {
      const result = await cohortRepository.update(
        new UpdateCohortParams({
          id: 'not-found',
          name: 'Angkatan 2025',
          entryYear: 2025,
          status: CohortStatus.active,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(new NotFoundException('Angkatan tidak ditemukan.')),
      )
    })
  })

  describe('deleteById', () => {
    let toBeDeleted: CohortDBEntity

    beforeEach(async () => {
      toBeDeleted = await dataSource.manager.save(
        new CohortDBEntity({
          name: 'Angkatan 2024',
          entryYear: 2024,
          status: CohortStatus.active,
          createdBy: userDb.id,
        }),
      )
    })

    it('should soft remove correct cohort', async () => {
      const result = await cohortRepository.deleteById(toBeDeleted.id)

      expect(result).toStrictEqual(AppResult.success(null))

      const activeRow = await dataSource.manager.findOneBy(CohortDBEntity, {
        id: toBeDeleted.id,
      })
      expect(activeRow).toBeNull()

      const deletedRow = await dataSource.manager.findOne(CohortDBEntity, {
        where: { id: toBeDeleted.id },
        withDeleted: true,
      })
      expect(deletedRow?.deletedAt).not.toBeNull()
    })

    it('should return success when deleting non-existing cohort', async () => {
      const result = await cohortRepository.deleteById('not-found')

      expect(result).toStrictEqual(AppResult.success(null))
    })
  })
})
