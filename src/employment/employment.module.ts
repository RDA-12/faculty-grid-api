import { Module } from '@nestjs/common'
import { RankController } from './controllers/rank.controller.js'
import { FunctionalTitleController } from './controllers/functional-title.controller.js'
import { RankRepository } from './repositories/rank.repository.js'
import { FunctionalTitleRepository } from './repositories/functional-title.repository.js'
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

/**
 * Handle shared employment master data (ranks and functional titles)
 */
@Module({
  controllers: [RankController, FunctionalTitleController],
  providers: [
    RankRepository,
    FunctionalTitleRepository,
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
  ],
  exports: [GetRankByIdUseCase, GetFunctionalTitleByIdUseCase],
})
export class EmploymentModule {}
