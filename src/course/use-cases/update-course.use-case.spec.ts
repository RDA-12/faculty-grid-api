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
  UpdateCourseParams,
  UpdateCourseUseCase,
} from './update-course.use-case.js'

describe('UpdateCourseUseCase', () => {
  const adminActor = new AuthzUser({
    id: 'admin-1',
    name: 'Admin',
    email: 'admin@university.ac.id',
    roles: [new UserRole({ role: Role.admin })],
  })
  const facultyAdminActor = new AuthzUser({
    id: 'fac-admin-1',
    name: 'Faculty Admin',
    email: 'fac@university.ac.id',
    roles: [new UserRole({ role: Role.adminFaculty, facultyId: 'fac-1' })],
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
  const baseArgs = {
    id: 'course-id',
    code: 'CS102',
    name: 'Algorithms',
    credits: 4,
    semester: 2,
    courseType: CourseType.elective,
    deliveryType: CourseDeliveryType.labwork,
    programId: 'program-id',
  }
  const params = new UpdateCourseParams({
    ...baseArgs,
    actor: adminActor,
  })
  const updatedCourse = new Course({
    id: params.id,
    code: params.code,
    name: params.name,
    credits: params.credits,
    semester: params.semester,
    courseType: params.courseType,
    deliveryType: params.deliveryType,
    programId: params.programId,
  })
  let courseRepository: {
    getById: ReturnType<typeof vi.fn>
    update: ReturnType<typeof vi.fn>
  }
  let checkScopeAccessUseCase: {
    execute: ReturnType<typeof vi.fn>
  }
  let updateCourseUseCase: UpdateCourseUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: CourseRepository,
          useValue: {
            getById: vi
              .fn()
              .mockResolvedValue(AppResult.success(existingCourse)),
            update: vi.fn().mockResolvedValue(AppResult.success(updatedCourse)),
          },
        },
        {
          provide: CheckScopeAccessUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        UpdateCourseUseCase,
      ],
    }).compile()

    courseRepository = moduleRef.get(CourseRepository)
    checkScopeAccessUseCase = moduleRef.get(CheckScopeAccessUseCase)
    updateCourseUseCase = moduleRef.get(UpdateCourseUseCase)
  })

  it('should call CourseRepository.update once without getById or scope check for global admin', async () => {
    const result = await updateCourseUseCase.execute(params)

    expect(courseRepository.getById).not.toHaveBeenCalled()
    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(courseRepository.update).toHaveBeenCalledExactlyOnceWith(params)
    expect(result).toStrictEqual(AppResult.success(updatedCourse))
  })

  it('should return failed with exception when CourseRepository.update fails', async () => {
    const e = AppException.test()
    vi.spyOn(courseRepository, 'update').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await updateCourseUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
  })

  describe('scoped actor', () => {
    it('should check existing programId once when programId is unchanged and update course', async () => {
      const scopedParams = new UpdateCourseParams({
        ...baseArgs,
        actor: facultyAdminActor,
      })

      const result = await updateCourseUseCase.execute(scopedParams)

      expect(courseRepository.getById).toHaveBeenCalledExactlyOnceWith(
        params.id,
      )
      expect(checkScopeAccessUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new CheckScopeAccessParams({
          actor: facultyAdminActor,
          programId: existingCourse.programId,
        }),
      )
      expect(courseRepository.update).toHaveBeenCalledExactlyOnceWith(
        scopedParams,
      )
      expect(result).toStrictEqual(AppResult.success(updatedCourse))
    })

    it('should check both existing and target programId when moving programs', async () => {
      const moveParams = new UpdateCourseParams({
        ...baseArgs,
        programId: 'other-program-id',
        actor: facultyAdminActor,
      })

      await updateCourseUseCase.execute(moveParams)

      expect(checkScopeAccessUseCase.execute).toHaveBeenCalledTimes(2)
      expect(checkScopeAccessUseCase.execute).toHaveBeenNthCalledWith(
        1,
        new CheckScopeAccessParams({
          actor: facultyAdminActor,
          programId: existingCourse.programId,
        }),
      )
      expect(checkScopeAccessUseCase.execute).toHaveBeenNthCalledWith(
        2,
        new CheckScopeAccessParams({
          actor: facultyAdminActor,
          programId: 'other-program-id',
        }),
      )
      expect(courseRepository.update).toHaveBeenCalledExactlyOnceWith(
        moveParams,
      )
    })

    it('should return NotFoundException when course does not exist', async () => {
      const notFound = new NotFoundException('Mata kuliah tidak ditemukan.')
      courseRepository.getById.mockResolvedValueOnce(AppResult.failed(notFound))

      const result = await updateCourseUseCase.execute(
        new UpdateCourseParams({ ...baseArgs, actor: facultyAdminActor }),
      )

      expect(result).toStrictEqual(AppResult.failed(notFound))
      expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
      expect(courseRepository.update).not.toHaveBeenCalled()
    })

    it('should return ForbiddenException when existing programId is out of scope', async () => {
      const forbidden = new ForbiddenException()
      checkScopeAccessUseCase.execute.mockResolvedValueOnce(
        AppResult.failed(forbidden),
      )

      const result = await updateCourseUseCase.execute(
        new UpdateCourseParams({ ...baseArgs, actor: facultyAdminActor }),
      )

      expect(result).toStrictEqual(AppResult.failed(forbidden))
      expect(courseRepository.update).not.toHaveBeenCalled()
    })

    it('should return ForbiddenException when target programId is out of scope', async () => {
      const forbidden = new ForbiddenException()
      checkScopeAccessUseCase.execute
        .mockResolvedValueOnce(AppResult.success(null))
        .mockResolvedValueOnce(AppResult.failed(forbidden))

      const result = await updateCourseUseCase.execute(
        new UpdateCourseParams({
          ...baseArgs,
          programId: 'other-fac-program',
          actor: facultyAdminActor,
        }),
      )

      expect(result).toStrictEqual(AppResult.failed(forbidden))
      expect(courseRepository.update).not.toHaveBeenCalled()
    })
  })
})
