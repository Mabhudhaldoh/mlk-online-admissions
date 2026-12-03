import { Router } from "express";
import multer from "multer";
import rateLimit from "express-rate-limit";
import Application from "../models/Application.js";
import { sendMail } from "../services/mailer.js";
import { sendWhatsAppNotification, SCHOOL_WHATSAPP } from "../services/whatsapp.js";
import { createApplicationPdf } from "../services/applicationPdf.js";
import { requireAdmin } from "../middleware/auth.js";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 2 },
  fileFilter: (req, file, cb) => {
    const allowed = ["application/pdf", "image/jpeg", "image/png"];
    cb(allowed.includes(file.mimetype) ? null : new Error("Only PDF, JPG and PNG files are accepted."), allowed.includes(file.mimetype));
  }
});
const submitLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false });
const uploadFields = upload.fields([
  { name: "birthCertificate", maxCount: 1 },
  { name: "latestReport", maxCount: 1 }
]);

function fileRecord(file) {
  return file ? { originalName: file.originalname, mimeType: file.mimetype, size: file.size, data: file.buffer } : null;
}
function makeReference() {
  const d = new Date();
  const yy = String(d.getFullYear()).slice(-2);
  return `MLK27-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

router.post("/", submitLimit, uploadFields, async (req, res) => {
  const body = req.body;
  const f = req.files || {};
  for (const key of ["birthCertificate", "latestReport"]) {
    if (!f[key]?.[0]) return res.status(400).json({ message: `Please upload the required ${key === "latestReport" ? "latest school report" : "birth certificate"}.` });
  }
  let learner, guardian;
  try {
    learner = JSON.parse(body.learner || "{}");
    guardian = JSON.parse(body.guardian || "{}");
  } catch { return res.status(400).json({ message: "Invalid application details." }); }

  const required = ["firstName", "surname", "dateOfBirth", "gender", "nationality"];
  if (required.some(k => !String(learner[k] || "").trim())) return res.status(400).json({ message: "Please complete all required learner details." });
  if (["fullName", "nationalId", "relationship", "phone", "email", "address"].some(k => !String(guardian[k] || "").trim())) return res.status(400).json({ message: "Please complete all required parent/guardian details." });
  guardian.whatsappNumber = String(guardian.whatsappNumber || "").trim();
  guardian.whatsappConsent = guardian.whatsappConsent === true || guardian.whatsappConsent === "true";
  if (guardian.whatsappConsent && !guardian.whatsappNumber) return res.status(400).json({ message: "Enter a WhatsApp number if you agree to receive WhatsApp notifications." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guardian.email)) return res.status(400).json({ message: "Enter a valid parent/guardian email address." });
  if (body.declarationAccepted !== "true") return res.status(400).json({ message: "You must accept the declaration before submitting." });

  const allowedClasses = {
    "Infants School": ["ECD A", "ECD B", "Grade 1", "Grade 2"],
    "Junior School": ["Grade 3", "Grade 4", "Grade 5", "Grade 6", "Grade 7"],
    "High School": ["Form 1", "Form 2", "Form 3", "Form 4", "Lower Six", "Upper Six"]
  };
  if (!allowedClasses[body.schoolLevel]?.includes(body.classApplyingFor)) return res.status(400).json({ message: "Please select a valid school and class." });

  const application = await Application.create({
    reference: makeReference(),
    intakeYear: 2027,
    schoolLevel: body.schoolLevel,
    classApplyingFor: body.classApplyingFor,
    learner, guardian,
    attachments: {
      birthCertificate: fileRecord(f.birthCertificate[0]),
      latestReport: fileRecord(f.latestReport[0])
    },
    declarationAccepted: true,
    statusHistory: [{ status: "Submitted", note: "Application received", changedBy: "System" }]
  });

  const pdf = await createApplicationPdf(application);
  const schoolEmail = "enrolment@mlkschools.ac.zw";
  const deliveries = await Promise.allSettled([
    sendMail({
      to: schoolEmail,
      subject: `New ${application.classApplyingFor} Application – ${application.reference}`,
      text: `A new 2027 admission application has been submitted.\n\nLearner: ${learner.firstName} ${learner.surname}\nSchool: ${application.schoolLevel}\nClass: ${application.classApplyingFor}\nParent/Guardian: ${guardian.fullName}\nPhone: ${guardian.phone}\nEmail: ${guardian.email}\n\nThe completed application PDF and required supporting documents are attached.`,
      attachments: [
        { filename: `Application_${application.reference}.pdf`, content: pdf },
        ...Object.entries(application.attachments).filter(([,v]) => v).map(([,v]) => ({ filename: v.originalName, content: v.data, contentType: v.mimeType }))
      ]
    }),
    sendMail({
      to: guardian.email,
      subject: `We received your MLK admissions application – ${application.reference}`,
      text: `Dear ${guardian.fullName},\n\nThank you for applying to Martin Luther King Jnr Family of Schools for the 2027 intake.\n\nLearner: ${learner.firstName} ${learner.surname}\nSchool: ${application.schoolLevel}\nClass: ${application.classApplyingFor}\nApplication reference: ${application.reference}\n\nYour application has been received and is awaiting review. Submission does not guarantee admission. Please keep your reference number for tracking.\n\nKind regards,\nAdmissions Office\nMartin Luther King Jnr Family of Schools`,
      attachments: [{ filename: `Application_${application.reference}.pdf`, content: pdf }]
    })
  ]);
  const whatsappJobs = [
    sendWhatsAppNotification({ to: SCHOOL_WHATSAPP, recipientName: "MLK Enrolment Office", learnerName: `${learner.firstName} ${learner.surname}`, reference: application.reference, status: "Application submitted", schoolLevel: application.schoolLevel, classApplyingFor: application.classApplyingFor }),
    ...(guardian.whatsappConsent && guardian.whatsappNumber ? [sendWhatsAppNotification({ to: guardian.whatsappNumber, recipientName: guardian.fullName, learnerName: `${learner.firstName} ${learner.surname}`, reference: application.reference, status: "Application successfully submitted", schoolLevel: application.schoolLevel, classApplyingFor: application.classApplyingFor })] : [])
  ];
  const whatsappDeliveries = await Promise.allSettled(whatsappJobs);
  ["School submission notification", ...(guardian.whatsappConsent && guardian.whatsappNumber ? ["Parent submission confirmation"] : [])].forEach((label, i) => application.whatsappLog.push({
    label, success: whatsappDeliveries[i].status === "fulfilled",
    error: whatsappDeliveries[i].status === "rejected" ? String(whatsappDeliveries[i].reason?.message || "WhatsApp delivery failed").slice(0, 500) : ""
  }));
  const labels = ["School notification", "Parent acknowledgement"];
  deliveries.forEach((delivery, i) => {
    application.emailLog.push({
      label: labels[i],
      success: delivery.status === "fulfilled",
      error: delivery.status === "rejected" ? String(delivery.reason?.message || "Email delivery failed").slice(0, 500) : ""
    });
  });
  await application.save();
  const schoolSent = deliveries[0].status === "fulfilled";
  const parentSent = deliveries[1].status === "fulfilled";
  res.status(201).json({
    message: "Your application has been recorded successfully.",
    reference: application.reference,
    status: application.status,
    emailDelivery: { school: schoolSent, parent: parentSent },
    whatsappDelivery: { school: whatsappDeliveries[0]?.status === "fulfilled", parent: guardian.whatsappConsent && guardian.whatsappNumber ? whatsappDeliveries[1]?.status === "fulfilled" : false },
    notice: schoolSent && parentSent ? "" : "Your application reference has been created, but one or more emails could not be delivered. Please keep your reference and contact the school if you do not receive an acknowledgement."
  });
});

router.get("/track/:reference", async (req, res) => {
  const email = String(req.query.email || "").toLowerCase().trim();
  const application = await Application.findOne({ reference: req.params.reference.toUpperCase(), "guardian.email": email })
    .select("reference schoolLevel classApplyingFor learner.firstName learner.surname status statusHistory.status statusHistory.note statusHistory.changedBy statusHistory.changedAt createdAt updatedAt");
  if (!application) return res.status(404).json({ message: "No application was found. Check the reference number and parent/guardian email." });
  res.json({ application });
});

router.get("/", requireAdmin, async (req, res) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.schoolLevel) filter.schoolLevel = req.query.schoolLevel;
  if (req.query.q) {
    const q = String(req.query.q).trim();
    filter.$or = [
      { reference: new RegExp(q, "i") },
      { "learner.firstName": new RegExp(q, "i") },
      { "learner.surname": new RegExp(q, "i") },
      { "guardian.fullName": new RegExp(q, "i") }
    ];
  }
  const [items, total] = await Promise.all([
    Application.find(filter).select("-attachments").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Application.countDocuments(filter)
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) });
});

router.get("/stats", requireAdmin, async (req, res) => {
  const [total, byStatus, bySchool] = await Promise.all([
    Application.countDocuments(),
    Application.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    Application.aggregate([{ $group: { _id: "$schoolLevel", count: { $sum: 1 } } }])
  ]);
  res.json({ total, byStatus, bySchool });
});

router.get("/:id/pdf", requireAdmin, async (req, res) => {
  const application = await Application.findById(req.params.id);
  if (!application) return res.status(404).json({ message: "Application not found." });
  const pdf = await createApplicationPdf(application);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="Application_${application.reference}.pdf"`);
  res.send(pdf);
});

router.get("/:id/documents/:document", requireAdmin, async (req, res) => {
  const application = await Application.findById(req.params.id);
  const doc = application?.attachments?.[req.params.document];
  if (!doc?.data) return res.status(404).json({ message: "Document not found." });
  res.setHeader("Content-Type", doc.mimeType);
  res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(doc.originalName)}"`);
  res.send(doc.data);
});

router.get("/:id", requireAdmin, async (req, res) => {
  const application = await Application.findById(req.params.id).select("-attachments.birthCertificate.data -attachments.latestReport.data -attachments.passportPhoto.data -attachments.transferLetter.data");
  if (!application) return res.status(404).json({ message: "Application not found." });
  res.json({ application });
});

router.patch("/:id/status", requireAdmin, async (req, res) => {
  const allowed = ["Under Review", "Correction Required", "Shortlisted", "Offered", "Waitlisted", "Not Successful"];
  if (!allowed.includes(req.body.status)) return res.status(400).json({ message: "Invalid status." });
  const application = await Application.findById(req.params.id);
  if (!application) return res.status(404).json({ message: "Application not found." });
  const previousStatus = application.status;
  application.status = req.body.status;
  application.adminNotes = String(req.body.adminNotes || "").slice(0, 3000);
  application.decisionReason = String(req.body.decisionReason || "").slice(0, 1000);
  application.statusHistory.push({status:application.status,note:application.decisionReason || `Status changed from ${previousStatus} to ${application.status}.`,changedBy:req.admin.email,changedAt:new Date()});
  await application.save();
  const schoolEmail = "enrolment@mlkschools.ac.zw";
  const deliveries = await Promise.allSettled([
    sendMail({to:application.guardian.email,subject:`MLK admissions application update – ${application.reference}`,text:`Dear ${application.guardian.fullName},\\n\\nThe status of your 2027 application (${application.reference}) has been updated from ${previousStatus} to: ${application.status}.\\n\\nMessage from the Admissions Office: ${application.decisionReason || "Please contact the school if you need further information."}\\n\\nKind regards,\\nAdmissions Office\\nMartin Luther King Jnr Family of Schools`}),
    sendMail({to:schoolEmail,subject:`Admissions update – ${application.reference}: ${application.status}`,text:`An admissions application has been updated.\\n\\nReference: ${application.reference}\\nLearner: ${application.learner.firstName} ${application.learner.surname}\\nSchool: ${application.schoolLevel}\\nClass: ${application.classApplyingFor}\\nPrevious status: ${previousStatus}\\nNew status: ${application.status}\\nUpdated by: ${req.admin.email}\\nMessage to parent: ${application.decisionReason || "No additional message."}\\n\\nPlease review the application in the MLK Online Admissions staff dashboard.`})
  ]);
  ["Parent status update","Enrolment office status update"].forEach((label,i)=>application.emailLog.push({label,success:deliveries[i].status==="fulfilled",error:deliveries[i].status==="rejected"?String(deliveries[i].reason?.message||"Email delivery failed").slice(0,500):""}));
  const whatsappJobs = [
    sendWhatsAppNotification({ to: SCHOOL_WHATSAPP, recipientName: "MLK Enrolment Office", learnerName: `${application.learner.firstName} ${application.learner.surname}`, reference: application.reference, status: application.status, schoolLevel: application.schoolLevel, classApplyingFor: application.classApplyingFor }),
    ...(application.guardian.whatsappConsent && application.guardian.whatsappNumber ? [sendWhatsAppNotification({ to: application.guardian.whatsappNumber, recipientName: application.guardian.fullName, learnerName: `${application.learner.firstName} ${application.learner.surname}`, reference: application.reference, status: application.status, schoolLevel: application.schoolLevel, classApplyingFor: application.classApplyingFor })] : [])
  ];
  const whatsappDeliveries = await Promise.allSettled(whatsappJobs);
  ["Enrolment office status update", ...(application.guardian.whatsappConsent && application.guardian.whatsappNumber ? ["Parent status update"] : [])].forEach((label, i) => application.whatsappLog.push({
    label, success: whatsappDeliveries[i].status === "fulfilled",
    error: whatsappDeliveries[i].status === "rejected" ? String(whatsappDeliveries[i].reason?.message || "WhatsApp delivery failed").slice(0, 500) : ""
  }));

  await application.save();
  res.json({message:"Application status saved.",emailDelivery:{parent:deliveries[0].status==="fulfilled",school:deliveries[1].status==="fulfilled"},whatsappDelivery:{school:whatsappDeliveries[0]?.status==="fulfilled",parent:application.guardian.whatsappConsent&&application.guardian.whatsappNumber?whatsappDeliveries[1]?.status==="fulfilled":false},application:{reference:application.reference,status:application.status}});
});

router.get("/export/list.csv", requireAdmin, async (req, res) => {
  const rows = await Application.find().select("-attachments").sort({ createdAt: -1 }).lean();
  const esc = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [
    ["Reference","Submitted","School","Class","Learner","Parent/Guardian","Phone","Email","Status"].map(esc).join(","),
    ...rows.map(a => [
      a.reference, a.createdAt?.toISOString(), a.schoolLevel, a.classApplyingFor,
      `${a.learner.firstName} ${a.learner.surname}`, a.guardian.fullName,
      a.guardian.phone, a.guardian.email, a.status
    ].map(esc).join(","))
  ];
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=mlk-admissions-2027.csv");
  res.send(lines.join("\n"));
});

export default router;
