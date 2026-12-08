import { ApiProperty } from '@nestjs/swagger'
import { IsInt } from 'class-validator'
import type { FacultyReport } from '../entities/faculty-report.entity.js'

export class FacultyReportOut {
  constructor(args?: Required<FacultyReportOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({ example: 3 })
  @IsInt()
  totalFaculties: number

  @ApiProperty({ example: 12 })
  @IsInt()
  totalPrograms: number

  @ApiProperty({ example: 45 })
  @IsInt()
  totalInternalLecturers: number

  @ApiProperty({ example: 20 })
  @IsInt()
  totalStaff: number

  static fromFacultyReport(report: FacultyReport) {
    return new FacultyReportOut(report)
  }
}
