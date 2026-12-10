import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import {
  AppException,
  ConflictException,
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
  Term,
  TermStatus,
} from '../../academic-calendar/entities/term.entity.js'
import {
  Course,
  CourseDeliveryType,
  CourseType,
} from '../../course/entities/course.entity.js'
import { GetTermByIdUseCase } from '../../academic-calendar/use-cases/get-term-by-id.use-case.js'
import { GetCourseByIdUseCase } from '../../course/use-cases/get-course-by-id.use-case.js'
import {
  CourseOffering,
  CourseOfferingCourse,
} from '../entities/course-offering.entity.js'
import { CourseOfferingRepository } from '../repositories/course-offering.repository.js'
import {
  UpdateCourseOfferingParams,
  UpdateCourseOfferingUseCase,
} from './update-course-offering.use-case.js'

describe('UpdateCourseOfferingUseCase', () => {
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
  const baseArgs = {
    id: 'offering-id',
    termId: 'term-id',
    courseId: 'course-id',
    name: 'A2',
  }
  const params = new UpdateCourseOfferingParams({
    ...baseArgs,
    actor: adminActor,
  })
  const activeTerm = new Term({
    id: params.termId,
    academicYearId: 'year-id',
    name: 'Odd Semester',
    startDate: '2026-08-15',
    endDate: '2026-12-20',
    status: TermStatus.active,
  })
  const plannedTerm = new Term({
    id: params.termId,
    academicYearId: 'year-id',
    name: 'Even Semester',
    startDate: '2027-01-15',
    endDate: '2027-05-20',
    status: TermStatus.planned,
  })
  const archivedTerm = new Term({
    id: params.termId,
    academicYearId: 'year-id',
    name: 'Old Semester',
    startDate: '2025-08-15',
    endDate: '2025-12-20',
    status: TermStatus.archived,
  })
  const course = new Course({
    id: params.courseId,
    code: 'CS101',
    name: 'Algorithms',
    credits: 3,
    semester: 1,
    courseType: CourseType.mandatory,
    deliveryType: CourseDeliveryType.theory,
    programId: 'program-id',
  })
  const otherProgramCourse = new Course({
    id: 'other-course-id',
    code: 'IS101',
    name: 'IS Intro',
    credits: 3,
    semester: 1,
    courseType: CourseType.mandatory,
    deliveryType: CourseDeliveryType.theory,
    programId: 'other-program-id',
  })
  const courseOffering = new CourseOffering({
    id: params.id,
    termId: params.termId,
    course: new CourseOfferingCourse({
      id: params.courseId,
      name: course.name,
    }),
    name: params.name,
  })

  let courseOfferingRepository: {
    getById: ReturnType<typeof vi.fn>
    update: ReturnType<typeof vi.fn>
  }
  let getTermByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let getCourseByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let checkScopeAccessUseCase: { execute: ReturnType<typeof vi.fn> }
  let updateCourseOfferingUseCase: UpdateCourseOfferingUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: CourseOfferingRepository,
          useValue: {
            getById: vi
              .fn()
              .mockResolvedValue(AppResult.success(courseOffering)),
            update: vi
              .fn()
              .mockResolvedValue(AppResult.success(courseOffering)),
          },
        },
        {
          provide: GetTermByIdUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(activeTerm)),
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
        UpdateCourseOfferingUseCase,
      ],
    }).compile()

    courseOfferingRepository = moduleRef.get(CourseOfferingRepository)
    getTermByIdUseCase = moduleRef.get(GetTermByIdUseCase)
    getCourseByIdUseCase = moduleRef.get(GetCourseByIdUseCase)
    checkScopeAccessUseCase = moduleRef.get(CheckScopeAccessUseCase)
    updateCourseOfferingUseCase = moduleRef.get(UpdateCourseOfferingUseCase)
  })

  it('should validate references and update without scope check when actor is global admin', async () => {
    const result = await updateCourseOfferingUseCase.execute(params)

    expect(getTermByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      params.termId,
    )
    expect(getCourseByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      params.courseId,
    )
    expect(courseOfferingRepository.getById).not.toHaveBeenCalled()
    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(courseOfferingRepository.update).toHaveBeenCalledExactlyOnceWith(
      params,
    )
    expect(result).toStrictEqual(AppResult.success(courseOffering))
  })

  it('should allow updating when term is planned', async () => {
    vi.spyOn(getTermByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.success(plannedTerm),
    )

    const result = await updateCourseOfferingUseCase.execute(params)

    expect(courseOfferingRepository.update).toHaveBeenCalledExactlyOnceWith(
      params,
    )
    expect(result).toStrictEqual(AppResult.success(courseOffering))
  })

  it('should fail with ConflictException when term is archived without calling repository', async () => {
    vi.spyOn(getTermByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.success(archivedTerm),
    )

    const result = await updateCourseOfferingUseCase.execute(params)

    expect(courseOfferingRepository.update).not.toHaveBeenCalled()
    expect(result).toStrictEqual(
      AppResult.failed(
        new ConflictException(
          'Tidak dapat menetapkan kelas mata kuliah ke semester yang sudah diarsipkan.',
        ),
      ),
    )
  })

  it('should propagate NotFoundException when term or course is missing', async () => {
    const notFound = new NotFoundException('missing')
    vi.spyOn(getTermByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(notFound),
    )
    expect(await updateCourseOfferingUseCase.execute(params)).toStrictEqual(
      AppResult.failed(notFound),
    )

    vi.spyOn(getCourseByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(notFound),
    )
    expect(await updateCourseOfferingUseCase.execute(params)).toStrictEqual(
      AppResult.failed(notFound),
    )

    expect(courseOfferingRepository.update).not.toHaveBeenCalled()
  })

  it('should return failed with exception when CourseOfferingRepository.update fails', async () => {
    const e = AppException.test()
    vi.spyOn(courseOfferingRepository, 'update').mockResolvedValueOnce(
      AppResult.failed(e),
    )

    const result = await updateCourseOfferingUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
  })

  describe('scoped actor', () => {
    it('should reuse target course programId and check scope once when courseId is unchanged', async () => {
      const scopedParams = new UpdateCourseOfferingParams({
        ...baseArgs,
        actor: facultyAdminActor,
      })

      const result = await updateCourseOfferingUseCase.execute(scopedParams)

      expect(getCourseByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        course.id,
      )
      expect(courseOfferingRepository.getById).toHaveBeenCalledExactlyOnceWith(
        scopedParams.id,
      )
      expect(checkScopeAccessUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new CheckScopeAccessParams({
          actor: facultyAdminActor,
          programId: course.programId,
        }),
      )
      expect(courseOfferingRepository.update).toHaveBeenCalledExactlyOnceWith(
        scopedParams,
      )
      expect(result).toStrictEqual(AppResult.success(courseOffering))
    })

    it('should check both existing and target programId when moving to another course', async () => {
      const moveParams = new UpdateCourseOfferingParams({
        ...baseArgs,
        courseId: otherProgramCourse.id,
        actor: facultyAdminActor,
      })
      getCourseByIdUseCase.execute
        .mockResolvedValueOnce(AppResult.success(otherProgramCourse))
        .mockResolvedValueOnce(AppResult.success(course))

      const result = await updateCourseOfferingUseCase.execute(moveParams)

      expect(getCourseByIdUseCase.execute).toHaveBeenNthCalledWith(
        1,
        otherProgramCourse.id,
      )
      expect(getCourseByIdUseCase.execute).toHaveBeenNthCalledWith(2, course.id)
      expect(checkScopeAccessUseCase.execute).toHaveBeenCalledTimes(2)
      expect(checkScopeAccessUseCase.execute).toHaveBeenNthCalledWith(
        1,
        new CheckScopeAccessParams({
          actor: facultyAdminActor,
          programId: course.programId,
        }),
      )
      expect(checkScopeAccessUseCase.execute).toHaveBeenNthCalledWith(
        2,
        new CheckScopeAccessParams({
          actor: facultyAdminActor,
          programId: otherProgramCourse.programId,
        }),
      )
      expect(courseOfferingRepository.update).toHaveBeenCalledExactlyOnceWith(
        moveParams,
      )
      expect(result).toStrictEqual(AppResult.success(courseOffering))
    })

    it('should return NotFoundException when existing offering is missing', async () => {
      const notFound = new NotFoundException(
        'Kelas mata kuliah tidak ditemukan.',
      )
      courseOfferingRepository.getById.mockResolvedValueOnce(
        AppResult.failed(notFound),
      )

      const result = await updateCourseOfferingUseCase.execute(
        new UpdateCourseOfferingParams({
          ...baseArgs,
          actor: facultyAdminActor,
        }),
      )

      expect(result).toStrictEqual(AppResult.failed(notFound))
      expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
      expect(courseOfferingRepository.update).not.toHaveBeenCalled()
    })

    it('should return ForbiddenException when existing or target programId is out of scope', async () => {
      const forbidden = new ForbiddenException()
      checkScopeAccessUseCase.execute.mockResolvedValueOnce(
        AppResult.failed(forbidden),
      )

      const existingDenied = await updateCourseOfferingUseCase.execute(
        new UpdateCourseOfferingParams({
          ...baseArgs,
          actor: facultyAdminActor,
        }),
      )
      expect(existingDenied).toStrictEqual(AppResult.failed(forbidden))

      getCourseByIdUseCase.execute
        .mockResolvedValueOnce(AppResult.success(otherProgramCourse))
        .mockResolvedValueOnce(AppResult.success(course))
      checkScopeAccessUseCase.execute
        .mockResolvedValueOnce(AppResult.success(null))
        .mockResolvedValueOnce(AppResult.failed(forbidden))

      const targetDenied = await updateCourseOfferingUseCase.execute(
        new UpdateCourseOfferingParams({
          ...baseArgs,
          courseId: otherProgramCourse.id,
          actor: facultyAdminActor,
        }),
      )
      expect(targetDenied).toStrictEqual(AppResult.failed(forbidden))
      expect(courseOfferingRepository.update).not.toHaveBeenCalled()
    })
  })
})
