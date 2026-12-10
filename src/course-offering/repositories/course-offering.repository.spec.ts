import { DataSource } from 'typeorm'
import { Test } from '@nestjs/testing'
import { UserDBEntity } from '../../common/database/entities/user.entity.js'
import { FacultyDBEntity } from '../../common/database/entities/faculty.entity.js'
import { ProgramDBEntity } from '../../common/database/entities/program.entity.js'
import { CourseDBEntity } from '../../common/database/entities/course.entity.js'
import { AcademicYearDBEntity } from '../../common/database/entities/academic-year.entity.js'
import { TermDBEntity } from '../../common/database/entities/term.entity.js'
import { CourseOfferingDBEntity } from '../../common/database/entities/course-offering.entity.js'
import { ProgramDegreeLevel } from '../../organization/entities/program.entity.js'
import {
  CourseDeliveryType,
  CourseType,
} from '../../course/entities/course.entity.js'
import { AcademicYearStatus } from '../../academic-calendar/entities/academic-year.entity.js'
import { TermStatus } from '../../academic-calendar/entities/term.entity.js'
import { createTestDataSource } from '../../../test/common/database/test-database.js'
import { CourseOfferingRepository } from './course-offering.repository.js'
import {
  CourseOffering,
  CourseOfferingCourse,
} from '../entities/course-offering.entity.js'
import { CreateCourseOfferingParams } from '../use-cases/create-course-offering.use-case.js'
import { GetCourseOfferingsParams } from '../use-cases/get-course-offerings.use-case.js'
import { UpdateCourseOfferingParams } from '../use-cases/update-course-offering.use-case.js'
import { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role, UserRole } from '../../authz/entities/role.entity.js'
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
  let adminActor: AuthzUser
  let userDb: UserDBEntity
  let programDb: ProgramDBEntity
  let courseOneDb: CourseDBEntity
  let courseTwoDb: CourseDBEntity
  let termOneDb: TermDBEntity
  let termTwoDb: TermDBEntity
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
    adminActor = new AuthzUser({
      id: userDb.id,
      name: userDb.name,
      email: userDb.email,
      roles: [new UserRole({ role: Role.admin })],
    })

    const facultyInsertDb = new FacultyDBEntity()
    facultyInsertDb.name = 'Engineering'
    facultyInsertDb.createdBy = userDb.id
    const facultyDb = await dataSource.manager.save(facultyInsertDb)

    programDb = await dataSource.manager.save(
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
        deliveryType: CourseDeliveryType.theory,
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
        deliveryType: CourseDeliveryType.theory,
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
        actor: adminActor,
        termId: termOneDb.id,
        courseId: courseOneDb.id,
        name: 'A1',
        createdBy: userDb.id,
      })

      const result = await courseOfferingRepository.save(params)

      expect(result.data).not.toBeNull()
      expect(result.data).toMatchObject({
        termId: params.termId,
        course: {
          id: courseOneDb.id,
          name: courseOneDb.name,
        },
        name: params.name,
      })

      const row = await dataSource.manager.findOneBy(CourseOfferingDBEntity, {
        id: result.data!.id,
      })
      expect(row?.termId).toBe(params.termId)
      expect(row?.courseId).toBe(params.courseId)
      expect(row?.name).toBe(params.name)
      expect(row?.createdBy).toBe(userDb.id)
    })

    it('should allow multiple offerings with different names for same course and term', async () => {
      await courseOfferingRepository.save(
        new CreateCourseOfferingParams({
          actor: adminActor,
          termId: termOneDb.id,
          courseId: courseOneDb.id,
          name: 'A1',
          createdBy: userDb.id,
        }),
      )

      const result = await courseOfferingRepository.save(
        new CreateCourseOfferingParams({
          actor: adminActor,
          termId: termOneDb.id,
          courseId: courseOneDb.id,
          name: 'A2',
          createdBy: userDb.id,
        }),
      )

      expect(result.exception).toBeNull()
      expect(result.data).toMatchObject({
        termId: termOneDb.id,
        course: {
          id: courseOneDb.id,
          name: courseOneDb.name,
        },
        name: 'A2',
      })
    })

    it('should allow same name across different courses or different terms', async () => {
      await courseOfferingRepository.save(
        new CreateCourseOfferingParams({
          actor: adminActor,
          termId: termOneDb.id,
          courseId: courseOneDb.id,
          name: 'A1',
          createdBy: userDb.id,
        }),
      )

      const differentCourseResult = await courseOfferingRepository.save(
        new CreateCourseOfferingParams({
          actor: adminActor,
          termId: termOneDb.id,
          courseId: courseTwoDb.id,
          name: 'A1',
          createdBy: userDb.id,
        }),
      )
      expect(differentCourseResult.exception).toBeNull()

      const differentTermResult = await courseOfferingRepository.save(
        new CreateCourseOfferingParams({
          actor: adminActor,
          termId: termTwoDb.id,
          courseId: courseOneDb.id,
          name: 'A1',
          createdBy: userDb.id,
        }),
      )
      expect(differentTermResult.exception).toBeNull()
    })

    it('should return AlreadyExistsException when (termId, courseId, name) already exists', async () => {
      const params = new CreateCourseOfferingParams({
        actor: adminActor,
        termId: termOneDb.id,
        courseId: courseOneDb.id,
        name: 'A1',
        createdBy: userDb.id,
      })

      await courseOfferingRepository.save(params)
      const result = await courseOfferingRepository.save(params)

      expect(result).toStrictEqual(
        AppResult.failed(
          new AlreadyExistsException(
            `Kelas mata kuliah dengan nama ${params.name} sudah ada untuk mata kuliah dan semester ini.`,
          ),
        ),
      )
    })

    it('should allow re-creating same (termId, courseId, name) after soft delete', async () => {
      const params = new CreateCourseOfferingParams({
        actor: adminActor,
        termId: termOneDb.id,
        courseId: courseOneDb.id,
        name: 'A1',
        createdBy: userDb.id,
      })

      const first = await courseOfferingRepository.save(params)
      await courseOfferingRepository.deleteById(first.data!.id)

      const second = await courseOfferingRepository.save(params)

      expect(second.exception).toBeNull()
      expect(second.data).toMatchObject({
        termId: params.termId,
        course: {
          id: courseOneDb.id,
          name: courseOneDb.name,
        },
        name: params.name,
      })
    })

    it('should return NotFoundException when foreign key is not found', async () => {
      const params = new CreateCourseOfferingParams({
        actor: adminActor,
        termId: 'not-found',
        courseId: courseOneDb.id,
        name: 'A1',
        createdBy: userDb.id,
      })

      const result = await courseOfferingRepository.save(params)

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException(
            'Semester, mata kuliah, atau pengguna tidak ditemukan.',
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
          course: courseOneDb,
          name: 'A1',
        },
        {
          termId: termOneDb.id,
          course: courseTwoDb,
          name: 'B1',
        },
        {
          termId: termTwoDb.id,
          course: courseOneDb,
          name: 'A2',
        },
      ]
      for (let i = 0; i < configs.length; i++) {
        const saved = await dataSource.manager.save(
          new CourseOfferingDBEntity({
            termId: configs[i].termId,
            courseId: configs[i].course.id,
            name: configs[i].name,
            createdBy: userDb.id,
            createdAt: new Date(2026, 11, 1 + i),
          }),
        )
        newData.unshift(
          new CourseOffering({
            id: saved.id,
            termId: saved.termId,
            course: new CourseOfferingCourse({
              id: configs[i].course.id,
              name: configs[i].course.name,
            }),
            name: saved.name,
          }),
        )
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

    it('should filter by termId, courseId, and search', async () => {
      const byTerm = await courseOfferingRepository.getAll(
        new GetCourseOfferingsParams({ termId: termTwoDb.id }),
      )
      expect(byTerm.data?.data).toStrictEqual([expected[0]])

      const byCourse = await courseOfferingRepository.getAll(
        new GetCourseOfferingsParams({ courseId: courseTwoDb.id }),
      )
      expect(byCourse.data?.data).toStrictEqual([expected[1]])

      const bySearch = await courseOfferingRepository.getAll(
        new GetCourseOfferingsParams({ search: 'a1' }),
      )
      expect(bySearch.data?.data).toStrictEqual([expected[2]])

      const byCourseNameSearch = await courseOfferingRepository.getAll(
        new GetCourseOfferingsParams({ search: 'Algorithms' }),
      )
      expect(byCourseNameSearch.data?.data).toStrictEqual([])
    })

    it('should still return offering with course name when referenced course is soft-deleted', async () => {
      const tempCourse = await dataSource.manager.save(
        new CourseDBEntity({
          code: 'CS999',
          name: 'Soft Deleted Course',
          credits: 2,
          semester: 3,
          courseType: CourseType.elective,
          deliveryType: CourseDeliveryType.theory,
          programId: programDb.id,
          createdBy: userDb.id,
        }),
      )
      const offering = await dataSource.manager.save(
        new CourseOfferingDBEntity({
          termId: termOneDb.id,
          courseId: tempCourse.id,
          name: 'Z1',
          createdBy: userDb.id,
        }),
      )
      await dataSource.manager.softRemove(tempCourse)

      const listResult = await courseOfferingRepository.getAll(
        new GetCourseOfferingsParams({ courseId: tempCourse.id }),
      )
      expect(listResult.data?.data).toStrictEqual([
        new CourseOffering({
          id: offering.id,
          termId: termOneDb.id,
          course: new CourseOfferingCourse({
            id: tempCourse.id,
            name: tempCourse.name,
          }),
          name: 'Z1',
        }),
      ])
    })
  })

  describe('getById', () => {
    let savedOffering: CourseOfferingDBEntity

    beforeEach(async () => {
      savedOffering = await dataSource.manager.save(
        new CourseOfferingDBEntity({
          termId: termOneDb.id,
          courseId: courseOneDb.id,
          name: 'A1',
          createdBy: userDb.id,
        }),
      )
    })

    it('should return course offering when found', async () => {
      const result = await courseOfferingRepository.getById(savedOffering.id)

      expect(result).toStrictEqual(
        AppResult.success(
          new CourseOffering({
            id: savedOffering.id,
            termId: savedOffering.termId,
            course: new CourseOfferingCourse({
              id: courseOneDb.id,
              name: courseOneDb.name,
            }),
            name: savedOffering.name,
          }),
        ),
      )
    })

    it('should still return course offering when referenced course is soft-deleted', async () => {
      const tempCourse = await dataSource.manager.save(
        new CourseDBEntity({
          code: 'CS998',
          name: 'Archived Offering Course',
          credits: 2,
          semester: 3,
          courseType: CourseType.elective,
          deliveryType: CourseDeliveryType.theory,
          programId: programDb.id,
          createdBy: userDb.id,
        }),
      )
      const offering = await dataSource.manager.save(
        new CourseOfferingDBEntity({
          termId: termOneDb.id,
          courseId: tempCourse.id,
          name: 'Z2',
          createdBy: userDb.id,
        }),
      )
      await dataSource.manager.softRemove(tempCourse)

      const result = await courseOfferingRepository.getById(offering.id)

      expect(result).toStrictEqual(
        AppResult.success(
          new CourseOffering({
            id: offering.id,
            termId: termOneDb.id,
            course: new CourseOfferingCourse({
              id: tempCourse.id,
              name: tempCourse.name,
            }),
            name: 'Z2',
          }),
        ),
      )
    })

    it('should return NotFoundException when course offering is not found', async () => {
      const result = await courseOfferingRepository.getById('not-found')

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException('Kelas mata kuliah tidak ditemukan.'),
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
          name: 'A1',
          createdBy: userDb.id,
        }),
      )
      otherOffering = await dataSource.manager.save(
        new CourseOfferingDBEntity({
          termId: termOneDb.id,
          courseId: courseOneDb.id,
          name: 'A2',
          createdBy: userDb.id,
        }),
      )
    })

    it('should update and return updated course offering', async () => {
      const result = await courseOfferingRepository.update(
        new UpdateCourseOfferingParams({
          actor: adminActor,
          id: savedOffering.id,
          termId: termTwoDb.id,
          courseId: courseTwoDb.id,
          name: 'B1',
        }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new CourseOffering({
            id: savedOffering.id,
            termId: termTwoDb.id,
            course: new CourseOfferingCourse({
              id: courseTwoDb.id,
              name: courseTwoDb.name,
            }),
            name: 'B1',
          }),
        ),
      )

      const row = await dataSource.manager.findOneBy(CourseOfferingDBEntity, {
        id: savedOffering.id,
      })
      expect(row?.termId).toBe(termTwoDb.id)
      expect(row?.courseId).toBe(courseTwoDb.id)
      expect(row?.name).toBe('B1')
    })

    it('should allow updating own record with same name', async () => {
      const result = await courseOfferingRepository.update(
        new UpdateCourseOfferingParams({
          actor: adminActor,
          id: savedOffering.id,
          termId: savedOffering.termId,
          courseId: courseTwoDb.id,
          name: savedOffering.name,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new CourseOffering({
            id: savedOffering.id,
            termId: savedOffering.termId,
            course: new CourseOfferingCourse({
              id: courseTwoDb.id,
              name: courseTwoDb.name,
            }),
            name: savedOffering.name,
          }),
        ),
      )
    })

    it('should return AlreadyExistsException when updating to duplicate (termId, courseId, name)', async () => {
      const result = await courseOfferingRepository.update(
        new UpdateCourseOfferingParams({
          actor: adminActor,
          id: savedOffering.id,
          termId: otherOffering.termId,
          courseId: otherOffering.courseId,
          name: otherOffering.name,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new AlreadyExistsException(
            `Kelas mata kuliah dengan nama ${otherOffering.name} sudah ada untuk mata kuliah dan semester ini.`,
          ),
        ),
      )
    })

    it('should return NotFoundException when course offering is not found', async () => {
      const result = await courseOfferingRepository.update(
        new UpdateCourseOfferingParams({
          actor: adminActor,
          id: 'not-found',
          termId: termOneDb.id,
          courseId: courseOneDb.id,
          name: 'A3',
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException('Kelas mata kuliah tidak ditemukan.'),
        ),
      )
    })

    it('should return NotFoundException when foreign key is not found', async () => {
      const result = await courseOfferingRepository.update(
        new UpdateCourseOfferingParams({
          actor: adminActor,
          id: savedOffering.id,
          termId: termOneDb.id,
          courseId: 'not-found',
          name: 'A3',
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException('Semester atau mata kuliah tidak ditemukan.'),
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
