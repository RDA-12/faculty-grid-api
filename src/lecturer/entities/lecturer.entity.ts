import type {
  AcademicDegree,
  EmploymentStatus,
} from '../../employment/entities/employment.entity.js'

/**
 * Lecturer affiliation type: internal belongs to a program, guest has no affiliation
 */
export enum LecturerType {
  internal = 'internal',
  guest = 'guest',
}

type LecturerConstructor = {
  id: string
  type: LecturerType
  name: string
  displayName: string
  programId: string | null
  employmentStatus: EmploymentStatus | null
  rankId: string | null
  functionalTitleId: string | null
  academicDegree: AcademicDegree
}

/**
 * Representing a lecturer profile
 */
export class Lecturer {
  constructor({
    id,
    type,
    name,
    displayName,
    programId,
    employmentStatus,
    rankId,
    functionalTitleId,
    academicDegree,
  }: LecturerConstructor) {
    this.id = id
    this.type = type
    this.name = name
    this.displayName = displayName
    this.programId = programId
    this.employmentStatus = employmentStatus
    this.rankId = rankId
    this.functionalTitleId = functionalTitleId
    this.academicDegree = academicDegree
  }

  readonly id: string
  readonly type: LecturerType
  readonly name: string
  readonly displayName: string
  readonly programId: string | null
  readonly employmentStatus: EmploymentStatus | null
  readonly rankId: string | null
  readonly functionalTitleId: string | null
  readonly academicDegree: AcademicDegree
}
