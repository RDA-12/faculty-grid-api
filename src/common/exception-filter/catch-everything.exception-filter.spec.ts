import {
  type ArgumentsHost,
  BadRequestException,
  ForbiddenException,
  HttpException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common'
import type { HttpAdapterHost } from '@nestjs/core'
import { FailedResponse } from '../app-response.js'
import { CatchEverythingExceptionFilter } from './catch-everything.exception-filter.js'

describe('CatchEverythingExceptionFilter', () => {
  const mockReply = vi.fn()
  const mockResponse = {}
  const mockHost = {
    switchToHttp: () => ({
      getResponse: () => mockResponse,
    }),
  } as unknown as ArgumentsHost
  const httpAdapterHost = {
    httpAdapter: {
      reply: mockReply,
    },
  } as unknown as HttpAdapterHost

  let filter: CatchEverythingExceptionFilter

  beforeEach(() => {
    filter = new CatchEverythingExceptionFilter(httpAdapterHost)
    vi.clearAllMocks()
  })

  it('should reply 404 with FailedResponse for NotFoundException', () => {
    filter.catch(new NotFoundException('Cannot GET /unknown'), mockHost)

    expect(mockReply).toHaveBeenCalledExactlyOnceWith(
      mockResponse,
      new FailedResponse(
        404,
        'Tidak ditemukan',
        'Endpoint atau sumber daya yang diminta tidak ditemukan.',
      ),
      404,
    )
  })

  it('should reply 403 with FailedResponse for ForbiddenException', () => {
    filter.catch(new ForbiddenException('Forbidden resource'), mockHost)

    expect(mockReply).toHaveBeenCalledExactlyOnceWith(
      mockResponse,
      new FailedResponse(
        403,
        'Akses ditolak',
        'Anda tidak memiliki izin untuk mengakses sumber daya ini.',
      ),
      403,
    )
  })

  it('should reply 400 with FailedResponse for BadRequestException', () => {
    filter.catch(
      new BadRequestException(['field is invalid', 'other is invalid']),
      mockHost,
    )

    expect(mockReply).toHaveBeenCalledExactlyOnceWith(
      mockResponse,
      new FailedResponse(
        400,
        'Permintaan tidak valid',
        'Format permintaan tidak valid. Silakan periksa kembali data yang dikirim.',
      ),
      400,
    )
  })

  it('should reply 405 with FailedResponse for 405 HttpException', () => {
    filter.catch(new HttpException('Custom client error', 405), mockHost)

    expect(mockReply).toHaveBeenCalledExactlyOnceWith(
      mockResponse,
      new FailedResponse(
        405,
        'Metode tidak diizinkan',
        'Metode HTTP yang digunakan tidak diizinkan untuk endpoint ini.',
      ),
      405,
    )
  })

  it('should reply 429 and generic 4xx with Indonesian FailedResponse', () => {
    filter.catch(new HttpException('Too many requests', 429), mockHost)

    expect(mockReply).toHaveBeenCalledWith(
      mockResponse,
      new FailedResponse(
        429,
        'Terlalu banyak permintaan',
        'Terlalu banyak permintaan dalam waktu singkat. Silakan coba lagi beberapa saat.',
      ),
      429,
    )

    vi.clearAllMocks()
    filter.catch(new HttpException('Teapot', 418), mockHost)

    expect(mockReply).toHaveBeenCalledExactlyOnceWith(
      mockResponse,
      new FailedResponse(
        418,
        'Permintaan gagal',
        'Permintaan tidak dapat diproses. Silakan periksa kembali data yang dikirim.',
      ),
      418,
    )
  })

  it('should reply generic 500 for InternalServerErrorException', () => {
    filter.catch(
      new InternalServerErrorException('secret db details'),
      mockHost,
    )

    expect(mockReply).toHaveBeenCalledExactlyOnceWith(
      mockResponse,
      new FailedResponse(
        500,
        'Kesalahan server',
        'Terjadi kesalahan pada server. Silakan coba lagi nanti.',
      ),
      500,
    )
  })

  it('should reply generic 500 for non-HttpException Error and unknown values', () => {
    filter.catch(new Error('unexpected'), mockHost)

    expect(mockReply).toHaveBeenCalledWith(
      mockResponse,
      new FailedResponse(
        500,
        'Kesalahan server',
        'Terjadi kesalahan pada server. Silakan coba lagi nanti.',
      ),
      500,
    )

    vi.clearAllMocks()
    filter.catch('boom', mockHost)

    expect(mockReply).toHaveBeenCalledExactlyOnceWith(
      mockResponse,
      new FailedResponse(
        500,
        'Kesalahan server',
        'Terjadi kesalahan pada server. Silakan coba lagi nanti.',
      ),
      500,
    )
  })
})
