import type { ProgramDegreeLevel } from '../../organization/entities/program.entity.js'

type CoursesByCourseTypeConstructor = {
  mandatory: number
  elective: number
}

/**
 * Count of active courses grouped by course type
 */
export class CoursesByCourseType {
  constructor({ mandatory, elective }: CoursesByCourseTypeConstructor) {
    this.mandatory = mandatory
    this.elective = elective
  }

  readonly mandatory: number
  readonly elective: number
}

type CoursesByDeliveryTypeConstructor = {
  theory: number
  labwork: number
}

/**
 * Count of active courses grouped by delivery type
 */
export class CoursesByDeliveryType {
  constructor({ theory, labwork }: CoursesByDeliveryTypeConstructor) {
    this.theory = theory
    this.labwork = labwork
  }

  readonly theory: number
  readonly labwork: number
}

type FacultyCourseUsageItemConstructor = {
  id: string
  name: string
  count: number
}

/**
 * Faculty entry with its active course count
 */
export class FacultyCourseUsageItem {
  constructor({ id, name, count }: FacultyCourseUsageItemConstructor) {
    this.id = id
    this.name = name
    this.count = count
  }

  readonly id: string
  readonly name: string
  readonly count: number
}

type ProgramCourseUsageItemConstructor = {
  id: string
  name: string
  degreeLevel: ProgramDegreeLevel
  count: number
}

/**
 * Program entry with its active course count
 */
export class ProgramCourseUsageItem {
  constructor({
    id,
    name,
    degreeLevel,
    count,
  }: ProgramCourseUsageItemConstructor) {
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

type CourseReportConstructor = {
  totalCourses: number
  byCourseType: CoursesByCourseType
  byDeliveryType: CoursesByDeliveryType
  topFaculties: FacultyCourseUsageItem[]
  topPrograms: ProgramCourseUsageItem[]
}

/**
 * Aggregated course totals, breakdowns by course/delivery type, and top-3 faculties and programs
 */
export class CourseReport {
  constructor({
    totalCourses,
    byCourseType,
    byDeliveryType,
    topFaculties,
    topPrograms,
  }: CourseReportConstructor) {
    this.totalCourses = totalCourses
    this.byCourseType = byCourseType
    this.byDeliveryType = byDeliveryType
    this.topFaculties = topFaculties
    this.topPrograms = topPrograms
  }

  readonly totalCourses: number
  readonly byCourseType: CoursesByCourseType
  readonly byDeliveryType: CoursesByDeliveryType
  readonly topFaculties: FacultyCourseUsageItem[]
  readonly topPrograms: ProgramCourseUsageItem[]
}
