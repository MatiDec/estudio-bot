// ARCHIVO reminders.js
import db from '../database/db.js';
const TZ = 'America/Argentina/Buenos_Aires';

function ahoraArgentina() {
  return new Date(
    new Date().toLocaleString('en-US', { timeZone: TZ })
  );
}

export default function iniciarScheduler(client) {
  setInterval(async () => {
    /* RECORDATORIOS */
    for (const r of db.recordatoriosPendientes()) {
      try {
        const user = await client.users.fetch(r.user_id);
        await user.send(`⏰ ${r.mensaje}`);
        db.marcarRecordatorio(r.id);
      } catch {}
    }

    /* MENSAJES PROGRAMADOS */
    const ahora = ahoraArgentina();
    const minutoActual = ahora.getHours() * 60 + ahora.getMinutes();
    const dia = ahora.getDay().toString();

    /* MENSAJES PROGRAMADOS */
    for (const m of db.mensajesPendientes()) {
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
        db.marcarMensajeEnviado(m.id);

        console.log(`✅ Mensaje #${m.id} enviado`);

      } catch (err) {
        console.error(
          `❌ Error enviando mensaje #${m.id}`,
          err.code || err
        );
      }
    }

  }, 60_000);
}
