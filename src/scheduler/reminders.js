// ARCHIVO reminders.js
import db from '../database/db.js';

export default function iniciarScheduler(client) {
  setInterval(async () => {
    try {
      /* RECORDATORIOS */
      const recordatorios = await db.recordatoriosPendientes();
      
      for (const r of recordatorios) {
        try {
          const user = await client.users.fetch(r.user_id);
          await user.send(`⏰ ${r.mensaje}`);
          await db.marcarRecordatorio(r.id);
        } catch (err) {
          console.error(`❌ Error enviando recordatorio #${r.id}:`, err.message);
        }
      }

      /* MENSAJES PROGRAMADOS */
      const mensajes = await db.mensajesPendientes();
      
      for (const m of mensajes) {
        try {
          const canal = await client.channels.fetch(m.canal_id).catch(() => null);

          if (!canal) {
            console.warn(`⚠️ Canal ${m.canal_id} no encontrado`);
            continue;
          }

          if (!canal.isTextBased()) {
            console.warn(`⚠️ Canal ${m.canal_id} no es de texto`);
            continue;
          }

          const permisos = canal.permissionsFor(canal.guild.members.me);

          if (!permisos || !permisos.has(['ViewChannel', 'SendMessages'])) {
            console.warn(`🔒 Sin permisos en canal ${m.canal_id}`);
            continue;
          }

          await canal.send(m.contenido);
          await db.marcarMensajeEnviado(m.id);

          console.log(`✅ Mensaje #${m.id} enviado`);

        } catch (err) {
          console.error(
            `❌ Error enviando mensaje #${m.id}:`,
            err.code || err.message
          );
        }
      }

    } catch (err) {
      console.error('❌ Error en scheduler:', err);
    }
  }, 60_000); // Revisar cada minuto
}