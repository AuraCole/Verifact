'use strict';

const { error } = require('../utils/apiResponse');

/**
 * Zod schema validation middleware factory.
 *
 * Usage:
 *   router.post('/login', validate({ body: loginSchema }), authController.login);
 *
 * @param {{ body?: ZodSchema, params?: ZodSchema, query?: ZodSchema }} schemas
 */
function validate(schemas) {
  return (req, res, next) => {
    const parts = ['body', 'params', 'query'];
    const allErrors = [];

    for (const part of parts) {
      if (!schemas[part]) continue;

      const result = schemas[part].safeParse(req[part]);

      if (!result.success) {
        const issues = result.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        }));
        allErrors.push(...issues);
      } else {
        // Replace with parsed/coerced values
        req[part] = result.data;
      }
    }

    if (allErrors.length > 0) {
      return error(res, 422, 'Validation failed.', allErrors);
    }

    next();
  };
}

module.exports = validate;
