import { Module } from '@nestjs/common'
import { UserRoleRepository } from './repositories/user-role.repository.js'
import { AssignRoleUseCase } from './use-cases/assign-role.use-case.js'
import { CheckScopeAccessUseCase } from './use-cases/check-scope-access.use-case.js'
import { AuthorizationModule } from '@nestjs/authorization'
import { GetRolesByUserIdUseCase } from './use-cases/get-roles-by-user-id.use-case.js'
import type { AuthzUser } from './entities/authz-user.js'
import { FacultyPolicy } from '../organization/policies/faculty.policy.js'
import { ProgramPolicy } from '../organization/policies/program.policy.js'
import { TitlePolicy } from '../organization/policies/title.policy.js'
import { RankPolicy } from '../employment/policies/rank.policy.js'
import { FunctionalTitlePolicy } from '../employment/policies/functional-title.policy.js'
import { LecturerPolicy } from '../lecturer/policies/lecturer.policy.js'
import { LecturerTitlePolicy } from '../title-appointment/policies/lecturer-title.policy.js'
import { CoursePolicy } from '../course/policies/course.policy.js'
import { AcademicYearPolicy } from '../academic-calendar/policies/academic-year.policy.js'
import { TermPolicy } from '../academic-calendar/policies/term.policy.js'
import { BuildingPolicy } from '../facility/policies/building.policy.js'
import { RoomPolicy } from '../facility/policies/room.policy.js'
import { CohortPolicy } from '../cohort/policies/cohort.policy.js'
import { CourseOfferingPolicy } from '../course-offering/policies/course-offering.policy.js'
import { CourseOfferingSchedulePolicy } from '../course-offering/policies/course-offering-schedule.policy.js'
import { OrganizationModule } from '../organization/organization.module.js'
import { AuthPolicy } from '../auth/policies/auth.policy.js'
import { StaffPolicy } from '../staff/policies/staff.policy.js'
import { UserPolicy } from '../user/policies/user.policy.js'

@Module({
  imports: [
    OrganizationModule,
    AuthorizationModule.forRoot({
      policies: [
        AuthPolicy,
        UserPolicy,
        FacultyPolicy,
        ProgramPolicy,
        TitlePolicy,
        RankPolicy,
        FunctionalTitlePolicy,
        LecturerPolicy,
        LecturerTitlePolicy,
        CoursePolicy,
        AcademicYearPolicy,
        TermPolicy,
        BuildingPolicy,
        RoomPolicy,
        CohortPolicy,
        CourseOfferingPolicy,
        CourseOfferingSchedulePolicy,
        StaffPolicy,
      ],
      getUser: (context) => {
        const ctx = context.switchToHttp().getRequest()
        const user: AuthzUser | null | undefined = ctx.user
        return user ?? null
      },
    }),
  ],
  providers: [
    UserRoleRepository,
    AssignRoleUseCase,
    GetRolesByUserIdUseCase,
    CheckScopeAccessUseCase,
  ],
  exports: [
    AssignRoleUseCase,
    GetRolesByUserIdUseCase,
    CheckScopeAccessUseCase,
  ],
})
export class AuthzModule {}
