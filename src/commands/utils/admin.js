// ARCHIVO admin.js
import db from '../../database/db.js';

export function getAdminRoles() {
  try {
    return JSON.parse(db.getConfig('ADMIN_ROLES') || '[]');
  } catch {
    return [];
  }
}

export function setAdminRoles(roles) {
  db.setConfig('ADMIN_ROLES', JSON.stringify(roles));
}

export function isAdmin(interaction) {
  // Owner siempre tiene permiso
  if (interaction.guild.ownerId === interaction.user.id) return true;

  const adminRoles = getAdminRoles();
  if (!adminRoles.length) return false;
  
  return interaction.member.roles.cache.some(r => 
    adminRoles.includes(r.id)
  );
}
