import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { User } from "./models";
import { email, password, shortText } from "./auth";

async function seed() {
  const address = email.parse(process.env.ADMIN_EMAIL);
  const plain = password.parse(process.env.ADMIN_PASSWORD);
  const name = shortText.parse(process.env.ADMIN_NAME ?? "Rido Admin");
  if (!process.env.MONGODB_URI)
    throw new Error("Missing database configuration");
  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
  });
  await User.init();
  const existing = await User.findOne({ email: address });
  if (existing) {
    if (existing.role !== "admin")
      throw new Error("Email belongs to another role");
    console.log("Admin already exists");
    return;
  }
  await User.create({
    email: address,
    passwordHash: await bcrypt.hash(plain, 12),
    name,
    role: "admin",
    status: "active",
  });
  console.log("Admin account created");
}
seed()
  .catch(() => {
    console.error(
      "Could not seed admin. Check environment and account details.",
    );
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
