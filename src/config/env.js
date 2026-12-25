const stripTrailingSlash = (url = "") => url.trim().replace(/\/+$/, "");

export const env = {
  port: Number(process.env.PORT) || 8000,
  nodeEnv: process.env.NODE_ENV || "development",
  isVercel: Boolean(process.env.VERCEL),
  mongodbUri: process.env.MONGODB_URI || "",
  mongodbDatabase: (process.env.MONGODB_DATABASE || "mentorlagbeDB").trim(),
  clientUrl: stripTrailingSlash(process.env.CLIENT_URL || "http://localhost:3000"),
  jwtIssuer: stripTrailingSlash(
    process.env.JWT_ISSUER || process.env.CLIENT_URL || "http://localhost:3000",
  ),
  jwtAudience: stripTrailingSlash(
    process.env.JWT_AUDIENCE || process.env.CLIENT_URL || "http://localhost:3000",
  ),
  imgbbApiKey: process.env.IMGBB_API_KEY || "",
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || "",
  stripePriceTutor: process.env.STRIPE_PRICE_TUTOR || "",
  stripePriceStudent: process.env.STRIPE_PRICE_STUDENT || "",
};

export const getJwksUrl = () => new URL(`${env.clientUrl}/api/auth/jwks`);
