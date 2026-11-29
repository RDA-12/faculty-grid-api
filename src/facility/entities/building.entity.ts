/**
 * Building domain entity
 */
export class Building {
  constructor({ id, name }: Required<Building>) {
    this.id = id
    this.name = name
  }

  readonly id: string
  readonly name: string
}
