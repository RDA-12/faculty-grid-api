import { Module } from '@nestjs/common'
import { RankController } from './controllers/rank.controller.js'
import { FunctionalTitleController } from './controllers/functional-title.controller.js'
import { LecturerController } from './controllers/lecturer.controller.js'
import { RankRepository } from './repositories/rank.repository.js'
import { FunctionalTitleRepository } from './repositories/functional-title.repository.js'
import { LecturerRepository } from './repositories/lecturer.repository.js'
import { CreateRankUseCase } from './use-cases/create-rank.use-case.js'
import { GetRanksUseCase } from './use-cases/get-ranks.use-case.js'
import { GetRankByIdUseCase } from './use-cases/get-rank-by-id.use-case.js'
import { UpdateRankUseCase } from './use-cases/update-rank.use-case.js'
import { DeleteRankUseCase } from './use-cases/delete-rank.use-case.js'
import { CreateFunctionalTitleUseCase } from './use-cases/create-functional-title.use-case.js'
import { GetFunctionalTitlesUseCase } from './use-cases/get-functional-titles.use-case.js'
import { GetFunctionalTitleByIdUseCase } from './use-cases/get-functional-title-by-id.use-case.js'
import { UpdateFunctionalTitleUseCase } from './use-cases/update-functional-title.use-case.js'
import { DeleteFunctionalTitleUseCase } from './use-cases/delete-functional-title.use-case.js'
import { CreateLecturerUseCase } from './use-cases/create-lecturer.use-case.js'
import { GetLecturersUseCase } from './use-cases/get-lecturers.use-case.js'
import { GetLecturerByIdUseCase } from './use-cases/get-lecturer-by-id.use-case.js'
import { UpdateLecturerUseCase } from './use-cases/update-lecturer.use-case.js'
import { DeleteLecturerUseCase } from './use-cases/delete-lecturer.use-case.js'

/**
 * Handle lecturer master data and academic profiles
 */
@Module({
  controllers: [RankController, FunctionalTitleController, LecturerController],
  providers: [
    RankRepository,
    FunctionalTitleRepository,
    LecturerRepository,
    CreateRankUseCase,
    GetRanksUseCase,
    GetRankByIdUseCase,
    UpdateRankUseCase,
    DeleteRankUseCase,
    CreateFunctionalTitleUseCase,
    GetFunctionalTitlesUseCase,
    GetFunctionalTitleByIdUseCase,
    UpdateFunctionalTitleUseCase,
    DeleteFunctionalTitleUseCase,
    CreateLecturerUseCase,
    GetLecturersUseCase,
    GetLecturerByIdUseCase,
    UpdateLecturerUseCase,
    DeleteLecturerUseCase,
  ],
  exports: [GetLecturerByIdUseCase],
})
export class LecturerModule {}
