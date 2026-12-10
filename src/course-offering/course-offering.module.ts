import { Module } from '@nestjs/common'
import { AcademicCalendarModule } from '../academic-calendar/academic-calendar.module.js'
import { AuthzModule } from '../authz/authz.module.js'
import { CourseModule } from '../course/course.module.js'
import { FacilityModule } from '../facility/facility.module.js'
import { LecturerModule } from '../lecturer/lecturer.module.js'
import { CourseOfferingController } from './controllers/course-offering.controller.js'
import { CourseOfferingScheduleController } from './controllers/course-offering-schedule.controller.js'
import { CourseOfferingRepository } from './repositories/course-offering.repository.js'
import { CourseOfferingScheduleRepository } from './repositories/course-offering-schedule.repository.js'
import { CreateCourseOfferingUseCase } from './use-cases/create-course-offering.use-case.js'
import { GetCourseOfferingsUseCase } from './use-cases/get-course-offerings.use-case.js'
import { GetCourseOfferingByIdUseCase } from './use-cases/get-course-offering-by-id.use-case.js'
import { UpdateCourseOfferingUseCase } from './use-cases/update-course-offering.use-case.js'
import { DeleteCourseOfferingUseCase } from './use-cases/delete-course-offering.use-case.js'
import { CreateCourseOfferingScheduleUseCase } from './use-cases/create-course-offering-schedule.use-case.js'
import { GetCourseOfferingSchedulesUseCase } from './use-cases/get-course-offering-schedules.use-case.js'
import { GetCourseOfferingScheduleByIdUseCase } from './use-cases/get-course-offering-schedule-by-id.use-case.js'
import { UpdateCourseOfferingScheduleUseCase } from './use-cases/update-course-offering-schedule.use-case.js'
import { DeleteCourseOfferingScheduleUseCase } from './use-cases/delete-course-offering-schedule.use-case.js'

/**
 * Handle term-scoped course offerings and weekly schedules
 */
@Module({
  imports: [
    AcademicCalendarModule,
    AuthzModule,
    CourseModule,
    LecturerModule,
    FacilityModule,
  ],
  controllers: [CourseOfferingController, CourseOfferingScheduleController],
  providers: [
    CourseOfferingRepository,
    CourseOfferingScheduleRepository,
    CreateCourseOfferingUseCase,
    GetCourseOfferingsUseCase,
    GetCourseOfferingByIdUseCase,
    UpdateCourseOfferingUseCase,
    DeleteCourseOfferingUseCase,
    CreateCourseOfferingScheduleUseCase,
    GetCourseOfferingSchedulesUseCase,
    GetCourseOfferingScheduleByIdUseCase,
    UpdateCourseOfferingScheduleUseCase,
    DeleteCourseOfferingScheduleUseCase,
  ],
  exports: [GetCourseOfferingByIdUseCase, GetCourseOfferingScheduleByIdUseCase],
})
export class CourseOfferingModule {}
