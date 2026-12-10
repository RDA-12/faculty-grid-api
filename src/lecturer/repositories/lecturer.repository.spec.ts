import { DataSource } from 'typeorm'
import { Test } from '@nestjs/testing'
import { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role, UserRole } from '../../authz/entities/role.entity.js'
import { UserDBEntity } from '../../common/database/entities/user.entity.js'
import { FacultyDBEntity } from '../../common/database/entities/faculty.entity.js'
import { ProgramDBEntity } from '../../common/database/entities/program.entity.js'
import { RankDBEntity } from '../../common/database/entities/rank.entity.js'
import { FunctionalTitleDBEntity } from '../../common/database/entities/functional-title.entity.js'
import { LecturerDBEntity } from '../../common/database/entities/lecturer.entity.js'
import { ProgramDegreeLevel } from '../../organization/entities/program.entity.js'
import { RankType } from '../../employment/entities/rank.entity.js'
import {
  AcademicDegree,
  EmploymentStatus,
} from '../../employment/entities/employment.entity.js'
import { Lecturer, LecturerType } from '../entities/lecturer.entity.js'
import { createTestDataSource } from '../../../test/common/database/test-database.js'
import { LecturerRepository } from './lecturer.repository.js'
import { CreateLecturerParams } from '../use-cases/create-lecturer.use-case.js'
import { GetLecturersParams } from '../use-cases/get-lecturers.use-case.js'
import { UpdateLecturerParams } from '../use-cases/update-lecturer.use-case.js'
import { AppResult } from '../../common/app-result.js'
import {
  NotFoundException,
  UnexpectedException,
} from '../../common/app-exception.js'
import {
  PaginatedResult,
  Pagination,
  PaginationResult,
} from '../../common/pagination.js'

describe('LecturerRepository', () => {
  let userDb: UserDBEntity
  let facultyDb: FacultyDBEntity
  let programDb: ProgramDBEntity
  let otherProgramDb: ProgramDBEntity
  let asnRankDb: RankDBEntity
  let militaryRankDb: RankDBEntity
  let functionalTitleDb: FunctionalTitleDBEntity
  let dataSource: DataSource
  let lecturerRepository: LecturerRepository
  const adminActor = new AuthzUser({
    id: 'admin-id',
    name: 'Admin',
    email: 'admin@example.com',
    roles: [
      new UserRole({
        id: 'ur-1',
        userId: 'admin-id',
        role: Role.admin,
        facultyId: null,
        programId: null,
      }),
    ],
  })

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: DataSource,
          useFactory: createTestDataSource,
        },
        LecturerRepository,
      ],
    }).compile()

    dataSource = moduleRef.get(DataSource)

    const insertUserDb = new UserDBEntity()
    insertUserDb.name = 'Admin'
    insertUserDb.email = 'admin@example.com'
    userDb = await dataSource.manager.save(insertUserDb)

    const insertFacultyDb = new FacultyDBEntity()
    insertFacultyDb.name = 'Engineering'
    insertFacultyDb.createdBy = userDb.id
    facultyDb = await dataSource.manager.save(insertFacultyDb)

    programDb = await dataSource.manager.save(
      new ProgramDBEntity({
        name: 'Informatics',
        degreeLevel: ProgramDegreeLevel.bachelor,
        facultyId: facultyDb.id,
        createdBy: userDb.id,
      }),
    )

    otherProgramDb = await dataSource.manager.save(
      new ProgramDBEntity({
        name: 'Electrical Engineering',
        degreeLevel: ProgramDegreeLevel.master,
        facultyId: facultyDb.id,
        createdBy: userDb.id,
      }),
    )

    asnRankDb = await dataSource.manager.save(
      new RankDBEntity({
        name: 'Penata Muda (III/a)',
        shortName: 'Penda III/a',
        type: RankType.asn,
        createdBy: userDb.id,
      }),
    )

    militaryRankDb = await dataSource.manager.save(
      new RankDBEntity({
        name: 'Mayor',
        shortName: 'May',
        type: RankType.military,
        createdBy: userDb.id,
      }),
    )

    functionalTitleDb = await dataSource.manager.save(
      new FunctionalTitleDBEntity({
        name: 'Lektor',
        createdBy: userDb.id,
      }),
    )

    lecturerRepository = moduleRef.get(LecturerRepository)
  })

  beforeEach(async () => {
    await dataSource.query(
      `TRUNCATE TABLE "lecturers" RESTART IDENTITY CASCADE`,
    )
  })

  describe('save', () => {
    it('should save and return lecturer with all fields', async () => {
      const params = new CreateLecturerParams({
        type: LecturerType.internal,
        name: 'Budi Santoso',
        displayName: 'Dr. Budi Santoso, S.T., M.T.',
        programId: programDb.id,
        employmentStatus: EmploymentStatus.asn,
        rankId: asnRankDb.id,
        functionalTitleId: functionalTitleDb.id,
        academicDegree: AcademicDegree.doctorate,
        createdBy: userDb.id,
        actor: adminActor,
      })

      const result = await lecturerRepository.save(params)

      expect(result.data).not.toBeNull()
      expect(result.data).toMatchObject({
        name: params.name,
        displayName: params.displayName,
        programId: params.programId,
        employmentStatus: params.employmentStatus,
        rankId: params.rankId,
        functionalTitleId: params.functionalTitleId,
        academicDegree: params.academicDegree,
      })

      const row = await dataSource.manager.findOneBy(LecturerDBEntity, {
        id: result.data!.id,
      })
      expect(row?.name).toBe(params.name)
      expect(row?.displayName).toBe(params.displayName)
      expect(row?.createdBy).toBe(userDb.id)
    })

    it('should save and return lecturer with nullable rankId and functionalTitleId', async () => {
      const params = new CreateLecturerParams({
        type: LecturerType.internal,
        name: 'Siti Aminah',
        displayName: 'Siti Aminah, S.Kom., M.Kom.',
        programId: programDb.id,
        employmentStatus: EmploymentStatus.contract,
        rankId: null,
        functionalTitleId: null,
        academicDegree: AcademicDegree.master,
        createdBy: userDb.id,
        actor: adminActor,
      })

      const result = await lecturerRepository.save(params)

      expect(result.data).toMatchObject({
        name: params.name,
        displayName: params.displayName,
        programId: params.programId,
        employmentStatus: EmploymentStatus.contract,
        rankId: null,
        functionalTitleId: null,
        academicDegree: AcademicDegree.master,
      })
    })

    it('should return NotFoundException when programId is not found', async () => {
      const params = new CreateLecturerParams({
        type: LecturerType.internal,
        name: 'Budi Santoso',
        displayName: 'Dr. Budi Santoso',
        programId: 'not-found',
        employmentStatus: EmploymentStatus.asn,
        rankId: asnRankDb.id,
        functionalTitleId: null,
        academicDegree: AcademicDegree.doctorate,
        createdBy: userDb.id,
        actor: adminActor,
      })

      const result = await lecturerRepository.save(params)

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException(
            'Program studi, pangkat, jabatan fungsional, atau pengguna tidak ditemukan.',
          ),
        ),
      )
    })

    it('should return NotFoundException when createdBy user is not found', async () => {
      const params = new CreateLecturerParams({
        type: LecturerType.internal,
        name: 'Budi Santoso',
        displayName: 'Budi Santoso, S.T.',
        programId: programDb.id,
        employmentStatus: EmploymentStatus.contract,
        rankId: null,
        functionalTitleId: null,
        academicDegree: AcademicDegree.bachelor,
        createdBy: 'not-found',
        actor: adminActor,
      })

      const result = await lecturerRepository.save(params)

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException(
            'Program studi, pangkat, jabatan fungsional, atau pengguna tidak ditemukan.',
          ),
        ),
      )
    })

    it('should save and return guest lecturer with null programId, employmentStatus, and rankId', async () => {
      const params = new CreateLecturerParams({
        type: LecturerType.guest,
        name: 'Tamu Undangan',
        displayName: 'Dr. Tamu Undangan, M.T.',
        functionalTitleId: functionalTitleDb.id,
        academicDegree: AcademicDegree.doctorate,
        createdBy: userDb.id,
        actor: adminActor,
      })

      const result = await lecturerRepository.save(params)

      expect(result.data).not.toBeNull()
      expect(result.data).toMatchObject({
        type: LecturerType.guest,
        name: params.name,
        displayName: params.displayName,
        programId: null,
        employmentStatus: null,
        rankId: null,
        functionalTitleId: functionalTitleDb.id,
        academicDegree: AcademicDegree.doctorate,
      })

      const row = await dataSource.manager.findOneBy(LecturerDBEntity, {
        id: result.data!.id,
      })
      expect(row?.type).toBe(LecturerType.guest)
      expect(row?.programId).toBeNull()
      expect(row?.employmentStatus).toBeNull()
      expect(row?.rankId).toBeNull()
    })

    it('should fail DB check constraint when internal lecturer has null programId', async () => {
      const params = new CreateLecturerParams({
        type: LecturerType.internal,
        name: 'Invalid Internal',
        displayName: 'Invalid Internal',
        programId: null,
        employmentStatus: EmploymentStatus.contract,
        academicDegree: AcademicDegree.master,
        createdBy: userDb.id,
        actor: adminActor,
      })

      const result = await lecturerRepository.save(params)

      expect(result.exception).toBeInstanceOf(UnexpectedException)
    })

    it('should fail DB check constraint when guest lecturer has non-null programId', async () => {
      const params = new CreateLecturerParams({
        type: LecturerType.guest,
        name: 'Invalid Guest',
        displayName: 'Invalid Guest',
        programId: programDb.id,
        employmentStatus: null,
        academicDegree: AcademicDegree.master,
        createdBy: userDb.id,
        actor: adminActor,
      })

      const result = await lecturerRepository.save(params)

      expect(result.exception).toBeInstanceOf(UnexpectedException)
    })
  })

  describe('getAll', () => {
    let expected: Lecturer[] = []

    beforeEach(async () => {
      const rows: Lecturer[] = []
      const configs = [
        {
          name: 'Lecturer 0',
          displayName: 'Dr. Lecturer 0, S.T., M.T.',
          programId: programDb.id,
          employmentStatus: EmploymentStatus.asn,
          rankId: asnRankDb.id,
          functionalTitleId: functionalTitleDb.id,
          academicDegree: AcademicDegree.doctorate,
        },
        {
          name: 'Lecturer 1',
          displayName: 'Mayor Lecturer 1, M.T.',
          programId: otherProgramDb.id,
          employmentStatus: EmploymentStatus.military,
          rankId: militaryRankDb.id,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
        },
        {
          name: 'Lecturer 2',
          displayName: 'Lecturer 2, S.Kom.',
          programId: programDb.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
        },
      ]
      for (let i = 0; i < configs.length; i++) {
        const cfg = configs[i]
        const entity = new LecturerDBEntity({
          ...cfg,
          createdBy: userDb.id,
          createdAt: new Date(2026, 10, 1 + i),
        })
        const saved = await dataSource.manager.save(entity)
        rows.unshift(saved.toDomain())
      }
      expected = rows
    })

    it('should return all lecturers ordered by createdAt DESC', async () => {
      const result = await lecturerRepository.getAll()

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

    it('should return paginated lecturers', async () => {
      const result = await lecturerRepository.getAll(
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

    it('should filter lecturers by programId', async () => {
      const result = await lecturerRepository.getAll(
        new GetLecturersParams({ programId: otherProgramDb.id }),
      )

      expect(result.data?.data).toStrictEqual([expected[1]])
    })

    it('should filter lecturers by employmentStatus', async () => {
      const result = await lecturerRepository.getAll(
        new GetLecturersParams({
          employmentStatus: EmploymentStatus.contract,
        }),
      )

      expect(result.data?.data).toStrictEqual([expected[0]])
    })

    it('should filter lecturers by rankId', async () => {
      const result = await lecturerRepository.getAll(
        new GetLecturersParams({ rankId: militaryRankDb.id }),
      )

      expect(result.data?.data).toStrictEqual([expected[1]])
    })

    it('should filter lecturers by functionalTitleId', async () => {
      const result = await lecturerRepository.getAll(
        new GetLecturersParams({ functionalTitleId: functionalTitleDb.id }),
      )

      expect(result.data?.data).toStrictEqual([expected[2]])
    })

    it('should filter lecturers by academicDegree', async () => {
      const result = await lecturerRepository.getAll(
        new GetLecturersParams({ academicDegree: AcademicDegree.bachelor }),
      )

      expect(result.data?.data).toStrictEqual([expected[0]])
    })

    it('should filter lecturers by search matching name case-insensitively', async () => {
      const result = await lecturerRepository.getAll(
        new GetLecturersParams({ search: 'lecturer 0' }),
      )

      expect(result.data?.data).toStrictEqual([expected[2]])
    })

    it('should filter lecturers by search matching displayName case-insensitively', async () => {
      const result = await lecturerRepository.getAll(
        new GetLecturersParams({ search: 'mayor' }),
      )

      expect(result.data?.data).toStrictEqual([expected[1]])
    })

    it('should filter lecturers by type', async () => {
      const guestSaved = await dataSource.manager.save(
        new LecturerDBEntity({
          type: LecturerType.guest,
          name: 'Guest Lecturer',
          displayName: 'Dr. Guest Lecturer',
          programId: null,
          employmentStatus: null,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.doctorate,
          createdBy: userDb.id,
        }),
      )

      const guestResult = await lecturerRepository.getAll(
        new GetLecturersParams({ type: LecturerType.guest }),
      )
      expect(guestResult.data?.data).toStrictEqual([guestSaved.toDomain()])

      const internalResult = await lecturerRepository.getAll(
        new GetLecturersParams({ type: LecturerType.internal }),
      )
      expect(internalResult.data?.data).toStrictEqual(expected)
    })
  })

  describe('getById', () => {
    let savedLecturer: LecturerDBEntity

    beforeEach(async () => {
      savedLecturer = await dataSource.manager.save(
        new LecturerDBEntity({
          name: 'Budi Santoso',
          displayName: 'Dr. Budi Santoso',
          programId: programDb.id,
          employmentStatus: EmploymentStatus.asn,
          rankId: asnRankDb.id,
          functionalTitleId: functionalTitleDb.id,
          academicDegree: AcademicDegree.doctorate,
          createdBy: userDb.id,
        }),
      )
    })

    it('should return lecturer when found', async () => {
      const result = await lecturerRepository.getById(savedLecturer.id)

      expect(result).toStrictEqual(AppResult.success(savedLecturer.toDomain()))
    })

    it('should return NotFoundException when lecturer is not found', async () => {
      const result = await lecturerRepository.getById('not-found')

      expect(result).toStrictEqual(
        AppResult.failed(new NotFoundException('Dosen tidak ditemukan.')),
      )
    })
  })

  describe('update', () => {
    let savedLecturer: LecturerDBEntity

    beforeEach(async () => {
      savedLecturer = await dataSource.manager.save(
        new LecturerDBEntity({
          name: 'Budi Santoso',
          displayName: 'Dr. Budi Santoso',
          programId: programDb.id,
          employmentStatus: EmploymentStatus.asn,
          rankId: asnRankDb.id,
          functionalTitleId: functionalTitleDb.id,
          academicDegree: AcademicDegree.doctorate,
          createdBy: userDb.id,
        }),
      )
    })

    it('should update lecturer and allow clearing nullable fields', async () => {
      const result = await lecturerRepository.update(
        new UpdateLecturerParams({
          id: savedLecturer.id,
          name: 'Budi Santoso Updated',
          displayName: 'Budi Santoso, M.T.',
          programId: otherProgramDb.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          actor: adminActor,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new Lecturer({
            type: LecturerType.internal,
            id: savedLecturer.id,
            name: 'Budi Santoso Updated',
            displayName: 'Budi Santoso, M.T.',
            programId: otherProgramDb.id,
            employmentStatus: EmploymentStatus.contract,
            rankId: null,
            functionalTitleId: null,
            academicDegree: AcademicDegree.master,
          }),
        ),
      )

      const row = await dataSource.manager.findOneBy(LecturerDBEntity, {
        id: savedLecturer.id,
      })
      expect(row?.displayName).toBe('Budi Santoso, M.T.')
      expect(row?.rankId).toBeNull()
      expect(row?.functionalTitleId).toBeNull()
      expect(row?.employmentStatus).toBe(EmploymentStatus.contract)
    })

    it('should return NotFoundException when programId is not found on update', async () => {
      const result = await lecturerRepository.update(
        new UpdateLecturerParams({
          id: savedLecturer.id,
          name: 'Budi',
          displayName: 'Budi, M.T.',
          programId: 'not-found',
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          actor: adminActor,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException(
            'Program studi, pangkat, atau jabatan fungsional tidak ditemukan.',
          ),
        ),
      )
    })

    it('should return NotFoundException when lecturer is not found', async () => {
      const result = await lecturerRepository.update(
        new UpdateLecturerParams({
          id: 'not-found',
          name: 'Budi',
          displayName: 'Budi, M.T.',
          programId: programDb.id,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          actor: adminActor,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.failed(new NotFoundException('Dosen tidak ditemukan.')),
      )
    })

    it('should update guest lecturer and keep type unchanged', async () => {
      const savedGuest = await dataSource.manager.save(
        new LecturerDBEntity({
          type: LecturerType.guest,
          name: 'Tamu Awal',
          displayName: 'Dr. Tamu Awal',
          programId: null,
          employmentStatus: null,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          createdBy: userDb.id,
        }),
      )

      const result = await lecturerRepository.update(
        new UpdateLecturerParams({
          id: savedGuest.id,
          name: 'Tamu Baru',
          displayName: 'Dr. Tamu Baru, M.T.',
          programId: null,
          employmentStatus: null,
          rankId: null,
          functionalTitleId: functionalTitleDb.id,
          academicDegree: AcademicDegree.doctorate,
          actor: adminActor,
        }),
      )

      expect(result).toStrictEqual(
        AppResult.success(
          new Lecturer({
            type: LecturerType.guest,
            id: savedGuest.id,
            name: 'Tamu Baru',
            displayName: 'Dr. Tamu Baru, M.T.',
            programId: null,
            employmentStatus: null,
            rankId: null,
            functionalTitleId: functionalTitleDb.id,
            academicDegree: AcademicDegree.doctorate,
          }),
        ),
      )

      const row = await dataSource.manager.findOneBy(LecturerDBEntity, {
        id: savedGuest.id,
      })
      expect(row?.type).toBe(LecturerType.guest)
      expect(row?.functionalTitleId).toBe(functionalTitleDb.id)
    })
  })

  describe('deleteById', () => {
    let toBeDeleted: LecturerDBEntity

    beforeEach(async () => {
      toBeDeleted = await dataSource.manager.save(
        new LecturerDBEntity({
          name: 'Budi Santoso',
          displayName: 'Dr. Budi Santoso',
          programId: programDb.id,
          employmentStatus: EmploymentStatus.asn,
          rankId: asnRankDb.id,
          functionalTitleId: null,
          academicDegree: AcademicDegree.doctorate,
          createdBy: userDb.id,
        }),
      )
    })

    it('should soft remove lecturer', async () => {
      const result = await lecturerRepository.deleteById(toBeDeleted.id)

      expect(result).toStrictEqual(AppResult.success(null))

      const activeRow = await dataSource.manager.findOneBy(LecturerDBEntity, {
        id: toBeDeleted.id,
      })
      expect(activeRow).toBeNull()

      const rows = await dataSource.manager.find(LecturerDBEntity, {
        withDeleted: true,
      })
      expect(rows.map((it) => it.id).includes(toBeDeleted.id)).toBeTruthy()
    })

    it('should return success when deleting non-existing lecturer', async () => {
      const result = await lecturerRepository.deleteById('not-found')

      expect(result).toStrictEqual(AppResult.success(null))
    })
  })
})
