import { DataSource } from 'typeorm'
import { Test } from '@nestjs/testing'
import { UserDBEntity } from '../../common/database/entities/user.entity.js'
import { FacultyDBEntity } from '../../common/database/entities/faculty.entity.js'
import { ProgramDBEntity } from '../../common/database/entities/program.entity.js'
import { CourseDBEntity } from '../../common/database/entities/course.entity.js'
import { AcademicYearDBEntity } from '../../common/database/entities/academic-year.entity.js'
import { TermDBEntity } from '../../common/database/entities/term.entity.js'
import { CourseOfferingDBEntity } from '../../common/database/entities/course-offering.entity.js'
import { LecturerDBEntity } from '../../common/database/entities/lecturer.entity.js'
import { BuildingDBEntity } from '../../common/database/entities/building.entity.js'
import { RoomDBEntity } from '../../common/database/entities/room.entity.js'
import { CourseOfferingScheduleDBEntity } from '../../common/database/entities/course-offering-schedule.entity.js'
import { ProgramDegreeLevel } from '../../organization/entities/program.entity.js'
import {
  CourseDeliveryType,
  CourseType,
} from '../../course/entities/course.entity.js'
import { AcademicYearStatus } from '../../academic-calendar/entities/academic-year.entity.js'
import { TermStatus } from '../../academic-calendar/entities/term.entity.js'
import {
  AcademicDegree,
  EmploymentStatus,
} from '../../employment/entities/employment.entity.js'
import { RoomType } from '../../facility/entities/room.entity.js'
import { createTestDataSource } from '../../../test/common/database/test-database.js'
import { CourseOfferingScheduleRepository } from './course-offering-schedule.repository.js'
import {
  CourseOfferingSchedule,
  CourseOfferingScheduleLecturer,
  CourseOfferingScheduleOffering,
  CourseOfferingScheduleRoom,
} from '../entities/course-offering-schedule.entity.js'
import { CreateCourseOfferingScheduleParams } from '../use-cases/create-course-offering-schedule.use-case.js'
import { GetCourseOfferingSchedulesParams } from '../use-cases/get-course-offering-schedules.use-case.js'
import { UpdateCourseOfferingScheduleParams } from '../use-cases/update-course-offering-schedule.use-case.js'
import { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role, UserRole } from '../../authz/entities/role.entity.js'
import { AppResult } from '../../common/app-result.js'
import {
  AlreadyExistsException,
  ConflictException,
  NotFoundException,
} from '../../common/app-exception.js'
import {
  PaginatedResult,
  Pagination,
  PaginationResult,
} from '../../common/pagination.js'

describe('CourseOfferingScheduleRepository', () => {
  let adminActor: AuthzUser
  let userDb: UserDBEntity
  let programDb: ProgramDBEntity
  let courseDb: CourseDBEntity
  let courseTwoDb: CourseDBEntity
  let termOneDb: TermDBEntity
  let termTwoDb: TermDBEntity
  let offeringOneDb: CourseOfferingDBEntity
  let offeringTwoDb: CourseOfferingDBEntity
  let offeringThreeDb: CourseOfferingDBEntity
  let lecturerOneDb: LecturerDBEntity
  let lecturerTwoDb: LecturerDBEntity
  let buildingDb: BuildingDBEntity
  let roomOneDb: RoomDBEntity
  let roomTwoDb: RoomDBEntity
  let dataSource: DataSource
  let scheduleRepository: CourseOfferingScheduleRepository

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: DataSource,
          useFactory: createTestDataSource,
        },
        CourseOfferingScheduleRepository,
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

    courseDb = await dataSource.manager.save(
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
        code: 'CS202',
        name: 'Database Systems',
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

    offeringOneDb = await dataSource.manager.save(
      new CourseOfferingDBEntity({
        termId: termOneDb.id,
        courseId: courseDb.id,
        name: 'A1',
        createdBy: userDb.id,
      }),
    )

    offeringTwoDb = await dataSource.manager.save(
      new CourseOfferingDBEntity({
        termId: termTwoDb.id,
        courseId: courseDb.id,
        name: 'B1',
        createdBy: userDb.id,
      }),
    )

    offeringThreeDb = await dataSource.manager.save(
      new CourseOfferingDBEntity({
        termId: termOneDb.id,
        courseId: courseTwoDb.id,
        name: 'C1',
        createdBy: userDb.id,
      }),
    )

    lecturerOneDb = await dataSource.manager.save(
      new LecturerDBEntity({
        name: 'Budi Santoso',
        displayName: 'Dr. Budi Santoso',
        programId: programDb.id,
        employmentStatus: EmploymentStatus.contract,
        rankId: null,
        functionalTitleId: null,
        academicDegree: AcademicDegree.doctorate,
        createdBy: userDb.id,
      }),
    )

    lecturerTwoDb = await dataSource.manager.save(
      new LecturerDBEntity({
        name: 'Siti Rahma',
        displayName: 'Siti Rahma, M.T.',
        programId: programDb.id,
        employmentStatus: EmploymentStatus.contract,
        rankId: null,
        functionalTitleId: null,
        academicDegree: AcademicDegree.master,
        createdBy: userDb.id,
      }),
    )

    buildingDb = await dataSource.manager.save(
      new BuildingDBEntity({
        name: 'Main Building',
        createdBy: userDb.id,
      }),
    )

    roomOneDb = await dataSource.manager.save(
      new RoomDBEntity({
        buildingId: buildingDb.id,
        name: 'R101',
        type: RoomType.classroom,
        createdBy: userDb.id,
      }),
    )

    roomTwoDb = await dataSource.manager.save(
      new RoomDBEntity({
        buildingId: buildingDb.id,
        name: 'R102',
        type: RoomType.lab,
        createdBy: userDb.id,
      }),
    )

    scheduleRepository = moduleRef.get(CourseOfferingScheduleRepository)
  })

  beforeEach(async () => {
    await dataSource.query(
      'TRUNCATE TABLE "course_offering_schedules" RESTART IDENTITY CASCADE',
    )
  })

  afterAll(async () => {
    await dataSource.destroy()
  })

  describe('save', () => {
    it('should save a valid schedule with room and with null roomId', async () => {
      const resultOne = await scheduleRepository.save(
        new CreateCourseOfferingScheduleParams({
          actor: adminActor,
          courseOfferingId: offeringOneDb.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOneDb.id,
          roomId: roomOneDb.id,
          createdBy: userDb.id,
        }),
      )

      expect(resultOne.exception).toBeNull()
      expect(resultOne.data).toStrictEqual(
        new CourseOfferingSchedule({
          id: resultOne.data!.id,
          courseOffering: new CourseOfferingScheduleOffering({
            id: offeringOneDb.id,
            name: offeringOneDb.name,
            courseId: courseDb.id,
            courseName: courseDb.name,
          }),
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '08:00',
          endTime: '10:00',
          lecturer: new CourseOfferingScheduleLecturer({
            id: lecturerOneDb.id,
            displayName: lecturerOneDb.displayName,
          }),
          room: new CourseOfferingScheduleRoom({
            id: roomOneDb.id,
            name: roomOneDb.name,
          }),
        }),
      )

      const resultTwo = await scheduleRepository.save(
        new CreateCourseOfferingScheduleParams({
          actor: adminActor,
          courseOfferingId: offeringOneDb.id,
          weekNumber: 2,
          date: '2026-09-14',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerTwoDb.id,
          roomId: null,
          createdBy: userDb.id,
        }),
      )

      expect(resultTwo.exception).toBeNull()
      expect(resultTwo.data).toStrictEqual(
        new CourseOfferingSchedule({
          id: resultTwo.data!.id,
          courseOffering: new CourseOfferingScheduleOffering({
            id: offeringOneDb.id,
            name: offeringOneDb.name,
            courseId: courseDb.id,
            courseName: courseDb.name,
          }),
          weekNumber: 2,
          date: '2026-09-14',
          startTime: '08:00',
          endTime: '10:00',
          lecturer: new CourseOfferingScheduleLecturer({
            id: lecturerTwoDb.id,
            displayName: lecturerTwoDb.displayName,
          }),
          room: null,
        }),
      )
    })

    it('should fail with AlreadyExistsException when saving duplicate (courseOfferingId, weekNumber)', async () => {
      await scheduleRepository.save(
        new CreateCourseOfferingScheduleParams({
          actor: adminActor,
          courseOfferingId: offeringOneDb.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOneDb.id,
          roomId: roomOneDb.id,
          createdBy: userDb.id,
        }),
      )

      const duplicate = await scheduleRepository.save(
        new CreateCourseOfferingScheduleParams({
          actor: adminActor,
          courseOfferingId: offeringOneDb.id,
          weekNumber: 1,
          date: '2026-09-08',
          startTime: '10:00',
          endTime: '12:00',
          lecturerId: lecturerTwoDb.id,
          roomId: roomTwoDb.id,
          createdBy: userDb.id,
        }),
      )

      expect(duplicate).toStrictEqual(
        AppResult.failed(
          new AlreadyExistsException(
            'Jadwal minggu ke-1 sudah ada untuk kelas mata kuliah ini.',
          ),
        ),
      )
    })

    it('should allow creating the same weekNumber after the previous one was soft-deleted', async () => {
      const created = await scheduleRepository.save(
        new CreateCourseOfferingScheduleParams({
          actor: adminActor,
          courseOfferingId: offeringOneDb.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOneDb.id,
          roomId: roomOneDb.id,
          createdBy: userDb.id,
        }),
      )
      await scheduleRepository.deleteById(created.data!.id)

      const recreated = await scheduleRepository.save(
        new CreateCourseOfferingScheduleParams({
          actor: adminActor,
          courseOfferingId: offeringOneDb.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerTwoDb.id,
          roomId: roomOneDb.id,
          createdBy: userDb.id,
        }),
      )

      expect(recreated.exception).toBeNull()
      expect(recreated.data?.lecturer).toStrictEqual(
        new CourseOfferingScheduleLecturer({
          id: lecturerTwoDb.id,
          displayName: lecturerTwoDb.displayName,
        }),
      )
    })

    it('should enforce adjacent week date ordering on save', async () => {
      await scheduleRepository.save(
        new CreateCourseOfferingScheduleParams({
          actor: adminActor,
          courseOfferingId: offeringOneDb.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOneDb.id,
          roomId: roomOneDb.id,
          createdBy: userDb.id,
        }),
      )
      await scheduleRepository.save(
        new CreateCourseOfferingScheduleParams({
          actor: adminActor,
          courseOfferingId: offeringOneDb.id,
          weekNumber: 3,
          date: '2026-09-21',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOneDb.id,
          roomId: roomOneDb.id,
          createdBy: userDb.id,
        }),
      )

      const beforePrev = await scheduleRepository.save(
        new CreateCourseOfferingScheduleParams({
          actor: adminActor,
          courseOfferingId: offeringOneDb.id,
          weekNumber: 2,
          date: '2026-09-07',
          startTime: '13:00',
          endTime: '15:00',
          lecturerId: lecturerTwoDb.id,
          roomId: roomTwoDb.id,
          createdBy: userDb.id,
        }),
      )
      expect(beforePrev).toStrictEqual(
        AppResult.failed(
          new ConflictException(
            'Jadwal minggu ke-2 (2026-09-07) harus setelah jadwal minggu ke-1 (2026-09-07).',
          ),
        ),
      )

      const afterNext = await scheduleRepository.save(
        new CreateCourseOfferingScheduleParams({
          actor: adminActor,
          courseOfferingId: offeringOneDb.id,
          weekNumber: 2,
          date: '2026-09-21',
          startTime: '13:00',
          endTime: '15:00',
          lecturerId: lecturerTwoDb.id,
          roomId: roomTwoDb.id,
          createdBy: userDb.id,
        }),
      )
      expect(afterNext).toStrictEqual(
        AppResult.failed(
          new ConflictException(
            'Jadwal minggu ke-2 (2026-09-21) harus sebelum jadwal minggu ke-3 (2026-09-21).',
          ),
        ),
      )

      const strictlyBetween = await scheduleRepository.save(
        new CreateCourseOfferingScheduleParams({
          actor: adminActor,
          courseOfferingId: offeringOneDb.id,
          weekNumber: 2,
          date: '2026-09-14',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerTwoDb.id,
          roomId: roomTwoDb.id,
          createdBy: userDb.id,
        }),
      )
      expect(strictlyBetween.exception).toBeNull()
    })

    it('should reject overlapping room bookings while allowing back-to-back and concurrent online sessions', async () => {
      await scheduleRepository.save(
        new CreateCourseOfferingScheduleParams({
          actor: adminActor,
          courseOfferingId: offeringOneDb.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOneDb.id,
          roomId: roomOneDb.id,
          createdBy: userDb.id,
        }),
      )

      const overlapRoom = await scheduleRepository.save(
        new CreateCourseOfferingScheduleParams({
          actor: adminActor,
          courseOfferingId: offeringTwoDb.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '09:00',
          endTime: '11:00',
          lecturerId: lecturerTwoDb.id,
          roomId: roomOneDb.id,
          createdBy: userDb.id,
        }),
      )
      expect(overlapRoom).toStrictEqual(
        AppResult.failed(
          new ConflictException(
            'Ruangan sudah digunakan pada tanggal 2026-09-07 pukul 08:00-10:00.',
          ),
        ),
      )

      const backToBack = await scheduleRepository.save(
        new CreateCourseOfferingScheduleParams({
          actor: adminActor,
          courseOfferingId: offeringTwoDb.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '10:00',
          endTime: '12:00',
          lecturerId: lecturerTwoDb.id,
          roomId: roomOneDb.id,
          createdBy: userDb.id,
        }),
      )
      expect(backToBack.exception).toBeNull()

      // Online sessions (roomId: null) should never collide with each other on room
      const onlineOne = await scheduleRepository.save(
        new CreateCourseOfferingScheduleParams({
          actor: adminActor,
          courseOfferingId: offeringOneDb.id,
          weekNumber: 2,
          date: '2026-09-14',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOneDb.id,
          roomId: null,
          createdBy: userDb.id,
        }),
      )
      const onlineTwo = await scheduleRepository.save(
        new CreateCourseOfferingScheduleParams({
          actor: adminActor,
          courseOfferingId: offeringTwoDb.id,
          weekNumber: 2,
          date: '2026-09-14',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerTwoDb.id,
          roomId: null,
          createdBy: userDb.id,
        }),
      )
      expect(onlineOne.exception).toBeNull()
      expect(onlineTwo.exception).toBeNull()
    })

    it('should reject overlapping lecturer bookings while allowing back-to-back sessions', async () => {
      await scheduleRepository.save(
        new CreateCourseOfferingScheduleParams({
          actor: adminActor,
          courseOfferingId: offeringOneDb.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOneDb.id,
          roomId: roomOneDb.id,
          createdBy: userDb.id,
        }),
      )

      const overlapLecturer = await scheduleRepository.save(
        new CreateCourseOfferingScheduleParams({
          actor: adminActor,
          courseOfferingId: offeringTwoDb.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '09:30',
          endTime: '11:30',
          lecturerId: lecturerOneDb.id,
          roomId: roomTwoDb.id,
          createdBy: userDb.id,
        }),
      )
      expect(overlapLecturer).toStrictEqual(
        AppResult.failed(
          new ConflictException(
            'Dosen sudah memiliki jadwal pada tanggal 2026-09-07 pukul 08:00-10:00.',
          ),
        ),
      )

      const backToBack = await scheduleRepository.save(
        new CreateCourseOfferingScheduleParams({
          actor: adminActor,
          courseOfferingId: offeringTwoDb.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '10:00',
          endTime: '12:00',
          lecturerId: lecturerOneDb.id,
          roomId: roomTwoDb.id,
          createdBy: userDb.id,
        }),
      )
      expect(backToBack.exception).toBeNull()
    })

    it('should fail with NotFoundException when foreign key does not exist', async () => {
      const result = await scheduleRepository.save(
        new CreateCourseOfferingScheduleParams({
          actor: adminActor,
          courseOfferingId: 'missing-offering-id',
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOneDb.id,
          roomId: roomOneDb.id,
          createdBy: userDb.id,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException(
            'Kelas mata kuliah, dosen, ruangan, atau pengguna tidak ditemukan.',
          ),
        ),
      )
    })
  })

  describe('getAll', () => {
    it('should return schedules ordered by date ASC, start_time ASC, week_number ASC with pagination and filters', async () => {
      const s2 = (
        await scheduleRepository.save(
          new CreateCourseOfferingScheduleParams({
            actor: adminActor,
            courseOfferingId: offeringOneDb.id,
            weekNumber: 2,
            date: '2026-09-14',
            startTime: '10:00',
            endTime: '12:00',
            lecturerId: lecturerTwoDb.id,
            roomId: roomTwoDb.id,
            createdBy: userDb.id,
          }),
        )
      ).data!
      const s1 = (
        await scheduleRepository.save(
          new CreateCourseOfferingScheduleParams({
            actor: adminActor,
            courseOfferingId: offeringOneDb.id,
            weekNumber: 1,
            date: '2026-09-07',
            startTime: '08:00',
            endTime: '10:00',
            lecturerId: lecturerOneDb.id,
            roomId: roomOneDb.id,
            createdBy: userDb.id,
          }),
        )
      ).data!
      const s3 = (
        await scheduleRepository.save(
          new CreateCourseOfferingScheduleParams({
            actor: adminActor,
            courseOfferingId: offeringTwoDb.id,
            weekNumber: 1,
            date: '2026-09-14',
            startTime: '08:00',
            endTime: '10:00',
            lecturerId: lecturerOneDb.id,
            roomId: roomOneDb.id,
            createdBy: userDb.id,
          }),
        )
      ).data!

      const all = await scheduleRepository.getAll(
        new GetCourseOfferingSchedulesParams({ page: 1, pageSize: 2 }),
      )
      expect(all).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: [s1, s3],
            pagination: new PaginationResult({
              page: 1,
              pageSize: 2,
              total: 3,
            }),
          }),
        ),
      )

      const byTerm = await scheduleRepository.getAll(
        new GetCourseOfferingSchedulesParams({ termId: termTwoDb.id }),
      )
      expect(byTerm.data?.data).toStrictEqual([s3])

      const byOffering = await scheduleRepository.getAll(
        new GetCourseOfferingSchedulesParams({
          courseOfferingId: offeringOneDb.id,
        }),
      )
      expect(byOffering.data?.data).toStrictEqual([s1, s2])

      const byLecturer = await scheduleRepository.getAll(
        new GetCourseOfferingSchedulesParams({ lecturerId: lecturerTwoDb.id }),
      )
      expect(byLecturer.data?.data).toStrictEqual([s2])

      const byRoom = await scheduleRepository.getAll(
        new GetCourseOfferingSchedulesParams({ roomId: roomTwoDb.id }),
      )
      expect(byRoom.data?.data).toStrictEqual([s2])

      const byDateRange = await scheduleRepository.getAll(
        new GetCourseOfferingSchedulesParams({
          dateFrom: '2026-09-10',
          dateTo: '2026-09-14',
        }),
      )
      expect(byDateRange.data?.data).toStrictEqual([s3, s2])
    })

    it('should filter schedules by search across course, offering, lecturer, and room case-insensitively', async () => {
      const sAlgo = (
        await scheduleRepository.save(
          new CreateCourseOfferingScheduleParams({
            actor: adminActor,
            courseOfferingId: offeringOneDb.id,
            weekNumber: 1,
            date: '2026-09-07',
            startTime: '08:00',
            endTime: '10:00',
            lecturerId: lecturerOneDb.id,
            roomId: roomOneDb.id,
            createdBy: userDb.id,
          }),
        )
      ).data!
      const sAlgoEven = (
        await scheduleRepository.save(
          new CreateCourseOfferingScheduleParams({
            actor: adminActor,
            courseOfferingId: offeringTwoDb.id,
            weekNumber: 1,
            date: '2026-09-14',
            startTime: '08:00',
            endTime: '10:00',
            lecturerId: lecturerOneDb.id,
            roomId: roomOneDb.id,
            createdBy: userDb.id,
          }),
        )
      ).data!
      const sDbOnline = (
        await scheduleRepository.save(
          new CreateCourseOfferingScheduleParams({
            actor: adminActor,
            courseOfferingId: offeringThreeDb.id,
            weekNumber: 1,
            date: '2026-09-08',
            startTime: '10:00',
            endTime: '12:00',
            lecturerId: lecturerTwoDb.id,
            roomId: null,
            createdBy: userDb.id,
          }),
        )
      ).data!
      const sDbInRoomTwo = (
        await scheduleRepository.save(
          new CreateCourseOfferingScheduleParams({
            actor: adminActor,
            courseOfferingId: offeringThreeDb.id,
            weekNumber: 2,
            date: '2026-09-15',
            startTime: '10:00',
            endTime: '12:00',
            lecturerId: lecturerTwoDb.id,
            roomId: roomTwoDb.id,
            createdBy: userDb.id,
          }),
        )
      ).data!

      // Match by course.code (case-insensitive)
      const byCourseCode = await scheduleRepository.getAll(
        new GetCourseOfferingSchedulesParams({ search: 'cs202' }),
      )
      expect(byCourseCode.data?.data).toStrictEqual([sDbOnline, sDbInRoomTwo])

      // Match by course.name (case-insensitive)
      const byCourseName = await scheduleRepository.getAll(
        new GetCourseOfferingSchedulesParams({ search: 'database' }),
      )
      expect(byCourseName.data?.data).toStrictEqual([sDbOnline, sDbInRoomTwo])

      // Match by course_offerings.name (case-insensitive)
      const byOfferingName = await scheduleRepository.getAll(
        new GetCourseOfferingSchedulesParams({ search: 'c1' }),
      )
      expect(byOfferingName.data?.data).toStrictEqual([sDbOnline, sDbInRoomTwo])

      // Match by lecturer.name and lecturer.display_name (case-insensitive)
      const byLecturerName = await scheduleRepository.getAll(
        new GetCourseOfferingSchedulesParams({ search: 'siti' }),
      )
      expect(byLecturerName.data?.data).toStrictEqual([sDbOnline, sDbInRoomTwo])

      const byLecturerDisplayName = await scheduleRepository.getAll(
        new GetCourseOfferingSchedulesParams({ search: 'm.t.' }),
      )
      expect(byLecturerDisplayName.data?.data).toStrictEqual([
        sDbOnline,
        sDbInRoomTwo,
      ])

      // Match by room.name (case-insensitive); online schedule (roomId: null) is excluded
      const byRoomName = await scheduleRepository.getAll(
        new GetCourseOfferingSchedulesParams({ search: 'r102' }),
      )
      expect(byRoomName.data?.data).toStrictEqual([sDbInRoomTwo])

      // Combine search with another filter (termId)
      const bySearchAndTerm = await scheduleRepository.getAll(
        new GetCourseOfferingSchedulesParams({
          search: 'algorithms',
          termId: termTwoDb.id,
        }),
      )
      expect(bySearchAndTerm.data?.data).toStrictEqual([sAlgoEven])

      // Verify sAlgo is returned when searching its room/offering without extra term filter
      const byOfferingA1 = await scheduleRepository.getAll(
        new GetCourseOfferingSchedulesParams({ search: 'a1' }),
      )
      expect(byOfferingA1.data?.data).toStrictEqual([sAlgo])

      // Unmatched search returns empty paginated result
      const unmatched = await scheduleRepository.getAll(
        new GetCourseOfferingSchedulesParams({ search: 'nonexistent-query' }),
      )
      expect(unmatched).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: [],
            pagination: new PaginationResult({
              page: 1,
              pageSize: 10,
              total: 0,
            }),
          }),
        ),
      )
    })

    it('should return empty result when no schedules exist', async () => {
      const result = await scheduleRepository.getAll(new Pagination({}))
      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: [],
            pagination: new PaginationResult({
              page: 1,
              pageSize: 10,
              total: 0,
            }),
          }),
        ),
      )
    })

    it('should still return active schedules even if referenced course, lecturer, or room is soft-deleted', async () => {
      const tempCourse = await dataSource.manager.save(
        new CourseDBEntity({
          code: 'CS999',
          name: 'Legacy Course',
          credits: 2,
          semester: 1,
          courseType: CourseType.elective,
          deliveryType: CourseDeliveryType.theory,
          programId: programDb.id,
          createdBy: userDb.id,
        }),
      )
      const tempOffering = await dataSource.manager.save(
        new CourseOfferingDBEntity({
          termId: termOneDb.id,
          courseId: tempCourse.id,
          name: 'Z1',
          createdBy: userDb.id,
        }),
      )
      const tempLecturer = await dataSource.manager.save(
        new LecturerDBEntity({
          name: 'Temp Lecturer',
          displayName: 'Dr. Temp Lecturer',
          programId: programDb.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.doctorate,
          createdBy: userDb.id,
        }),
      )
      const tempRoom = await dataSource.manager.save(
        new RoomDBEntity({
          buildingId: buildingDb.id,
          name: 'R999',
          type: RoomType.classroom,
          createdBy: userDb.id,
        }),
      )
      const created = (
        await scheduleRepository.save(
          new CreateCourseOfferingScheduleParams({
            actor: adminActor,
            courseOfferingId: tempOffering.id,
            weekNumber: 1,
            date: '2026-09-07',
            startTime: '08:00',
            endTime: '10:00',
            lecturerId: tempLecturer.id,
            roomId: tempRoom.id,
            createdBy: userDb.id,
          }),
        )
      ).data!

      await dataSource.manager.softRemove([tempCourse, tempLecturer, tempRoom])

      const result = await scheduleRepository.getAll(
        new GetCourseOfferingSchedulesParams({
          courseOfferingId: tempOffering.id,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new PaginatedResult({
            data: [created],
            pagination: new PaginationResult({
              page: 1,
              pageSize: 10,
              total: 1,
            }),
          }),
        ),
      )
    })
  })

  describe('getById', () => {
    it('should return schedule when found and NotFoundException when missing', async () => {
      const created = (
        await scheduleRepository.save(
          new CreateCourseOfferingScheduleParams({
            actor: adminActor,
            courseOfferingId: offeringOneDb.id,
            weekNumber: 1,
            date: '2026-09-07',
            startTime: '08:00',
            endTime: '10:00',
            lecturerId: lecturerOneDb.id,
            roomId: roomOneDb.id,
            createdBy: userDb.id,
          }),
        )
      ).data!

      expect(await scheduleRepository.getById(created.id)).toStrictEqual(
        AppResult.success(created),
      )
      expect(await scheduleRepository.getById('missing-id')).toStrictEqual(
        AppResult.failed(
          new NotFoundException('Jadwal kelas mata kuliah tidak ditemukan.'),
        ),
      )
    })

    it('should still return active schedule when referenced course, lecturer, or room is soft-deleted', async () => {
      const tempCourse = await dataSource.manager.save(
        new CourseDBEntity({
          code: 'CS998',
          name: 'Legacy Course 2',
          credits: 2,
          semester: 1,
          courseType: CourseType.elective,
          deliveryType: CourseDeliveryType.theory,
          programId: programDb.id,
          createdBy: userDb.id,
        }),
      )
      const tempOffering = await dataSource.manager.save(
        new CourseOfferingDBEntity({
          termId: termOneDb.id,
          courseId: tempCourse.id,
          name: 'Z2',
          createdBy: userDb.id,
        }),
      )
      const tempLecturer = await dataSource.manager.save(
        new LecturerDBEntity({
          name: 'Temp Lecturer 2',
          displayName: 'Dr. Temp Lecturer 2',
          programId: programDb.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.doctorate,
          createdBy: userDb.id,
        }),
      )
      const tempRoom = await dataSource.manager.save(
        new RoomDBEntity({
          buildingId: buildingDb.id,
          name: 'R998',
          type: RoomType.classroom,
          createdBy: userDb.id,
        }),
      )
      const created = (
        await scheduleRepository.save(
          new CreateCourseOfferingScheduleParams({
            actor: adminActor,
            courseOfferingId: tempOffering.id,
            weekNumber: 1,
            date: '2026-09-07',
            startTime: '08:00',
            endTime: '10:00',
            lecturerId: tempLecturer.id,
            roomId: tempRoom.id,
            createdBy: userDb.id,
          }),
        )
      ).data!

      await dataSource.manager.softRemove([tempCourse, tempLecturer, tempRoom])

      expect(await scheduleRepository.getById(created.id)).toStrictEqual(
        AppResult.success(created),
      )
    })
  })

  describe('update', () => {
    it('should update lecturer/room/time and allow pushing forward or delaying within adjacent week bounds', async () => {
      const w3 = (
        await scheduleRepository.save(
          new CreateCourseOfferingScheduleParams({
            actor: adminActor,
            courseOfferingId: offeringOneDb.id,
            weekNumber: 3,
            date: '2026-09-21',
            startTime: '08:00',
            endTime: '10:00',
            lecturerId: lecturerOneDb.id,
            roomId: roomOneDb.id,
            createdBy: userDb.id,
          }),
        )
      ).data!
      const w4 = (
        await scheduleRepository.save(
          new CreateCourseOfferingScheduleParams({
            actor: adminActor,
            courseOfferingId: offeringOneDb.id,
            weekNumber: 4,
            date: '2026-09-28',
            startTime: '08:00',
            endTime: '10:00',
            lecturerId: lecturerOneDb.id,
            roomId: roomOneDb.id,
            createdBy: userDb.id,
          }),
        )
      ).data!
      const w5 = (
        await scheduleRepository.save(
          new CreateCourseOfferingScheduleParams({
            actor: adminActor,
            courseOfferingId: offeringOneDb.id,
            weekNumber: 5,
            date: '2026-10-05',
            startTime: '08:00',
            endTime: '10:00',
            lecturerId: lecturerOneDb.id,
            roomId: roomOneDb.id,
            createdBy: userDb.id,
          }),
        )
      ).data!

      // Push week 4 forward validly (between 2026-09-21 and 2026-10-05) and switch lecturer/room
      const pushed = await scheduleRepository.update(
        new UpdateCourseOfferingScheduleParams({
          actor: adminActor,
          id: w4.id,
          date: '2026-09-23',
          startTime: '09:00',
          endTime: '11:00',
          lecturerId: lecturerTwoDb.id,
          roomId: null,
        }),
      )
      expect(pushed.exception).toBeNull()
      expect(pushed.data).toStrictEqual(
        new CourseOfferingSchedule({
          id: w4.id,
          courseOffering: new CourseOfferingScheduleOffering({
            id: offeringOneDb.id,
            name: offeringOneDb.name,
            courseId: courseDb.id,
            courseName: courseDb.name,
          }),
          weekNumber: 4,
          date: '2026-09-23',
          startTime: '09:00',
          endTime: '11:00',
          lecturer: new CourseOfferingScheduleLecturer({
            id: lecturerTwoDb.id,
            displayName: lecturerTwoDb.displayName,
          }),
          room: null,
        }),
      )

      // Delay week 4 validly (still < w5 2026-10-05)
      const delayed = await scheduleRepository.update(
        new UpdateCourseOfferingScheduleParams({
          actor: adminActor,
          id: w4.id,
          date: '2026-10-02',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOneDb.id,
          roomId: roomTwoDb.id,
        }),
      )
      expect(delayed.exception).toBeNull()
      expect(delayed.data).toStrictEqual(
        new CourseOfferingSchedule({
          id: w4.id,
          courseOffering: new CourseOfferingScheduleOffering({
            id: offeringOneDb.id,
            name: offeringOneDb.name,
            courseId: courseDb.id,
            courseName: courseDb.name,
          }),
          weekNumber: 4,
          date: '2026-10-02',
          startTime: '08:00',
          endTime: '10:00',
          lecturer: new CourseOfferingScheduleLecturer({
            id: lecturerOneDb.id,
            displayName: lecturerOneDb.displayName,
          }),
          room: new CourseOfferingScheduleRoom({
            id: roomTwoDb.id,
            name: roomTwoDb.name,
          }),
        }),
      )

      // Pushing week 4 on or before week 3 fails
      const pushTooFar = await scheduleRepository.update(
        new UpdateCourseOfferingScheduleParams({
          actor: adminActor,
          id: w4.id,
          date: w3.date,
          startTime: '13:00',
          endTime: '15:00',
          lecturerId: lecturerTwoDb.id,
          roomId: roomTwoDb.id,
        }),
      )
      expect(pushTooFar).toStrictEqual(
        AppResult.failed(
          new ConflictException(
            'Jadwal minggu ke-4 (2026-09-21) harus setelah jadwal minggu ke-3 (2026-09-21).',
          ),
        ),
      )

      // Delaying week 4 on or after week 5 fails
      const delayTooFar = await scheduleRepository.update(
        new UpdateCourseOfferingScheduleParams({
          actor: adminActor,
          id: w4.id,
          date: w5.date,
          startTime: '13:00',
          endTime: '15:00',
          lecturerId: lecturerTwoDb.id,
          roomId: roomTwoDb.id,
        }),
      )
      expect(delayTooFar).toStrictEqual(
        AppResult.failed(
          new ConflictException(
            'Jadwal minggu ke-4 (2026-10-05) harus sebelum jadwal minggu ke-5 (2026-10-05).',
          ),
        ),
      )

      // After soft-deleting week 4, week 5 still cannot be pushed on/before week 3
      await scheduleRepository.deleteById(w4.id)
      const gapConflict = await scheduleRepository.update(
        new UpdateCourseOfferingScheduleParams({
          actor: adminActor,
          id: w5.id,
          date: '2026-09-20',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerTwoDb.id,
          roomId: roomTwoDb.id,
        }),
      )
      expect(gapConflict).toStrictEqual(
        AppResult.failed(
          new ConflictException(
            'Jadwal minggu ke-5 (2026-09-20) harus setelah jadwal minggu ke-3 (2026-09-21).',
          ),
        ),
      )
    })

    it('should allow updating a schedule time on its own date without self-conflict, while rejecting conflicts with other schedules', async () => {
      const s1 = (
        await scheduleRepository.save(
          new CreateCourseOfferingScheduleParams({
            actor: adminActor,
            courseOfferingId: offeringOneDb.id,
            weekNumber: 1,
            date: '2026-09-07',
            startTime: '08:00',
            endTime: '10:00',
            lecturerId: lecturerOneDb.id,
            roomId: roomOneDb.id,
            createdBy: userDb.id,
          }),
        )
      ).data!
      await scheduleRepository.save(
        new CreateCourseOfferingScheduleParams({
          actor: adminActor,
          courseOfferingId: offeringTwoDb.id,
          weekNumber: 1,
          date: '2026-09-07',
          startTime: '10:00',
          endTime: '12:00',
          lecturerId: lecturerTwoDb.id,
          roomId: roomOneDb.id,
          createdBy: userDb.id,
        }),
      )

      // Extending own time without hitting s2 works (no self-conflict)
      const selfEdit = await scheduleRepository.update(
        new UpdateCourseOfferingScheduleParams({
          actor: adminActor,
          id: s1.id,
          date: '2026-09-07',
          startTime: '08:30',
          endTime: '10:00',
          lecturerId: lecturerOneDb.id,
          roomId: roomOneDb.id,
        }),
      )
      expect(selfEdit.exception).toBeNull()

      // Extending into s2's room slot fails
      const conflictRoom = await scheduleRepository.update(
        new UpdateCourseOfferingScheduleParams({
          actor: adminActor,
          id: s1.id,
          date: '2026-09-07',
          startTime: '09:00',
          endTime: '11:00',
          lecturerId: lecturerOneDb.id,
          roomId: roomOneDb.id,
        }),
      )
      expect(conflictRoom).toStrictEqual(
        AppResult.failed(
          new ConflictException(
            'Ruangan sudah digunakan pada tanggal 2026-09-07 pukul 10:00-12:00.',
          ),
        ),
      )

      // Switching to lecturerTwo during lecturerTwo's slot fails
      const conflictLecturer = await scheduleRepository.update(
        new UpdateCourseOfferingScheduleParams({
          actor: adminActor,
          id: s1.id,
          date: '2026-09-07',
          startTime: '09:00',
          endTime: '11:00',
          lecturerId: lecturerTwoDb.id,
          roomId: roomTwoDb.id,
        }),
      )
      expect(conflictLecturer).toStrictEqual(
        AppResult.failed(
          new ConflictException(
            'Dosen sudah memiliki jadwal pada tanggal 2026-09-07 pukul 10:00-12:00.',
          ),
        ),
      )
    })

    it('should return NotFoundException when schedule does not exist', async () => {
      const result = await scheduleRepository.update(
        new UpdateCourseOfferingScheduleParams({
          actor: adminActor,
          id: 'missing-id',
          date: '2026-09-07',
          startTime: '08:00',
          endTime: '10:00',
          lecturerId: lecturerOneDb.id,
          roomId: roomOneDb.id,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException('Jadwal kelas mata kuliah tidak ditemukan.'),
        ),
      )
    })
  })

  describe('deleteById', () => {
    it('should soft-delete existing schedule and succeed when missing', async () => {
      const created = (
        await scheduleRepository.save(
          new CreateCourseOfferingScheduleParams({
            actor: adminActor,
            courseOfferingId: offeringOneDb.id,
            weekNumber: 1,
            date: '2026-09-07',
            startTime: '08:00',
            endTime: '10:00',
            lecturerId: lecturerOneDb.id,
            roomId: roomOneDb.id,
            createdBy: userDb.id,
          }),
        )
      ).data!

      expect(await scheduleRepository.deleteById(created.id)).toStrictEqual(
        AppResult.success(null),
      )

      const dbRow = await dataSource.manager.findOne(
        CourseOfferingScheduleDBEntity,
        {
          where: { id: created.id },
          withDeleted: true,
        },
      )
      expect(dbRow?.deletedAt).not.toBeNull()

      expect(await scheduleRepository.deleteById('missing-id')).toStrictEqual(
        AppResult.success(null),
      )
    })
  })
})
