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
} from '../../course/entities/course.entity.js'
import { GetCourseByIdUseCase } from '../../course/use-cases/get-course-by-id.use-case.js'
import {
  CourseOffering,
  CourseOfferingCourse,
} from '../entities/course-offering.entity.js'
import { CourseOfferingRepository } from '../repositories/course-offering.repository.js'
import {
  DeleteCourseOfferingParams,
  DeleteCourseOfferingUseCase,
} from './delete-course-offering.use-case.js'

describe('DeleteCourseOfferingUseCase', () => {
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
  const course = new Course({
    id: 'course-id',
    code: 'CS101',
    name: 'Algorithms',
    credits: 3,
    semester: 1,
    courseType: CourseType.mandatory,
    deliveryType: CourseDeliveryType.theory,
    programId: 'program-id',
  })
  const offering = new CourseOffering({
    id: 'offering-id',
    termId: 'term-id',
    course: new CourseOfferingCourse({
      id: course.id,
      name: course.name,
    }),
    name: 'A1',
  })

  let courseOfferingRepository: {
    getById: ReturnType<typeof vi.fn>
    deleteById: ReturnType<typeof vi.fn>
  }
  let getCourseByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let checkScopeAccessUseCase: { execute: ReturnType<typeof vi.fn> }
  let deleteCourseOfferingUseCase: DeleteCourseOfferingUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: CourseOfferingRepository,
          useValue: {
            getById: vi.fn().mockResolvedValue(AppResult.success(offering)),
            deleteById: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        {
          provide: GetCourseByIdUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(course)),
          },
        },
        {
          provide: CheckScopeAccessUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        DeleteCourseOfferingUseCase,
      ],
    }).compile()

    courseOfferingRepository = moduleRef.get(CourseOfferingRepository)
    getCourseByIdUseCase = moduleRef.get(GetCourseByIdUseCase)
    checkScopeAccessUseCase = moduleRef.get(CheckScopeAccessUseCase)
    deleteCourseOfferingUseCase = moduleRef.get(DeleteCourseOfferingUseCase)
  })

  it('should call CourseOfferingRepository.deleteById once without checking scope for global admin', async () => {
    const result = await deleteCourseOfferingUseCase.execute(
      new DeleteCourseOfferingParams({ id: 'offering-id', actor: adminActor }),
    )

    expect(courseOfferingRepository.getById).not.toHaveBeenCalled()
    expect(getCourseByIdUseCase.execute).not.toHaveBeenCalled()
    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(courseOfferingRepository.deleteById).toHaveBeenCalledExactlyOnceWith(
      'offering-id',
    )
    expect(result).toStrictEqual(AppResult.success(null))
  })

  it('should return failed with exception when CourseOfferingRepository.deleteById fails', async () => {
    const e = AppException.test()
    vi.spyOn(courseOfferingRepository, 'deleteById').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await deleteCourseOfferingUseCase.execute(
      new DeleteCourseOfferingParams({ id: 'offering-id', actor: adminActor }),
    )

    expect(result).toStrictEqual(AppResult.failed(e))
  })

  describe('scoped actor', () => {
    it('should delete course offering when in scope', async () => {
      const result = await deleteCourseOfferingUseCase.execute(
        new DeleteCourseOfferingParams({
          id: 'offering-id',
          actor: programAdminActor,
        }),
      )

      expect(courseOfferingRepository.getById).toHaveBeenCalledExactlyOnceWith(
        'offering-id',
      )
      expect(getCourseByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        course.id,
      )
      expect(checkScopeAccessUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new CheckScopeAccessParams({
          actor: programAdminActor,
          programId: course.programId,
        }),
      )
      expect(
        courseOfferingRepository.deleteById,
      ).toHaveBeenCalledExactlyOnceWith('offering-id')
      expect(result).toStrictEqual(AppResult.success(null))
    })

    it('should return success idempotently when offering is not found', async () => {
      courseOfferingRepository.getById.mockResolvedValueOnce(
        AppResult.failed(
          new NotFoundException('Kelas mata kuliah tidak ditemukan.'),
        ),
      )

      const result = await deleteCourseOfferingUseCase.execute(
        new DeleteCourseOfferingParams({
          id: 'missing-id',
          actor: programAdminActor,
        }),
      )

      expect(result).toStrictEqual(AppResult.success(null))
      expect(getCourseByIdUseCase.execute).not.toHaveBeenCalled()
      expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
      expect(courseOfferingRepository.deleteById).not.toHaveBeenCalled()
    })

    it('should propagate errors from getById or getCourseById and return ForbiddenException when out of scope', async () => {
      const e = AppException.test()
      courseOfferingRepository.getById.mockResolvedValueOnce(
        AppResult.failed(e),
      )
      expect(
        await deleteCourseOfferingUseCase.execute(
          new DeleteCourseOfferingParams({
            id: 'offering-id',
            actor: programAdminActor,
          }),
        ),
      ).toStrictEqual(AppResult.failed(e))

      getCourseByIdUseCase.execute.mockResolvedValueOnce(AppResult.failed(e))
      expect(
        await deleteCourseOfferingUseCase.execute(
          new DeleteCourseOfferingParams({
            id: 'offering-id',
            actor: programAdminActor,
          }),
        ),
      ).toStrictEqual(AppResult.failed(e))

      const forbidden = new ForbiddenException()
      checkScopeAccessUseCase.execute.mockResolvedValueOnce(
        AppResult.failed(forbidden),
      )
      expect(
        await deleteCourseOfferingUseCase.execute(
          new DeleteCourseOfferingParams({
            id: 'offering-id',
            actor: programAdminActor,
          }),
        ),
      ).toStrictEqual(AppResult.failed(forbidden))

      expect(courseOfferingRepository.deleteById).not.toHaveBeenCalled()
    })
  })
})
