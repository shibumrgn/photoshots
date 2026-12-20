import { Resend } from "resend";
import { getConfigValue } from "./config";

let resendClient: Resend | null = null;

const getRequiredEnv = (name: string) => {
  const value = getConfigValue(name as "RESEND_API_KEY");

  if (!value) {
    throw new Error(`${name} is required`);
  }

  return value;
};

const getResendClient = () => {
  if (!resendClient) {
    resendClient = new Resend(getRequiredEnv("RESEND_API_KEY"));
  }

  return resendClient;
};

export const sendVerificationEmail = async ({
  email,
  verificationUrl,
}: {
  email: string;
  verificationUrl: string;
}) => {
  const from = getRequiredEnv("RESEND_FROM_EMAIL");

  await getResendClient().emails.send({
    from,
    to: [email],
    subject: "Verify your Photoshots email",
    html: `
      <p>Welcome to Photoshots.</p>
      <p>Verify your email address to finish creating your account.</p>
      <p><a href="${verificationUrl}">Verify email</a></p>
      <p>This link expires in 24 hours.</p>
    `,
    text: [
      "Welcome to Photoshots.",
      "Verify your email address to finish creating your account:",
      verificationUrl,
      "This link expires in 24 hours.",
    ].join("\n\n"),
  });
};

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export const sendMediaShareEmail = async ({
  email,
  fileName,
  ownerEmail,
  mediaUrl,
}: {
  email: string;
  fileName: string;
  ownerEmail: string;
  mediaUrl: string;
}) => {
  const from = getRequiredEnv("RESEND_FROM_EMAIL");
  const safeFileName = escapeHtml(fileName);
  const safeOwnerEmail = escapeHtml(ownerEmail);
  const safeMediaUrl = escapeHtml(mediaUrl);

  await getResendClient().emails.send({
    from,
    to: [email],
    subject: `${ownerEmail} shared media with you on Photoshots`,
    html: `
      <p>${safeOwnerEmail} shared <strong>${safeFileName}</strong> with you on Photoshots.</p>
      <p><a href="${safeMediaUrl}">Open media file</a></p>
      <p>You may need to log in before the file opens.</p>
    `,
    text: [
      `${ownerEmail} shared ${fileName} with you on Photoshots.`,
      "Open media file:",
      mediaUrl,
      "You may need to log in before the file opens.",
    ].join("\n\n"),
  });
};

export const sendAlbumShareEmail = async ({
  albumName,
  albumUrl,
  email,
  ownerEmail,
}: {
  albumName: string;
  albumUrl: string;
  email: string;
  ownerEmail: string;
}) => {
  const from = getRequiredEnv("RESEND_FROM_EMAIL");
  const safeAlbumName = escapeHtml(albumName);
  const safeAlbumUrl = escapeHtml(albumUrl);
  const safeOwnerEmail = escapeHtml(ownerEmail);

  await getResendClient().emails.send({
    from,
    to: [email],
    subject: `${ownerEmail} shared an album with you on Photoshots`,
    html: `
      <p>${safeOwnerEmail} shared the album <strong>${safeAlbumName}</strong> with you on Photoshots.</p>
      <p><a href="${safeAlbumUrl}">Open album</a></p>
      <p>You may need to log in before the album opens.</p>
    `,
    text: [
      `${ownerEmail} shared the album ${albumName} with you on Photoshots.`,
      "Open album:",
      albumUrl,
      "You may need to log in before the album opens.",
    ].join("\n\n"),
  });
};

export const sendInvitationEmail = async ({
  email,
  invitationUrl,
  invitedByEmail,
}: {
  email: string;
  invitationUrl: string;
  invitedByEmail: string;
}) => {
  const from = getRequiredEnv("RESEND_FROM_EMAIL");
  const safeInvitationUrl = escapeHtml(invitationUrl);
  const safeInvitedByEmail = escapeHtml(invitedByEmail);

  await getResendClient().emails.send({
    from,
    to: [email],
    subject: `${invitedByEmail} invited you to Photoshots`,
    html: `
      <p>${safeInvitedByEmail} invited you to Photoshots.</p>
      <p><a href="${safeInvitationUrl}">Create your account</a></p>
      <p>This invite link expires in 7 days.</p>
    `,
    text: [
      `${invitedByEmail} invited you to Photoshots.`,
      "Create your account:",
      invitationUrl,
      "This invite link expires in 7 days.",
    ].join("\n\n"),
  });
};
