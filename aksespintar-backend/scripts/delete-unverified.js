/**
 * Hapus user yang belum verifikasi email berdasarkan alamat email.
 * Jalankan: node scripts/delete-unverified.js <email>
 *
 * Hanya bisa hapus user yang emailVerified = false (belum terverifikasi).
 * User yang sudah verified tidak akan dihapus oleh script ini.
 */
require('dotenv/config');
const { PrismaClient } = require('@prisma/client');
process.env.DATABASE_URL = process.env.DIRECT_URL || process.env.DATABASE_URL;
const prisma = new PrismaClient();

const targetEmail = process.argv[2];

if (!targetEmail) {
  console.error('Usage: node scripts/delete-unverified.js <email>');
  process.exit(1);
}

async function main() {
  const user = await prisma.user.findUnique({
    where: { email: targetEmail.toLowerCase().trim() },
    select: { id: true, name: true, email: true, emailVerified: true, createdAt: true },
  });

  if (!user) {
    console.error('User tidak ditemukan:', targetEmail);
    process.exit(1);
  }

  if (user.emailVerified) {
    console.error('User ini sudah terverifikasi — tidak bisa dihapus dengan script ini.');
    console.error('Gunakan prisma/delete.user.ts untuk user terverifikasi.');
    process.exit(1);
  }

  console.log('Menghapus user:');
  console.log(' Nama  :', user.name);
  console.log(' Email :', user.email);
  console.log(' Daftar:', user.createdAt.toISOString());

  // Hapus audit log dulu (tidak ada cascade karena actor bisa admin)
  await prisma.auditLog.deleteMany({ where: { actorId: user.id } });
  await prisma.user.delete({ where: { id: user.id } });
  console.log('\n✅ User berhasil dihapus. Orang ini bisa daftar ulang dengan email yang benar.');
}

main()
  .catch((err) => { console.error('ERROR:', err.message); process.exit(1); })
  .finally(() => prisma.$disconnect());
