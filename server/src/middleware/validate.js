/**
 * Validate request parts with zod schemas.
 *
 *   router.post('/', requireAuth, validate({ body: createJobSchema }), handler)
 *
 * Parsed (coerced, defaulted, stripped) values replace req.body / req.params,
 * and are also available on req.valid.body / req.valid.query / req.valid.params.
 * Use req.valid.query for query strings (coercion like z.coerce.number() applies there).
 * Failures become a 400 VALIDATION_ERROR via the error handler.
 */
export function validate({ body, query, params } = {}) {
  return (req, _res, next) => {
    try {
      req.valid = req.valid || {};
      if (params) req.params = req.valid.params = params.parse(req.params);
      if (query) req.valid.query = query.parse(req.query);
      if (body) req.body = req.valid.body = body.parse(req.body ?? {});
      next();
    } catch (err) {
      next(err);
    }
  };
}
