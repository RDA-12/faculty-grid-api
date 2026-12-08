import { CurrentUser } from '@nestjs/authentication'
import { Controller, Get, Logger } from '@nestjs/common'
import { Anyone } from '../../authz/decorators/anyone.decorator.js'
import { ApiSuccessResponse } from '../../common/app-response.js'
import { AppResult } from '../../common/app-result.js'
import { User } from '../../user/entities/user.entity.js'
import { GetCourseReportUseCase } from '../use-cases/get-course-report.use-case.js'
import { GetFacultyReportUseCase } from '../use-cases/get-faculty-report.use-case.js'
import { GetFunctionalTitleReportUseCase } from '../use-cases/get-functional-title-report.use-case.js'
import { GetGuestLecturerReportUseCase } from '../use-cases/get-guest-lecturer-report.use-case.js'
import { GetInternalLecturerReportUseCase } from '../use-cases/get-internal-lecturer-report.use-case.js'
import { GetProgramReportUseCase } from '../use-cases/get-program-report.use-case.js'
import { GetRankReportUseCase } from '../use-cases/get-rank-report.use-case.js'
import {
  CourseReportOut,
  FacultyReportOut,
  FunctionalTitleReportOut,
  GuestLecturerReportOut,
  InternalLecturerReportOut,
  ProgramReportOut,
  RankReportOut,
} from './report.dto.js'

@Controller('reports')
export class ReportController {
  constructor(
    private readonly getFacultyReportUseCase: GetFacultyReportUseCase,
    private readonly getProgramReportUseCase: GetProgramReportUseCase,
    private readonly getRankReportUseCase: GetRankReportUseCase,
    private readonly getFunctionalTitleReportUseCase: GetFunctionalTitleReportUseCase,
    private readonly getInternalLecturerReportUseCase: GetInternalLecturerReportUseCase,
    private readonly getGuestLecturerReportUseCase: GetGuestLecturerReportUseCase,
    private readonly getCourseReportUseCase: GetCourseReportUseCase,
  ) {
    this.logger = new Logger('ReportController')
  }

  private readonly logger: Logger

  @ApiSuccessResponse({
    status: 200,
    description: 'Faculty report obtained successfully',
    model: FacultyReportOut,
  })
  @Anyone()
  @Get('faculties')
  async getFacultyReport(
    @CurrentUser() _user: User,
  ): Promise<AppResult<FacultyReportOut>> {
    this.logger.debug(
      'delegating get faculty report to GetFacultyReportUseCase',
    )
    const result = await this.getFacultyReportUseCase.execute()
    if (result.exception) {
      this.logger.debug('failed to get faculty report', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('faculty report obtained', { data: result.data })
    return AppResult.success(FacultyReportOut.fromFacultyReport(result.data!))
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Program report obtained successfully',
    model: ProgramReportOut,
  })
  @Anyone()
  @Get('programs')
  async getProgramReport(
    @CurrentUser() _user: User,
  ): Promise<AppResult<ProgramReportOut>> {
    this.logger.debug(
      'delegating get program report to GetProgramReportUseCase',
    )
    const result = await this.getProgramReportUseCase.execute()
    if (result.exception) {
      this.logger.debug('failed to get program report', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('program report obtained', { data: result.data })
    return AppResult.success(ProgramReportOut.fromProgramReport(result.data!))
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Rank report obtained successfully',
    model: RankReportOut,
  })
  @Anyone()
  @Get('ranks')
  async getRankReport(
    @CurrentUser() _user: User,
  ): Promise<AppResult<RankReportOut>> {
    this.logger.debug('delegating get rank report to GetRankReportUseCase')
    const result = await this.getRankReportUseCase.execute()
    if (result.exception) {
      this.logger.debug('failed to get rank report', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('rank report obtained', { data: result.data })
    return AppResult.success(RankReportOut.fromRankReport(result.data!))
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Functional title report obtained successfully',
    model: FunctionalTitleReportOut,
  })
  @Anyone()
  @Get('functional-titles')
  async getFunctionalTitleReport(
    @CurrentUser() _user: User,
  ): Promise<AppResult<FunctionalTitleReportOut>> {
    this.logger.debug(
      'delegating get functional title report to GetFunctionalTitleReportUseCase',
    )
    const result = await this.getFunctionalTitleReportUseCase.execute()
    if (result.exception) {
      this.logger.debug('failed to get functional title report', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('functional title report obtained', { data: result.data })
    return AppResult.success(
      FunctionalTitleReportOut.fromFunctionalTitleReport(result.data!),
    )
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Internal lecturer report obtained successfully',
    model: InternalLecturerReportOut,
  })
  @Anyone()
  @Get('lecturers/internal')
  async getInternalLecturerReport(
    @CurrentUser() _user: User,
  ): Promise<AppResult<InternalLecturerReportOut>> {
    this.logger.debug(
      'delegating get internal lecturer report to GetInternalLecturerReportUseCase',
    )
    const result = await this.getInternalLecturerReportUseCase.execute()
    if (result.exception) {
      this.logger.debug('failed to get internal lecturer report', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('internal lecturer report obtained', {
      data: result.data,
    })
    return AppResult.success(
      InternalLecturerReportOut.fromInternalLecturerReport(result.data!),
    )
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Guest lecturer report obtained successfully',
    model: GuestLecturerReportOut,
  })
  @Anyone()
  @Get('lecturers/guest')
  async getGuestLecturerReport(
    @CurrentUser() _user: User,
  ): Promise<AppResult<GuestLecturerReportOut>> {
    this.logger.debug(
      'delegating get guest lecturer report to GetGuestLecturerReportUseCase',
    )
    const result = await this.getGuestLecturerReportUseCase.execute()
    if (result.exception) {
      this.logger.debug('failed to get guest lecturer report', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('guest lecturer report obtained', { data: result.data })
    return AppResult.success(
      GuestLecturerReportOut.fromGuestLecturerReport(result.data!),
    )
  }

  @ApiSuccessResponse({
    status: 200,
    description: 'Course report obtained successfully',
    model: CourseReportOut,
  })
  @Anyone()
  @Get('courses')
  async getCourseReport(
    @CurrentUser() _user: User,
  ): Promise<AppResult<CourseReportOut>> {
    this.logger.debug('delegating get course report to GetCourseReportUseCase')
    const result = await this.getCourseReportUseCase.execute()
    if (result.exception) {
      this.logger.debug('failed to get course report', {
        error: result.exception,
      })
      return AppResult.failed(result.exception)
    }
    this.logger.debug('course report obtained', { data: result.data })
    return AppResult.success(CourseReportOut.fromCourseReport(result.data!))
  }
}
