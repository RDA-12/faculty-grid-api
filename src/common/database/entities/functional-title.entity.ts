import { Column, Entity, Index } from 'typeorm'
import { AutoIdTimestampCreatedBy } from './common.entity.js'
import { FunctionalTitle } from '../../../employment/entities/functional-title.entity.js'
import type { CreateFunctionalTitleParams } from '../../../employment/use-cases/create-functional-title.use-case.js'

@Entity('functional_titles')
@Index('UQ_functional_titles_name_active', ['name'], {
  unique: true,
  where: '"deleted_at" IS NULL',
})
export class FunctionalTitleDBEntity extends AutoIdTimestampCreatedBy {
  constructor(partial?: Partial<FunctionalTitleDBEntity>) {
    super()
    if (partial) {
      Object.assign(this, partial)
    }
  }

  @Column()
  name: string

  toDomain(): FunctionalTitle {
    return new FunctionalTitle({
      id: this.id,
      name: this.name,
    })
  }

  static fromParams(params: CreateFunctionalTitleParams) {
    return new FunctionalTitleDBEntity({
      name: params.name,
      createdBy: params.createdBy,
    })
  }
}
