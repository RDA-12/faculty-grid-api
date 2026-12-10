import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import {
  AppException,
  ForbiddenException,
  NotFoundException,
} from '../../common/app-exception.js'
import { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role, UserRole } from '../../authz/entities/role.entity.js'
import {
  CheckScopeAccessParams,
  CheckScopeAccessUseCase,
} from '../../authz/use-cases/check-scope-access.use-case.js'
import {
  Course,
  CourseDeliveryType,
  CourseType,
} from '../entities/course.entity.js'
import { CourseRepository } from '../repositories/course.repository.js'
import {
  DeleteCourseParams,
  DeleteCourseUseCase,
} from './delete-course.use-case.js'

describe('DeleteCourseUseCase', () => {
  const adminActor = new AuthzUser({
    id: 'admin-1',
    name: 'Admin',
    email: 'admin@university.ac.id',
    roles: [new UserRole({ role: Role.admin })],
  })
  const programAdminActor = new AuthzUser({
    id: 'prog-admin-1',
    name: 'Program Admin',
    email: 'prog@university.ac.id',
    roles: [new UserRole({ role: Role.adminProgram, programId: 'program-id' })],
  })
  const existingCourse = new Course({
    id: 'course-id',
    code: 'CS101',
    name: 'Data Structures',
    credits: 3,
    semester: 1,
    courseType: CourseType.mandatory,
    deliveryType: CourseDeliveryType.theory,
    programId: 'program-id',
  })

  let courseRepository: {
    getById: ReturnType<typeof vi.fn>
    deleteById: ReturnType<typeof vi.fn>
  }
  let checkScopeAccessUseCase: {
    execute: ReturnType<typeof vi.fn>
  }
  let deleteCourseUseCase: DeleteCourseUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: CourseRepository,
          useValue: {
            getById: vi
              .fn()
              .mockResolvedValue(AppResult.success(existingCourse)),
            deleteById: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        {
          provide: CheckScopeAccessUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        DeleteCourseUseCase,
      ],
    }).compile()

    courseRepository = moduleRef.get(CourseRepository)
    checkScopeAccessUseCase = moduleRef.get(CheckScopeAccessUseCase)
    deleteCourseUseCase = moduleRef.get(DeleteCourseUseCase)
  })

  it('should call CourseRepository.deleteById once without checking scope for global admin', async () => {
    const result = await deleteCourseUseCase.execute(
      new DeleteCourseParams({ id: 'course-id', actor: adminActor }),
    )

    expect(courseRepository.getById).not.toHaveBeenCalled()
    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(courseRepository.deleteById).toHaveBeenCalledExactlyOnceWith(
      'course-id',
    )
    expect(result).toStrictEqual(AppResult.success(null))
  })

  it('should return failed with exception when CourseRepository.deleteById fails', async () => {
    const e = AppException.test()
    vi.spyOn(courseRepository, 'deleteById').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await deleteCourseUseCase.execute(
      new DeleteCourseParams({ id: 'course-id', actor: adminActor }),
    )

    expect(result).toStrictEqual(AppResult.failed(e))
  })

  describe('scoped actor', () => {
    it('should delete course when in scope', async () => {
      const result = await deleteCourseUseCase.execute(
        new DeleteCourseParams({ id: 'course-id', actor: programAdminActor }),
      )

      expect(courseRepository.getById).toHaveBeenCalledExactlyOnceWith(
        'course-id',
      )
      expect(checkScopeAccessUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new CheckScopeAccessParams({
          actor: programAdminActor,
          programId: existingCourse.programId,
        }),
      )
      expect(courseRepository.deleteById).toHaveBeenCalledExactlyOnceWith(
        'course-id',
      )
      expect(result).toStrictEqual(AppResult.success(null))
    })

    it('should return success idempotently when course is not found', async () => {
      courseRepository.getById.mockResolvedValueOnce(
        AppResult.failed(new NotFoundException('Mata kuliah tidak ditemukan.')),
      )

      const result = await deleteCourseUseCase.execute(
        new DeleteCourseParams({ id: 'missing-id', actor: programAdminActor }),
      )

      expect(result).toStrictEqual(AppResult.success(null))
      expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
      expect(courseRepository.deleteById).not.toHaveBeenCalled()
    })

    it('should propagate non-404 error from CourseRepository.getById', async () => {
      const e = AppException.test()
      courseRepository.getById.mockResolvedValueOnce(AppResult.failed(e))

      const result = await deleteCourseUseCase.execute(
        new DeleteCourseParams({ id: 'course-id', actor: programAdminActor }),
      )

      expect(result).toStrictEqual(AppResult.failed(e))
      expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
      expect(courseRepository.deleteById).not.toHaveBeenCalled()
    })

    it('should return ForbiddenException without deleting when course is out of scope', async () => {
      const forbidden = new ForbiddenException()
      checkScopeAccessUseCase.execute.mockResolvedValueOnce(
        AppResult.failed(forbidden),
      )

      const result = await deleteCourseUseCase.execute(
        new DeleteCourseParams({ id: 'course-id', actor: programAdminActor }),
      )

      expect(result).toStrictEqual(AppResult.failed(forbidden))
      expect(courseRepository.deleteById).not.toHaveBeenCalled()
    })
  })
})
