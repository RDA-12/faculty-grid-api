/**
 * Summary of the course referenced by a CourseOffering
 */
export class CourseOfferingCourse {
  constructor({ id, name }: Required<CourseOfferingCourse>) {
    this.id = id
    this.name = name
  }

  readonly id: string
  readonly name: string
}

/**
 * CourseOffering domain entity
 */
export class CourseOffering {
  constructor({ id, termId, course, name }: Required<CourseOffering>) {
    this.id = id
    this.termId = termId
    this.course = course
    this.name = name
  }

  readonly id: string
  readonly termId: string
  readonly course: CourseOfferingCourse
  readonly name: string
}
