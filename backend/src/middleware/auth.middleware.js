import { verifyToken } from "../utils/jwt.js";
import { AppError } from "./error.middleware.js";

export const authenticate = (req, _res, next) => {
  try {
    const authHeader = req.headers.authorization;
    let token = null;

    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.slice(7).trim();
    } else if (req.cookies?.token) {
      token = req.cookies.token;
    }

    if (!token) {
      return next(new AppError("Authentication required", 401, "UNAUTHORIZED"));
    }

    const decoded = verifyToken(token);
    req.user = {
      userId: decoded.userId,
      role: decoded.role,
    };

    return next();
  } catch (error) {
    return next(
      new AppError(
        error.name === "TokenExpiredError"
          ? "Session expired. Please sign in again."
          : "Invalid authentication token",
        401,
        "UNAUTHORIZED",
      ),
    );
  }
};

export const authorize = (...allowedRoles) => {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError("Authentication required", 401, "UNAUTHORIZED"));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError("Insufficient permissions for this resource", 403, "FORBIDDEN"),
      );
    }

    return next();
  };
};
