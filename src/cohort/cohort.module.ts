import { Module } from '@nestjs/common'
import { CohortController } from './controllers/cohort.controller.js'
import { CohortRepository } from './repositories/cohort.repository.js'
import { CreateCohortUseCase } from './use-cases/create-cohort.use-case.js'
import { GetCohortsUseCase } from './use-cases/get-cohorts.use-case.js'
import { GetCohortByIdUseCase } from './use-cases/get-cohort-by-id.use-case.js'
import { UpdateCohortUseCase } from './use-cases/update-cohort.use-case.js'
import { DeleteCohortUseCase } from './use-cases/delete-cohort.use-case.js'

/**
 * Handle university-wide student cohorts
 */
@Module({
  controllers: [CohortController],
  providers: [
    CohortRepository,
    CreateCohortUseCase,
    GetCohortsUseCase,
    GetCohortByIdUseCase,
    UpdateCohortUseCase,
    DeleteCohortUseCase,
  ],
  exports: [GetCohortByIdUseCase],
})
export class CohortModule {}
