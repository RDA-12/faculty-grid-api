import {
  CallHandler,
  ExecutionContext,
  NestInterceptor,
  StreamableFile,
} from '@nestjs/common'
import { AppResult } from '../app-result.js'
import {
  InvalidRequestException,
  UnexpectedException,
} from '../app-exception.js'
import {
  FailedResponse,
  InvalidRequestReponse,
  PaginatedSucessResponse,
  SuccessResponse,
} from '../app-response.js'
import { map, Observable } from 'rxjs'
import { PaginatedResult } from '../pagination.js'

/**
 * Transform each response (which mainly AppResult) into formatted response
 */
export class ResponseTransformerIntereceptor implements NestInterceptor {
  intercept(
    context: ExecutionContext,
    next: CallHandler<any>,
  ): Observable<any> | Promise<Observable<any>> {
    if (context.getType() !== 'http') {
      return next.handle()
    }
    const response = context.switchToHttp().getResponse()

    return next.handle().pipe(
      map((result) => {
        // Do not wrap binary file downloads
        if (result instanceof StreamableFile) {
          return result
        }

        if (result instanceof AppResult) {
          if (result.exception) {
            const exception = result.exception
            response.status(exception.status)
            if (exception instanceof InvalidRequestException) {
              return new InvalidRequestReponse(exception.errors)
            }
            if (exception instanceof UnexpectedException) {
              return new FailedResponse(
                exception.status,
                exception.title,
                'Terjadi kesalahan pada server. Silakan coba lagi nanti.',
              )
            }
            return new FailedResponse(
              exception.status,
              exception.title,
              exception.detail,
            )
          }
          if (response.statusCode === 204) {
            return undefined
          }
          if (result.data) {
            if (result.data instanceof PaginatedResult) {
              return new PaginatedSucessResponse(
                response.statusCode,
                result.data.data,
                result.data.pagination,
              )
            }
            return new SuccessResponse(response.statusCode, result.data)
          }
        }

        // Do not send a JSON body if status is 204 No Content
        if (response.statusCode === 204) {
          return undefined
        }

        return result
      }),
    )
  }
}
