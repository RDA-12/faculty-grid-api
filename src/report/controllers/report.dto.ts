import { ApiProperty } from '@nestjs/swagger'
import { IsEnum, IsInt, IsString } from 'class-validator'
import { RankType } from '../../employment/entities/rank.entity.js'
import { ProgramDegreeLevel } from '../../organization/entities/program.entity.js'
import type {
  CourseReport,
  CoursesByCourseType,
  CoursesByDeliveryType,
  FacultyCourseUsageItem,
  ProgramCourseUsageItem,
} from '../entities/course-report.entity.js'
import type {
  FunctionalTitleReport,
  FunctionalTitleUsageItem,
} from '../entities/functional-title-report.entity.js'
import type { FacultyReport } from '../entities/faculty-report.entity.js'
import type {
  FacultyLecturerUsageItem,
  GuestLecturerReport,
  InternalLecturerReport,
  LecturersByAcademicDegree,
  LecturersByEmploymentStatus,
  ProgramLecturerUsageItem,
} from '../entities/lecturer-report.entity.js'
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

export class LecturersByEmploymentStatusOut {
  constructor(args?: Required<LecturersByEmploymentStatusOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({ example: 20 })
  @IsInt()
  asn: number

  @ApiProperty({ example: 10 })
  @IsInt()
  military: number

  @ApiProperty({ example: 15 })
  @IsInt()
  contract: number

  static fromLecturersByEmploymentStatus(
    statuses: LecturersByEmploymentStatus,
  ) {
    return new LecturersByEmploymentStatusOut(statuses)
  }
}

export class LecturersByAcademicDegreeOut {
  constructor(args?: Required<LecturersByAcademicDegreeOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({ example: 5 })
  @IsInt()
  bachelor: number

  @ApiProperty({ example: 30 })
  @IsInt()
  master: number

  @ApiProperty({ example: 10 })
  @IsInt()
  doctorate: number

  static fromLecturersByAcademicDegree(degrees: LecturersByAcademicDegree) {
    return new LecturersByAcademicDegreeOut(degrees)
  }
}

export class FacultyLecturerUsageItemOut {
  constructor(args?: Required<FacultyLecturerUsageItemOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty()
  @IsString()
  id: string

  @ApiProperty({ example: 'Engineering' })
  @IsString()
  name: string

  @ApiProperty({ example: 25 })
  @IsInt()
  count: number

  static fromFacultyLecturerUsageItem(item: FacultyLecturerUsageItem) {
    return new FacultyLecturerUsageItemOut(item)
  }
}

export class ProgramLecturerUsageItemOut {
  constructor(args?: Required<ProgramLecturerUsageItemOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty()
  @IsString()
  id: string

  @ApiProperty({ example: 'Informatics' })
  @IsString()
  name: string

  @ApiProperty({
    enum: ProgramDegreeLevel,
    example: ProgramDegreeLevel.bachelor,
  })
  @IsEnum(ProgramDegreeLevel)
  degreeLevel: ProgramDegreeLevel

  @ApiProperty({ example: 12 })
  @IsInt()
  count: number

  static fromProgramLecturerUsageItem(item: ProgramLecturerUsageItem) {
    return new ProgramLecturerUsageItemOut(item)
  }
}

export class InternalLecturerReportOut {
  constructor(args?: Required<InternalLecturerReportOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({ example: 45 })
  @IsInt()
  total: number

  @ApiProperty({ type: LecturersByEmploymentStatusOut })
  byEmploymentStatus: LecturersByEmploymentStatusOut

  @ApiProperty({ type: LecturersByAcademicDegreeOut })
  byAcademicDegree: LecturersByAcademicDegreeOut

  @ApiProperty({ type: FacultyLecturerUsageItemOut, isArray: true })
  topFaculties: FacultyLecturerUsageItemOut[]

  @ApiProperty({ type: ProgramLecturerUsageItemOut, isArray: true })
  topPrograms: ProgramLecturerUsageItemOut[]

  static fromInternalLecturerReport(report: InternalLecturerReport) {
    return new InternalLecturerReportOut({
      total: report.total,
      byEmploymentStatus:
        LecturersByEmploymentStatusOut.fromLecturersByEmploymentStatus(
          report.byEmploymentStatus,
        ),
      byAcademicDegree:
        LecturersByAcademicDegreeOut.fromLecturersByAcademicDegree(
          report.byAcademicDegree,
        ),
      topFaculties: report.topFaculties.map((it) =>
        FacultyLecturerUsageItemOut.fromFacultyLecturerUsageItem(it),
      ),
      topPrograms: report.topPrograms.map((it) =>
        ProgramLecturerUsageItemOut.fromProgramLecturerUsageItem(it),
      ),
    })
  }
}

export class GuestLecturerReportOut {
  constructor(args?: Required<GuestLecturerReportOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({ example: 5 })
  @IsInt()
  total: number

  @ApiProperty({ type: LecturersByAcademicDegreeOut })
  byAcademicDegree: LecturersByAcademicDegreeOut

  static fromGuestLecturerReport(report: GuestLecturerReport) {
    return new GuestLecturerReportOut({
      total: report.total,
      byAcademicDegree:
        LecturersByAcademicDegreeOut.fromLecturersByAcademicDegree(
          report.byAcademicDegree,
        ),
    })
  }
}

export class CoursesByCourseTypeOut {
  constructor(args?: Required<CoursesByCourseTypeOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({ example: 130 })
  @IsInt()
  mandatory: number

  @ApiProperty({ example: 50 })
  @IsInt()
  elective: number

  static fromCoursesByCourseType(courseTypes: CoursesByCourseType) {
    return new CoursesByCourseTypeOut(courseTypes)
  }
}

export class CoursesByDeliveryTypeOut {
  constructor(args?: Required<CoursesByDeliveryTypeOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({ example: 140 })
  @IsInt()
  theory: number

  @ApiProperty({ example: 40 })
  @IsInt()
  labwork: number

  static fromCoursesByDeliveryType(deliveryTypes: CoursesByDeliveryType) {
    return new CoursesByDeliveryTypeOut(deliveryTypes)
  }
}

export class FacultyCourseUsageItemOut {
  constructor(args?: Required<FacultyCourseUsageItemOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty()
  @IsString()
  id: string

  @ApiProperty({ example: 'Engineering' })
  @IsString()
  name: string

  @ApiProperty({ example: 80 })
  @IsInt()
  count: number

  static fromFacultyCourseUsageItem(item: FacultyCourseUsageItem) {
    return new FacultyCourseUsageItemOut(item)
  }
}

export class ProgramCourseUsageItemOut {
  constructor(args?: Required<ProgramCourseUsageItemOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty()
  @IsString()
  id: string

  @ApiProperty({ example: 'Informatics' })
  @IsString()
  name: string

  @ApiProperty({
    enum: ProgramDegreeLevel,
    example: ProgramDegreeLevel.bachelor,
  })
  @IsEnum(ProgramDegreeLevel)
  degreeLevel: ProgramDegreeLevel

  @ApiProperty({ example: 45 })
  @IsInt()
  count: number

  static fromProgramCourseUsageItem(item: ProgramCourseUsageItem) {
    return new ProgramCourseUsageItemOut(item)
  }
}

export class CourseReportOut {
  constructor(args?: Required<CourseReportOut>) {
    if (args) {
      Object.assign(this, args)
    }
  }

  @ApiProperty({ example: 180 })
  @IsInt()
  totalCourses: number

  @ApiProperty({ type: CoursesByCourseTypeOut })
  byCourseType: CoursesByCourseTypeOut

  @ApiProperty({ type: CoursesByDeliveryTypeOut })
  byDeliveryType: CoursesByDeliveryTypeOut

  @ApiProperty({ type: FacultyCourseUsageItemOut, isArray: true })
  topFaculties: FacultyCourseUsageItemOut[]

  @ApiProperty({ type: ProgramCourseUsageItemOut, isArray: true })
  topPrograms: ProgramCourseUsageItemOut[]

  static fromCourseReport(report: CourseReport) {
    return new CourseReportOut({
      totalCourses: report.totalCourses,
      byCourseType: CoursesByCourseTypeOut.fromCoursesByCourseType(
        report.byCourseType,
      ),
      byDeliveryType: CoursesByDeliveryTypeOut.fromCoursesByDeliveryType(
        report.byDeliveryType,
      ),
      topFaculties: report.topFaculties.map((it) =>
        FacultyCourseUsageItemOut.fromFacultyCourseUsageItem(it),
      ),
      topPrograms: report.topPrograms.map((it) =>
        ProgramCourseUsageItemOut.fromProgramCourseUsageItem(it),
      ),
    })
  }
}
