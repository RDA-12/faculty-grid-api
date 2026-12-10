import { Module } from '@nestjs/common'
import { EmploymentModule } from '../employment/employment.module.js'
import { AuthzModule } from '../authz/authz.module.js'
import { LecturerController } from './controllers/lecturer.controller.js'
import { LecturerRepository } from './repositories/lecturer.repository.js'
import { CreateLecturerUseCase } from './use-cases/create-lecturer.use-case.js'
import { GetLecturersUseCase } from './use-cases/get-lecturers.use-case.js'
import { GetLecturerByIdUseCase } from './use-cases/get-lecturer-by-id.use-case.js'
import { UpdateLecturerUseCase } from './use-cases/update-lecturer.use-case.js'
import { DeleteLecturerUseCase } from './use-cases/delete-lecturer.use-case.js'

/**
 * Handle lecturer profiles
 */
@Module({
  imports: [EmploymentModule, AuthzModule],
  controllers: [LecturerController],
  providers: [
    LecturerRepository,
    CreateLecturerUseCase,
    GetLecturersUseCase,
    GetLecturerByIdUseCase,
    UpdateLecturerUseCase,
    DeleteLecturerUseCase,
  ],
  exports: [GetLecturerByIdUseCase],
})
export class LecturerModule {}
