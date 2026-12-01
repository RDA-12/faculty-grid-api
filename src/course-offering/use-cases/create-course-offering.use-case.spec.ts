import { Test } from '@nestjs/testing'
import { AppResult } from '../../common/app-result.js'
import {
  AppException,
  ConflictException,
  NotFoundException,
} from '../../common/app-exception.js'
import {
  Term,
  TermStatus,
} from '../../academic-calendar/entities/term.entity.js'
import { Course, CourseType } from '../../course/entities/course.entity.js'
import { Room, RoomType } from '../../facility/entities/room.entity.js'
import { GetTermByIdUseCase } from '../../academic-calendar/use-cases/get-term-by-id.use-case.js'
import { GetCourseByIdUseCase } from '../../course/use-cases/get-course-by-id.use-case.js'
import { GetRoomByIdUseCase } from '../../facility/use-cases/get-room-by-id.use-case.js'
import { CourseOffering } from '../entities/course-offering.entity.js'
import { CourseOfferingRepository } from '../repositories/course-offering.repository.js'
import {
  CreateCourseOfferingParams,
  CreateCourseOfferingUseCase,
} from './create-course-offering.use-case.js'

describe('CreateCourseOfferingUseCase', () => {
  const params = new CreateCourseOfferingParams({
    termId: 'term-id',
    courseId: 'course-id',
    roomId: 'room-id',
    name: 'A1',
    createdBy: 'createdBy',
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
    programId: 'program-id',
  })
  const room = new Room({
    id: params.roomId,
    buildingId: 'building-id',
    name: 'Room 101',
    type: RoomType.classroom,
  })
  const courseOffering = new CourseOffering({
    id: 'offering-id',
    termId: params.termId,
    courseId: params.courseId,
    roomId: params.roomId,
    name: params.name,
  })

  let courseOfferingRepository: { save: ReturnType<typeof vi.fn> }
  let getTermByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let getCourseByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let getRoomByIdUseCase: { execute: ReturnType<typeof vi.fn> }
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
          provide: GetRoomByIdUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(room)),
          },
        },
        CreateCourseOfferingUseCase,
      ],
    }).compile()

    courseOfferingRepository = moduleRef.get(CourseOfferingRepository)
    getTermByIdUseCase = moduleRef.get(GetTermByIdUseCase)
    getCourseByIdUseCase = moduleRef.get(GetCourseByIdUseCase)
    getRoomByIdUseCase = moduleRef.get(GetRoomByIdUseCase)
    createCourseOfferingUseCase = moduleRef.get(CreateCourseOfferingUseCase)
  })

  it('should validate references and save when term is active', async () => {
    const result = await createCourseOfferingUseCase.execute(params)

    expect(getTermByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      params.termId,
    )
    expect(getCourseByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      params.courseId,
    )
    expect(getRoomByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
      params.roomId,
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

    expect(courseOfferingRepository.save).not.toHaveBeenCalled()
    expect(getRoomByIdUseCase.execute).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(e))
  })

  it('should propagate NotFoundException when room is not found', async () => {
    const e = new NotFoundException(
      `room with ID ${params.roomId} is not found`,
    )
    vi.spyOn(getRoomByIdUseCase, 'execute').mockResolvedValueOnce(
      AppResult.failed(e),
    )

    const result = await createCourseOfferingUseCase.execute(params)

    expect(courseOfferingRepository.save).not.toHaveBeenCalled()
    expect(result).toStrictEqual(AppResult.failed(e))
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
