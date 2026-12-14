export class AppError extends Error {
  readonly statusCode: number;
  readonly details?: unknown;
  readonly isOperational = true;

  constructor(message: string, statusCode = 400, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
    Error.captureStackTrace?.(this, AppError);
  }
}

export const badRequest = (message = 'Bad request', details?: unknown) =>
  new AppError(message, 400, details);

export const unauthorized = (message = 'Authentication required') => new AppError(message, 401);

export const forbidden = (message = 'You do not have permission to do that') =>
  new AppError(message, 403);

export const notFound = (message = 'Resource not found') => new AppError(message, 404);

export const conflict = (message = 'Resource already exists') => new AppError(message, 409);
