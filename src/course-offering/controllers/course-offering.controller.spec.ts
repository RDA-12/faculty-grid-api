import { Test } from '@nestjs/testing'
import { ConfigService } from '@nestjs/config'
import { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role, UserRole } from '../../authz/entities/role.entity.js'
import {
  CourseOffering,
  CourseOfferingCourse,
} from '../entities/course-offering.entity.js'
import { CourseOfferingController } from './course-offering.controller.js'
import {
  CourseOfferingOut,
  CourseOfferingsQuery,
  CreateCourseOfferingDTO,
  UpdateCourseOfferingDTO,
} from './course-offering.dto.js'
import {
  CreateCourseOfferingParams,
  CreateCourseOfferingUseCase,
} from '../use-cases/create-course-offering.use-case.js'
import {
  GetCourseOfferingsParams,
  GetCourseOfferingsUseCase,
} from '../use-cases/get-course-offerings.use-case.js'
import { GetCourseOfferingByIdUseCase } from '../use-cases/get-course-offering-by-id.use-case.js'
import {
  UpdateCourseOfferingParams,
  UpdateCourseOfferingUseCase,
} from '../use-cases/update-course-offering.use-case.js'
import {
  DeleteCourseOfferingParams,
  DeleteCourseOfferingUseCase,
} from '../use-cases/delete-course-offering.use-case.js'
import { AppResult } from '../../common/app-result.js'
import { AppException } from '../../common/app-exception.js'
import { PaginatedResult, PaginationResult } from '../../common/pagination.js'

describe('CourseOfferingController', () => {
  const user = new AuthzUser({
    id: 'user-id',
    name: 'Admin',
    email: 'admin@example.com',
    roles: [new UserRole({ role: Role.admin })],
  })
  const courseOffering = new CourseOffering({
    id: 'offering-id',
    termId: 'term-id',
    course: new CourseOfferingCourse({
      id: 'course-id',
      name: 'Algorithms',
    }),
    name: 'A1',
  })
  const paginatedResult = new PaginatedResult({
    data: [courseOffering],
    pagination: new PaginationResult({
      total: 10,
      page: 1,
      pageSize: 10,
    }),
  })
  const courseOfferingOut = CourseOfferingOut.fromCourseOffering(courseOffering)

  let createCourseOfferingUseCase: { execute: ReturnType<typeof vi.fn> }
  let getCourseOfferingsUseCase: { execute: ReturnType<typeof vi.fn> }
  let getCourseOfferingByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let updateCourseOfferingUseCase: { execute: ReturnType<typeof vi.fn> }
  let deleteCourseOfferingUseCase: { execute: ReturnType<typeof vi.fn> }
  let courseOfferingController: CourseOfferingController

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [CourseOfferingController],
      providers: [
        {
          provide: CreateCourseOfferingUseCase,
          useValue: {
            execute: vi
              .fn()
              .mockResolvedValue(AppResult.success(courseOffering)),
          },
        },
        {
          provide: GetCourseOfferingsUseCase,
          useValue: {
            execute: vi
              .fn()
              .mockResolvedValue(AppResult.success(paginatedResult)),
          },
        },
        {
          provide: GetCourseOfferingByIdUseCase,
          useValue: {
            execute: vi
              .fn()
              .mockResolvedValue(AppResult.success(courseOffering)),
          },
        },
        {
          provide: UpdateCourseOfferingUseCase,
          useValue: {
            execute: vi
              .fn()
              .mockResolvedValue(AppResult.success(courseOffering)),
          },
        },
        {
          provide: DeleteCourseOfferingUseCase,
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

    createCourseOfferingUseCase = moduleRef.get(CreateCourseOfferingUseCase)
    getCourseOfferingsUseCase = moduleRef.get(GetCourseOfferingsUseCase)
    getCourseOfferingByIdUseCase = moduleRef.get(GetCourseOfferingByIdUseCase)
    updateCourseOfferingUseCase = moduleRef.get(UpdateCourseOfferingUseCase)
    deleteCourseOfferingUseCase = moduleRef.get(DeleteCourseOfferingUseCase)

    courseOfferingController = moduleRef.get(CourseOfferingController)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('createCourseOffering', () => {
    const createRequest = new CreateCourseOfferingDTO({
      termId: 'term-id',
      courseId: 'course-id',
      name: 'A1',
    })
    const params = new CreateCourseOfferingParams({
      termId: createRequest.termId,
      courseId: createRequest.courseId,
      name: createRequest.name,
      createdBy: user.id,
      actor: user,
    })

    it('calls CreateCourseOfferingUseCase once', async () => {
      await courseOfferingController.createCourseOffering(user, createRequest)

      expect(
        createCourseOfferingUseCase.execute,
      ).toHaveBeenCalledExactlyOnceWith(params)
    })

    it('should return CourseOfferingOut when CreateCourseOfferingUseCase succeeds', async () => {
      const result = await courseOfferingController.createCourseOffering(
        user,
        createRequest,
      )

      expect(result).toStrictEqual(AppResult.success(courseOfferingOut))
    })

    it('should return failed when CreateCourseOfferingUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(createCourseOfferingUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await courseOfferingController.createCourseOffering(
        user,
        createRequest,
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('getCourseOfferings', () => {
    it('calls GetCourseOfferingsUseCase once with defaults', async () => {
      await courseOfferingController.getCourseOfferings(user)

      expect(getCourseOfferingsUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new GetCourseOfferingsParams({}),
      )
    })

    it('calls GetCourseOfferingsUseCase once with pagination and filters', async () => {
      const query = new CourseOfferingsQuery({
        page: 2,
        pageSize: 5,
        termId: 'term-id',
        courseId: 'course-id',
        search: 'A1',
      })

      await courseOfferingController.getCourseOfferings(user, query)

      expect(getCourseOfferingsUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new GetCourseOfferingsParams({
          page: 2,
          pageSize: 5,
          termId: 'term-id',
          courseId: 'course-id',
          search: 'A1',
        }),
      )
    })

    it('should return paginated CourseOfferingOut when GetCourseOfferingsUseCase succeeds', async () => {
      const result = await courseOfferingController.getCourseOfferings(user)

      expect(result).toStrictEqual(
        AppResult.success(
          paginatedResult.mapData((it) =>
            CourseOfferingOut.fromCourseOffering(it),
          ),
        ),
      )
    })

    it('should return failed when GetCourseOfferingsUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(getCourseOfferingsUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await courseOfferingController.getCourseOfferings(user)

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('getCourseOfferingById', () => {
    it('calls GetCourseOfferingByIdUseCase once', async () => {
      await courseOfferingController.getCourseOfferingById(user, 'offering-id')

      expect(
        getCourseOfferingByIdUseCase.execute,
      ).toHaveBeenCalledExactlyOnceWith('offering-id')
    })

    it('should return CourseOfferingOut when GetCourseOfferingByIdUseCase succeeds', async () => {
      const result = await courseOfferingController.getCourseOfferingById(
        user,
        'offering-id',
      )

      expect(result).toStrictEqual(AppResult.success(courseOfferingOut))
    })

    it('should return failed when GetCourseOfferingByIdUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(getCourseOfferingByIdUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await courseOfferingController.getCourseOfferingById(
        user,
        'offering-id',
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('updateCourseOffering', () => {
    const updateRequest = new UpdateCourseOfferingDTO({
      termId: 'term-id',
      courseId: 'course-id',
      name: 'A2',
    })
    const params = new UpdateCourseOfferingParams({
      id: 'offering-id',
      termId: updateRequest.termId,
      courseId: updateRequest.courseId,
      name: updateRequest.name,
      actor: user,
    })

    it('calls UpdateCourseOfferingUseCase once', async () => {
      await courseOfferingController.updateCourseOffering(
        user,
        'offering-id',
        updateRequest,
      )

      expect(
        updateCourseOfferingUseCase.execute,
      ).toHaveBeenCalledExactlyOnceWith(params)
    })

    it('should return CourseOfferingOut when UpdateCourseOfferingUseCase succeeds', async () => {
      const result = await courseOfferingController.updateCourseOffering(
        user,
        'offering-id',
        updateRequest,
      )

      expect(result).toStrictEqual(AppResult.success(courseOfferingOut))
    })

    it('should return failed when UpdateCourseOfferingUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(updateCourseOfferingUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await courseOfferingController.updateCourseOffering(
        user,
        'offering-id',
        updateRequest,
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('deleteCourseOffering', () => {
    it('calls DeleteCourseOfferingUseCase once', async () => {
      await courseOfferingController.deleteCourseOffering(user, 'offering-id')

      expect(
        deleteCourseOfferingUseCase.execute,
      ).toHaveBeenCalledExactlyOnceWith(
        new DeleteCourseOfferingParams({ id: 'offering-id', actor: user }),
      )
    })

    it('should return undefined when DeleteCourseOfferingUseCase succeeds', async () => {
      const result = await courseOfferingController.deleteCourseOffering(
        user,
        'offering-id',
      )

      expect(result).toBeUndefined()
    })

    it('should return failed when DeleteCourseOfferingUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(deleteCourseOfferingUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await courseOfferingController.deleteCourseOffering(
        user,
        'offering-id',
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })
})
