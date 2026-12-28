import type { NextFunction, Request, RequestHandler, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { ZodError, type ZodTypeAny } from 'zod';
import type { TokenVerifier } from '../config/firebase';
import { AppError, unauthorized } from '../utils/errors';

/** Wraps async handlers so rejected promises reach the central error handler (Express 4). */
export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res, next).catch(next);
  };

/**
 * Authentication middleware.
 * Verifies the Firebase ID token from "Authorization: Bearer <token>" and attaches the identity
 * to req.user. The uid ALWAYS comes from the verified token, never from the request body/URL.
 */
export const requireAuth = (verifier: TokenVerifier): RequestHandler =>
  asyncHandler(async (req, _res, next) => {
    const header = req.headers.authorization;
    const match = header?.match(/^Bearer\s+(\S+)$/i);
    if (!match) throw unauthorized('Missing or malformed Authorization header');
    try {
      req.user = await verifier.verify(match[1]);
    } catch {
      // Never echo verifier errors: they can contain token details.
      throw unauthorized('Invalid or expired token');
    }
    if (!req.user?.uid) throw unauthorized('Invalid token');
    next();
  });

type Source = 'body' | 'query' | 'params';

/** Validates a request part with Zod and stores the parsed (coerced, sanitised) result in req.valid. */
export const validate =
  (schemas: Partial<Record<Source, ZodTypeAny>>): RequestHandler =>
  (req, _res, next) => {
    try {
      req.valid = req.valid ?? {};
      for (const source of ['params', 'query', 'body'] as Source[]) {
        const schema = schemas[source];
        if (schema) req.valid[source] = schema.parse(req[source] ?? {});
      }
      next();
    } catch (err) {
      next(err);
    }
  };

export const getValid = <T>(req: Request, source: Source): T => (req.valid?.[source] ?? {}) as T;

export const uidOf = (req: Request): string => {
  if (!req.user) throw unauthorized();
  return req.user.uid;
};

/* ------------------------------------------------------------------ errors */

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } });
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const errorHandler = (isProd: boolean) => (err: unknown, req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request data',
        details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
    });
  }
  if (err instanceof AppError) {
    return res
      .status(err.status)
      .json({ error: { code: err.code, message: err.message, details: err.details } });
  }
  const e = err as { type?: string; status?: number };
  if (e?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Request body is not valid JSON' } });
  }
  if (e?.type === 'entity.too.large') {
    return res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large' } });
  }
  // Unknown error: log method + path only (never bodies, tokens or financial data).
  if (!isProd || process.env.NODE_ENV !== 'test') {
    console.error(`[error] ${req.method} ${req.path}`, err instanceof Error ? err.message : 'unknown');
  }
  return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } });
};

/* ------------------------------------------------------------------ rate limits */

const limiter = (windowMs: number, limit: number, message: string) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message } },
  });

export const generalLimiter = limiter(15 * 60_000, 600, 'Too many requests, please slow down');
/** /auth/me is called at every login: protects against token-stuffing and brute enumeration. */
export const authLimiter = limiter(15 * 60_000, 60, 'Too many authentication requests');
/** Exports, bulk processing and account deletion are expensive or destructive. */
export const sensitiveLimiter = limiter(60 * 60_000, 60, 'Too many requests for this action, try again later');
export const destructiveLimiter = limiter(60 * 60_000, 5, 'Too many attempts, try again later');
