export default function ContactLinks() {
  const whatsapp = (process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || "").replace(/\D/g, "");
  const phone = (process.env.NEXT_PUBLIC_SUPPORT_PHONE || "").trim();
  if (!whatsapp && !phone) return null;
  return <span className="contact-links">
    {whatsapp ? <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">WhatsApp support</a> : null}
    {phone ? <a href={`tel:${phone.replace(/[^+\d]/g, "")}`}>Call support</a> : null}
  </span>;
}
