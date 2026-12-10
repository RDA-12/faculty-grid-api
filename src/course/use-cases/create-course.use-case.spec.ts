import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import { AppException, ForbiddenException } from '../../common/app-exception.js'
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
  CreateCourseParams,
  CreateCourseUseCase,
} from './create-course.use-case.js'

describe('CreateCourseUseCase', () => {
  const actor = new AuthzUser({
    id: 'createdBy',
    name: 'User',
    email: 'user@university.ac.id',
    roles: [new UserRole({ role: Role.adminProgram, programId: 'program-id' })],
  })
  const params = new CreateCourseParams({
    code: 'CS101',
    name: 'Data Structures',
    credits: 3,
    semester: 1,
    courseType: CourseType.mandatory,
    deliveryType: CourseDeliveryType.theory,
    programId: 'program-id',
    createdBy: 'createdBy',
    actor,
  })
  const course = new Course({
    id: 'id',
    code: params.code,
    name: params.name,
    credits: params.credits,
    semester: params.semester,
    courseType: params.courseType,
    deliveryType: params.deliveryType,
    programId: params.programId,
  })
  let courseRepository: {
    save: ReturnType<typeof vi.fn>
  }
  let checkScopeAccessUseCase: {
    execute: ReturnType<typeof vi.fn>
  }
  let createCourseUseCase: CreateCourseUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: CourseRepository,
          useValue: {
            save: vi.fn().mockResolvedValue(AppResult.success(course)),
          },
        },
        {
          provide: CheckScopeAccessUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        CreateCourseUseCase,
      ],
    }).compile()

    courseRepository = moduleRef.get(CourseRepository)
    checkScopeAccessUseCase = moduleRef.get(CheckScopeAccessUseCase)
    createCourseUseCase = moduleRef.get(CreateCourseUseCase)
  })

  it('should call CheckScopeAccessUseCase and CourseRepository.save once', async () => {
    await createCourseUseCase.execute(params)

    expect(checkScopeAccessUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      new CheckScopeAccessParams({
        actor,
        programId: params.programId,
      }),
    )
    expect(courseRepository.save).toHaveBeenCalledExactlyOnceWith(params)
  })

  it('should return success with course when CourseRepository.save succeeds', async () => {
    const result = await createCourseUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.success(course))
  })

  it('should return failed without calling CourseRepository.save when CheckScopeAccessUseCase fails', async () => {
    const forbidden = new ForbiddenException()
    checkScopeAccessUseCase.execute.mockResolvedValueOnce(
      AppResult.failed(forbidden),
    )

    const result = await createCourseUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(forbidden))
    expect(courseRepository.save).not.toHaveBeenCalled()
  })

  it('should return failed with exception when CourseRepository.save fails', async () => {
    const e = AppException.test()
    vi.spyOn(courseRepository, 'save').mockResolvedValueOnce(
      AppResult.failed(e),
    )
    const result = await createCourseUseCase.execute(params)

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
