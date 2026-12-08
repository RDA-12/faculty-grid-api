type ProgramsByDegreeLevelConstructor = {
  bachelor: number
  master: number
  doctorate: number
}

/**
 * Count of active programs grouped by degree level
 */
export class ProgramsByDegreeLevel {
  constructor({
    bachelor,
    master,
    doctorate,
  }: ProgramsByDegreeLevelConstructor) {
    this.bachelor = bachelor
    this.master = master
    this.doctorate = doctorate
  }

  readonly bachelor: number
  readonly master: number
  readonly doctorate: number
}

type ProgramReportConstructor = {
  totalPrograms: number
  programsByDegreeLevel: ProgramsByDegreeLevel
  totalCourses: number
  totalInternalLecturers: number
  totalProgramStaff: number
}

/**
 * Aggregated counts of active programs, degree level distribution, courses, internal lecturers, and program staff
 */
export class ProgramReport {
  constructor({
    totalPrograms,
    programsByDegreeLevel,
    totalCourses,
    totalInternalLecturers,
    totalProgramStaff,
  }: ProgramReportConstructor) {
    this.totalPrograms = totalPrograms
    this.programsByDegreeLevel = programsByDegreeLevel
    this.totalCourses = totalCourses
    this.totalInternalLecturers = totalInternalLecturers
    this.totalProgramStaff = totalProgramStaff
  }

  readonly totalPrograms: number
  readonly programsByDegreeLevel: ProgramsByDegreeLevel
  readonly totalCourses: number
  readonly totalInternalLecturers: number
  readonly totalProgramStaff: number
}
