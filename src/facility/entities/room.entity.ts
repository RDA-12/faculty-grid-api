export enum RoomType {
  classroom = 'classroom',
  lab = 'lab',
  auditorium = 'auditorium',
  office = 'office',
  general = 'general',
}

/**
 * Room domain entity
 */
export class Room {
  constructor({ id, buildingId, name, type }: Required<Room>) {
    this.id = id
    this.buildingId = buildingId
    this.name = name
    this.type = type
  }

  readonly id: string
  readonly buildingId: string
  readonly name: string
  readonly type: RoomType
}
