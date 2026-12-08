type FacultyReportConstructor = {
  totalFaculties: number
  totalPrograms: number
  totalInternalLecturers: number
  totalStaff: number
}

/**
 * Aggregated counts of active university organizational units and personnel
 */
export class FacultyReport {
  constructor({
    totalFaculties,
    totalPrograms,
    totalInternalLecturers,
    totalStaff,
  }: FacultyReportConstructor) {
    this.totalFaculties = totalFaculties
    this.totalPrograms = totalPrograms
    this.totalInternalLecturers = totalInternalLecturers
    this.totalStaff = totalStaff
  }

  readonly totalFaculties: number
  readonly totalPrograms: number
  readonly totalInternalLecturers: number
  readonly totalStaff: number
}
