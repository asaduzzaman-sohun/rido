import { describe, expect, it } from "vitest";
import { loadEnv, parseOrigins } from "../src/core/config/env";

describe("env validation", () => {
  const validSecret = "a".repeat(32);

  it("loads valid development env with defaults", () => {
    const env = loadEnv({
      NODE_ENV: "development",
      MONGODB_URI: "mongodb://127.0.0.1:27017/rido",
      JWT_SECRET: validSecret,
    });
    expect(env.PORT).toBe(5000);
    expect(env.LOG_LEVEL).toBe("info");
    expect(env.RATE_LIMIT_MAX).toBe(200);
    expect(env.AUTH_RATE_LIMIT_MAX).toBe(20);
  });

  it("allows missing MONGODB_URI in test mode", () => {
    const env = loadEnv({
      NODE_ENV: "test",
      JWT_SECRET: validSecret,
    });
    expect(env.NODE_ENV).toBe("test");
  });

  it("fails fast when JWT_SECRET is shorter than 32 characters", () => {
    expect(() =>
      loadEnv({
        NODE_ENV: "development",
        MONGODB_URI: "mongodb://127.0.0.1:27017/rido",
        JWT_SECRET: "too-short",
      }),
    ).toThrow(/JWT_SECRET/);
  });

  it("fails fast when MONGODB_URI is missing outside test mode", () => {
    expect(() =>
      loadEnv({
        NODE_ENV: "production",
        JWT_SECRET: validSecret,
      }),
    ).toThrow(/MONGODB_URI/);
  });

  it("parses comma-separated origins cleanly", () => {
    expect(parseOrigins("http://localhost:3000, https://rido.app , ")).toEqual([
      "http://localhost:3000",
      "https://rido.app",
    ]);
  });
});
