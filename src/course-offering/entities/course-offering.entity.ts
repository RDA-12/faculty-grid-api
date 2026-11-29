/**
 * CourseOffering domain entity
 */
export class CourseOffering {
  constructor({
    id,
    termId,
    courseId,
    roomId,
    name,
  }: Required<CourseOffering>) {
    this.id = id
    this.termId = termId
    this.courseId = courseId
    this.roomId = roomId
    this.name = name
  }

  readonly id: string
  readonly termId: string
  readonly courseId: string
  readonly roomId: string
  readonly name: string
}
