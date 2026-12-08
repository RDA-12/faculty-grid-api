import { Test } from '@nestjs/testing'
import { AppException } from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import { ProgramDegreeLevel } from '../../organization/entities/program.entity.js'
import {
  CourseReport,
  CoursesByCourseType,
  CoursesByDeliveryType,
  FacultyCourseUsageItem,
  ProgramCourseUsageItem,
} from '../entities/course-report.entity.js'
import { ReportRepository } from '../repositories/report.repository.js'
import { GetCourseReportUseCase } from './get-course-report.use-case.js'

describe('GetCourseReportUseCase', () => {
  const report = new CourseReport({
    totalCourses: 180,
    byCourseType: new CoursesByCourseType({
      mandatory: 130,
      elective: 50,
    }),
    byDeliveryType: new CoursesByDeliveryType({
      theory: 140,
      labwork: 40,
    }),
    topFaculties: [
      new FacultyCourseUsageItem({
        id: 'fac-1',
        name: 'Engineering',
        count: 80,
      }),
    ],
    topPrograms: [
      new ProgramCourseUsageItem({
        id: 'prog-1',
        name: 'Informatics',
        degreeLevel: ProgramDegreeLevel.bachelor,
        count: 45,
      }),
    ],
  })

  let reportRepository: { getCourseReport: ReturnType<typeof vi.fn> }
  let getCourseReportUseCase: GetCourseReportUseCase

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        {
          provide: ReportRepository,
          useValue: {
            getCourseReport: vi
              .fn()
              .mockResolvedValue(AppResult.success(report)),
          },
        },
        GetCourseReportUseCase,
      ],
    }).compile()

    reportRepository = moduleRef.get(ReportRepository)
    getCourseReportUseCase = moduleRef.get(GetCourseReportUseCase)
  })

  it('calls ReportRepository.getCourseReport once and returns report', async () => {
    const result = await getCourseReportUseCase.execute()

    expect(reportRepository.getCourseReport).toHaveBeenCalledTimes(1)
    expect(result).toStrictEqual(AppResult.success(report))
  })

  it('should return failed when ReportRepository.getCourseReport fails', async () => {
    const e = AppException.test()
    vi.spyOn(reportRepository, 'getCourseReport').mockResolvedValueOnce(
      AppResult.failed(e),
    )

    const result = await getCourseReportUseCase.execute()

    expect(result).toStrictEqual(AppResult.failed(e))
  })
})
