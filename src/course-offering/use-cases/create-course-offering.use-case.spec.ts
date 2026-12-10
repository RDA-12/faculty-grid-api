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
  CreateCourseOfferingParams,
  CreateCourseOfferingUseCase,
} from './create-course-offering.use-case.js'

describe('CreateCourseOfferingUseCase', () => {
  const actor = new AuthzUser({
    id: 'createdBy',
    name: 'User',
    email: 'user@university.ac.id',
    roles: [new UserRole({ role: Role.adminProgram, programId: 'program-id' })],
  })
  const params = new CreateCourseOfferingParams({
    termId: 'term-id',
    courseId: 'course-id',
    name: 'A1',
    createdBy: 'createdBy',
    actor,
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
  const courseOffering = new CourseOffering({
    id: 'offering-id',
    termId: params.termId,
    course: new CourseOfferingCourse({
      id: params.courseId,
      name: course.name,
    }),
    name: params.name,
  })

  let courseOfferingRepository: { save: ReturnType<typeof vi.fn> }
  let getTermByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let getCourseByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let checkScopeAccessUseCase: { execute: ReturnType<typeof vi.fn> }
  let createCourseOfferingUseCase: CreateCourseOfferingUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: CourseOfferingRepository,
          useValue: {
            save: vi.fn().mockResolvedValue(AppResult.success(courseOffering)),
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
        CreateCourseOfferingUseCase,
      ],
    }).compile()

    courseOfferingRepository = moduleRef.get(CourseOfferingRepository)
    getTermByIdUseCase = moduleRef.get(GetTermByIdUseCase)
    getCourseByIdUseCase = moduleRef.get(GetCourseByIdUseCase)
    checkScopeAccessUseCase = moduleRef.get(CheckScopeAccessUseCase)
    createCourseOfferingUseCase = moduleRef.get(CreateCourseOfferingUseCase)
  })

  it('should validate references, check scope, and save when term is active', async () => {
    const result = await createCourseOfferingUseCase.execute(params)

    expect(getTermByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      params.termId,
    )
    expect(getCourseByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      params.courseId,
    )
    expect(checkScopeAccessUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      new CheckScopeAccessParams({
        actor,
        programId: course.programId,
      }),
    )
    expect(courseOfferingRepository.save).toHaveBeenCalledExactlyOnceWith(
      params,
    )
    expect(result).toStrictEqual(AppResult.success(courseOffering))
  })

  it('should allow saving when term is planned', async () => {
    vi.spyOn(getTermByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.success(plannedTerm),
    )

    const result = await createCourseOfferingUseCase.execute(params)

    expect(courseOfferingRepository.save).toHaveBeenCalledExactlyOnceWith(
      params,
    )
    expect(result).toStrictEqual(AppResult.success(courseOffering))
  })

  it('should fail with ConflictException when term is archived without calling repository', async () => {
    vi.spyOn(getTermByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.success(archivedTerm),
    )

    const result = await createCourseOfferingUseCase.execute(params)

    expect(courseOfferingRepository.save).not.toHaveBeenCalled()
    expect(getCourseByIdUseCase.execute).not.toHaveBeenCalled()
    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(result).toStrictEqual(
      AppResult.failed(
        new ConflictException(
          'Tidak dapat menetapkan kelas mata kuliah ke semester yang sudah diarsipkan.',
        ),
      ),
    )
  })

  it('should propagate NotFoundException when term is not found', async () => {
    const e = new NotFoundException(
      `term with ID ${params.termId} is not found`,
    )
    vi.spyOn(getTermByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(e),
    )

    const result = await createCourseOfferingUseCase.execute(params)

    expect(courseOfferingRepository.save).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(e))
  })

  it('should propagate NotFoundException when course is not found', async () => {
    const e = new NotFoundException(
      `course with ID ${params.courseId} is not found`,
    )
    vi.spyOn(getCourseByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(e),
    )

    const result = await createCourseOfferingUseCase.execute(params)

    expect(checkScopeAccessUseCase.execute).not.toHaveBeenCalled()
    expect(courseOfferingRepository.save).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(e))
  })

  it('should fail with ForbiddenException without saving when scope check fails', async () => {
    const forbidden = new ForbiddenException()
    checkScopeAccessUseCase.execute.mockResolvedValueOnce(
      AppResult.failed(forbidden),
    )

    const result = await createCourseOfferingUseCase.execute(params)

    expect(courseOfferingRepository.save).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(forbidden))
  })

  it('should return failed with exception when CourseOfferingRepository.save fails', async () => {
    const e = AppException.test()
    vi.spyOn(courseOfferingRepository, 'save').mockResolvedValueOnce(
      AppResult.failed(e),
    )

    const result = await createCourseOfferingUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
