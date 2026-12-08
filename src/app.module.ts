import { Module } from '@nestjs/common'
import { UserModule } from './user/user.module.js'
import { AuthModule } from './auth/auth.module.js'
import { DatabaseModule } from './common/database/database.module.js'
import { ConfigModule } from '@nestjs/config'
import { appConfig } from './common/config.js'
import { AuthzModule } from './authz/authz.module.js'
import { OrganizationModule } from './organization/organization.module.js'
import { EmploymentModule } from './employment/employment.module.js'
import { LecturerModule } from './lecturer/lecturer.module.js'
import { TitleAppointmentModule } from './title-appointment/title-appointment.module.js'
import { CourseModule } from './course/course.module.js'
import { AcademicCalendarModule } from './academic-calendar/academic-calendar.module.js'
import { FacilityModule } from './facility/facility.module.js'
import { CohortModule } from './cohort/cohort.module.js'
import { CourseOfferingModule } from './course-offering/course-offering.module.js'
import { StaffModule } from './staff/staff.module.js'
import { ReportModule } from './report/report.module.js'

@Module({
  imports: [
    DatabaseModule,
    UserModule,
    AuthModule,
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
      load: [appConfig],
    }),
    AuthzModule,
    OrganizationModule,
    EmploymentModule,
    LecturerModule,
    TitleAppointmentModule,
    CourseModule,
    AcademicCalendarModule,
    FacilityModule,
    CohortModule,
    CourseOfferingModule,
    StaffModule,
    ReportModule,
  ],
})
export class AppModule {}
