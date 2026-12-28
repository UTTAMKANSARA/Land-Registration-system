import { AppError } from "./error.middleware.js";

export const validate = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.body);

  if (!result.success) {
    const details = result.error.issues.map((issue) => {
      const path = issue.path.join(".");
      return path ? `${path}: ${issue.message}` : issue.message;
    });

    return next(
      new AppError("Validation failed", 400, "VALIDATION_ERROR", details),
    );
  }

  req.body = result.data;
  return next();
};
