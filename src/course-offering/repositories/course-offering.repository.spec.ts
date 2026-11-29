import { DataSource } from 'typeorm'
import { Test } from '@nestjs/testing'
import { UserDBEntity } from '../../common/database/entities/user.entity.js'
import { FacultyDBEntity } from '../../common/database/entities/faculty.entity.js'
import { ProgramDBEntity } from '../../common/database/entities/program.entity.js'
import { CourseDBEntity } from '../../common/database/entities/course.entity.js'
import { AcademicYearDBEntity } from '../../common/database/entities/academic-year.entity.js'
import { TermDBEntity } from '../../common/database/entities/term.entity.js'
import { BuildingDBEntity } from '../../common/database/entities/building.entity.js'
import { RoomDBEntity } from '../../common/database/entities/room.entity.js'
import { CourseOfferingDBEntity } from '../../common/database/entities/course-offering.entity.js'
import { ProgramDegreeLevel } from '../../organization/entities/program.entity.js'
import { CourseType } from '../../course/entities/course.entity.js'
import { AcademicYearStatus } from '../../academic-calendar/entities/academic-year.entity.js'
import { TermStatus } from '../../academic-calendar/entities/term.entity.js'
import { RoomType } from '../../facility/entities/room.entity.js'
import { createTestDataSource } from '../../../test/common/database/test-database.js'
import { CourseOfferingRepository } from './course-offering.repository.js'
import { CourseOffering } from '../entities/course-offering.entity.js'
import { CreateCourseOfferingParams } from '../use-cases/create-course-offering.use-case.js'
import { GetCourseOfferingsParams } from '../use-cases/get-course-offerings.use-case.js'
import { UpdateCourseOfferingParams } from '../use-cases/update-course-offering.use-case.js'
import { AppResult } from '../../common/app-result.js'
import {
  AlreadyExistsException,
  NotFoundException,
} from '../../common/app-exception.js'
import {
  PaginatedResult,
  Pagination,
  PaginationResult,
} from '../../common/pagination.js'

describe('CourseOfferingRepository', () => {
  let userDb: UserDBEntity
  let courseOneDb: CourseDBEntity
  let courseTwoDb: CourseDBEntity
  let termOneDb: TermDBEntity
  let termTwoDb: TermDBEntity
  let roomOneDb: RoomDBEntity
  let roomTwoDb: RoomDBEntity
  let dataSource: DataSource
  let courseOfferingRepository: CourseOfferingRepository

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: DataSource,
          useFactory: createTestDataSource,
        },
        CourseOfferingRepository,
      ],
    }).compile()

    dataSource = moduleRef.get(DataSource)

    const insertUserDb = new UserDBEntity()
    insertUserDb.name = 'Admin'
    insertUserDb.email = 'admin@example.com'
    userDb = await dataSource.manager.save(insertUserDb)

    const facultyInsertDb = new FacultyDBEntity()
    facultyInsertDb.name = 'Engineering'
    facultyInsertDb.createdBy = userDb.id
    const facultyDb = await dataSource.manager.save(facultyInsertDb)

    const programDb = await dataSource.manager.save(
      new ProgramDBEntity({
        name: 'Informatics',
        degreeLevel: ProgramDegreeLevel.bachelor,
        facultyId: facultyDb.id,
        createdBy: userDb.id,
      }),
    )

    courseOneDb = await dataSource.manager.save(
      new CourseDBEntity({
        code: 'CS101',
        name: 'Algorithms',
        credits: 3,
        semester: 1,
        courseType: CourseType.mandatory,
        programId: programDb.id,
        createdBy: userDb.id,
      }),
    )

    courseTwoDb = await dataSource.manager.save(
      new CourseDBEntity({
        code: 'CS102',
        name: 'Databases',
        credits: 3,
        semester: 2,
        courseType: CourseType.mandatory,
        programId: programDb.id,
        createdBy: userDb.id,
      }),
    )

    const academicYearDb = await dataSource.manager.save(
      new AcademicYearDBEntity({
        name: '2026/2027',
        startDate: '2026-08-01',
        endDate: '2027-07-31',
        status: AcademicYearStatus.active,
        createdBy: userDb.id,
      }),
    )

    termOneDb = await dataSource.manager.save(
      new TermDBEntity({
        academicYearId: academicYearDb.id,
        name: 'Odd Semester',
        startDate: '2026-08-15',
        endDate: '2026-12-20',
        status: TermStatus.active,
        createdBy: userDb.id,
      }),
    )

    termTwoDb = await dataSource.manager.save(
      new TermDBEntity({
        academicYearId: academicYearDb.id,
        name: 'Even Semester',
        startDate: '2027-01-15',
        endDate: '2027-05-20',
        status: TermStatus.planned,
        createdBy: userDb.id,
      }),
    )

    const buildingDb = await dataSource.manager.save(
      new BuildingDBEntity({
        name: 'Engineering Building A',
        createdBy: userDb.id,
      }),
    )

    roomOneDb = await dataSource.manager.save(
      new RoomDBEntity({
        buildingId: buildingDb.id,
        name: 'Room 101',
        type: RoomType.classroom,
        createdBy: userDb.id,
      }),
    )

    roomTwoDb = await dataSource.manager.save(
      new RoomDBEntity({
        buildingId: buildingDb.id,
        name: 'Lab 201',
        type: RoomType.lab,
        createdBy: userDb.id,
      }),
    )

    courseOfferingRepository = moduleRef.get(CourseOfferingRepository)
  })

  beforeEach(async () => {
    await dataSource.query(
      `TRUNCATE TABLE "course_offerings" RESTART IDENTITY CASCADE`,
    )
  })

  describe('save', () => {
    it('should save and return course offering', async () => {
      const params = new CreateCourseOfferingParams({
        termId: termOneDb.id,
        courseId: courseOneDb.id,
        roomId: roomOneDb.id,
        name: 'A1',
        createdBy: userDb.id,
      })

      const result = await courseOfferingRepository.save(params)

      expect(result.data).not.toBeNull()
      expect(result.data).toMatchObject({
        termId: params.termId,
        courseId: params.courseId,
        roomId: params.roomId,
        name: params.name,
      })

      const row = await dataSource.manager.findOneBy(CourseOfferingDBEntity, {
        id: result.data!.id,
      })
      expect(row?.termId).toBe(params.termId)
      expect(row?.courseId).toBe(params.courseId)
      expect(row?.roomId).toBe(params.roomId)
      expect(row?.name).toBe(params.name)
      expect(row?.createdBy).toBe(userDb.id)
    })

    it('should allow multiple offerings with different names for same course and term', async () => {
      await courseOfferingRepository.save(
        new CreateCourseOfferingParams({
          termId: termOneDb.id,
          courseId: courseOneDb.id,
          roomId: roomOneDb.id,
          name: 'A1',
          createdBy: userDb.id,
        }),
      )

      const result = await courseOfferingRepository.save(
        new CreateCourseOfferingParams({
          termId: termOneDb.id,
          courseId: courseOneDb.id,
          roomId: roomTwoDb.id,
          name: 'A2',
          createdBy: userDb.id,
        }),
      )

      expect(result.exception).toBeNull()
      expect(result.data).toMatchObject({
        termId: termOneDb.id,
        courseId: courseOneDb.id,
        roomId: roomTwoDb.id,
        name: 'A2',
      })
    })

    it('should allow same name across different courses or different terms', async () => {
      await courseOfferingRepository.save(
        new CreateCourseOfferingParams({
          termId: termOneDb.id,
          courseId: courseOneDb.id,
          roomId: roomOneDb.id,
          name: 'A1',
          createdBy: userDb.id,
        }),
      )

      const differentCourseResult = await courseOfferingRepository.save(
        new CreateCourseOfferingParams({
          termId: termOneDb.id,
          courseId: courseTwoDb.id,
          roomId: roomOneDb.id,
          name: 'A1',
          createdBy: userDb.id,
        }),
      )
      expect(differentCourseResult.exception).toBeNull()

      const differentTermResult = await courseOfferingRepository.save(
        new CreateCourseOfferingParams({
          termId: termTwoDb.id,
          courseId: courseOneDb.id,
          roomId: roomOneDb.id,
          name: 'A1',
          createdBy: userDb.id,
        }),
      )
      expect(differentTermResult.exception).toBeNull()
    })

    it('should return AlreadyExistsException when (termId, courseId, name) already exists', async () => {
      const params = new CreateCourseOfferingParams({
        termId: termOneDb.id,
        courseId: courseOneDb.id,
        roomId: roomOneDb.id,
        name: 'A1',
        createdBy: userDb.id,
      })

      await courseOfferingRepository.save(params)
      const result = await courseOfferingRepository.save(params)

      expect(result).toStrictEqual(
        AppResult.failed(
          new AlreadyExistsException(
            `course offering with name ${params.name} already exists for course ${params.courseId} in term ${params.termId}`,
          ),
        ),
      )
    })

    it('should allow re-creating same (termId, courseId, name) after soft delete', async () => {
      const params = new CreateCourseOfferingParams({
        termId: termOneDb.id,
        courseId: courseOneDb.id,
        roomId: roomOneDb.id,
        name: 'A1',
        createdBy: userDb.id,
      })

      const first = await courseOfferingRepository.save(params)
      await courseOfferingRepository.deleteById(first.data!.id)

      const second = await courseOfferingRepository.save(params)

      expect(second.exception).toBeNull()
      expect(second.data).toMatchObject({
        termId: params.termId,
        courseId: params.courseId,
        roomId: params.roomId,
        name: params.name,
      })
    })

    it('should return NotFoundException when foreign key is not found', async () => {
      const params = new CreateCourseOfferingParams({
        termId: 'not-found',
        courseId: courseOneDb.id,
        roomId: roomOneDb.id,
        name: 'A1',
        createdBy: userDb.id,
      })

      const result = await courseOfferingRepository.save(params)

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException(
            `term with ID ${params.termId}, course with ID ${params.courseId}, room with ID ${params.roomId}, or user with ID ${params.createdBy} is not found`,
          ),
        ),
      )
    })
  })

  describe('getAll', () => {
    let expected: CourseOffering[] = []

    beforeEach(async () => {
      const newData: CourseOffering[] = []
      const configs = [
        {
          termId: termOneDb.id,
          courseId: courseOneDb.id,
          roomId: roomOneDb.id,
          name: 'A1',
        },
        {
          termId: termOneDb.id,
          courseId: courseTwoDb.id,
          roomId: roomTwoDb.id,
          name: 'B1',
        },
        {
          termId: termTwoDb.id,
          courseId: courseOneDb.id,
          roomId: roomOneDb.id,
          name: 'A2',
        },
      ]
      for (let i = 0; i < configs.length; i++) {
        const saved = await dataSource.manager.save(
          new CourseOfferingDBEntity({
            ...configs[i],
            createdBy: userDb.id,
            createdAt: new Date(2026, 11, 1 + i),
          }),
        )
        newData.unshift(saved.toDomain())
      }
      expected = newData
    })

    it('should return all course offerings ordered by createdAt DESC', async () => {
      const result = await courseOfferingRepository.getAll()

      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: expected,
            pagination: new PaginationResult({
              page: 1,
              pageSize: 10,
              total: 3,
            }),
          }),
        ),
      )
    })

    it('should return paginated course offerings', async () => {
      const result = await courseOfferingRepository.getAll(
        new Pagination({ page: 2, pageSize: 1 }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: [expected[1]],
            pagination: new PaginationResult({
              page: 2,
              pageSize: 1,
              total: 3,
            }),
          }),
        ),
      )
    })

    it('should filter by termId, courseId, roomId, and search', async () => {
      const byTerm = await courseOfferingRepository.getAll(
        new GetCourseOfferingsParams({ termId: termTwoDb.id }),
      )
      expect(byTerm.data?.data).toStrictEqual([expected[0]])

      const byCourse = await courseOfferingRepository.getAll(
        new GetCourseOfferingsParams({ courseId: courseTwoDb.id }),
      )
      expect(byCourse.data?.data).toStrictEqual([expected[1]])

      const byRoom = await courseOfferingRepository.getAll(
        new GetCourseOfferingsParams({ roomId: roomTwoDb.id }),
      )
      expect(byRoom.data?.data).toStrictEqual([expected[1]])

      const bySearch = await courseOfferingRepository.getAll(
        new GetCourseOfferingsParams({ search: 'A1' }),
      )
      expect(bySearch.data?.data).toStrictEqual([expected[2]])
    })
  })

  describe('getById', () => {
    let savedOffering: CourseOfferingDBEntity

    beforeEach(async () => {
      savedOffering = await dataSource.manager.save(
        new CourseOfferingDBEntity({
          termId: termOneDb.id,
          courseId: courseOneDb.id,
          roomId: roomOneDb.id,
          name: 'A1',
          createdBy: userDb.id,
        }),
      )
    })

    it('should return course offering when found', async () => {
      const result = await courseOfferingRepository.getById(savedOffering.id)

      expect(result).toStrictEqual(AppResult.success(savedOffering.toDomain()))
    })

    it('should return NotFoundException when course offering is not found', async () => {
      const result = await courseOfferingRepository.getById('not-found')

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException(
            'course offering with ID not-found is not found',
          ),
        ),
      )
    })
  })

  describe('update', () => {
    let savedOffering: CourseOfferingDBEntity
    let otherOffering: CourseOfferingDBEntity

    beforeEach(async () => {
      savedOffering = await dataSource.manager.save(
        new CourseOfferingDBEntity({
          termId: termOneDb.id,
          courseId: courseOneDb.id,
          roomId: roomOneDb.id,
          name: 'A1',
          createdBy: userDb.id,
        }),
      )
      otherOffering = await dataSource.manager.save(
        new CourseOfferingDBEntity({
          termId: termOneDb.id,
          courseId: courseOneDb.id,
          roomId: roomTwoDb.id,
          name: 'A2',
          createdBy: userDb.id,
        }),
      )
    })

    it('should update and return updated course offering', async () => {
      const result = await courseOfferingRepository.update(
        new UpdateCourseOfferingParams({
          id: savedOffering.id,
          termId: termTwoDb.id,
          courseId: courseTwoDb.id,
          roomId: roomTwoDb.id,
          name: 'B1',
        }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new CourseOffering({
            id: savedOffering.id,
            termId: termTwoDb.id,
            courseId: courseTwoDb.id,
            roomId: roomTwoDb.id,
            name: 'B1',
          }),
        ),
      )

      const row = await dataSource.manager.findOneBy(CourseOfferingDBEntity, {
        id: savedOffering.id,
      })
      expect(row?.termId).toBe(termTwoDb.id)
      expect(row?.courseId).toBe(courseTwoDb.id)
      expect(row?.roomId).toBe(roomTwoDb.id)
      expect(row?.name).toBe('B1')
    })

    it('should allow updating own record with same name', async () => {
      const result = await courseOfferingRepository.update(
        new UpdateCourseOfferingParams({
          id: savedOffering.id,
          termId: savedOffering.termId,
          courseId: savedOffering.courseId,
          roomId: roomTwoDb.id,
          name: savedOffering.name,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new CourseOffering({
            id: savedOffering.id,
            termId: savedOffering.termId,
            courseId: savedOffering.courseId,
            roomId: roomTwoDb.id,
            name: savedOffering.name,
          }),
        ),
      )
    })

    it('should return AlreadyExistsException when updating to duplicate (termId, courseId, name)', async () => {
      const result = await courseOfferingRepository.update(
        new UpdateCourseOfferingParams({
          id: savedOffering.id,
          termId: otherOffering.termId,
          courseId: otherOffering.courseId,
          roomId: roomOneDb.id,
          name: otherOffering.name,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new AlreadyExistsException(
            `course offering with name ${otherOffering.name} already exists for course ${otherOffering.courseId} in term ${otherOffering.termId}`,
          ),
        ),
      )
    })

    it('should return NotFoundException when course offering is not found', async () => {
      const result = await courseOfferingRepository.update(
        new UpdateCourseOfferingParams({
          id: 'not-found',
          termId: termOneDb.id,
          courseId: courseOneDb.id,
          roomId: roomOneDb.id,
          name: 'A3',
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException(
            'course offering with ID not-found is not found',
          ),
        ),
      )
    })

    it('should return NotFoundException when foreign key is not found', async () => {
      const result = await courseOfferingRepository.update(
        new UpdateCourseOfferingParams({
          id: savedOffering.id,
          termId: termOneDb.id,
          courseId: courseOneDb.id,
          roomId: 'not-found',
          name: 'A3',
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException(
            `term with ID ${termOneDb.id}, course with ID ${courseOneDb.id}, or room with ID not-found is not found`,
          ),
        ),
      )
    })
  })

  describe('deleteById', () => {
    let toBeDeleted: CourseOfferingDBEntity

    beforeEach(async () => {
      toBeDeleted = await dataSource.manager.save(
        new CourseOfferingDBEntity({
          termId: termOneDb.id,
          courseId: courseOneDb.id,
          roomId: roomOneDb.id,
          name: 'A1',
          createdBy: userDb.id,
        }),
      )
    })

    it('should soft remove correct course offering', async () => {
      const result = await courseOfferingRepository.deleteById(toBeDeleted.id)

      expect(result).toStrictEqual(AppResult.success(null))

      const activeRow = await dataSource.manager.findOneBy(
        CourseOfferingDBEntity,
        {
          id: toBeDeleted.id,
        },
      )
      expect(activeRow).toBeNull()

      const rows = await dataSource.manager.find(CourseOfferingDBEntity, {
        withDeleted: true,
      })
      expect(rows.map((it) => it.id).includes(toBeDeleted.id)).toBeTruthy()
    })

    it('should return success when deleting non-existing course offering', async () => {
      const result = await courseOfferingRepository.deleteById('not-found')

      expect(result).toStrictEqual(AppResult.success(null))
    })
  })
})
