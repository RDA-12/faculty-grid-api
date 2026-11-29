import { Column, Entity, Index, OneToMany, type Relation } from 'typeorm'
import { AutoIdTimestampCreatedBy } from './common.entity.js'
import { Building } from '../../../facility/entities/building.entity.js'
import { RoomDBEntity } from './room.entity.js'
import type { CreateBuildingParams } from '../../../facility/use-cases/create-building.use-case.js'

@Entity('buildings')
@Index('UQ_buildings_name_active', ['name'], {
  unique: true,
  where: '"deleted_at" IS NULL',
})
export class BuildingDBEntity extends AutoIdTimestampCreatedBy {
  constructor(partial?: Partial<BuildingDBEntity>) {
    super()
    if (partial) {
      Object.assign(this, partial)
    }
  }

  @Column()
  name: string

  @OneToMany(() => RoomDBEntity, (room) => room.building, {
    cascade: ['soft-remove', 'recover'],
  })
  rooms: Relation<RoomDBEntity[]>

  toDomain(): Building {
    return new Building({
      id: this.id,
      name: this.name,
    })
  }

  static fromParams(params: CreateBuildingParams) {
    return new BuildingDBEntity({
      name: params.name,
      createdBy: params.createdBy,
    })
  }
}
