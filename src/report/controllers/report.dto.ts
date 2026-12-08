import { ApiProperty } from '@nestjs/swagger'
import { IsInt } from 'class-validator'
import type { FacultyReport } from '../entities/faculty-report.entity.js'
import type {
  ProgramReport,
  ProgramsByDegreeLevel,
} from '../entities/program-report.entity.js'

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

export class ProgramsByDegreeLevelOut {
  constructor(args?: Required<ProgramsByDegreeLevelOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({ example: 8 })
  @IsInt()
  bachelor: number

  @ApiProperty({ example: 3 })
  @IsInt()
  master: number

  @ApiProperty({ example: 1 })
  @IsInt()
  doctorate: number

  static fromProgramsByDegreeLevel(levels: ProgramsByDegreeLevel) {
    return new ProgramsByDegreeLevelOut(levels)
  }
}

export class ProgramReportOut {
  constructor(args?: Required<ProgramReportOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({ example: 12 })
  @IsInt()
  totalPrograms: number

  @ApiProperty({ type: ProgramsByDegreeLevelOut })
  programsByDegreeLevel: ProgramsByDegreeLevelOut

  @ApiProperty({ example: 180 })
  @IsInt()
  totalCourses: number

  @ApiProperty({ example: 45 })
  @IsInt()
  totalInternalLecturers: number

  @ApiProperty({ example: 10 })
  @IsInt()
  totalProgramStaff: number

  static fromProgramReport(report: ProgramReport) {
    return new ProgramReportOut({
      totalPrograms: report.totalPrograms,
      programsByDegreeLevel: ProgramsByDegreeLevelOut.fromProgramsByDegreeLevel(
        report.programsByDegreeLevel,
      ),
      totalCourses: report.totalCourses,
      totalInternalLecturers: report.totalInternalLecturers,
      totalProgramStaff: report.totalProgramStaff,
    })
  }
}
