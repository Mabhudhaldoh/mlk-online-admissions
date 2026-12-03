import "dotenv/config";
import bcrypt from "bcryptjs";
import { connectDB } from "../config/db.js";
import Admin from "../models/Admin.js";

const name = process.env.ADDITIONAL_ADMIN_NAME || "Admissions Staff";
const email = String(process.env.ADDITIONAL_ADMIN_EMAIL || "").toLowerCase().trim();
const password = process.env.ADDITIONAL_ADMIN_PASSWORD || "";

if (!email || !password || password.length < 12) {
  throw new Error("Set ADDITIONAL_ADMIN_EMAIL and ADDITIONAL_ADMIN_PASSWORD (at least 12 characters) in your local .env file.");
}

await connectDB();

const passwordHash = await bcrypt.hash(password, 12);
await Admin.findOneAndUpdate(
  { email },
  { name, email, passwordHash, role: "admissions", active: true },
  { upsert: true, new: true, setDefaultsOnInsert: true }
);

console.log(`Admissions staff account ready: ${email}`);
process.exit(0);
