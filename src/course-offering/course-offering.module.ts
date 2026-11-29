import { Module } from '@nestjs/common'
import { AcademicCalendarModule } from '../academic-calendar/academic-calendar.module.js'
import { CourseModule } from '../course/course.module.js'
import { FacilityModule } from '../facility/facility.module.js'
import { CourseOfferingController } from './controllers/course-offering.controller.js'
import { CourseOfferingRepository } from './repositories/course-offering.repository.js'
import { CreateCourseOfferingUseCase } from './use-cases/create-course-offering.use-case.js'
import { GetCourseOfferingsUseCase } from './use-cases/get-course-offerings.use-case.js'
import { GetCourseOfferingByIdUseCase } from './use-cases/get-course-offering-by-id.use-case.js'
import { UpdateCourseOfferingUseCase } from './use-cases/update-course-offering.use-case.js'
import { DeleteCourseOfferingUseCase } from './use-cases/delete-course-offering.use-case.js'

/**
 * Handle term-scoped course offerings
 */
@Module({
  imports: [AcademicCalendarModule, CourseModule, FacilityModule],
  controllers: [CourseOfferingController],
  providers: [
    CourseOfferingRepository,
    CreateCourseOfferingUseCase,
    GetCourseOfferingsUseCase,
    GetCourseOfferingByIdUseCase,
    UpdateCourseOfferingUseCase,
    DeleteCourseOfferingUseCase,
  ],
  exports: [GetCourseOfferingByIdUseCase],
})
export class CourseOfferingModule {}
