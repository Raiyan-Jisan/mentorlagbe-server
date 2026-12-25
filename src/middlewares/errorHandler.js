export const notFoundHandler = (req, res) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
};

export const errorHandler = (err, req, res, next) => {
  console.error("[ServerError]", err?.message || err);

  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Invalid JSON request body" });
  }

  if (err?.message === "CORS origin denied") {
    return res.status(403).json({ message: "Origin not allowed by CORS policy" });
  }

  const status = Number(err?.statusCode || err?.status) || 500;
  const message = status >= 500 ? "Internal server error" : err.message;
  return res.status(status).json({ message });
};
