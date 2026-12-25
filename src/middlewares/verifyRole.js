const createRoleMiddleware = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: "Authentication required" });
  }

  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({
      message: `Access denied. Requires role: ${allowedRoles.join(" or ")}`,
    });
  }

  return next();
};

export const verifyStudent = createRoleMiddleware("student");
export const verifyTutor = createRoleMiddleware("tutor");
export const verifyAdmin = createRoleMiddleware("admin");
export const verifyRoles = createRoleMiddleware;
