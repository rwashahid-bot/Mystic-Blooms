export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Validates input with a zod schema and returns the cleaned value (unknown keys are dropped). */
export const parse = (schema, data) => {
  const r = schema.safeParse(data ?? {});
  if (r.success) return r.data;
  const { path, message } = r.error.issues[0];
  throw new HttpError(400, path.length ? `${path.join('.')}: ${message}` : message);
};
