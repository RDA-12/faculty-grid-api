import { type ArgumentsHost, UnauthorizedException } from '@nestjs/common'
import type { HttpAdapterHost } from '@nestjs/core'
import { FailedResponse } from '../app-response.js'
import { UnauthorizedExceptionFilter } from './unauthorized.exception-filter.js'

describe('UnauthorizedExceptionFilter', () => {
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

  let filter: UnauthorizedExceptionFilter

  beforeEach(() => {
    filter = new UnauthorizedExceptionFilter(httpAdapterHost)
    vi.clearAllMocks()
  })

  it('should reply Indonesian message for missing_credentials', () => {
    filter.catch(
      new UnauthorizedException(null, { errorCode: 'missing_credentials' }),
      mockHost,
    )

    expect(mockReply).toHaveBeenCalledExactlyOnceWith(
      mockResponse,
      new FailedResponse(
        401,
        'Autentikasi diperlukan',
        'Header Authorization tidak ditemukan. Silakan masuk terlebih dahulu.',
      ),
      401,
    )
  })

  it('should reply Indonesian message for missing_api_key', () => {
    filter.catch(
      new UnauthorizedException(null, { errorCode: 'missing_api_key' }),
      mockHost,
    )

    expect(mockReply).toHaveBeenCalledExactlyOnceWith(
      mockResponse,
      new FailedResponse(
        401,
        'API key tidak ditemukan',
        'Silakan sertakan API key yang valid pada header x-api-key.',
      ),
      401,
    )
  })

  it('should reply Indonesian message for invalid_api_key', () => {
    filter.catch(
      new UnauthorizedException(null, { errorCode: 'invalid_api_key' }),
      mockHost,
    )

    expect(mockReply).toHaveBeenCalledExactlyOnceWith(
      mockResponse,
      new FailedResponse(
        401,
        'API key tidak valid',
        'API key pada header x-api-key tidak valid.',
      ),
      401,
    )
  })

  it('should reply Indonesian session expired message when message is token expired', () => {
    filter.catch(new UnauthorizedException('token expired'), mockHost)

    expect(mockReply).toHaveBeenCalledExactlyOnceWith(
      mockResponse,
      new FailedResponse(
        401,
        'Sesi telah berakhir',
        'Sesi Anda telah berakhir. Silakan masuk kembali.',
      ),
      401,
    )
  })

  it('should reply generic Indonesian unauthorized message for other unauthorized errors', () => {
    filter.catch(new UnauthorizedException('invalid signature'), mockHost)

    expect(mockReply).toHaveBeenCalledExactlyOnceWith(
      mockResponse,
      new FailedResponse(
        401,
        'Akses tidak sah',
        'Token autentikasi tidak valid atau telah kedaluwarsa. Silakan masuk kembali.',
      ),
      401,
    )
  })
})
