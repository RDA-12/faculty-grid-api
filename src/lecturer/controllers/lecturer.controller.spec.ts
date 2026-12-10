import { Test } from '@nestjs/testing'
import { ConfigService } from '@nestjs/config'
import { AuthzUser } from '../../authz/entities/authz-user.js'
import { Role, UserRole } from '../../authz/entities/role.entity.js'
import {
  AcademicDegree,
  EmploymentStatus,
} from '../../employment/entities/employment.entity.js'
import { Lecturer, LecturerType } from '../entities/lecturer.entity.js'
import { LecturerController } from './lecturer.controller.js'
import {
  CreateLecturerDTO,
  LecturerOut,
  LecturersQuery,
  UpdateLecturerDTO,
} from './lecturer.dto.js'
import {
  CreateLecturerParams,
  CreateLecturerUseCase,
} from '../use-cases/create-lecturer.use-case.js'
import {
  GetLecturersParams,
  GetLecturersUseCase,
} from '../use-cases/get-lecturers.use-case.js'
import { GetLecturerByIdUseCase } from '../use-cases/get-lecturer-by-id.use-case.js'
import {
  UpdateLecturerParams,
  UpdateLecturerUseCase,
} from '../use-cases/update-lecturer.use-case.js'
import {
  DeleteLecturerParams,
  DeleteLecturerUseCase,
} from '../use-cases/delete-lecturer.use-case.js'
import { AppResult } from '../../common/app-result.js'
import { AppException } from '../../common/app-exception.js'
import {
  PaginatedResult,
  Pagination,
  PaginationResult,
} from '../../common/pagination.js'

describe('LecturerController', () => {
  const user = new AuthzUser({
    id: 'user-id',
    name: 'Admin',
    email: 'admin@example.com',
    roles: [
      new UserRole({
        id: 'ur-1',
        userId: 'user-id',
        role: Role.admin,
        facultyId: null,
        programId: null,
      }),
    ],
  })
  const lecturer = new Lecturer({
    type: LecturerType.internal,
    id: 'lecturer-id',
    name: 'Budi Santoso',
    displayName: 'Dr. Budi Santoso, S.T., M.T.',
    programId: 'program-id',
    employmentStatus: EmploymentStatus.asn,
    rankId: 'rank-id',
    functionalTitleId: 'functional-title-id',
    academicDegree: AcademicDegree.doctorate,
  })
  const paginatedResult = new PaginatedResult({
    data: [lecturer],
    pagination: new PaginationResult({
      total: 10,
      page: 1,
      pageSize: 10,
    }),
  })
  const lecturerOut = LecturerOut.fromLecturer(lecturer)

  let createLecturerUseCase: { execute: ReturnType<typeof vi.fn> }
  let getLecturersUseCase: { execute: ReturnType<typeof vi.fn> }
  let getLecturerByIdUseCase: { execute: ReturnType<typeof vi.fn> }
  let updateLecturerUseCase: { execute: ReturnType<typeof vi.fn> }
  let deleteLecturerUseCase: { execute: ReturnType<typeof vi.fn> }
  let lecturerController: LecturerController

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [LecturerController],
      providers: [
        {
          provide: CreateLecturerUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(lecturer)),
          },
        },
        {
          provide: GetLecturersUseCase,
          useValue: {
            execute: vi
              .fn()
              .mockResolvedValue(AppResult.success(paginatedResult)),
          },
        },
        {
          provide: GetLecturerByIdUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(lecturer)),
          },
        },
        {
          provide: UpdateLecturerUseCase,
          useValue: {
            execute: vi.fn().mockResolvedValue(AppResult.success(lecturer)),
          },
        },
        {
          provide: DeleteLecturerUseCase,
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

    createLecturerUseCase = moduleRef.get(CreateLecturerUseCase)
    getLecturersUseCase = moduleRef.get(GetLecturersUseCase)
    getLecturerByIdUseCase = moduleRef.get(GetLecturerByIdUseCase)
    updateLecturerUseCase = moduleRef.get(UpdateLecturerUseCase)
    deleteLecturerUseCase = moduleRef.get(DeleteLecturerUseCase)

    lecturerController = moduleRef.get(LecturerController)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('createLecturer', () => {
    const createRequest = new CreateLecturerDTO({
      type: LecturerType.internal,
      name: 'Budi Santoso',
      displayName: 'Dr. Budi Santoso, S.T., M.T.',
      programId: 'program-id',
      employmentStatus: EmploymentStatus.asn,
      rankId: 'rank-id',
      functionalTitleId: 'functional-title-id',
      academicDegree: AcademicDegree.doctorate,
    })
    const params = new CreateLecturerParams({
      type: LecturerType.internal,
      name: createRequest.name,
      displayName: createRequest.displayName,
      programId: createRequest.programId,
      employmentStatus: createRequest.employmentStatus,
      rankId: createRequest.rankId,
      functionalTitleId: createRequest.functionalTitleId,
      academicDegree: createRequest.academicDegree,
      createdBy: user.id,
      actor: user,
    })

    it('calls CreateLecturerUseCase once', async () => {
      await lecturerController.createLecturer(user, createRequest)

      expect(createLecturerUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        params,
      )
    })

    it('maps omitted program, employment status, and rank to null for guest lecturer', async () => {
      const guestRequest = new CreateLecturerDTO({
        type: LecturerType.guest,
        name: 'Tamu',
        displayName: 'Dr. Tamu, M.T.',
        academicDegree: AcademicDegree.master,
      })

      await lecturerController.createLecturer(user, guestRequest)

      expect(createLecturerUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new CreateLecturerParams({
          type: LecturerType.guest,
          name: guestRequest.name,
          displayName: guestRequest.displayName,
          programId: null,
          employmentStatus: null,
          rankId: null,
          functionalTitleId: null,
          academicDegree: guestRequest.academicDegree,
          createdBy: user.id,
          actor: user,
        }),
      )
    })

    it('should return LecturerOut when CreateLecturerUseCase succeeds', async () => {
      const result = await lecturerController.createLecturer(
        user,
        createRequest,
      )

      expect(result).toStrictEqual(AppResult.success(lecturerOut))
    })

    it('should return failed when CreateLecturerUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(createLecturerUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await lecturerController.createLecturer(
        user,
        createRequest,
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('getLecturers', () => {
    it('calls GetLecturersUseCase once with defaults', async () => {
      await lecturerController.getLecturers(user)

      expect(getLecturersUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new Pagination({}),
      )
    })

    it('calls GetLecturersUseCase once with filters', async () => {
      const query = new LecturersQuery({
        programId: 'program-id',
        employmentStatus: EmploymentStatus.military,
        rankId: 'rank-id',
        functionalTitleId: 'functional-title-id',
        academicDegree: AcademicDegree.master,
        search: 'Budi',
      })

      await lecturerController.getLecturers(user, query)

      expect(getLecturersUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new GetLecturersParams({
          programId: query.programId,
          employmentStatus: query.employmentStatus,
          rankId: query.rankId,
          functionalTitleId: query.functionalTitleId,
          academicDegree: query.academicDegree,
          search: query.search,
        }),
      )
    })

    it('should return paginated LecturerOut when GetLecturersUseCase succeeds', async () => {
      const result = await lecturerController.getLecturers(user)

      expect(result).toStrictEqual(
        AppResult.success(
          paginatedResult.mapData((it) => LecturerOut.fromLecturer(it)),
        ),
      )
    })

    it('should return failed when GetLecturersUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(getLecturersUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await lecturerController.getLecturers(user)

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('getLecturerById', () => {
    it('calls GetLecturerByIdUseCase once', async () => {
      await lecturerController.getLecturerById(user, 'lecturer-id')

      expect(getLecturerByIdUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        'lecturer-id',
      )
    })

    it('should return LecturerOut when GetLecturerByIdUseCase succeeds', async () => {
      const result = await lecturerController.getLecturerById(
        user,
        'lecturer-id',
      )

      expect(result).toStrictEqual(AppResult.success(lecturerOut))
    })

    it('should return failed when GetLecturerByIdUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(getLecturerByIdUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await lecturerController.getLecturerById(
        user,
        'lecturer-id',
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('updateLecturer', () => {
    const updateRequest = new UpdateLecturerDTO({
      name: 'Budi Santoso',
      displayName: 'Budi Santoso, M.T.',
      programId: 'program-id',
      employmentStatus: EmploymentStatus.contract,
      rankId: null,
      functionalTitleId: null,
      academicDegree: AcademicDegree.master,
    })
    const params = new UpdateLecturerParams({
      id: 'lecturer-id',
      name: updateRequest.name,
      displayName: updateRequest.displayName,
      programId: updateRequest.programId,
      employmentStatus: updateRequest.employmentStatus,
      rankId: null,
      functionalTitleId: null,
      academicDegree: updateRequest.academicDegree,
      actor: user,
    })

    it('calls UpdateLecturerUseCase once', async () => {
      await lecturerController.updateLecturer(
        user,
        'lecturer-id',
        updateRequest,
      )

      expect(updateLecturerUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        params,
      )
    })

    it('maps omitted programId and employmentStatus to null on update', async () => {
      const guestUpdateRequest = new UpdateLecturerDTO({
        name: 'Tamu',
        displayName: 'Dr. Tamu',
        academicDegree: AcademicDegree.doctorate,
      })

      await lecturerController.updateLecturer(
        user,
        'guest-id',
        guestUpdateRequest,
      )

      expect(updateLecturerUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new UpdateLecturerParams({
          id: 'guest-id',
          name: guestUpdateRequest.name,
          displayName: guestUpdateRequest.displayName,
          programId: null,
          employmentStatus: null,
          rankId: null,
          functionalTitleId: null,
          academicDegree: guestUpdateRequest.academicDegree,
          actor: user,
        }),
      )
    })

    it('should return LecturerOut when UpdateLecturerUseCase succeeds', async () => {
      const result = await lecturerController.updateLecturer(
        user,
        'lecturer-id',
        updateRequest,
      )

      expect(result).toStrictEqual(AppResult.success(lecturerOut))
    })

    it('should return failed when UpdateLecturerUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(updateLecturerUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await lecturerController.updateLecturer(
        user,
        'lecturer-id',
        updateRequest,
      )

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })

  describe('deleteLecturer', () => {
    it('calls DeleteLecturerUseCase once', async () => {
      await lecturerController.deleteLecturer(user, 'id')

      expect(deleteLecturerUseCase.execute).toHaveBeenCalledExactlyOnceWith(
        new DeleteLecturerParams({ id: 'id', actor: user }),
      )
    })

    it('should return undefined when DeleteLecturerUseCase succeeds', async () => {
      const result = await lecturerController.deleteLecturer(user, 'id')

      expect(result).toBeUndefined()
    })

    it('should return failed when DeleteLecturerUseCase fails', async () => {
      const e = AppException.test()
      vi.spyOn(deleteLecturerUseCase, 'execute').mockResolvedValueOnce(
        AppResult.failed(e),
      )

      const result = await lecturerController.deleteLecturer(user, 'id')

      expect(result).toStrictEqual(AppResult.failed(e))
    })
  })
})
