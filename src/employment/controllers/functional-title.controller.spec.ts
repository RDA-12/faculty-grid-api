import { Test } from '@nestjs/testing'
import { ConfigService } from '@nestjs/config'
import { User } from '../../user/entities/user.entity.js'
import { FunctionalTitle } from '../entities/functional-title.entity.js'
import { FunctionalTitleController } from './functional-title.controller.js'
import {
  CreateFunctionalTitleDTO,
  FunctionalTitleOut,
  FunctionalTitlesQuery,
  UpdateFunctionalTitleDTO,
} from './functional-title.dto.js'
import {
  CreateFunctionalTitleParams,
  CreateFunctionalTitleUseCase,
} from '../use-cases/create-functional-title.use-case.js'
import {
  GetFunctionalTitlesParams,
  GetFunctionalTitlesUseCase,
} from '../use-cases/get-functional-titles.use-case.js'
import { GetFunctionalTitleByIdUseCase } from '../use-cases/get-functional-title-by-id.use-case.js'
import {
  UpdateFunctionalTitleParams,
  UpdateFunctionalTitleUseCase,
} from '../use-cases/update-functional-title.use-case.js'
import { DeleteFunctionalTitleUseCase } from '../use-cases/delete-functional-title.use-case.js'
import { AppResult } from '../../common/app-result.js'
import { AppException } from '../../common/app-exception.js'
import {
  PaginatedResult,
  Pagination,
  PaginationResult,
} from '../../common/pagination.js'

describe('FunctionalTitleController', () => {
  const user = new User({
    id: 'id',
    name: 'name',
    email: 'email',
  })
  const functionalTitle = new FunctionalTitle({
    id: 'functional-title-id',
    name: 'Lektor',
  })
  const paginatedResult = new PaginatedResult({
    data: [functionalTitle],
    pagination: new PaginationResult({
      total: 10,
      page: 1,
      pageSize: 10,
    }),
  })
  const functionalTitleOut =
    FunctionalTitleOut.fromFunctionalTitle(functionalTitle)
  let createFunctionalTitleUseCase: { execute: ReturnType<typeof vi.fn> }
  let getFunctionalTitlesUseCase: { execute: ReturnType<typeof vi.fn> }
  let getFunctionalTitleByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let updateFunctionalTitleUseCase: { execute: ReturnType<typeof vi.fn> }
  let deleteFunctionalTitleUseCase: { execute: ReturnType<typeof vi.fn> }
  let functionalTitleController: FunctionalTitleController

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [FunctionalTitleController],
      providers: [
        {
          provide: CreateFunctionalTitleUseCase,
          useValue: {
            execute: vi
              .fn()
              .mockResolvedValue(AppResult.success(functionalTitle)),
          },
        },
        {
          provide: GetFunctionalTitlesUseCase,
          useValue: {
            execute: vi
              .fn()
              .mockResolvedValue(AppResult.success(paginatedResult)),
          },
        },
        {
          provide: GetFunctionalTitleByIdUseCase,
          useValue: {
            execute: vi
              .fn()
              .mockResolvedValue(AppResult.success(functionalTitle)),
          },
        },
        {
          provide: UpdateFunctionalTitleUseCase,
          useValue: {
            execute: vi
              .fn()
              .mockResolvedValue(AppResult.success(functionalTitle)),
          },
        },
        {
          provide: DeleteFunctionalTitleUseCase,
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

    createFunctionalTitleUseCase = moduleRef.get(CreateFunctionalTitleUseCase)
    getFunctionalTitlesUseCase = moduleRef.get(GetFunctionalTitlesUseCase)
    getFunctionalTitleByIdUseCase = moduleRef.get(GetFunctionalTitleByIdUseCase)
    updateFunctionalTitleUseCase = moduleRef.get(UpdateFunctionalTitleUseCase)
    deleteFunctionalTitleUseCase = moduleRef.get(DeleteFunctionalTitleUseCase)

    functionalTitleController = moduleRef.get(FunctionalTitleController)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('createFunctionalTitle', () => {
    const createFunctionalTitleRequest = new CreateFunctionalTitleDTO({
      name: 'Lektor',
    })
    const params = new CreateFunctionalTitleParams({
      name: createFunctionalTitleRequest.name,
      createdBy: user.id,
    })

    it('calls CreateFunctionalTitleUseCase once', async () => {
      await functionalTitleController.createFunctionalTitle(
        user,
        createFunctionalTitleRequest,
      )

      expect(
        createFunctionalTitleUseCase.execute,
      ).toHaveBeenCalledExactlyOnceWith(params)
    })

    it('should return FunctionalTitleOut when CreateFunctionalTitleUseCase succeeds', async () => {
      const result = await functionalTitleController.createFunctionalTitle(
        user,
        createFunctionalTitleRequest,
      )

      expect(result).toStrictEqual(AppResult.success(functionalTitleOut))
    })

    it('should return failed when CreateFunctionalTitleUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(createFunctionalTitleUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await functionalTitleController.createFunctionalTitle(
        user,
        createFunctionalTitleRequest,
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('getFunctionalTitles', () => {
    it('calls GetFunctionalTitlesUseCase once with defaults', async () => {
      await functionalTitleController.getFunctionalTitles(user)

      expect(
        getFunctionalTitlesUseCase.execute,
      ).toHaveBeenCalledExactlyOnceWith(new Pagination({}))
    })

    it('calls GetFunctionalTitlesUseCase once with pagination', async () => {
      const pagination = new Pagination({ page: 2 })

      await functionalTitleController.getFunctionalTitles(user, pagination)

      expect(
        getFunctionalTitlesUseCase.execute,
      ).toHaveBeenCalledExactlyOnceWith(pagination)
    })

    it('calls GetFunctionalTitlesUseCase once with search filter', async () => {
      const query = new FunctionalTitlesQuery({ search: 'Lektor' })

      await functionalTitleController.getFunctionalTitles(user, query)

      expect(
        getFunctionalTitlesUseCase.execute,
      ).toHaveBeenCalledExactlyOnceWith(
        new GetFunctionalTitlesParams({ search: query.search }),
      )
    })

    it('should return paginated FunctionalTitleOut when GetFunctionalTitlesUseCase succeeds', async () => {
      const result = await functionalTitleController.getFunctionalTitles(user)

      expect(result).toStrictEqual(
        AppResult.success(
          paginatedResult.mapData((it) =>
            FunctionalTitleOut.fromFunctionalTitle(it),
          ),
        ),
      )
    })

    it('should return failed when GetFunctionalTitlesUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(getFunctionalTitlesUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await functionalTitleController.getFunctionalTitles(user)

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('getFunctionalTitleById', () => {
    it('calls GetFunctionalTitleByIdUseCase once', async () => {
      await functionalTitleController.getFunctionalTitleById(
        user,
        'functional-title-id',
      )

      expect(
        getFunctionalTitleByIdUseCase.execute,
      ).toHaveBeenCalledExactlyOnceWith('functional-title-id')
    })

    it('should return FunctionalTitleOut when GetFunctionalTitleByIdUseCase succeeds', async () => {
      const result = await functionalTitleController.getFunctionalTitleById(
        user,
        'functional-title-id',
      )

      expect(result).toStrictEqual(AppResult.success(functionalTitleOut))
    })

    it('should return failed when GetFunctionalTitleByIdUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(getFunctionalTitleByIdUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await functionalTitleController.getFunctionalTitleById(
        user,
        'functional-title-id',
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('updateFunctionalTitle', () => {
    const updateFunctionalTitleRequest = new UpdateFunctionalTitleDTO({
      name: 'Lektor Kepala',
    })
    const params = new UpdateFunctionalTitleParams({
      id: 'functional-title-id',
      name: updateFunctionalTitleRequest.name,
    })

    it('calls UpdateFunctionalTitleUseCase once', async () => {
      await functionalTitleController.updateFunctionalTitle(
        user,
        'functional-title-id',
        updateFunctionalTitleRequest,
      )

      expect(
        updateFunctionalTitleUseCase.execute,
      ).toHaveBeenCalledExactlyOnceWith(params)
    })

    it('should return FunctionalTitleOut when UpdateFunctionalTitleUseCase succeeds', async () => {
      const result = await functionalTitleController.updateFunctionalTitle(
        user,
        'functional-title-id',
        updateFunctionalTitleRequest,
      )

      expect(result).toStrictEqual(AppResult.success(functionalTitleOut))
    })

    it('should return failed when UpdateFunctionalTitleUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(updateFunctionalTitleUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await functionalTitleController.updateFunctionalTitle(
        user,
        'functional-title-id',
        updateFunctionalTitleRequest,
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('deleteFunctionalTitle', () => {
    it('calls DeleteFunctionalTitleUseCase once', async () => {
      await functionalTitleController.deleteFunctionalTitle(user, 'id')

      expect(
        deleteFunctionalTitleUseCase.execute,
      ).toHaveBeenCalledExactlyOnceWith('id')
    })

    it('should return undefined when DeleteFunctionalTitleUseCase succeeds', async () => {
      const result = await functionalTitleController.deleteFunctionalTitle(
        user,
        'id',
      )

      expect(result).toBeUndefined()
    })

    it('should return failed when DeleteFunctionalTitleUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(deleteFunctionalTitleUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await functionalTitleController.deleteFunctionalTitle(
        user,
        'id',
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })
})
