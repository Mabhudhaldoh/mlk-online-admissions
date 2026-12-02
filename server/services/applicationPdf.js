import PDFDocument from "pdfkit";

export function createApplicationPdf(app) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48, info: { Title: `Application ${app.reference}` } });
    const chunks = [];
    doc.on("data", c => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const navy = "#14284B";
    doc.rect(0, 0, 595, 94).fill(navy);
    doc.fillColor("#FFFFFF").fontSize(18).font("Helvetica-Bold")
      .text("MARTIN LUTHER KING JNR FAMILY OF SCHOOLS", 48, 28, { width: 500 });
    doc.fontSize(10).font("Helvetica").text("ONLINE ADMISSIONS APPLICATION • 2027 INTAKE", 48, 56);
    doc.moveDown(4);
    doc.fillColor(navy).fontSize(16).font("Helvetica-Bold").text("APPLICATION FORM", 48, 115);
    doc.fontSize(10).fillColor("#333333").font("Helvetica")
      .text(`Reference: ${app.reference}`, 48, 140)
      .text(`Date submitted: ${new Date(app.createdAt).toLocaleString("en-GB")}`, 330, 140);
    let y = 175;

    const section = title => {
      doc.rect(48, y, 499, 23).fill("#E9EEF5");
      doc.fillColor(navy).font("Helvetica-Bold").fontSize(11).text(title, 58, y + 6);
      y += 34;
    };
    const field = (label, value) => {
      doc.fillColor("#555555").font("Helvetica-Bold").fontSize(9).text(label, 58, y, { continued: true });
      doc.fillColor("#222222").font("Helvetica").text(`  ${value || "—"}`, { width: 470 });
      y += 19;
    };

    section("SCHOOL PLACEMENT");
    field("School", app.schoolLevel);
    field("Class applying for", app.classApplyingFor);
    field("Intake year", String(app.intakeYear));
    y += 5;
    section("LEARNER DETAILS");
    field("Full name", [app.learner.firstName, app.learner.middleName, app.learner.surname].filter(Boolean).join(" "));
    field("Date of birth", new Date(app.learner.dateOfBirth).toLocaleDateString("en-GB"));
    field("Gender", app.learner.gender);
    field("Nationality", app.learner.nationality);
    field("Current school", app.learner.currentSchool);
    field("Current grade/form", app.learner.currentGrade);
    y += 5;
    section("PARENT / GUARDIAN DETAILS");
    field("Full name", app.guardian.fullName);
    field("Relationship", app.guardian.relationship);
    field("Mobile number", app.guardian.phone);
    field("Alternative number", app.guardian.alternativePhone);
    field("Email address", app.guardian.email);
    field("Residential address", app.guardian.address);
    y += 6;
    section("SUPPORTING DOCUMENTS");
    field("Birth certificate", app.attachments.birthCertificate?.originalName);
    field("Latest school report", app.attachments.latestReport?.originalName);
    field("Passport-size photograph", app.attachments.passportPhoto?.originalName);
    field("Transfer letter", app.attachments.transferLetter?.originalName || "Not supplied");
    y += 12;
    doc.font("Helvetica-Bold").fontSize(9).fillColor(navy).text("PARENT / GUARDIAN DECLARATION", 58, y);
    y += 17;
    doc.font("Helvetica").fontSize(9).fillColor("#333333")
      .text("I confirm that the information supplied in this application is true and complete to the best of my knowledge.", 58, y, { width: 475 });
    y += 34;
    doc.font("Helvetica-Bold").text("Declaration accepted electronically: YES", 58, y);
    doc.moveTo(48, 760).lineTo(547, 760).strokeColor("#D6DCE5").stroke();
    doc.font("Helvetica").fontSize(8).fillColor("#666666")
      .text("This document was generated electronically by the MLK Online Admissions System. Submission does not guarantee admission.", 48, 770, { width: 499, align: "center" });
    doc.end();
  });
}
