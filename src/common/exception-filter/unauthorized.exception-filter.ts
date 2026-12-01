import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  UnauthorizedException,
} from '@nestjs/common'
import { HttpAdapterHost } from '@nestjs/core'
import { FailedResponse } from '../app-response.js'

@Catch(UnauthorizedException)
export class UnauthorizedExceptionFilter implements ExceptionFilter {
  constructor(private readonly httpAdapterHost: HttpAdapterHost) {}

  catch(exception: UnauthorizedException, host: ArgumentsHost): void {
    const { httpAdapter } = this.httpAdapterHost

    const ctx = host.switchToHttp()

    let title: string
    let detail: string
    if (exception.errorCode === 'missing_credentials') {
      title = 'Autentikasi diperlukan'
      detail =
        'Header Authorization tidak ditemukan. Silakan masuk terlebih dahulu.'
    } else if (exception.errorCode === 'missing_api_key') {
      title = 'API key tidak ditemukan'
      detail = 'Silakan sertakan API key yang valid pada header x-api-key.'
    } else if (exception.errorCode === 'invalid_api_key') {
      title = 'API key tidak valid'
      detail = 'API key pada header x-api-key tidak valid.'
    } else if (exception.message === 'token expired') {
      title = 'Sesi telah berakhir'
      detail = 'Sesi Anda telah berakhir. Silakan masuk kembali.'
    } else {
      title = 'Akses tidak sah'
      detail =
        'Token autentikasi tidak valid atau telah kedaluwarsa. Silakan masuk kembali.'
    }

    const responseBody = new FailedResponse(
      exception.getStatus(),
      title,
      detail,
    )

    httpAdapter.reply(ctx.getResponse(), responseBody, exception.getStatus())
  }
}
