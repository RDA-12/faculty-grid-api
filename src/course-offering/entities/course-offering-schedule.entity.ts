type CourseOfferingScheduleConstructor = {
  id: string
  courseOfferingId: string
  weekNumber: number
  date: string
  startTime: string
  endTime: string
  lecturerId: string
  roomId?: string | null
}

/**
 * Representing a single weekly schedule of a course offering
 */
export class CourseOfferingSchedule {
  constructor({
    id,
    courseOfferingId,
    weekNumber,
    date,
    startTime,
    endTime,
    lecturerId,
    roomId = null,
  }: CourseOfferingScheduleConstructor) {
    this.id = id
    this.courseOfferingId = courseOfferingId
    this.weekNumber = weekNumber
    this.date = date
    this.startTime = startTime
    this.endTime = endTime
    this.lecturerId = lecturerId
    this.roomId = roomId ?? null
  }

  readonly id: string
  readonly courseOfferingId: string
  readonly weekNumber: number
  readonly date: string
  readonly startTime: string
  readonly endTime: string
  readonly lecturerId: string
  readonly roomId: string | null
}
