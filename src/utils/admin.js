// ARCHIVO admin.js
import db from '../database/db.js';

export async function getAdminRoles() {
  try {
    const roles = await db.getConfig('ADMIN_ROLES');
    return JSON.parse(roles || '[]');
  } catch {
    return [];
  }
}

export async function setAdminRoles(roles) {
  await db.setConfig('ADMIN_ROLES', JSON.stringify(roles));
}

export async function isAdmin(interaction) {
  // 1️⃣ Owner del servidor
  if (interaction.guild.ownerId === interaction.user.id) return true;

  // 2️⃣ Permiso nativo de Discord: Administrator
  if (interaction.member.permissions.has('Administrator')) return true;

  // 3️⃣ Roles configurados manualmente
  const adminRoles = await getAdminRoles();
  if (!adminRoles.length) return false;

  return interaction.member.roles.cache.some(r =>
    adminRoles.includes(r.id)
  );
}
