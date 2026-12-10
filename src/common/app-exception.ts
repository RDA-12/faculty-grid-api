import { ValidationError } from '@nestjs/common'

type AppExceptionConstructor = {
  status: number
  title: string
  detail: string
}

export abstract class AppException extends Error {
  constructor({ status, title, detail }: AppExceptionConstructor) {
    super(detail)
    this.status = status
    this.title = title
    this.detail = detail
  }

  /** HTTP status code for this exception */
  readonly status: number
  /** short human-readable summary of this exception */
  readonly title: string
  /** human-readable explanation of this exception */
  readonly detail: string

  /** creates new UnexpectedException for testing purposes */
  static test() {
    return new UnexpectedException('unexpected')
  }
}

export class InvalidCredentialException extends AppException {
  constructor() {
    super({
      status: 401,
      title: 'Kredensial tidak valid',
      detail: 'Email atau kata sandi salah. Silakan periksa kembali.',
    })
  }
}

/**
 * Represent single property error
 */
export class InvalidRequestError {
  constructor({ property, value, constraints }: Required<InvalidRequestError>) {
    this.property = property
    this.value = value
    this.constraints = constraints
  }

  /** property name that has error */
  readonly property: string

  /** current invalid value */
  readonly value: any

  /** list of constraints violated by current value */
  readonly constraints: string[]
}

/**
 * Exception for invalid request body from client
 *
 * Typically returned by ValidationPipe
 */
export class InvalidRequestException extends AppException {
  constructor(errors: InvalidRequestError[]) {
    super({
      status: 422,
      title: 'Permintaan tidak valid',
      detail:
        'Terdapat data yang tidak valid pada permintaan. Periksa daftar kesalahan untuk detailnya.',
    })
    this.errors = errors
  }

  readonly errors: InvalidRequestError[]

  static fromValidationPipe(errors: ValidationError[]) {
    function populateError(
      error: ValidationError,
      parentPath = '',
    ): InvalidRequestError[] {
      // Build dot-notated property path: e.g. "address.street" or "items.0.name"
      const currentPath = parentPath
        ? `${parentPath}.${error.property}`
        : error.property
      const result: InvalidRequestError[] = []

      // Only add an error if this field has actual constraint violations
      if (error.constraints && Object.keys(error.constraints).length > 0) {
        result.push(
          new InvalidRequestError({
            property: currentPath,
            value: error.value,
            constraints: Object.values(error.constraints),
          }),
        )
      }

      // Recursively collect errors from children
      if (error.children?.length) {
        for (const child of error.children) {
          result.push(...populateError(child, currentPath))
        }
      }

      return result
    }

    const effectiveErrors = errors.flatMap((err) => populateError(err))
    return new InvalidRequestException(effectiveErrors)
  }
}

/**
 * Exception for creating/updating data to existing value that
 * need to be unique
 */
export class AlreadyExistsException extends AppException {
  constructor(message: string) {
    super({
      status: 409,
      title: 'Data sudah ada',
      detail: message,
    })
  }
}

/**
 * Exception for state or range conflicts (e.g. overlapping dates or duplicate active state)
 */
export class ConflictException extends AppException {
  constructor(message: string) {
    super({
      status: 409,
      title: 'Konflik data',
      detail: message,
    })
  }
}

/** Exception for unexpected error occurred */
export class UnexpectedException extends AppException {
  constructor(detail: string) {
    super({
      status: 500,
      title: 'Kesalahan server',
      detail: detail,
    })
  }
}

/** Exception for requested data is not found in database */
export class NotFoundException extends AppException {
  constructor(detail: string) {
    super({
      status: 404,
      title: 'Data tidak ditemukan',
      detail: detail,
    })
  }
}

/** Exception when authenticated user does not have permission for target resource */
export class ForbiddenException extends AppException {
  constructor(
    detail = 'Anda tidak memiliki izin untuk mengakses sumber daya ini.',
  ) {
    super({
      status: 403,
      title: 'Akses ditolak',
      detail: detail,
    })
  }
}

/**
 * Exception when client trying to refresh their token with
 * invalid refresh token
 */
export class InvalidRefreshTokenException extends AppException {
  constructor(detail: string) {
    super({
      status: 401,
      title: 'Refresh token tidak valid',
      detail: detail,
    })
  }
}
