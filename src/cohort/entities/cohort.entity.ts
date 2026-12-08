export enum CohortStatus {
  active = 'active',
  graduated = 'graduated',
}

type CohortConstructor = {
  id: string
  name: string
  entryYear: number
  status: CohortStatus
}

/**
 * Representing a university-wide student cohort
 */
export class Cohort {
  constructor({ id, name, entryYear, status }: CohortConstructor) {
    this.id = id
    this.name = name
    this.entryYear = entryYear
    this.status = status
  }

  readonly id: string
  readonly name: string
  readonly entryYear: number
  readonly status: CohortStatus
}
