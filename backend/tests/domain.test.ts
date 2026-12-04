import { describe, expect, it } from "vitest";
import { evaluateAdminModeration } from "../src/modules/admin/admin.domain";
import {
  deriveInitialRegistrationState,
  generateResetToken,
  shouldExposeDevResetToken,
  verifyResetTokenConstantTime,
} from "../src/modules/auth/auth.domain";
import {
  assertPaymentMethodAllowed,
  calculateQuote,
  coarsenCoordinate,
  haversineKm,
  maskDriverDisplayName,
  previousRideStateForProgress,
  summarizeEarningsSeries,
  verifyPickupOtpConstantTime,
} from "../src/modules/rides/rides.domain";
import { serializeRideForRole } from "../src/modules/rides/rides.serializer";
import { maskNidNumber } from "../src/modules/users/users.serializer";
import {
  assertCanReadReviews,
  assertProfileUpdateAllowedForRole,
  evaluateKycUpdate,
} from "../src/modules/users/users.domain";

describe("Pure Domain Unit Tests (Zero DB / Zero HTTP)", () => {
  describe("auth.domain", () => {
    it("derives active rider and pending driver registration states", () => {
      expect(deriveInitialRegistrationState({ role: "rider" })).toEqual({
        status: "active",
        kycStatus: "not_submitted",
        vehicleType: "car",
      });

      expect(
        deriveInitialRegistrationState({
          role: "driver",
          vehicleType: "bike",
          licenseNumber: "DL-12345",
        }),
      ).toEqual({
        status: "pending",
        kycStatus: "submitted",
        vehicleType: "bike",
      });
    });

    it("generates 16-char hex reset token, verifies constant-time, and blocks dev leak in production", () => {
      const { rawToken, tokenHash, expiresAt } = generateResetToken(1_000_000);
      expect(rawToken).toMatch(/^[0-9A-F]{16}$/);
      expect(expiresAt.getTime()).toBe(1_000_000 + 15 * 60 * 1000);
      expect(verifyResetTokenConstantTime(rawToken.toLowerCase(), tokenHash)).toBe(
        true,
      );
      expect(verifyResetTokenConstantTime("0000000000000000", tokenHash)).toBe(
        false,
      );

      expect(
        shouldExposeDevResetToken({
          NODE_ENV: "production",
          ALLOW_DEV_RESET_TOKEN: "true",
        }),
      ).toBe(false);
      expect(
        shouldExposeDevResetToken({
          NODE_ENV: "development",
          ALLOW_DEV_RESET_TOKEN: "true",
        }),
      ).toBe(true);
    });
  });

  describe("users.domain", () => {
    it("enforces KYC update and role-specific profile rules", () => {
      expect(() => evaluateKycUpdate("blocked")).toThrow(/blocked/);
      expect(evaluateKycUpdate("active")).toEqual({ needsReapproval: true });
      expect(evaluateKycUpdate("pending")).toEqual({ needsReapproval: false });

      expect(() =>
        assertProfileUpdateAllowedForRole("rider", { vehicle: "Car" }),
      ).toThrow(/Only drivers/);
      expect(() =>
        assertProfileUpdateAllowedForRole("driver", { vehicle: "Toyota Axio" }),
      ).not.toThrow();

      expect(() =>
        assertCanReadReviews({
          viewerId: "u1",
          viewerRole: "driver",
          targetId: "u2",
          targetRole: "rider",
        }),
      ).toThrow(/private/);
    });
  });

  describe("rides.domain & rides.serializer", () => {
    it("calculates distance, tiered quotes, promo caps, and state machine steps", () => {
      const km = haversineKm([90.3744, 23.7568], [90.4168, 23.7807]);
      expect(km).toBeGreaterThan(4.5);
      expect(km).toBeLessThan(6);

      const quote = calculateQuote({
        vehicleType: "premier",
        promoCode: "rido50",
      });
      expect(quote.baseFare).toBe(240);
      expect(quote.discount).toBe(50);
      expect(quote.fare).toBe(190);

      expect(() =>
        calculateQuote({ vehicleType: "bike", promoCode: "RIDO50" }),
      ).toThrow(/minimum fare/);

      expect(verifyPickupOtpConstantTime("4821", "4821")).toBe(true);
      expect(verifyPickupOtpConstantTime("4821", "4820")).toBe(false);
      expect(previousRideStateForProgress("completed")).toBe("in_transit");

      expect(() =>
        assertPaymentMethodAllowed("card", { NODE_ENV: "production" }),
      ).toThrow(/verified gateway/);
      expect(() =>
        assertPaymentMethodAllowed("cash", { NODE_ENV: "production" }),
      ).not.toThrow();

      expect(maskDriverDisplayName("Kamrul Hasan")).toBe("Kamrul H.");
      expect(coarsenCoordinate(90.374489)).toBe(90.374);
      expect(maskNidNumber("1992261098412")).toBe("*********8412");
    });

    it("strips pickupOtp for drivers and strips participant phones on completed/cancelled rides", () => {
      const completedRide = {
        _id: "r1",
        status: "completed",
        pickupOtp: "1234",
        rider: { name: "Rider", phone: "+8801711111111" },
        driver: { name: "Driver", phone: "+8801822222222" },
      };

      const forDriver = serializeRideForRole(completedRide, "driver") as Record<
        string,
        unknown
      >;
      expect(forDriver.pickupOtp).toBeUndefined();
      expect((forDriver.rider as Record<string, unknown>).phone).toBeUndefined();

      const forAdmin = serializeRideForRole(completedRide, "admin") as Record<
        string,
        unknown
      >;
      expect((forAdmin.rider as Record<string, unknown>).phone).toBe(
        "+8801711111111",
      );
    });

    it("summarizes driver earnings in Asia/Dhaka date windows", () => {
      const fixedNow = Date.parse("2026-12-04T12:00:00+06:00");
      const summary = summarizeEarningsSeries(
        [
          { date: "2026-12-04", amount: 300 },
          { date: "2026-12-01", amount: 500 },
          { date: "2026-10-01", amount: 200 },
        ],
        fixedNow,
      );
      expect(summary.daily).toBe(300);
      expect(summary.weekly).toBe(800);
      expect(summary.total).toBe(1000);
    });
  });

  describe("admin.domain", () => {
    it("enforces admin immutability, KYC verification prerequisites, and session revocation flags", () => {
      expect(() =>
        evaluateAdminModeration({
          targetRole: "admin",
          currentKycStatus: "not_submitted",
          input: { status: "blocked" },
        }),
      ).toThrow(/unavailable/);

      expect(() =>
        evaluateAdminModeration({
          targetRole: "driver",
          currentKycStatus: "rejected",
          input: { status: "active" },
        }),
      ).toThrow(/Verify driver KYC/);

      const blockDecision = evaluateAdminModeration({
        targetRole: "rider",
        currentKycStatus: "not_submitted",
        input: { status: "blocked" },
      });
      expect(blockDecision.shouldRevokeSessions).toBe(true);
      expect(blockDecision.auditAction).toBe("user.status_updated");
    });
  });
});
