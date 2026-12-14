import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors';
import { fail } from '../utils/apiResponse';
import { env } from '../config/env';

interface PgError {
  code?: string;
  constraint?: string;
  detail?: string;
}

export function notFoundHandler(req: Request, res: Response): void {
  fail(res, `Route not found: ${req.method} ${req.originalUrl}`, 404);
}

export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (error instanceof AppError) {
    fail(res, error.message, error.statusCode, error.details);
    return;
  }

  if (error instanceof ZodError) {
    fail(
      res,
      'Validation failed',
      400,
      error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }))
    );
    return;
  }

  const pgError = error as PgError;
  if (pgError?.code === '23505' || pgError?.code === '23503') {
    const message =
      pgError.code === '23503'
        ? 'Referenced record does not exist or is still in use'
        : 'A record with that unique value already exists';
    fail(res, message, 409, pgError.detail);
    return;
  }

  const message = error instanceof Error ? error.message : 'Unexpected error';
  // Never leak stack traces or driver internals to clients in production.
  console.error(`[error] ${req.method} ${req.originalUrl}:`, error);
  fail(res, env.isProduction ? 'Internal server error' : message, 500);
}

/** Lightweight request log that does not need a logging stack. */
export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const started = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - started;
    if (env.isTest) return;
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`);
  });
  next();
}
