// ARCHIVO admin.js
import db from '../../database/db.js';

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
  // Owner siempre tiene permiso
  if (interaction.guild.ownerId === interaction.user.id) return true;

  const adminRoles = await getAdminRoles();
  if (!adminRoles.length) return false;
  
  return interaction.member.roles.cache.some(r => 
    adminRoles.includes(r.id)
  );
}