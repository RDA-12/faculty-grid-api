import {
  ConflictException,
  InvalidRequestError,
  InvalidRequestException,
} from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import { TermStatus } from '../../academic-calendar/entities/term.entity.js'
import type { GetTermByIdUseCase } from '../../academic-calendar/use-cases/get-term-by-id.use-case.js'
import type { GetLecturerByIdUseCase } from '../../lecturer/use-cases/get-lecturer-by-id.use-case.js'
import type { GetRoomByIdUseCase } from '../../facility/use-cases/get-room-by-id.use-case.js'
import type { CourseOffering } from '../entities/course-offering.entity.js'
import type { GetCourseOfferingByIdUseCase } from './get-course-offering-by-id.use-case.js'

/**
 * Validates course offering existence, non-archived term, date within term range, lecturer existence, and optional room existence
 */
export async function validateCourseOfferingScheduleReferences(
  params: {
    courseOfferingId: string
    date: string
    lecturerId: string
    roomId: string | null
  },
  getCourseOfferingByIdUseCase: GetCourseOfferingByIdUseCase,
  getTermByIdUseCase: GetTermByIdUseCase,
  getLecturerByIdUseCase: GetLecturerByIdUseCase,
  getRoomByIdUseCase: GetRoomByIdUseCase,
): Promise<AppResult<CourseOffering>> {
  const offeringResult = await getCourseOfferingByIdUseCase.execute(
    params.courseOfferingId,
  )
  if (offeringResult.exception) {
    return AppResult.failed(offeringResult.exception)
  }

  const termResult = await getTermByIdUseCase.execute(
    offeringResult.data!.termId,
  )
  if (termResult.exception) {
    return AppResult.failed(termResult.exception)
  }

  const term = termResult.data!
  if (term.status === TermStatus.archived) {
    return AppResult.failed(
      new ConflictException(
        'Tidak dapat mengatur jadwal kelas mata kuliah pada semester yang sudah diarsipkan.',
      ),
    )
  }

  if (params.date < term.startDate || params.date > term.endDate) {
    return AppResult.failed(
      new InvalidRequestException([
        new InvalidRequestError({
          property: 'date',
          value: params.date,
          constraints: [
            `date must be within term range (${term.startDate} to ${term.endDate})`,
          ],
        }),
      ]),
    )
  }

  const lecturerResult = await getLecturerByIdUseCase.execute(params.lecturerId)
  if (lecturerResult.exception) {
    return AppResult.failed(lecturerResult.exception)
  }

  if (params.roomId !== null) {
    const roomResult = await getRoomByIdUseCase.execute(params.roomId)
    if (roomResult.exception) {
      return AppResult.failed(roomResult.exception)
    }
  }

  return AppResult.success(offeringResult.data!)
}
