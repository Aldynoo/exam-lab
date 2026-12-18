import nodemailer from "nodemailer";

export class MailConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MailConfigError";
  }
}

export async function sendRegistrationEmail(input: {
  to: string;
  name: string;
  username: string;
  password: string;
  loginUrl: string;
}): Promise<void> {
  const host = process.env.SMTP_HOST?.trim();
  const from = process.env.SMTP_FROM?.trim() || process.env.SMTP_USER?.trim();
  if (!host || !from) {
    throw new MailConfigError(
      "E-pošta ni nastavljena. V .env.local nastavi SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS in SMTP_FROM, nato registracijo ponovi.",
    );
  }

  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS ?? "";
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    auth: user ? { user, pass } : undefined,
  });

  const text = [
    `Pozdravljeni ${input.name},`,
    "",
    "vaš profesorski račun v Exam Lab je uspešno registriran.",
    "",
    `Uporabniško ime: ${input.username}`,
    `Geslo: ${input.password}`,
    "",
    `Prijavite se lahko sami: ${input.loginUrl}`,
    "",
    "To sporočilo vsebuje geslo, ki ste ga nastavili ob registraciji.",
  ].join("\n");

  await transporter.sendMail({
    from,
    to: input.to,
    subject: "Exam Lab — račun je uspešno registriran",
    text,
  });
}
