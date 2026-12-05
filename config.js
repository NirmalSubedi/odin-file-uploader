// Environment variables
try {
  process.loadEnvFile(".env.dev");
} catch {}

export const PORT = process.env.PORT || 3000;
export const NODE_ENV = process.env.NODE_ENV;
export const SESSION_SECRET = process.env.SESSION_SECRET;
export const connectionString = process.env.DATABASE_URL;
export const CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY;
export const CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET;
export const CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME;

// Form constraints
export const EMAIL_MAX_LENGTH = 254;
export const PASSWORD_MAX_LENGTH = 18;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MIN_LOWER_CASE = 1;
export const PASSWORD_MIN_UPPER_CASE = 1;
export const PASSWORD_MIN_NUMBERS = 1;
export const PASSWORD_MIN_SYMBOLS = 1;
export const FILE_SIZE_MAX_LIMIT = 1e7; // 10 MB (unit: bytes)

// Server values
export const SALT_LENGTH = 12;
export const SESSION_COOKIE_MAX_AGE = 1000 * 60 * 60 * 24 * 7; // 7 days (unit: ms)
export const SESSION_PRUNE_INTERVAL = 1000 * 60 * 10; // 10 minutes (unit: ms)

// Http status codes
export const BAD_REQUEST = 400;
export const UNAUTHORIZED = 401;
export const FORBIDDEN = 403;
export const NOT_FOUND = 404;
export const INTERNAL_SERVER_ERROR = 500;
