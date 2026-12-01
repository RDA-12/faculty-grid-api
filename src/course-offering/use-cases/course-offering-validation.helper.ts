import { ConflictException } from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import { TermStatus } from '../../academic-calendar/entities/term.entity.js'
import type { GetTermByIdUseCase } from '../../academic-calendar/use-cases/get-term-by-id.use-case.js'
import type { GetCourseByIdUseCase } from '../../course/use-cases/get-course-by-id.use-case.js'
import type { GetRoomByIdUseCase } from '../../facility/use-cases/get-room-by-id.use-case.js'

export async function validateCourseOfferingReferences(
  params: {
    termId: string
    courseId: string
    roomId: string
  },
  getTermByIdUseCase: GetTermByIdUseCase,
  getCourseByIdUseCase: GetCourseByIdUseCase,
  getRoomByIdUseCase: GetRoomByIdUseCase,
): Promise<AppResult<null>> {
  const termResult = await getTermByIdUseCase.execute(params.termId)
  if (termResult.exception) {
    return AppResult.failed(termResult.exception)
  }
  if (termResult.data!.status === TermStatus.archived) {
    return AppResult.failed(
      new ConflictException(
        'Tidak dapat menetapkan kelas mata kuliah ke semester yang sudah diarsipkan.',
      ),
    )
  }

  const courseResult = await getCourseByIdUseCase.execute(params.courseId)
  if (courseResult.exception) {
    return AppResult.failed(courseResult.exception)
  }

  const roomResult = await getRoomByIdUseCase.execute(params.roomId)
  if (roomResult.exception) {
    return AppResult.failed(roomResult.exception)
  }

  return AppResult.success(null)
}
