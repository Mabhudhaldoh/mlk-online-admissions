import mongoose from "mongoose";

const attachmentSchema = new mongoose.Schema({
  originalName: String,
  mimeType: String,
  size: Number,
  data: Buffer
}, { _id: false });

const applicationSchema = new mongoose.Schema({
  reference: { type: String, unique: true, index: true },
  intakeYear: { type: Number, default: 2027 },
  schoolLevel: { type: String, enum: ["Infants School", "Junior School", "High School"], required: true },
  classApplyingFor: { type: String, required: true },
  learner: {
    firstName: { type: String, required: true, trim: true },
    middleName: { type: String, trim: true, default: "" },
    surname: { type: String, required: true, trim: true },
    dateOfBirth: { type: Date, required: true },
    gender: { type: String, enum: ["Male", "Female"], required: true },
    nationality: { type: String, required: true },
    currentSchool: { type: String, default: "" },
    currentGrade: { type: String, default: "" }
  },
  guardian: {
    fullName: { type: String, required: true, trim: true },
    nationalId: { type: String, trim: true, default: "" },
    relationship: { type: String, required: true },
    phone: { type: String, required: true },
    whatsappNumber: { type: String, trim: true, default: "" },
    whatsappConsent: { type: Boolean, default: false },
    alternativePhone: { type: String, default: "" },
    email: { type: String, required: true, lowercase: true, trim: true },
    address: { type: String, required: true }
  },
  attachments: {
    birthCertificate: { type: attachmentSchema, required: true },
    latestReport: { type: attachmentSchema, required: true },
    passportPhoto: { type: attachmentSchema, default: null },
    transferLetter: { type: attachmentSchema, default: null }
  },
  declarationAccepted: { type: Boolean, required: true },
  status: { type: String, enum: ["Submitted", "Under Review", "Correction Required", "Shortlisted", "Offered", "Waitlisted", "Not Successful"], default: "Submitted", index: true },
  adminNotes: { type: String, default: "" },
  decisionReason: { type: String, default: "" },
  statusHistory: [{ status: String, note: String, changedBy: String, changedAt: { type: Date, default: Date.now } }],
  emailLog: [{ label: String, sentAt: { type: Date, default: Date.now }, success: Boolean, error: String }],
  whatsappLog: [{ label: String, sentAt: { type: Date, default: Date.now }, success: Boolean, error: String }]
}, { timestamps: true });

applicationSchema.index({ "guardian.email": 1, createdAt: -1 });
applicationSchema.index({ "learner.surname": 1, "learner.firstName": 1 });

export default mongoose.models.Application || mongoose.model("Application", applicationSchema);
