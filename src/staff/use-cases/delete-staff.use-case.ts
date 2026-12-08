import { Injectable, Logger } from '@nestjs/common'
import type { PromiseUseCase } from '../../common/base-use-case.js'
import type { AppResult } from '../../common/app-result.js'
import { StaffRepository } from '../repositories/staff.repository.js'

/**
 * Use case to delete a staff
 */
@Injectable()
export class DeleteStaffUseCase implements PromiseUseCase<string, null> {
  constructor(private readonly staffRepository: StaffRepository) {
    this.logger = new Logger('DeleteStaffUseCase')
  }

  private readonly logger: Logger

  execute(params: string): Promise<AppResult<null>> {
    this.logger.debug('delegating deleting staff to StaffRepository', {
      params,
    })
    return this.staffRepository.deleteById(params)
  }
}
