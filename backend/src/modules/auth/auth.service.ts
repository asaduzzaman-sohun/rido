import bcrypt from "bcryptjs";
import { HttpError } from "../../core/errors/httpError";
import { sendPasswordResetEmail } from "../../core/mailer/mailer";
import type { RealtimeNotifier } from "../../core/realtime/socket";
import { User, type Account } from "../../db/models";
import { createSessionPayload } from "../users/users.serializer";
import {
  deriveInitialRegistrationState,
  generateResetToken,
  MAX_RESET_TOKEN_ATTEMPTS,
  RESET_TOKEN_TTL_MINUTES,
  shouldExposeDevResetToken,
  verifyResetTokenConstantTime,
} from "./auth.domain";
import type {
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from "./auth.schema";

const DUMMY_BCRYPT_HASH = bcrypt.hashSync(
  "rido-timing-equalization-placeholder",
  12,
);

export class AuthService {
  constructor(private readonly realtime: RealtimeNotifier) {}

  async register(input: RegisterInput) {
    const { password, ...details } = input;
    const initial = deriveInitialRegistrationState(input);
    const user = await User.create({
      ...details,
      vehicleType: initial.vehicleType,
      passwordHash: await bcrypt.hash(password, 12),
      status: initial.status,
      kycStatus: initial.kycStatus,
    });
    return createSessionPayload(user);
  }

  async login(input: LoginInput) {
    const user = await User.findOne({ email: input.email }).select(
      "+passwordHash +sessionVersion",
    );
    const hashToCompare = user?.passwordHash ?? DUMMY_BCRYPT_HASH;
    const passwordValid = await bcrypt.compare(input.password, hashToCompare);

    if (!user || !passwordValid) {
      throw new HttpError(401, "Invalid email or password");
    }
    if (user.status === "blocked") {
      throw new HttpError(403, "Account is blocked");
    }
    return createSessionPayload(user);
  }

  async logout(account: Account) {
    await User.updateOne(
      { _id: account._id },
      { $inc: { sessionVersion: 1 } },
    );
    this.realtime.disconnectUser(String(account._id));
    return { message: "Signed out" };
  }

  async forgotPassword(email: string) {
    const user = await User.findOne({ email });
    let devResetToken: string | undefined;

    if (user && user.status !== "blocked") {
      const { rawToken, tokenHash, expiresAt } = generateResetToken();
      await User.updateOne(
        { _id: user._id },
        {
          $set: {
            resetTokenHash: tokenHash,
            resetTokenExpiresAt: expiresAt,
            resetTokenAttempts: 0,
          },
        },
      );
      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        token: rawToken,
        expiresMinutes: RESET_TOKEN_TTL_MINUTES,
      });
      if (shouldExposeDevResetToken(process.env)) {
        devResetToken = rawToken;
      }
    }

    return {
      message:
        "If an account exists for that email, a password reset code has been generated.",
      ...(devResetToken ? { devResetToken } : {}),
    };
  }

  async resetPassword(input: ResetPasswordInput) {
    const user = await User.findOne({
      email: input.email,
      resetTokenExpiresAt: { $gt: new Date() },
    }).select("+resetTokenHash +resetTokenAttempts +sessionVersion");

    if (!user || user.status === "blocked" || !user.resetTokenHash) {
      throw new HttpError(400, "Reset code is invalid or expired");
    }

    const attempts = user.resetTokenAttempts ?? 0;
    if (attempts >= MAX_RESET_TOKEN_ATTEMPTS) {
      await User.updateOne(
        { _id: user._id },
        {
          $unset: {
            resetTokenHash: 1,
            resetTokenExpiresAt: 1,
            resetTokenAttempts: 1,
          },
        },
      );
      throw new HttpError(400, "Reset code is invalid or expired");
    }

    if (!verifyResetTokenConstantTime(input.token, user.resetTokenHash)) {
      const nextAttempts = attempts + 1;
      if (nextAttempts >= MAX_RESET_TOKEN_ATTEMPTS) {
        await User.updateOne(
          { _id: user._id },
          {
            $unset: {
              resetTokenHash: 1,
              resetTokenExpiresAt: 1,
              resetTokenAttempts: 1,
            },
          },
        );
      } else {
        await User.updateOne(
          { _id: user._id },
          { $inc: { resetTokenAttempts: 1 } },
        );
      }
      throw new HttpError(400, "Reset code is invalid or expired");
    }

    await User.updateOne(
      { _id: user._id },
      {
        $set: { passwordHash: await bcrypt.hash(input.newPassword, 12) },
        $unset: {
          resetTokenHash: 1,
          resetTokenExpiresAt: 1,
          resetTokenAttempts: 1,
        },
        $inc: { sessionVersion: 1 },
      },
    );

    this.realtime.disconnectUser(String(user._id));
    return { message: "Password updated. You can now log in." };
  }
}
