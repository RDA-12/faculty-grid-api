import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { AppResult } from '../../common/app-result.js'
import type { Staff } from '../entities/staff.entity.js'
import { StaffRepository } from '../repositories/staff.repository.js'

/**
 * Use case to get a single staff by ID
 */
@Injectable()
export class GetStaffByIdUseCase implements PromiseUseCase<string, Staff> {
  constructor(private readonly staffRepository: StaffRepository) {
    this.logger = new Logger('GetStaffByIdUseCase')
  }

  private readonly logger: Logger

  execute(params: string): Promise<AppResult<Staff>> {
    this.logger.debug('delegating get staff by id to StaffRepository', {
      params,
    })
    return this.staffRepository.getById(params)
  }
}
