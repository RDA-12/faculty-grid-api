import type {
  AcademicDegree,
  EmploymentStatus,
} from '../../employment/entities/employment.entity.js'

type StaffConstructor = {
  id: string
  name: string
  displayName: string
  facultyId: string | null
  programId: string | null
  employmentStatus: EmploymentStatus
  rankId: string | null
  functionalTitleId: string | null
  academicDegree: AcademicDegree
}

/**
 * Representing a staff profile
 */
export class Staff {
  constructor({
    id,
    name,
    displayName,
    facultyId,
    programId,
    employmentStatus,
    rankId,
    functionalTitleId,
    academicDegree,
  }: StaffConstructor) {
    this.id = id
    this.name = name
    this.displayName = displayName
    this.facultyId = facultyId
    this.programId = programId
    this.employmentStatus = employmentStatus
    this.rankId = rankId
    this.functionalTitleId = functionalTitleId
    this.academicDegree = academicDegree
  }

  readonly id: string
  readonly name: string
  readonly displayName: string
  readonly facultyId: string | null
  readonly programId: string | null
  readonly employmentStatus: EmploymentStatus
  readonly rankId: string | null
  readonly functionalTitleId: string | null
  readonly academicDegree: AcademicDegree
}
