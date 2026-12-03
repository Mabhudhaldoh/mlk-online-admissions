import PDFDocument from "pdfkit";
import path from "node:path";
import fs from "node:fs";

const SCHOOL_LOGOS = {
  "Infants School": "infants.png",
  "Junior School": "junior.png",
  "High School": "high.png"
};

export function createApplicationPdf(app) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 38, info: { Title: `MLK Enrolment Form ${app.reference}`, Author: "Martin Luther King Jnr Family of Schools" } });
    const chunks = [];
    doc.on("data", chunk => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const navy = "#14284B";
    const red = "#C71932";
    const gold = "#C9A45C";
    const ink = "#26354A";
    const muted = "#68758A";
    const line = "#D8DEE8";
    const schoolLogo = path.join(process.cwd(), "schools", SCHOOL_LOGOS[app.schoolLevel] || "high.png");

    // COVER PAGE — inspired by the school's printed enrolment booklet.
    doc.rect(0, 0, 595.28, 841.89).fill("#FFFFFF");
    doc.rect(38, 38, 112, 765).fill(navy);
    doc.save().translate(94, 420).rotate(-90)
      .fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(30)
      .text("Enrolment Form", -280, -18, { width: 560, align: "center", characterSpacing: 1.2 })
      .restore();
    doc.rect(151, 38, 4, 765).fill(gold);
    if (fs.existsSync(schoolLogo)) {
      doc.image(schoolLogo, 255, 72, { fit: [190, 150], align: "center", valign: "center" });
    } else {
      doc.fillColor(navy).font("Helvetica-Bold").fontSize(22)
        .text("MARTIN LUTHER KING JNR", 190, 105, { width: 350, align: "center" });
    }
    doc.fillColor(navy).font("Helvetica-Bold").fontSize(15)
      .text("MARTIN LUTHER KING JNR", 178, 244, { width: 365, align: "center" });
    doc.fillColor(red).font("Helvetica-Bold").fontSize(12)
      .text(app.schoolLevel.toUpperCase(), 178, 267, { width: 365, align: "center", characterSpacing: 1 });
    doc.fillColor(muted).font("Helvetica").fontSize(9)
      .text("Quality Education to the Total Person for the Whole Nation.", 178, 291, { width: 365, align: "center" });
    doc.moveTo(210, 335).lineTo(510, 335).strokeColor(gold).lineWidth(1.3).stroke();

    const coverField = (label, value, y) => {
      doc.fillColor(navy).font("Helvetica-Bold").fontSize(9).text(label.toUpperCase(), 188, y);
      doc.fillColor(ink).font("Helvetica").fontSize(12).text(value || " ", 188, y + 17, { width: 340 });
      doc.moveTo(188, y + 38).lineTo(530, y + 38).strokeColor("#AAB4C3").lineWidth(0.7).stroke();
    };
    coverField("Family name", app.learner?.surname, 390);
    coverField("Child's name", [app.learner?.firstName, app.learner?.middleName].filter(Boolean).join(" "), 465);
    coverField("Date of application", app.createdAt ? new Date(app.createdAt).toLocaleDateString("en-GB") : new Date().toLocaleDateString("en-GB"), 540);
    doc.fillColor(muted).font("Helvetica").fontSize(8)
      .text(`APPLICATION REFERENCE  ${app.reference}`, 188, 770, { width: 340, align: "center" });

    // APPLICATION DETAILS PAGE.
    doc.addPage({ size: "A4", margin: 38 });
    doc.rect(0, 0, 595.28, 841.89).fill("#FFFFFF");
    doc.rect(38, 35, 519, 5).fill(navy);
    doc.rect(38, 40, 519, 2).fill(red);
    doc.fillColor(navy).font("Helvetica-Bold").fontSize(18)
      .text("APPLICATION FOR SCHOOL ADMISSION", 42, 58, { width: 510, align: "center" });
    doc.fillColor(muted).font("Helvetica").fontSize(8)
      .text(`2027 INTAKE  •  ${app.reference}  •  SUBMITTED ${app.createdAt ? new Date(app.createdAt).toLocaleDateString("en-GB") : "—"}`, 42, 84, { width: 510, align: "center" });

    let y = 112;
    const section = title => {
      doc.roundedRect(42, y, 511, 22, 3).fill(navy);
      doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(9)
        .text(title.toUpperCase(), 52, y + 7, { width: 490 });
      y += 31;
    };
    const cell = (x, label, value, width = 245, height = 37) => {
      doc.fillColor(muted).font("Helvetica-Bold").fontSize(7)
        .text(label.toUpperCase(), x + 7, y + 4, { width: width - 14 });
      doc.fillColor(ink).font("Helvetica").fontSize(9)
        .text(String(value || "—"), x + 7, y + 16, { width: width - 14, height: height - 18, ellipsis: true });
      doc.roundedRect(x, y, width, height).lineWidth(0.6).strokeColor(line).stroke();
    };
    const pair = (leftLabel, leftValue, rightLabel, rightValue, height = 37) => {
      cell(42, leftLabel, leftValue, 252, height);
      cell(301, rightLabel, rightValue, 252, height);
      y += height + 5;
    };
    const full = (label, value, height = 39) => {
      cell(42, label, value, 511, height);
      y += height + 5;
    };

    section("School placement");
    pair("School applied for", app.schoolLevel, "Class / grade", app.classApplyingFor);
    pair("Admission year", String(app.intakeYear || 2027), "Application status", app.status || "Submitted");
    y += 3;

    section("Child's information");
    pair("Surname / family name", app.learner?.surname, "First name", app.learner?.firstName);
    pair("Other names", app.learner?.middleName, "Date of birth", app.learner?.dateOfBirth ? new Date(app.learner.dateOfBirth).toLocaleDateString("en-GB") : "");
    pair("Gender", app.learner?.gender, "Nationality", app.learner?.nationality);
    pair("Current school", app.learner?.currentSchool, "Current grade / form", app.learner?.currentGrade);
    y += 3;

    section("Parent's / guardian's information");
    pair("Full name", app.guardian?.fullName, "National ID number", app.guardian?.nationalId);
    pair("Relationship to child", app.guardian?.relationship, "Mobile number", app.guardian?.phone);
    pair("WhatsApp number", app.guardian?.whatsappNumber || "Not provided", "WhatsApp updates consent", app.guardian?.whatsappConsent ? "Yes" : "No");
    pair("Alternative contact number", app.guardian?.alternativePhone, "Email address", app.guardian?.email);
    full("Residential / physical address", app.guardian?.address, 42);
    y += 3;

    section("Supporting documents submitted");
    pair("Birth certificate", app.attachments?.birthCertificate?.originalName ? "Attached" : "Not supplied", "Latest school report / Results Slip", app.attachments?.latestReport?.originalName ? "Attached" : "Not supplied");
    y += 7;
    doc.fillColor(navy).font("Helvetica-Bold").fontSize(8).text("PARENT / GUARDIAN DECLARATION", 45, y);
    y += 14;
    doc.fillColor(ink).font("Helvetica").fontSize(8)
      .text("I declare that the information supplied in this application is true and complete to the best of my knowledge. I understand that submission does not guarantee admission.", 45, y, { width: 505, lineGap: 2 });
    y += 31;
    doc.fillColor(navy).font("Helvetica-Bold").fontSize(8)
      .text("Declaration accepted electronically: YES", 45, y);
    doc.moveTo(42, 790).lineTo(553, 790).strokeColor(line).lineWidth(0.7).stroke();
    doc.fillColor(muted).font("Helvetica").fontSize(7)
      .text("Martin Luther King Jnr Family of Schools  •  WhatsApp: +263 79 040 5547", 42, 799, { width: 511, align: "center" });
    doc.end();
  });
}
