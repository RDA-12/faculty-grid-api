import { Test } from '@nestjs/testing'
import { ConfigService } from '@nestjs/config'
import { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role, UserRole } from '../../authz/entities/role.entity.js'
import {
  AcademicDegree,
  EmploymentStatus,
} from '../../employment/entities/employment.entity.js'
import { Staff } from '../entities/staff.entity.js'
import { StaffController } from './staff.controller.js'
import {
  CreateStaffDTO,
  StaffOut,
  StaffQuery,
  UpdateStaffDTO,
} from './staff.dto.js'
import {
  CreateStaffParams,
  CreateStaffUseCase,
} from '../use-cases/create-staff.use-case.js'
import {
  GetStaffParams,
  GetStaffUseCase,
} from '../use-cases/get-staff.use-case.js'
import { GetStaffByIdUseCase } from '../use-cases/get-staff-by-id.use-case.js'
import {
  UpdateStaffParams,
  UpdateStaffUseCase,
} from '../use-cases/update-staff.use-case.js'
import {
  DeleteStaffParams,
  DeleteStaffUseCase,
} from '../use-cases/delete-staff.use-case.js'
import { AppResult } from '../../common/app-result.js'
import { AppException } from '../../common/app-exception.js'
import {
  PaginatedResult,
  Pagination,
  PaginationResult,
} from '../../common/pagination.js'

describe('StaffController', () => {
  const user = new AuthzUser({
    id: 'user-id',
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
  const staff = new Staff({
    id: 'staff-id',
    name: 'Budi Santoso',
    displayName: 'Budi Santoso, S.Kom.',
    facultyId: 'faculty-id',
    programId: null,
    employmentStatus: EmploymentStatus.asn,
    rankId: 'rank-id',
    functionalTitleId: 'functional-title-id',
    academicDegree: AcademicDegree.bachelor,
  })
  const paginatedResult = new PaginatedResult({
    data: [staff],
    pagination: new PaginationResult({
      total: 10,
      page: 1,
      pageSize: 10,
    }),
  })
  const staffOut = StaffOut.fromStaff(staff)

  let createStaffUseCase: { execute: ReturnType<typeof vi.fn> }
  let getStaffUseCase: { execute: ReturnType<typeof vi.fn> }
  let getStaffByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let updateStaffUseCase: { execute: ReturnType<typeof vi.fn> }
  let deleteStaffUseCase: { execute: ReturnType<typeof vi.fn> }
  let staffController: StaffController

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [StaffController],
      providers: [
        {
          provide: CreateStaffUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(staff)),
          },
        },
        {
          provide: GetStaffUseCase,
          useValue: {
            execute: vi
              .fn()
              .mockResolvedValue(AppResult.success(paginatedResult)),
          },
        },
        {
          provide: GetStaffByIdUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(staff)),
          },
        },
        {
          provide: UpdateStaffUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(staff)),
          },
        },
        {
          provide: DeleteStaffUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(null)),
          },
        },
        {
          provide: ConfigService,
          useValue: {},
        },
      ],
    }).compile()

    createStaffUseCase = moduleRef.get(CreateStaffUseCase)
    getStaffUseCase = moduleRef.get(GetStaffUseCase)
    getStaffByIdUseCase = moduleRef.get(GetStaffByIdUseCase)
    updateStaffUseCase = moduleRef.get(UpdateStaffUseCase)
    deleteStaffUseCase = moduleRef.get(DeleteStaffUseCase)

    staffController = moduleRef.get(StaffController)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('createStaff', () => {
    const createRequest = new CreateStaffDTO({
      name: 'Budi Santoso',
      displayName: 'Budi Santoso, S.Kom.',
      facultyId: 'faculty-id',
      employmentStatus: EmploymentStatus.asn,
      rankId: 'rank-id',
      functionalTitleId: 'functional-title-id',
      academicDegree: AcademicDegree.bachelor,
    })
    const params = new CreateStaffParams({
      name: createRequest.name,
      displayName: createRequest.displayName,
      facultyId: createRequest.facultyId,
      programId: null,
      employmentStatus: createRequest.employmentStatus,
      rankId: createRequest.rankId,
      functionalTitleId: createRequest.functionalTitleId,
      academicDegree: createRequest.academicDegree,
      createdBy: user.id,
      actor: user,
    })

    it('calls CreateStaffUseCase once', async () => {
      await staffController.createStaff(user, createRequest)

      expect(createStaffUseCase.execute).toHaveBeenCalledExactlyOnceWith(params)
    })

    it('should return StaffOut when CreateStaffUseCase succeeds', async () => {
      const result = await staffController.createStaff(user, createRequest)

      expect(result).toStrictEqual(AppResult.success(staffOut))
    })

    it('should return failed when CreateStaffUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(createStaffUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await staffController.createStaff(user, createRequest)

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('getStaff', () => {
    it('calls GetStaffUseCase once with defaults', async () => {
      await staffController.getStaff(user)

      expect(getStaffUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new Pagination({}),
      )
    })

    it('calls GetStaffUseCase once with filters', async () => {
      const query = new StaffQuery({
        facultyId: 'faculty-id',
        programId: 'program-id',
        employmentStatus: EmploymentStatus.military,
        rankId: 'rank-id',
        functionalTitleId: 'functional-title-id',
        academicDegree: AcademicDegree.master,
        search: 'Budi',
      })

      await staffController.getStaff(user, query)

      expect(getStaffUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new GetStaffParams({
          facultyId: query.facultyId,
          programId: query.programId,
          employmentStatus: query.employmentStatus,
          rankId: query.rankId,
          functionalTitleId: query.functionalTitleId,
          academicDegree: query.academicDegree,
          search: query.search,
        }),
      )
    })

    it('should return paginated StaffOut when GetStaffUseCase succeeds', async () => {
      const result = await staffController.getStaff(user)

      expect(result).toStrictEqual(
        AppResult.success(
          paginatedResult.mapData((it) => StaffOut.fromStaff(it)),
        ),
      )
    })

    it('should return failed when GetStaffUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(getStaffUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await staffController.getStaff(user)

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('getStaffById', () => {
    it('calls GetStaffByIdUseCase once', async () => {
      await staffController.getStaffById(user, 'staff-id')

      expect(getStaffByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        'staff-id',
      )
    })

    it('should return StaffOut when GetStaffByIdUseCase succeeds', async () => {
      const result = await staffController.getStaffById(user, 'staff-id')

      expect(result).toStrictEqual(AppResult.success(staffOut))
    })

    it('should return failed when GetStaffByIdUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(getStaffByIdUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await staffController.getStaffById(user, 'staff-id')

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('updateStaff', () => {
    const updateRequest = new UpdateStaffDTO({
      name: 'Budi Santoso',
      displayName: 'Budi Santoso, M.T.',
      programId: 'program-id',
      employmentStatus: EmploymentStatus.contract,
      rankId: null,
      functionalTitleId: null,
      academicDegree: AcademicDegree.master,
    })
    const params = new UpdateStaffParams({
      id: 'staff-id',
      name: updateRequest.name,
      displayName: updateRequest.displayName,
      facultyId: null,
      programId: updateRequest.programId,
      employmentStatus: updateRequest.employmentStatus,
      rankId: null,
      functionalTitleId: null,
      academicDegree: updateRequest.academicDegree,
      actor: user,
    })

    it('calls UpdateStaffUseCase once', async () => {
      await staffController.updateStaff(user, 'staff-id', updateRequest)

      expect(updateStaffUseCase.execute).toHaveBeenCalledExactlyOnceWith(params)
    })

    it('should return StaffOut when UpdateStaffUseCase succeeds', async () => {
      const result = await staffController.updateStaff(
        user,
        'staff-id',
        updateRequest,
      )

      expect(result).toStrictEqual(AppResult.success(staffOut))
    })

    it('should return failed when UpdateStaffUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(updateStaffUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await staffController.updateStaff(
        user,
        'staff-id',
        updateRequest,
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('deleteStaff', () => {
    it('calls DeleteStaffUseCase once', async () => {
      await staffController.deleteStaff(user, 'id')

      expect(deleteStaffUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new DeleteStaffParams({ id: 'id', actor: user }),
      )
    })

    it('should return undefined when DeleteStaffUseCase succeeds', async () => {
      const result = await staffController.deleteStaff(user, 'id')

      expect(result).toBeUndefined()
    })

    it('should return failed when DeleteStaffUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(deleteStaffUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await staffController.deleteStaff(user, 'id')

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })
})
