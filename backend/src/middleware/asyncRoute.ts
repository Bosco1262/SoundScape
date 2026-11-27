import type { RequestHandler } from 'express';

export const asyncRoute = (handler: (...args: any[]) => Promise<any>): RequestHandler =>
  (request, response, next) => {
    handler(request, response, next).catch(next);
  };
