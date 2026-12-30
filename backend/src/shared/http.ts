import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { isDatabaseUnavailable, isLockContention } from './db.ts';
import { AppError, notFound } from './errors.ts';

function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof ZodError) {
    const details = error.issues.map(({ path, message }) => ({ field: path.join('.'), message }));
    return new AppError(400, 'VALIDATION_ERROR', 'The request is not valid', details);
  }
  if (isDatabaseUnavailable(error)) {
    return new AppError(
      503,
      'DATABASE_UNAVAILABLE',
      'The database is unavailable, try again shortly',
    );
  }
  if (isLockContention(error)) {
    return new AppError(503, 'BUSY', 'This record is busy, try again shortly');
  }
  // Errors raised by Express itself, such as malformed JSON or an oversized body.
  if (error instanceof Error && 'status' in error && Number(error.status) < 500) {
    return new AppError(Number(error.status), 'BAD_REQUEST', 'The request could not be read');
  }
  return new AppError(500, 'INTERNAL_ERROR', 'Something went wrong');
}

export const unknownRoute: RequestHandler = (req) => {
  throw notFound('ROUTE_NOT_FOUND', `No route for ${req.method} ${req.path}`);
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  const { status, code, message, details } = toAppError(error);
  if (status >= 500) console.error(error);
  res.status(status).json({ error: { code, message, details } });
};
