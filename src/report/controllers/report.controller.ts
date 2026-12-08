import { CurrentUser } from '@nestjs/authentication'
import { Controller, Get, Logger } from '@nestjs/common'
import { Anyone } from '../../authz/decorators/anyone.decorator.js'
import { ApiSuccessResponse } from '../../common/app-response.js'
import { AppResult } from '../../common/app-result.js'
import { User } from '../../user/entities/user.entity.js'
import { GetFacultyReportUseCase } from '../use-cases/get-faculty-report.use-case.js'
import { GetProgramReportUseCase } from '../use-cases/get-program-report.use-case.js'
import { FacultyReportOut, ProgramReportOut } from './report.dto.js'

@Controller('reports')
export class ReportController {
  constructor(
    private readonly getFacultyReportUseCase: GetFacultyReportUseCase,
    private readonly getProgramReportUseCase: GetProgramReportUseCase,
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
}
