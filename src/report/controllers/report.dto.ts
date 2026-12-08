import { ApiProperty } from '@nestjs/swagger'
import { IsEnum, IsInt, IsString } from 'class-validator'
import { RankType } from '../../employment/entities/rank.entity.js'
import type {
  FunctionalTitleReport,
  FunctionalTitleUsageItem,
} from '../entities/functional-title-report.entity.js'
import type { FacultyReport } from '../entities/faculty-report.entity.js'
import type {
  ProgramReport,
  ProgramsByDegreeLevel,
} from '../entities/program-report.entity.js'
import type {
  RankReport,
  RanksByType,
  RankUsageItem,
} from '../entities/rank-report.entity.js'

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

export class RanksByTypeOut {
  constructor(args?: Required<RanksByTypeOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({ example: 10 })
  @IsInt()
  asn: number

  @ApiProperty({ example: 8 })
  @IsInt()
  military: number

  static fromRanksByType(types: RanksByType) {
    return new RanksByTypeOut(types)
  }
}

export class RankUsageItemOut {
  constructor(args?: Required<RankUsageItemOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty()
  @IsString()
  id: string

  @ApiProperty({ example: 'Penata Muda (III/a)' })
  @IsString()
  name: string

  @ApiProperty({ example: 'Penda III/a' })
  @IsString()
  shortName: string

  @ApiProperty({ enum: RankType, example: RankType.asn })
  @IsEnum(RankType)
  type: RankType

  @ApiProperty({ example: 12 })
  @IsInt()
  count: number

  static fromRankUsageItem(item: RankUsageItem) {
    return new RankUsageItemOut(item)
  }
}

export class RankReportOut {
  constructor(args?: Required<RankReportOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({ example: 18 })
  @IsInt()
  totalRanks: number

  @ApiProperty({ type: RanksByTypeOut })
  ranksByType: RanksByTypeOut

  @ApiProperty({ type: RankUsageItemOut, isArray: true })
  topLecturerRanks: RankUsageItemOut[]

  @ApiProperty({ type: RankUsageItemOut, isArray: true })
  topStaffRanks: RankUsageItemOut[]

  static fromRankReport(report: RankReport) {
    return new RankReportOut({
      totalRanks: report.totalRanks,
      ranksByType: RanksByTypeOut.fromRanksByType(report.ranksByType),
      topLecturerRanks: report.topLecturerRanks.map((it) =>
        RankUsageItemOut.fromRankUsageItem(it),
      ),
      topStaffRanks: report.topStaffRanks.map((it) =>
        RankUsageItemOut.fromRankUsageItem(it),
      ),
    })
  }
}

export class FunctionalTitleUsageItemOut {
  constructor(args?: Required<FunctionalTitleUsageItemOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty()
  @IsString()
  id: string

  @ApiProperty({ example: 'Lektor' })
  @IsString()
  name: string

  @ApiProperty({ example: 15 })
  @IsInt()
  count: number

  static fromFunctionalTitleUsageItem(item: FunctionalTitleUsageItem) {
    return new FunctionalTitleUsageItemOut(item)
  }
}

export class FunctionalTitleReportOut {
  constructor(args?: Required<FunctionalTitleReportOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({ example: 6 })
  @IsInt()
  totalFunctionalTitles: number

  @ApiProperty({ type: FunctionalTitleUsageItemOut, isArray: true })
  topLecturerFunctionalTitles: FunctionalTitleUsageItemOut[]

  @ApiProperty({ type: FunctionalTitleUsageItemOut, isArray: true })
  topStaffFunctionalTitles: FunctionalTitleUsageItemOut[]

  static fromFunctionalTitleReport(report: FunctionalTitleReport) {
    return new FunctionalTitleReportOut({
      totalFunctionalTitles: report.totalFunctionalTitles,
      topLecturerFunctionalTitles: report.topLecturerFunctionalTitles.map(
        (it) => FunctionalTitleUsageItemOut.fromFunctionalTitleUsageItem(it),
      ),
      topStaffFunctionalTitles: report.topStaffFunctionalTitles.map((it) =>
        FunctionalTitleUsageItemOut.fromFunctionalTitleUsageItem(it),
      ),
    })
  }
}
