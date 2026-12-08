type FunctionalTitleUsageItemConstructor = {
  id: string
  name: string
  count: number
}

/**
 * Functional title entry with its active assignment count
 */
export class FunctionalTitleUsageItem {
  constructor({ id, name, count }: FunctionalTitleUsageItemConstructor) {
    this.id = id
    this.name = name
    this.count = count
  }

  readonly id: string
  readonly name: string
  readonly count: number
}

type FunctionalTitleReportConstructor = {
  totalFunctionalTitles: number
  topLecturerFunctionalTitles: FunctionalTitleUsageItem[]
  topStaffFunctionalTitles: FunctionalTitleUsageItem[]
}

/**
 * Aggregated functional title total and top-3 assigned titles for internal lecturers and staff
 */
export class FunctionalTitleReport {
  constructor({
    totalFunctionalTitles,
    topLecturerFunctionalTitles,
    topStaffFunctionalTitles,
  }: FunctionalTitleReportConstructor) {
    this.totalFunctionalTitles = totalFunctionalTitles
    this.topLecturerFunctionalTitles = topLecturerFunctionalTitles
    this.topStaffFunctionalTitles = topStaffFunctionalTitles
  }

  readonly totalFunctionalTitles: number
  readonly topLecturerFunctionalTitles: FunctionalTitleUsageItem[]
  readonly topStaffFunctionalTitles: FunctionalTitleUsageItem[]
}
