/**
 * Summary of the course offering (with flattened course info) referenced by a CourseOfferingSchedule
 */
export class CourseOfferingScheduleOffering {
  constructor({
    id,
    name,
    courseId,
    courseName,
  }: Required<CourseOfferingScheduleOffering>) {
    this.id = id
    this.name = name
    this.courseId = courseId
    this.courseName = courseName
  }

  readonly id: string
  readonly name: string
  readonly courseId: string
  readonly courseName: string
}

/**
 * Summary of the lecturer referenced by a CourseOfferingSchedule
 */
export class CourseOfferingScheduleLecturer {
  constructor({ id, displayName }: Required<CourseOfferingScheduleLecturer>) {
    this.id = id
    this.displayName = displayName
  }

  readonly id: string
  readonly displayName: string
}

/**
 * Summary of the room referenced by a CourseOfferingSchedule
 */
export class CourseOfferingScheduleRoom {
  constructor({ id, name }: Required<CourseOfferingScheduleRoom>) {
    this.id = id
    this.name = name
  }

  readonly id: string
  readonly name: string
}

type CourseOfferingScheduleConstructor = {
  id: string
  courseOffering: CourseOfferingScheduleOffering
  weekNumber: number
  date: string
  startTime: string
  endTime: string
  lecturer: CourseOfferingScheduleLecturer
  room?: CourseOfferingScheduleRoom | null
}

/**
 * Representing a single weekly schedule of a course offering
 */
export class CourseOfferingSchedule {
  constructor({
    id,
    courseOffering,
    weekNumber,
    date,
    startTime,
    endTime,
    lecturer,
    room = null,
  }: CourseOfferingScheduleConstructor) {
    this.id = id
    this.courseOffering = courseOffering
    this.weekNumber = weekNumber
    this.date = date
    this.startTime = startTime
    this.endTime = endTime
    this.lecturer = lecturer
    this.room = room ?? null
  }

  readonly id: string
  readonly courseOffering: CourseOfferingScheduleOffering
  readonly weekNumber: number
  readonly date: string
  readonly startTime: string
  readonly endTime: string
  readonly lecturer: CourseOfferingScheduleLecturer
  readonly room: CourseOfferingScheduleRoom | null
}
