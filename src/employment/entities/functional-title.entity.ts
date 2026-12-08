type FunctionalTitleConstructor = {
  id: string
  name: string
}

/**
 * Representing a lecturer functional title (Jabatan Fungsional)
 */
export class FunctionalTitle {
  constructor({ id, name }: FunctionalTitleConstructor) {
    this.id = id
    this.name = name
  }

  readonly id: string
  readonly name: string
}
