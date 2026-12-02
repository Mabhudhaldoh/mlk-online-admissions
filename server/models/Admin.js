import mongoose from "mongoose";

const adminSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ["superadmin", "admissions"], default: "admissions" },
  active: { type: Boolean, default: true },
  lastLoginAt: Date
}, { timestamps: true });

export default mongoose.models.Admin || mongoose.model("Admin", adminSchema);
