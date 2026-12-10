import { DataSource } from 'typeorm'
import { Test } from '@nestjs/testing'
import { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role, UserRole } from '../../authz/entities/role.entity.js'
import { UserDBEntity } from '../../common/database/entities/user.entity.js'
import { FacultyDBEntity } from '../../common/database/entities/faculty.entity.js'
import { ProgramDBEntity } from '../../common/database/entities/program.entity.js'
import { RankDBEntity } from '../../common/database/entities/rank.entity.js'
import { FunctionalTitleDBEntity } from '../../common/database/entities/functional-title.entity.js'
import { StaffDBEntity } from '../../common/database/entities/staff.entity.js'
import { ProgramDegreeLevel } from '../../organization/entities/program.entity.js'
import { RankType } from '../../employment/entities/rank.entity.js'
import {
  AcademicDegree,
  EmploymentStatus,
} from '../../employment/entities/employment.entity.js'
import { Staff } from '../entities/staff.entity.js'
import { createTestDataSource } from '../../../test/common/database/test-database.js'
import { StaffRepository } from './staff.repository.js'
import { CreateStaffParams } from '../use-cases/create-staff.use-case.js'
import { GetStaffParams } from '../use-cases/get-staff.use-case.js'
import { UpdateStaffParams } from '../use-cases/update-staff.use-case.js'
import { AppResult } from '../../common/app-result.js'
import { NotFoundException } from '../../common/app-exception.js'
import {
  PaginatedResult,
  Pagination,
  PaginationResult,
} from '../../common/pagination.js'

describe('StaffRepository', () => {
  let userDb: UserDBEntity
  let facultyDb: FacultyDBEntity
  let otherFacultyDb: FacultyDBEntity
  let programDb: ProgramDBEntity
  let otherProgramDb: ProgramDBEntity
  let asnRankDb: RankDBEntity
  let militaryRankDb: RankDBEntity
  let functionalTitleDb: FunctionalTitleDBEntity
  let dataSource: DataSource
  let staffRepository: StaffRepository
  const adminActor = new AuthzUser({
    id: 'admin-id',
    name: 'Admin',
    email: 'admin@example.com',
    roles: [
      new UserRole({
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
        StaffRepository,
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

    const insertOtherFacultyDb = new FacultyDBEntity()
    insertOtherFacultyDb.name = 'Science'
    insertOtherFacultyDb.createdBy = userDb.id
    otherFacultyDb = await dataSource.manager.save(insertOtherFacultyDb)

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
        name: 'Pranata Komputer',
        createdBy: userDb.id,
      }),
    )

    staffRepository = moduleRef.get(StaffRepository)
  })

  beforeEach(async () => {
    await dataSource.query(`TRUNCATE TABLE "staff" RESTART IDENTITY CASCADE`)
  })

  describe('save', () => {
    it('should save and return university-level staff (null facultyId and programId)', async () => {
      const params = new CreateStaffParams({
        name: 'Budi Santoso',
        displayName: 'Budi Santoso, S.Kom.',
        facultyId: null,
        programId: null,
        employmentStatus: EmploymentStatus.asn,
        rankId: asnRankDb.id,
        functionalTitleId: functionalTitleDb.id,
        academicDegree: AcademicDegree.bachelor,
        createdBy: userDb.id,
        actor: adminActor,
      })

      const result = await staffRepository.save(params)

      expect(result.data).not.toBeNull()
      expect(result.data).toMatchObject({
        name: params.name,
        displayName: params.displayName,
        facultyId: null,
        programId: null,
        employmentStatus: params.employmentStatus,
        rankId: params.rankId,
        functionalTitleId: params.functionalTitleId,
        academicDegree: params.academicDegree,
      })

      const row = await dataSource.manager.findOneBy(StaffDBEntity, {
        id: result.data!.id,
      })
      expect(row?.name).toBe(params.name)
      expect(row?.displayName).toBe(params.displayName)
      expect(row?.facultyId).toBeNull()
      expect(row?.programId).toBeNull()
      expect(row?.createdBy).toBe(userDb.id)
    })

    it('should save and return faculty-level staff', async () => {
      const params = new CreateStaffParams({
        name: 'Andi Wijaya',
        displayName: 'Mayor Andi Wijaya, M.T.',
        facultyId: facultyDb.id,
        programId: null,
        employmentStatus: EmploymentStatus.military,
        rankId: militaryRankDb.id,
        functionalTitleId: null,
        academicDegree: AcademicDegree.master,
        createdBy: userDb.id,
        actor: adminActor,
      })

      const result = await staffRepository.save(params)

      expect(result.data).toMatchObject({
        name: params.name,
        displayName: params.displayName,
        facultyId: facultyDb.id,
        programId: null,
        employmentStatus: EmploymentStatus.military,
        rankId: militaryRankDb.id,
        functionalTitleId: null,
        academicDegree: AcademicDegree.master,
      })
    })

    it('should save and return program-level staff with nullable rankId and functionalTitleId', async () => {
      const params = new CreateStaffParams({
        name: 'Siti Aminah',
        displayName: 'Siti Aminah, S.Kom., M.Kom.',
        facultyId: null,
        programId: programDb.id,
        employmentStatus: EmploymentStatus.contract,
        rankId: null,
        functionalTitleId: null,
        academicDegree: AcademicDegree.master,
        createdBy: userDb.id,
        actor: adminActor,
      })

      const result = await staffRepository.save(params)

      expect(result.data).toMatchObject({
        name: params.name,
        displayName: params.displayName,
        facultyId: null,
        programId: programDb.id,
        employmentStatus: EmploymentStatus.contract,
        rankId: null,
        functionalTitleId: null,
        academicDegree: AcademicDegree.master,
      })
    })

    it('should return NotFoundException when facultyId is not found', async () => {
      const params = new CreateStaffParams({
        name: 'Budi Santoso',
        displayName: 'Budi Santoso, S.T.',
        facultyId: 'not-found',
        employmentStatus: EmploymentStatus.contract,
        academicDegree: AcademicDegree.bachelor,
        createdBy: userDb.id,
        actor: adminActor,
      })

      const result = await staffRepository.save(params)

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException(
            'Fakultas, program studi, pangkat, jabatan fungsional, atau pengguna tidak ditemukan.',
          ),
        ),
      )
    })

    it('should return NotFoundException when programId is not found', async () => {
      const params = new CreateStaffParams({
        name: 'Budi Santoso',
        displayName: 'Budi Santoso, S.T.',
        programId: 'not-found',
        employmentStatus: EmploymentStatus.asn,
        rankId: asnRankDb.id,
        functionalTitleId: null,
        academicDegree: AcademicDegree.doctorate,
        createdBy: userDb.id,
        actor: adminActor,
      })

      const result = await staffRepository.save(params)

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException(
            'Fakultas, program studi, pangkat, jabatan fungsional, atau pengguna tidak ditemukan.',
          ),
        ),
      )
    })

    it('should return NotFoundException when rankId is not found', async () => {
      const params = new CreateStaffParams({
        name: 'Budi Santoso',
        displayName: 'Budi Santoso, S.T.',
        employmentStatus: EmploymentStatus.asn,
        rankId: 'not-found',
        academicDegree: AcademicDegree.bachelor,
        createdBy: userDb.id,
        actor: adminActor,
      })

      const result = await staffRepository.save(params)

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException(
            'Fakultas, program studi, pangkat, jabatan fungsional, atau pengguna tidak ditemukan.',
          ),
        ),
      )
    })

    it('should return NotFoundException when functionalTitleId is not found', async () => {
      const params = new CreateStaffParams({
        name: 'Budi Santoso',
        displayName: 'Budi Santoso, S.T.',
        employmentStatus: EmploymentStatus.contract,
        functionalTitleId: 'not-found',
        academicDegree: AcademicDegree.bachelor,
        createdBy: userDb.id,
        actor: adminActor,
      })

      const result = await staffRepository.save(params)

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException(
            'Fakultas, program studi, pangkat, jabatan fungsional, atau pengguna tidak ditemukan.',
          ),
        ),
      )
    })

    it('should return NotFoundException when createdBy user is not found', async () => {
      const params = new CreateStaffParams({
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

      const result = await staffRepository.save(params)

      expect(result).toStrictEqual(
        AppResult.failed(
          new NotFoundException(
            'Fakultas, program studi, pangkat, jabatan fungsional, atau pengguna tidak ditemukan.',
          ),
        ),
      )
    })
  })

  describe('getAll', () => {
    let expected: Staff[] = []

    beforeEach(async () => {
      const rows: Staff[] = []
      const configs = [
        {
          name: 'Staff 0',
          displayName: 'Dr. Staff 0, S.T., M.T.',
          facultyId: facultyDb.id,
          programId: null,
          employmentStatus: EmploymentStatus.asn,
          rankId: asnRankDb.id,
          functionalTitleId: functionalTitleDb.id,
          academicDegree: AcademicDegree.doctorate,
        },
        {
          name: 'Staff 1',
          displayName: 'Mayor Staff 1, M.T.',
          facultyId: null,
          programId: otherProgramDb.id,
          employmentStatus: EmploymentStatus.military,
          rankId: militaryRankDb.id,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
        },
        {
          name: 'Staff 2',
          displayName: 'Staff 2, S.Kom.',
          facultyId: null,
          programId: null,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
        },
      ]
      for (let i = 0; i < configs.length; i++) {
        const cfg = configs[i]
        const entity = new StaffDBEntity({
          ...cfg,
          createdBy: userDb.id,
          createdAt: new Date(2026, 10, 1 + i),
        })
        const saved = await dataSource.manager.save(entity)
        rows.unshift(saved.toDomain())
      }
      expected = rows
    })

    it('should return all staff ordered by createdAt DESC', async () => {
      const result = await staffRepository.getAll()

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

    it('should return paginated staff', async () => {
      const result = await staffRepository.getAll(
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

    it('should filter staff by facultyId', async () => {
      const result = await staffRepository.getAll(
        new GetStaffParams({ facultyId: facultyDb.id }),
      )

      expect(result.data?.data).toStrictEqual([expected[2]])
    })

    it('should filter staff by programId', async () => {
      const result = await staffRepository.getAll(
        new GetStaffParams({ programId: otherProgramDb.id }),
      )

      expect(result.data?.data).toStrictEqual([expected[1]])
    })

    it('should filter staff by employmentStatus', async () => {
      const result = await staffRepository.getAll(
        new GetStaffParams({
          employmentStatus: EmploymentStatus.contract,
        }),
      )

      expect(result.data?.data).toStrictEqual([expected[0]])
    })

    it('should filter staff by rankId', async () => {
      const result = await staffRepository.getAll(
        new GetStaffParams({ rankId: militaryRankDb.id }),
      )

      expect(result.data?.data).toStrictEqual([expected[1]])
    })

    it('should filter staff by functionalTitleId', async () => {
      const result = await staffRepository.getAll(
        new GetStaffParams({ functionalTitleId: functionalTitleDb.id }),
      )

      expect(result.data?.data).toStrictEqual([expected[2]])
    })

    it('should filter staff by academicDegree', async () => {
      const result = await staffRepository.getAll(
        new GetStaffParams({ academicDegree: AcademicDegree.bachelor }),
      )

      expect(result.data?.data).toStrictEqual([expected[0]])
    })

    it('should filter staff by search matching name case-insensitively', async () => {
      const result = await staffRepository.getAll(
        new GetStaffParams({ search: 'staff 0' }),
      )

      expect(result.data?.data).toStrictEqual([expected[2]])
    })

    it('should filter staff by search matching displayName case-insensitively', async () => {
      const result = await staffRepository.getAll(
        new GetStaffParams({ search: 'mayor' }),
      )

      expect(result.data?.data).toStrictEqual([expected[1]])
    })
  })

  describe('getById', () => {
    let savedStaff: StaffDBEntity

    beforeEach(async () => {
      savedStaff = await dataSource.manager.save(
        new StaffDBEntity({
          name: 'Budi Santoso',
          displayName: 'Budi Santoso, S.Kom.',
          facultyId: facultyDb.id,
          programId: null,
          employmentStatus: EmploymentStatus.asn,
          rankId: asnRankDb.id,
          functionalTitleId: functionalTitleDb.id,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
      )
    })

    it('should return staff when found', async () => {
      const result = await staffRepository.getById(savedStaff.id)

      expect(result).toStrictEqual(AppResult.success(savedStaff.toDomain()))
    })

    it('should return NotFoundException when staff is not found', async () => {
      const result = await staffRepository.getById('not-found')

      expect(result).toStrictEqual(
        AppResult.failed(new NotFoundException('Staf tidak ditemukan.')),
      )
    })
  })

  describe('update', () => {
    let savedStaff: StaffDBEntity

    beforeEach(async () => {
      savedStaff = await dataSource.manager.save(
        new StaffDBEntity({
          name: 'Budi Santoso',
          displayName: 'Dr. Budi Santoso',
          facultyId: facultyDb.id,
          programId: null,
          employmentStatus: EmploymentStatus.asn,
          rankId: asnRankDb.id,
          functionalTitleId: functionalTitleDb.id,
          academicDegree: AcademicDegree.doctorate,
          createdBy: userDb.id,
        }),
      )
    })

    it('should update staff, switch org scope, and allow clearing nullable fields', async () => {
      const result = await staffRepository.update(
        new UpdateStaffParams({
          id: savedStaff.id,
          name: 'Budi Santoso Updated',
          displayName: 'Budi Santoso, M.T.',
          facultyId: null,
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
          new Staff({
            id: savedStaff.id,
            name: 'Budi Santoso Updated',
            displayName: 'Budi Santoso, M.T.',
            facultyId: null,
            programId: otherProgramDb.id,
            employmentStatus: EmploymentStatus.contract,
            rankId: null,
            functionalTitleId: null,
            academicDegree: AcademicDegree.master,
          }),
        ),
      )

      const row = await dataSource.manager.findOneBy(StaffDBEntity, {
        id: savedStaff.id,
      })
      expect(row?.displayName).toBe('Budi Santoso, M.T.')
      expect(row?.facultyId).toBeNull()
      expect(row?.programId).toBe(otherProgramDb.id)
      expect(row?.rankId).toBeNull()
      expect(row?.functionalTitleId).toBeNull()
      expect(row?.employmentStatus).toBe(EmploymentStatus.contract)

      // Also verify switching back to university-level (both null) and then another faculty
      const uniResult = await staffRepository.update(
        new UpdateStaffParams({
          id: savedStaff.id,
          name: 'Budi University',
          displayName: 'Budi University, M.T.',
          facultyId: null,
          programId: null,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          actor: adminActor,
        }),
      )
      expect(uniResult.data).toMatchObject({
        facultyId: null,
        programId: null,
      })

      const facResult = await staffRepository.update(
        new UpdateStaffParams({
          id: savedStaff.id,
          name: 'Budi Faculty',
          displayName: 'Budi Faculty, M.T.',
          facultyId: otherFacultyDb.id,
          programId: null,
          employmentStatus: EmploymentStatus.contract,
          rankId: null,
          functionalTitleId: null,
          academicDegree: AcademicDegree.master,
          actor: adminActor,
        }),
      )
      expect(facResult.data).toMatchObject({
        facultyId: otherFacultyDb.id,
        programId: null,
      })
    })

    it('should return NotFoundException when programId is not found on update', async () => {
      const result = await staffRepository.update(
        new UpdateStaffParams({
          id: savedStaff.id,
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
            'Fakultas, program studi, pangkat, atau jabatan fungsional tidak ditemukan.',
          ),
        ),
      )
    })

    it('should return NotFoundException when staff is not found', async () => {
      const result = await staffRepository.update(
        new UpdateStaffParams({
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
        AppResult.failed(new NotFoundException('Staf tidak ditemukan.')),
      )
    })
  })

  describe('deleteById', () => {
    let toBeDeleted: StaffDBEntity

    beforeEach(async () => {
      toBeDeleted = await dataSource.manager.save(
        new StaffDBEntity({
          name: 'Budi Santoso',
          displayName: 'Budi Santoso, S.Kom.',
          facultyId: null,
          programId: programDb.id,
          employmentStatus: EmploymentStatus.asn,
          rankId: asnRankDb.id,
          functionalTitleId: null,
          academicDegree: AcademicDegree.bachelor,
          createdBy: userDb.id,
        }),
      )
    })

    it('should soft remove staff', async () => {
      const result = await staffRepository.deleteById(toBeDeleted.id)

      expect(result).toStrictEqual(AppResult.success(null))

      const activeRow = await dataSource.manager.findOneBy(StaffDBEntity, {
        id: toBeDeleted.id,
      })
      expect(activeRow).toBeNull()

      const rows = await dataSource.manager.find(StaffDBEntity, {
        withDeleted: true,
      })
      expect(rows.map((it) => it.id).includes(toBeDeleted.id)).toBeTruthy()
    })

    it('should return success when deleting non-existing staff', async () => {
      const result = await staffRepository.deleteById('not-found')

      expect(result).toStrictEqual(AppResult.success(null))
    })
  })
})
