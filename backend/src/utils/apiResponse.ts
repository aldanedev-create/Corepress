import type { Response } from 'express';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

/** Every endpoint answers with the same envelope the admin app already expects. */
export function ok<T>(res: Response, data: T, message = 'Success', statusCode = 200): Response {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    timestamp: new Date().toISOString(),
    statusCode,
  });
}

export function created<T>(res: Response, data: T, message = 'Created'): Response {
  return ok(res, data, message, 201);
}

export function fail(
  res: Response,
  message: string,
  statusCode = 400,
  errors?: unknown
): Response {
  return res.status(statusCode).json({
    success: false,
    message,
    data: null,
    errors,
    timestamp: new Date().toISOString(),
    statusCode,
  });
}

export function paginated<T>(
  res: Response,
  rows: T[],
  total: number,
  page: number,
  limit: number,
  message = 'Success'
): Response {
  const totalPages = limit > 0 ? Math.ceil(total / limit) : 0;
  const pagination: PaginationMeta = {
    page,
    limit,
    total,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
  };
  return res.status(200).json({
    success: true,
    message,
    data: { data: rows, pagination },
    timestamp: new Date().toISOString(),
    statusCode: 200,
  });
}
