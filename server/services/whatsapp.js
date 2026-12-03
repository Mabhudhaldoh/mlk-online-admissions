const SCHOOL_WHATSAPP = "263790405547";

function normalizeWhatsAppNumber(value) {
  const digits = String(value || "").replace(/[^0-9]/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0")) return `263${digits.slice(1)}`;
  return digits;
}

export async function sendWhatsAppNotification({ to, recipientName, learnerName, reference, status, schoolLevel, classApplyingFor }) {
  const { WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_TEMPLATE_NAME } = process.env;
  if (!WHATSAPP_ACCESS_TOKEN || !WHATSAPP_PHONE_NUMBER_ID || !WHATSAPP_TEMPLATE_NAME) {
    throw new Error("WhatsApp Cloud API is not configured.");
  }
  const recipient = normalizeWhatsAppNumber(to);
  if (!recipient || recipient.length < 10) throw new Error("A valid WhatsApp recipient number is required.");
  const version = process.env.WHATSAPP_API_VERSION || "v27.0";
  const language = process.env.WHATSAPP_TEMPLATE_LANGUAGE || "en";
  const response = await fetch(`https://graph.facebook.com/${version}/${WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${WHATSAPP_ACCESS_TOKEN}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: recipient,
      type: "template",
      template: {
        name: WHATSAPP_TEMPLATE_NAME,
        language: { code: language },
        components: [{
          type: "body",
          parameters: [
            { type: "text", text: String(recipientName || "Parent/Guardian").slice(0, 80) },
            { type: "text", text: String(learnerName || "Learner").slice(0, 80) },
            { type: "text", text: String(reference || "").slice(0, 80) },
            { type: "text", text: String(status || "Submitted").slice(0, 80) },
            { type: "text", text: `${schoolLevel || ""} - ${classApplyingFor || ""}`.slice(0, 120) }
          ]
        }]
      }
    })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = result.error?.message || `WhatsApp API request failed with status ${response.status}`;
    throw new Error(message);
  }
  return result;
}

export { SCHOOL_WHATSAPP };
