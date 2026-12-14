import type { NextFunction, Request, Response } from 'express';
import { ZodError, z, type ZodSchema } from 'zod';
import { badRequest } from '../utils/errors';

type Source = 'body' | 'query' | 'params';

/**
 * Replaces express-validator: one zod schema per route, and the parsed result
 * replaces the raw input so controllers only ever see validated, typed data.
 */
export function validate(schema: ZodSchema, source: Source = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse(req[source]);
      if (source === 'body') {
        req.body = parsed;
      } else {
        Object.defineProperty(req, source, { value: parsed, writable: true, configurable: true });
      }
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const details = error.issues.map((issue) => ({
          field: issue.path.join('.') || source,
          message: issue.message,
        }));
        next(badRequest('Validation failed', details));
        return;
      }
      next(error);
    }
  };
}

export const idParams = z.object({ id: z.string().uuid('Invalid id') });
export const slugParams = z.object({ slug: z.string().min(1).max(200) });
