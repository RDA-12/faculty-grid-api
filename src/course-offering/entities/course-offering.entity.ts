/**
 * CourseOffering domain entity
 */
export class CourseOffering {
  constructor({ id, termId, courseId, name }: Required<CourseOffering>) {
    this.id = id
    this.termId = termId
    this.courseId = courseId
    this.name = name
  }

  readonly id: string
  readonly termId: string
  readonly courseId: string
  readonly name: string
}
