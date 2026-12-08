import { Test } from '@nestjs/testing'
import { ConfigService } from '@nestjs/config'
import { User } from '../../user/entities/user.entity.js'
import { Cohort, CohortStatus } from '../entities/cohort.entity.js'
import { CohortController } from './cohort.controller.js'
import {
  CohortOut,
  CohortsQuery,
  CreateCohortDTO,
  UpdateCohortDTO,
} from './cohort.dto.js'
import {
  CreateCohortParams,
  CreateCohortUseCase,
} from '../use-cases/create-cohort.use-case.js'
import {
  GetCohortsParams,
  GetCohortsUseCase,
} from '../use-cases/get-cohorts.use-case.js'
import { GetCohortByIdUseCase } from '../use-cases/get-cohort-by-id.use-case.js'
import {
  UpdateCohortParams,
  UpdateCohortUseCase,
} from '../use-cases/update-cohort.use-case.js'
import { DeleteCohortUseCase } from '../use-cases/delete-cohort.use-case.js'
import { AppResult } from '../../common/app-result.js'
import { AppException } from '../../common/app-exception.js'
import { PaginatedResult, PaginationResult } from '../../common/pagination.js'

describe('CohortController', () => {
  const user = new User({
    id: 'user-id',
    name: 'name',
    email: 'email',
  })
  const cohort = new Cohort({
    id: 'cohort-id',
    name: 'Angkatan 2024',
    entryYear: 2024,
    status: CohortStatus.active,
  })
  const paginatedResult = new PaginatedResult({
    data: [cohort],
    pagination: new PaginationResult({
      total: 10,
      page: 1,
      pageSize: 10,
    }),
  })
  const cohortOut = CohortOut.fromCohort(cohort)
  let createCohortUseCase: { execute: ReturnType<typeof vi.fn> }
  let getCohortsUseCase: { execute: ReturnType<typeof vi.fn> }
  let getCohortByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let updateCohortUseCase: { execute: ReturnType<typeof vi.fn> }
  let deleteCohortUseCase: { execute: ReturnType<typeof vi.fn> }
  let cohortController: CohortController

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [CohortController],
      providers: [
        {
          provide: CreateCohortUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(cohort)),
          },
        },
        {
          provide: GetCohortsUseCase,
          useValue: {
            execute: vi
              .fn()
              .mockResolvedValue(AppResult.success(paginatedResult)),
          },
        },
        {
          provide: GetCohortByIdUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(cohort)),
          },
        },
        {
          provide: UpdateCohortUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(cohort)),
          },
        },
        {
          provide: DeleteCohortUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        {
          provide: ConfigService,
          useValue: {},
        },
      ],
    }).compile()

    createCohortUseCase = moduleRef.get(CreateCohortUseCase)
    getCohortsUseCase = moduleRef.get(GetCohortsUseCase)
    getCohortByIdUseCase = moduleRef.get(GetCohortByIdUseCase)
    updateCohortUseCase = moduleRef.get(UpdateCohortUseCase)
    deleteCohortUseCase = moduleRef.get(DeleteCohortUseCase)

    cohortController = moduleRef.get(CohortController)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('createCohort', () => {
    const createCohortRequest = new CreateCohortDTO({
      name: 'Angkatan 2024',
      entryYear: 2024,
      status: CohortStatus.active,
    })
    const params = new CreateCohortParams({
      name: createCohortRequest.name,
      entryYear: createCohortRequest.entryYear,
      status: createCohortRequest.status,
      createdBy: user.id,
    })

    it('calls CreateCohortUseCase once', async () => {
      await cohortController.createCohort(user, createCohortRequest)

      expect(createCohortUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        params,
      )
    })

    it('should return CohortOut when CreateCohortUseCase succeeds', async () => {
      const result = await cohortController.createCohort(
        user,
        createCohortRequest,
      )

      expect(result).toStrictEqual(AppResult.success(cohortOut))
    })

    it('should return failed when CreateCohortUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(createCohortUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await cohortController.createCohort(
        user,
        createCohortRequest,
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('getCohorts', () => {
    it('calls GetCohortsUseCase once with defaults', async () => {
      await cohortController.getCohorts(user)

      expect(getCohortsUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new GetCohortsParams({}),
      )
    })

    it('calls GetCohortsUseCase once with pagination', async () => {
      const query = new CohortsQuery({ page: 2, pageSize: 5 })

      await cohortController.getCohorts(user, query)

      expect(getCohortsUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new GetCohortsParams({ page: 2, pageSize: 5 }),
      )
    })

    it('calls GetCohortsUseCase once with filters', async () => {
      const query = new CohortsQuery({
        entryYear: 2024,
        status: CohortStatus.graduated,
        search: '2024',
      })

      await cohortController.getCohorts(user, query)

      expect(getCohortsUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new GetCohortsParams({
          entryYear: query.entryYear,
          status: query.status,
          search: query.search,
        }),
      )
    })

    it('should return paginated CohortOut when GetCohortsUseCase succeeds', async () => {
      const result = await cohortController.getCohorts(user)

      expect(result).toStrictEqual(
        AppResult.success(
          paginatedResult.mapData((it) => CohortOut.fromCohort(it)),
        ),
      )
    })

    it('should return failed when GetCohortsUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(getCohortsUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await cohortController.getCohorts(user)

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('getCohortById', () => {
    it('calls GetCohortByIdUseCase once', async () => {
      await cohortController.getCohortById(user, 'cohort-id')

      expect(getCohortByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        'cohort-id',
      )
    })

    it('should return CohortOut when GetCohortByIdUseCase succeeds', async () => {
      const result = await cohortController.getCohortById(user, 'cohort-id')

      expect(result).toStrictEqual(AppResult.success(cohortOut))
    })

    it('should return failed when GetCohortByIdUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(getCohortByIdUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await cohortController.getCohortById(user, 'cohort-id')

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('updateCohort', () => {
    const updateCohortRequest = new UpdateCohortDTO({
      name: 'Angkatan 2020',
      entryYear: 2020,
      status: CohortStatus.graduated,
    })
    const params = new UpdateCohortParams({
      id: 'cohort-id',
      name: updateCohortRequest.name,
      entryYear: updateCohortRequest.entryYear,
      status: updateCohortRequest.status,
    })

    it('calls UpdateCohortUseCase once', async () => {
      await cohortController.updateCohort(
        user,
        'cohort-id',
        updateCohortRequest,
      )

      expect(updateCohortUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        params,
      )
    })

    it('should return CohortOut when UpdateCohortUseCase succeeds', async () => {
      const result = await cohortController.updateCohort(
        user,
        'cohort-id',
        updateCohortRequest,
      )

      expect(result).toStrictEqual(AppResult.success(cohortOut))
    })

    it('should return failed when UpdateCohortUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(updateCohortUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await cohortController.updateCohort(
        user,
        'cohort-id',
        updateCohortRequest,
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('deleteCohort', () => {
    it('calls DeleteCohortUseCase once', async () => {
      await cohortController.deleteCohort(user, 'cohort-id')

      expect(deleteCohortUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        'cohort-id',
      )
    })

    it('should return undefined when DeleteCohortUseCase succeeds', async () => {
      const result = await cohortController.deleteCohort(user, 'cohort-id')

      expect(result).toBeUndefined()
    })

    it('should return failed when DeleteCohortUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(deleteCohortUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await cohortController.deleteCohort(user, 'cohort-id')

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })
})
