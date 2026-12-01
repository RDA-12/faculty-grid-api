import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common'
import { HttpAdapterHost } from '@nestjs/core'
import { FailedResponse } from '../app-response.js'

@Catch()
export class CatchEverythingExceptionFilter implements ExceptionFilter {
  constructor(private readonly httpAdapterHost: HttpAdapterHost) {}

  private readonly logger = new Logger('CatchEverythingExceptionFilter')

  catch(exception: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.httpAdapterHost

    const ctx = host.switchToHttp()

    if (exception instanceof HttpException && exception.getStatus() < 500) {
      const status = exception.getStatus()
      const { title, detail } = this.mapClientHttpError(status)

      const responseBody = new FailedResponse(status, title, detail)
      httpAdapter.reply(ctx.getResponse(), responseBody, status)
      return
    }

    this.logger.error('unhandled exception', { exception })

    const responseBody = new FailedResponse(
      500,
      'Kesalahan server',
      'Terjadi kesalahan pada server. Silakan coba lagi nanti.',
    )

    httpAdapter.reply(ctx.getResponse(), responseBody, 500)
  }

  private mapClientHttpError(status: number): {
    title: string
    detail: string
  } {
    switch (status) {
      case 400:
        return {
          title: 'Permintaan tidak valid',
          detail:
            'Format permintaan tidak valid. Silakan periksa kembali data yang dikirim.',
        }
      case 403:
        return {
          title: 'Akses ditolak',
          detail: 'Anda tidak memiliki izin untuk mengakses sumber daya ini.',
        }
      case 404:
        return {
          title: 'Tidak ditemukan',
          detail: 'Endpoint atau sumber daya yang diminta tidak ditemukan.',
        }
      case 405:
        return {
          title: 'Metode tidak diizinkan',
          detail:
            'Metode HTTP yang digunakan tidak diizinkan untuk endpoint ini.',
        }
      case 429:
        return {
          title: 'Terlalu banyak permintaan',
          detail:
            'Terlalu banyak permintaan dalam waktu singkat. Silakan coba lagi beberapa saat.',
        }
      default:
        return {
          title: 'Permintaan gagal',
          detail:
            'Permintaan tidak dapat diproses. Silakan periksa kembali data yang dikirim.',
        }
    }
  }
}
