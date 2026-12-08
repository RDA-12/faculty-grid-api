import { Test } from '@nestjs/testing'
import { AppException } from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import { ProgramDegreeLevel } from '../../organization/entities/program.entity.js'
import {
  FacultyLecturerUsageItem,
  InternalLecturerReport,
  LecturersByAcademicDegree,
  LecturersByEmploymentStatus,
  ProgramLecturerUsageItem,
} from '../entities/lecturer-report.entity.js'
import { ReportRepository } from '../repositories/report.repository.js'
import { GetInternalLecturerReportUseCase } from './get-internal-lecturer-report.use-case.js'

describe('GetInternalLecturerReportUseCase', () => {
  const report = new InternalLecturerReport({
    total: 45,
    byEmploymentStatus: new LecturersByEmploymentStatus({
      asn: 20,
      military: 10,
      contract: 15,
    }),
    byAcademicDegree: new LecturersByAcademicDegree({
      bachelor: 5,
      master: 30,
      doctorate: 10,
    }),
    topFaculties: [
      new FacultyLecturerUsageItem({
        id: 'fac-1',
        name: 'Engineering',
        count: 25,
      }),
    ],
    topPrograms: [
      new ProgramLecturerUsageItem({
        id: 'prog-1',
        name: 'Informatics',
        degreeLevel: ProgramDegreeLevel.bachelor,
        count: 12,
      }),
    ],
  })

  let reportRepository: {
    getInternalLecturerReport: ReturnType<typeof vi.fn>
  }
  let getInternalLecturerReportUseCase: GetInternalLecturerReportUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: ReportRepository,
          useValue: {
            getInternalLecturerReport: vi
              .fn()
              .mockResolvedValue(AppResult.success(report)),
          },
        },
        GetInternalLecturerReportUseCase,
      ],
    }).compile()

    reportRepository = moduleRef.get(ReportRepository)
    getInternalLecturerReportUseCase = moduleRef.get(
      GetInternalLecturerReportUseCase,
    )
  })

  it('calls ReportRepository.getInternalLecturerReport once and returns report', async () => {
    const result = await getInternalLecturerReportUseCase.execute()

    expect(reportRepository.getInternalLecturerReport).toHaveBeenCalledTimes(1)
    expect(result).toStrictEqual(AppResult.success(report))
  })

  it('should return failed when ReportRepository.getInternalLecturerReport fails', async () => {
    const e = AppException.test()
    vi.spyOn(
      reportRepository,
      'getInternalLecturerReport',
    ).mockResolvedValueOnce(AppResult.failed(e))

    const result = await getInternalLecturerReportUseCase.execute()

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
