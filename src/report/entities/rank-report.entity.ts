import type { RankType } from '../../employment/entities/rank.entity.js'

type RanksByTypeConstructor = {
  asn: number
  military: number
}

/**
 * Count of active ranks grouped by rank type
 */
export class RanksByType {
  constructor({ asn, military }: RanksByTypeConstructor) {
    this.asn = asn
    this.military = military
  }

  readonly asn: number
  readonly military: number
}

type RankUsageItemConstructor = {
  id: string
  name: string
  shortName: string
  type: RankType
  count: number
}

/**
 * Rank entry with its active assignment count
 */
export class RankUsageItem {
  constructor({ id, name, shortName, type, count }: RankUsageItemConstructor) {
    this.id = id
    this.name = name
    this.shortName = shortName
    this.type = type
    this.count = count
  }

  readonly id: string
  readonly name: string
  readonly shortName: string
  readonly type: RankType
  readonly count: number
}

type RankReportConstructor = {
  totalRanks: number
  ranksByType: RanksByType
  topLecturerRanks: RankUsageItem[]
  topStaffRanks: RankUsageItem[]
}

/**
 * Aggregated rank totals, breakdown by type, and top-3 assigned ranks for lecturers and staff
 */
export class RankReport {
  constructor({
    totalRanks,
    ranksByType,
    topLecturerRanks,
    topStaffRanks,
  }: RankReportConstructor) {
    this.totalRanks = totalRanks
    this.ranksByType = ranksByType
    this.topLecturerRanks = topLecturerRanks
    this.topStaffRanks = topStaffRanks
  }

  readonly totalRanks: number
  readonly ranksByType: RanksByType
  readonly topLecturerRanks: RankUsageItem[]
  readonly topStaffRanks: RankUsageItem[]
}
