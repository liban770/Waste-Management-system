import type { Request } from 'express';

declare module 'express-serve-static-core' {
  interface Locals {
    /** Output of the `validate` middleware, keyed by request location. */
    validated?: {
      body?: unknown;
      query?: unknown;
      params?: unknown;
    };
  }
}

export type { Request };
