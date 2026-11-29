import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  type Relation,
} from 'typeorm'
import { AutoIdTimestampCreatedBy } from './common.entity.js'
import { Room, RoomType } from '../../../facility/entities/room.entity.js'
import { BuildingDBEntity } from './building.entity.js'
import type { CreateRoomParams } from '../../../facility/use-cases/create-room.use-case.js'

@Entity('rooms')
@Index('UQ_rooms_building_name_active', ['buildingId', 'name'], {
  unique: true,
  where: '"deleted_at" IS NULL',
})
export class RoomDBEntity extends AutoIdTimestampCreatedBy {
  constructor(partial?: Partial<RoomDBEntity>) {
    super()
    if (partial) {
      Object.assign(this, partial)
    }
  }

  @Column({ name: 'building_id' })
  buildingId: string

  @ManyToOne(() => BuildingDBEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'building_id' })
  building: Relation<BuildingDBEntity>

  @Column()
  name: string

  @Column({ type: 'text', enum: RoomType })
  type: RoomType

  toDomain(): Room {
    return new Room({
      id: this.id,
      buildingId: this.buildingId,
      name: this.name,
      type: this.type,
    })
  }

  static fromParams(params: CreateRoomParams) {
    return new RoomDBEntity({
      buildingId: params.buildingId,
      name: params.name,
      type: params.type,
      createdBy: params.createdBy,
    })
  }
}
