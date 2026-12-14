import type { Request } from 'express';
import type { UserRow } from '../db/schema';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: Pick<UserRow, 'id' | 'name' | 'email' | 'role' | 'avatar' | 'isActive'>;
      requestId?: string;
    }
  }
}

export type AuthenticatedRequest = Request & {
  user: Pick<UserRow, 'id' | 'name' | 'email' | 'role' | 'avatar' | 'isActive'>;
};

export {};
