import { Column, Entity, Index } from 'typeorm'
import { AutoIdTimestampCreatedBy } from './common.entity.js'
import { Cohort, CohortStatus } from '../../../cohort/entities/cohort.entity.js'
import type { CreateCohortParams } from '../../../cohort/use-cases/create-cohort.use-case.js'

@Entity('cohorts')
@Index('UQ_cohorts_name_active', ['name'], {
  unique: true,
  where: '"deleted_at" IS NULL',
})
export class CohortDBEntity extends AutoIdTimestampCreatedBy {
  constructor(partial?: Partial<CohortDBEntity>) {
    super()
    if (partial) {
      Object.assign(this, partial)
    }
  }

  @Column()
  name: string

  @Column({ name: 'entry_year', type: 'int' })
  entryYear: number

  @Column({
    type: 'text',
    enum: CohortStatus,
    default: CohortStatus.active,
  })
  status: CohortStatus

  toDomain(): Cohort {
    return new Cohort({
      id: this.id,
      name: this.name,
      entryYear: this.entryYear,
      status: this.status,
    })
  }

  static fromParams(params: CreateCohortParams) {
    return new CohortDBEntity({
      name: params.name,
      entryYear: params.entryYear,
      status: params.status,
      createdBy: params.createdBy,
    })
  }
}
