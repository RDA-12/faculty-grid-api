import type { ProgramDegreeLevel } from '../../organization/entities/program.entity.js'

type LecturersByEmploymentStatusConstructor = {
  asn: number
  military: number
  contract: number
}

/**
 * Count of active internal lecturers grouped by employment status
 */
export class LecturersByEmploymentStatus {
  constructor({
    asn,
    military,
    contract,
  }: LecturersByEmploymentStatusConstructor) {
    this.asn = asn
    this.military = military
    this.contract = contract
  }

  readonly asn: number
  readonly military: number
  readonly contract: number
}

type LecturersByAcademicDegreeConstructor = {
  bachelor: number
  master: number
  doctorate: number
}

/**
 * Count of active lecturers grouped by academic degree
 */
export class LecturersByAcademicDegree {
  constructor({
    bachelor,
    master,
    doctorate,
  }: LecturersByAcademicDegreeConstructor) {
    this.bachelor = bachelor
    this.master = master
    this.doctorate = doctorate
  }

  readonly bachelor: number
  readonly master: number
  readonly doctorate: number
}

type FacultyLecturerUsageItemConstructor = {
  id: string
  name: string
  count: number
}

/**
 * Faculty entry with its active internal lecturer count
 */
export class FacultyLecturerUsageItem {
  constructor({ id, name, count }: FacultyLecturerUsageItemConstructor) {
    this.id = id
    this.name = name
    this.count = count
  }

  readonly id: string
  readonly name: string
  readonly count: number
}

type ProgramLecturerUsageItemConstructor = {
  id: string
  name: string
  degreeLevel: ProgramDegreeLevel
  count: number
}

/**
 * Program entry with its active internal lecturer count
 */
export class ProgramLecturerUsageItem {
  constructor({
    id,
    name,
    degreeLevel,
    count,
  }: ProgramLecturerUsageItemConstructor) {
    this.id = id
    this.name = name
    this.degreeLevel = degreeLevel
    this.count = count
  }

  readonly id: string
  readonly name: string
  readonly degreeLevel: ProgramDegreeLevel
  readonly count: number
}

type InternalLecturerReportConstructor = {
  total: number
  byEmploymentStatus: LecturersByEmploymentStatus
  byAcademicDegree: LecturersByAcademicDegree
  topFaculties: FacultyLecturerUsageItem[]
  topPrograms: ProgramLecturerUsageItem[]
}

/**
 * Aggregated internal lecturer counts, breakdowns, and top-3 faculties and programs
 */
export class InternalLecturerReport {
  constructor({
    total,
    byEmploymentStatus,
    byAcademicDegree,
    topFaculties,
    topPrograms,
  }: InternalLecturerReportConstructor) {
    this.total = total
    this.byEmploymentStatus = byEmploymentStatus
    this.byAcademicDegree = byAcademicDegree
    this.topFaculties = topFaculties
    this.topPrograms = topPrograms
  }

  readonly total: number
  readonly byEmploymentStatus: LecturersByEmploymentStatus
  readonly byAcademicDegree: LecturersByAcademicDegree
  readonly topFaculties: FacultyLecturerUsageItem[]
  readonly topPrograms: ProgramLecturerUsageItem[]
}

type GuestLecturerReportConstructor = {
  total: number
  byAcademicDegree: LecturersByAcademicDegree
}

/**
 * Aggregated guest lecturer total and breakdown by academic degree
 */
export class GuestLecturerReport {
  constructor({ total, byAcademicDegree }: GuestLecturerReportConstructor) {
    this.total = total
    this.byAcademicDegree = byAcademicDegree
  }

  readonly total: number
  readonly byAcademicDegree: LecturersByAcademicDegree
}
