import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(public status: number, message: string, public code = 'REQUEST_ERROR') {
    super(message);
  }
}

export function notFound(_request: Request, _response: Response, next: NextFunction): void {
  next(new HttpError(404, '请求的资源不存在。', 'NOT_FOUND'));
}

export function errorHandler(error: unknown, _request: Request, response: Response, _next: NextFunction): void {
  if (error instanceof ZodError) {
    response.status(400).json({ code: 'VALIDATION_ERROR', message: '提交内容不符合要求。', issues: error.issues });
    return;
  }
  if (error instanceof HttpError) {
    response.status(error.status).json({ code: error.code, message: error.message });
    return;
  }
  const requestId = response.getHeader('x-request-id');
  console.error(JSON.stringify({ level: 'error', requestId, code: 'INTERNAL_ERROR', message: error instanceof Error ? error.message : 'unknown error' }));
  response.status(500).json({ code: 'INTERNAL_ERROR', message: '服务暂时不可用，请稍后重试。' });
}
