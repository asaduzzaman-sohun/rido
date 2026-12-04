import { z } from "zod";

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    MONGODB_URI: z.string().trim().optional(),
    JWT_SECRET: z
      .string()
      .min(32, "JWT_SECRET must contain at least 32 characters"),
    FRONTEND_ORIGIN: z.string().default("http://localhost:3000"),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
    TRUST_PROXY: z.string().optional(),
    RATE_LIMIT_WINDOW_MS: z.coerce
      .number()
      .int()
      .positive()
      .default(15 * 60 * 1000),
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(200),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
    ALLOW_DEV_RESET_TOKEN: z.string().optional(),
    ALLOW_SANDBOX_PAYMENTS: z.string().optional(),
    DRIVER_LOCATION_MAX_AGE_MINUTES: z.coerce
      .number()
      .int()
      .positive()
      .default(15),
  })
  .superRefine((val, ctx) => {
    if (val.NODE_ENV !== "test" && !val.MONGODB_URI) {
      ctx.addIssue({
        code: "custom",
        path: ["MONGODB_URI"],
        message: "MONGODB_URI is required",
      });
    }
    if (
      val.NODE_ENV === "production" &&
      val.ALLOW_DEV_RESET_TOKEN === "true"
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["ALLOW_DEV_RESET_TOKEN"],
        message: "ALLOW_DEV_RESET_TOKEN cannot be enabled in production",
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `${i.path.join(".") || "env"}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return parsed.data;
}

export function parseOrigins(raw: string): string[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}
