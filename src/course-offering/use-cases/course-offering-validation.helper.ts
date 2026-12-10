import { ConflictException } from '../../common/app-exception.js'
import { AppResult } from '../../common/app-result.js'
import { TermStatus } from '../../academic-calendar/entities/term.entity.js'
import type { GetTermByIdUseCase } from '../../academic-calendar/use-cases/get-term-by-id.use-case.js'
import type { Course } from '../../course/entities/course.entity.js'
import type { GetCourseByIdUseCase } from '../../course/use-cases/get-course-by-id.use-case.js'

export async function validateCourseOfferingReferences(
  params: {
    termId: string
    courseId: string
  },
  getTermByIdUseCase: GetTermByIdUseCase,
  getCourseByIdUseCase: GetCourseByIdUseCase,
): Promise<AppResult<Course>> {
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

  return AppResult.success(courseResult.data!)
}
