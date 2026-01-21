import nodemailer from "nodemailer";
import fs from "fs";
import path from "path";

// Email configuration
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST || "smtp.gmail.com",
  port: parseInt(process.env.EMAIL_PORT || "587"),
  secure: false, // true for 465, false for other ports
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// Verify email configuration on startup
transporter.verify((error, success) => {
  if (error) {
    console.error("Email configuration error:", error);
  } else {
    console.log("Email server is ready to send messages");
  }
});

interface EmailTemplate {
  verificationUrl?: string;
  resetUrl?: string;
  [key: string]: string | undefined;
}

/**
 * Load and compile HTML email template
 */
const loadTemplate = (
  templateName: string,
  variables: EmailTemplate,
): string => {
  // Use process.cwd() for Next.js compatibility
  const templatePath = path.join(
    process.cwd(),
    "app/api/[...route]/templates",
    `${templateName}.html`,
  );

  let html = fs.readFileSync(templatePath, "utf-8");

  // Replace template variables
  Object.keys(variables).forEach((key) => {
    const placeholder = `{{${key}}}`;
    const value = variables[key];
    if (value !== undefined) {
      html = html.replace(new RegExp(placeholder, "g"), value);
    }
  });

  return html;
};

/**
 * Send email using nodemailer
 */
export const sendEmail = async (
  to: string,
  subject: string,
  html: string,
): Promise<void> => {
  const mailOptions = {
    from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
    to,
    subject,
    html,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log("Email sent successfully:", info.messageId);
  } catch (error) {
    console.error("Error sending email:", error);
    throw new Error("Failed to send email");
  }
};

/**
 * Send verification email
 */
export const sendVerificationEmail = async (
  email: string,
  verificationToken: string,
): Promise<void> => {
  const verificationUrl = `${process.env.APP_URL || "http://localhost:3000"}/api/auth/email/verify?token=${verificationToken}`;

  const html = loadTemplate("verifyEmail", {
    verificationUrl,
  });

  await sendEmail(email, "Verify Your Email Address", html);
};

/**
 * Send password reset email
 */
export const sendPasswordResetEmail = async (
  email: string,
  resetToken: string,
): Promise<void> => {
  const resetUrl = `${process.env.APP_URL || "http://localhost:3000"}/api/auth/password/reset?token=${resetToken}`;

  const html = loadTemplate("resetPassword", {
    resetUrl,
  });

  await sendEmail(email, "Reset Your Password", html);
};

export default transporter;
