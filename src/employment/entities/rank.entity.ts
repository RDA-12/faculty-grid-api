export enum RankType {
  asn = 'asn',
  military = 'military',
}

type RankConstructor = {
  id: string
  name: string
  shortName: string
  type: RankType
}

/**
 * Representing a lecturer rank (e.g. ASN Pangkat/Golongan or Military rank)
 */
export class Rank {
  constructor({ id, name, shortName, type }: RankConstructor) {
    this.id = id
    this.name = name
    this.shortName = shortName
    this.type = type
  }

  readonly id: string
  readonly name: string
  readonly shortName: string
  readonly type: RankType
}
