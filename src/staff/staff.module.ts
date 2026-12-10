import { Module } from '@nestjs/common'
import { EmploymentModule } from '../employment/employment.module.js'
import { AuthzModule } from '../authz/authz.module.js'
import { StaffController } from './controllers/staff.controller.js'
import { StaffRepository } from './repositories/staff.repository.js'
import { CreateStaffUseCase } from './use-cases/create-staff.use-case.js'
import { GetStaffUseCase } from './use-cases/get-staff.use-case.js'
import { GetStaffByIdUseCase } from './use-cases/get-staff-by-id.use-case.js'
import { UpdateStaffUseCase } from './use-cases/update-staff.use-case.js'
import { DeleteStaffUseCase } from './use-cases/delete-staff.use-case.js'

/**
 * Handle staff profiles
 */
@Module({
  imports: [EmploymentModule, AuthzModule],
  controllers: [StaffController],
  providers: [
    StaffRepository,
    CreateStaffUseCase,
    GetStaffUseCase,
    GetStaffByIdUseCase,
    UpdateStaffUseCase,
    DeleteStaffUseCase,
  ],
  exports: [GetStaffByIdUseCase],
})
export class StaffModule {}
