/**
 * Script untuk kirim ulang email verifikasi ke user yang belum verified.
 * Jalankan: node scripts/resend-verification.js <email>
 *
 * Contoh: node scripts/resend-verification.js riooreyfandi@gmail.com
 */
require('dotenv/config');

const crypto = require('crypto');
const { PrismaClient } = require('@prisma/client');
const nodemailer = require('nodemailer');

// Pakai DIRECT_URL untuk koneksi langsung dari lokal
process.env.DATABASE_URL = process.env.DIRECT_URL || process.env.DATABASE_URL;
const prisma = new PrismaClient();

const targetEmail = process.argv[2];

if (!targetEmail) {
  console.error('Usage: node scripts/resend-verification.js <email>');
  process.exit(1);
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function main() {
  const user = await prisma.user.findUnique({
    where: { email: targetEmail.toLowerCase().trim() },
    select: { id: true, name: true, email: true, emailVerified: true },
  });

  if (!user) {
    console.error('User tidak ditemukan:', targetEmail);
    process.exit(1);
  }

  if (user.emailVerified) {
    console.log('Email sudah terverifikasi untuk:', user.email);
    process.exit(0);
  }

  console.log('User ditemukan:', user.name, '<' + user.email + '>');
  console.log('Status: belum diverifikasi');

  // Hapus token lama
  const deleted = await prisma.emailVerification.deleteMany({
    where: { userId: user.id, usedAt: null },
  });
  console.log('Token lama dihapus:', deleted.count);

  // Buat token baru
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await prisma.emailVerification.create({
    data: { userId: user.id, tokenHash: hashToken(token), expiresAt },
  });
  console.log('Token baru dibuat, expire:', expiresAt.toISOString());

  // Kirim email
  const appUrl = process.env.APP_URL || 'http://localhost:5173';
  const verifyUrl = appUrl + '/verifikasi-email?token=' + token;

  const smtpFrom = process.env.SMTP_FROM;
  const fromAddress = smtpFrom && smtpFrom.includes('@') ? smtpFrom : '"AksesPintar" <noreply@aksespintar.id>';

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: parseInt(process.env.SMTP_PORT || '587') === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    tls: { rejectUnauthorized: false },
    connectionTimeout: 30000,
    greetingTimeout: 30000,
    socketTimeout: 30000,
  });

  const info = await transporter.sendMail({
    from: fromAddress,
    to: user.email,
    subject: 'Verifikasi email kamu — AksesPintar',
    text: [
      'Halo ' + user.name + ',',
      '',
      'Terima kasih sudah mendaftar di AksesPintar!',
      'Klik tautan berikut untuk mengaktifkan akunmu (berlaku 24 jam):',
      '',
      verifyUrl,
      '',
      'Jika kamu tidak mendaftar, abaikan email ini.',
    ].join('\n'),
    html: `
      <p>Halo <strong>${user.name}</strong>,</p>
      <p>Terima kasih sudah mendaftar di <strong>AksesPintar</strong>!</p>
      <p>Klik tombol di bawah untuk mengaktifkan akunmu (tautan berlaku <strong>24 jam</strong>):</p>
      <p style="margin:24px 0">
        <a href="${verifyUrl}" style="background:#7b1e3a;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600">
          Verifikasi Email
        </a>
      </p>
      <p style="color:#6b7280;font-size:13px">
        Atau salin tautan ini ke browser:<br/>
        <a href="${verifyUrl}">${verifyUrl}</a>
      </p>
    `,
  });

  console.log('\n✅ Email verifikasi berhasil dikirim!');
  console.log('Message ID:', info.messageId);
  console.log('URL verifikasi:', verifyUrl);

  const previewUrl = nodemailer.getTestMessageUrl(info);
  if (previewUrl) {
    console.log('Preview (Ethereal):', previewUrl);
  }
}

main()
  .catch((err) => {
    console.error('ERROR:', err.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
