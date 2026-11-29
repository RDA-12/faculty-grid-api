import { DataSource } from 'typeorm'
import { Test } from '@nestjs/testing'
import { UserDBEntity } from '../../common/database/entities/user.entity.js'
import { FunctionalTitleDBEntity } from '../../common/database/entities/functional-title.entity.js'
import { createTestDataSource } from '../../../test/common/database/test-database.js'
import { FunctionalTitleRepository } from './functional-title.repository.js'
import { FunctionalTitle } from '../entities/functional-title.entity.js'
import { CreateFunctionalTitleParams } from '../use-cases/create-functional-title.use-case.js'
import { GetFunctionalTitlesParams } from '../use-cases/get-functional-titles.use-case.js'
import { UpdateFunctionalTitleParams } from '../use-cases/update-functional-title.use-case.js'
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

describe('FunctionalTitleRepository', () => {
  let params: CreateFunctionalTitleParams
  let userDb: UserDBEntity
  let dataSource: DataSource
  let functionalTitleRepository: FunctionalTitleRepository

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: DataSource,
          useFactory: createTestDataSource,
        },
        FunctionalTitleRepository,
      ],
    }).compile()

    dataSource = moduleRef.get(DataSource)
    const insertUserDb = new UserDBEntity()
    insertUserDb.name = 'name'
    insertUserDb.email = 'email'
    userDb = await dataSource.manager.save(insertUserDb)

    functionalTitleRepository = moduleRef.get(FunctionalTitleRepository)
  })

  beforeEach(async () => {
    for (const entity of dataSource.entityMetadatas) {
      if (['users'].includes(entity.tableName)) continue
      await dataSource.query(
        `TRUNCATE TABLE "${entity.tableName}" RESTART IDENTITY CASCADE`,
      )
    }
  })

  describe('save', () => {
    beforeEach(() => {
      params = new CreateFunctionalTitleParams({
        name: 'Lektor',
        createdBy: userDb.id,
      })
    })

    it('should return and save correct functional title', async () => {
      const result = await functionalTitleRepository.save(params)

      expect(result.data).not.toBeNull()
      expect(result.data).toMatchObject({
        name: params.name,
      })

      const row = await dataSource.manager.findOneBy(FunctionalTitleDBEntity, {
        id: result.data!.id,
      })
      expect(row?.name).toBe(params.name)
      expect(row?.createdBy).toBe(userDb.id)
    })

    it('should return AlreadyExistsException when name already exists', async () => {
      await functionalTitleRepository.save(params)
      const result = await functionalTitleRepository.save(params)

      expect(result).toStrictEqual(
        AppResult.failed(
          new AlreadyExistsException(
            `functional title with name ${params.name} already exists`,
          ),
        ),
      )
    })

    it('should allow re-creating name after soft delete', async () => {
      const first = await functionalTitleRepository.save(params)
      await functionalTitleRepository.deleteById(first.data!.id)

      const second = await functionalTitleRepository.save(params)

      expect(second.exception).toBeNull()
      expect(second.data).toMatchObject({
        name: params.name,
      })
    })

    it('should return failed with NotFoundException when user is not found', async () => {
      const result = await functionalTitleRepository.save(
        new CreateFunctionalTitleParams({
          name: params.name,
          createdBy: 'not-found',
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException('user with ID not-found is not found'),
        ),
      )
    })
  })

  describe('getAll', () => {
    let expected: FunctionalTitle[] = []

    beforeEach(async () => {
      const newData: FunctionalTitle[] = []
      for (let i = 0; i < 5; i++) {
        const functionalTitleInsertDb = new FunctionalTitleDBEntity()
        functionalTitleInsertDb.name = `Functional Title ${i}`
        functionalTitleInsertDb.createdBy = userDb.id
        functionalTitleInsertDb.createdAt = new Date(2026, 11, 1 + i)
        const functionalTitleDb = await dataSource.manager.save(
          functionalTitleInsertDb,
        )
        newData.unshift(functionalTitleDb.toDomain())
      }
      expected = newData
    })

    it('should return correct functional titles', async () => {
      const result = await functionalTitleRepository.getAll()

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

    it('should return correct paginated functional titles', async () => {
      const result = await functionalTitleRepository.getAll(
        new Pagination({ page: 2, pageSize: 1 }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: [expected[1]],
            pagination: new PaginationResult({
              page: 2,
              pageSize: 1,
              total: 5,
            }),
          }),
        ),
      )
    })

    it('should return correct filtered functional titles by search', async () => {
      const result = await functionalTitleRepository.getAll(
        new GetFunctionalTitlesParams({ search: '0' }),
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
    let savedFunctionalTitle: FunctionalTitleDBEntity

    beforeEach(async () => {
      savedFunctionalTitle = await dataSource.manager.save(
        new FunctionalTitleDBEntity({
          name: 'Lektor',
          createdBy: userDb.id,
        }),
      )
    })

    it('should return functional title when found', async () => {
      const result = await functionalTitleRepository.getById(
        savedFunctionalTitle.id,
      )

      expect(result).toStrictEqual(
        AppResult.success(savedFunctionalTitle.toDomain()),
      )
    })

    it('should return NotFoundException when functional title is not found', async () => {
      const result = await functionalTitleRepository.getById('not-found')

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException(
            'functional title with ID not-found is not found',
          ),
        ),
      )
    })
  })

  describe('update', () => {
    let savedFunctionalTitle: FunctionalTitleDBEntity
    let otherFunctionalTitle: FunctionalTitleDBEntity

    beforeEach(async () => {
      savedFunctionalTitle = await dataSource.manager.save(
        new FunctionalTitleDBEntity({
          name: 'Lektor',
          createdBy: userDb.id,
        }),
      )
      otherFunctionalTitle = await dataSource.manager.save(
        new FunctionalTitleDBEntity({
          name: 'Guru Besar',
          createdBy: userDb.id,
        }),
      )
    })

    it('should update and return updated functional title', async () => {
      const result = await functionalTitleRepository.update(
        new UpdateFunctionalTitleParams({
          id: savedFunctionalTitle.id,
          name: 'Lektor Kepala',
        }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new FunctionalTitle({
            id: savedFunctionalTitle.id,
            name: 'Lektor Kepala',
          }),
        ),
      )

      const row = await dataSource.manager.findOneBy(FunctionalTitleDBEntity, {
        id: savedFunctionalTitle.id,
      })
      expect(row?.name).toBe('Lektor Kepala')
    })

    it('should allow updating own record with same name', async () => {
      const result = await functionalTitleRepository.update(
        new UpdateFunctionalTitleParams({
          id: savedFunctionalTitle.id,
          name: savedFunctionalTitle.name,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.success(savedFunctionalTitle.toDomain()),
      )
    })

    it('should return AlreadyExistsException when updating to duplicate name', async () => {
      const result = await functionalTitleRepository.update(
        new UpdateFunctionalTitleParams({
          id: savedFunctionalTitle.id,
          name: otherFunctionalTitle.name,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new AlreadyExistsException(
            `functional title with name ${otherFunctionalTitle.name} already exists`,
          ),
        ),
      )
    })

    it('should return NotFoundException when functional title is not found', async () => {
      const result = await functionalTitleRepository.update(
        new UpdateFunctionalTitleParams({
          id: 'not-found',
          name: 'Lektor Kepala',
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException(
            'functional title with ID not-found is not found',
          ),
        ),
      )
    })
  })

  describe('deleteById', () => {
    let toBeDeleted: FunctionalTitleDBEntity

    beforeEach(async () => {
      toBeDeleted = await dataSource.manager.save(
        new FunctionalTitleDBEntity({
          name: 'Lektor',
          createdBy: userDb.id,
        }),
      )
    })

    it('should soft remove correct functional title', async () => {
      const result = await functionalTitleRepository.deleteById(toBeDeleted.id)

      expect(result).toStrictEqual(AppResult.success(null))

      const activeRow = await dataSource.manager.findOneBy(
        FunctionalTitleDBEntity,
        {
          id: toBeDeleted.id,
        },
      )
      expect(activeRow).toBeNull()

      const rows = await dataSource.manager.find(FunctionalTitleDBEntity, {
        withDeleted: true,
      })
      expect(rows.map((it) => it.id).includes(toBeDeleted.id)).toBeTruthy()
    })

    it('should return success when deleting non-existing functional title', async () => {
      const result = await functionalTitleRepository.deleteById('not-found')

      expect(result).toStrictEqual(AppResult.success(null))
    })
  })
})
