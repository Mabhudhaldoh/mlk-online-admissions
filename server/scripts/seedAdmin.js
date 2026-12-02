import "dotenv/config";
import bcrypt from "bcryptjs";
import { connectDB } from "../config/db.js";
import Admin from "../models/Admin.js";

await connectDB();
const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) {
  throw new Error("Set ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD (at least 12 characters) in .env first.");
}
const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
await Admin.findOneAndUpdate(
  { email: ADMIN_EMAIL.toLowerCase() },
  { name: ADMIN_NAME, email: ADMIN_EMAIL.toLowerCase(), passwordHash, role: "superadmin", active: true },
  { upsert: true, new: true, setDefaultsOnInsert: true }
);
console.log(`Administrator account ready: ${ADMIN_EMAIL}`);
process.exit(0);
