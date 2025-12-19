// ARCHIVO db.js
import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database(path.join(__dirname, '../../data/bot.db'));

/* =========================
   CONFIGURACIÓN GLOBAL
========================= */
db.prepare(`
CREATE TABLE IF NOT EXISTS config (
  clave TEXT PRIMARY KEY,
  valor TEXT
)
`).run();

/* =========================
   TAREAS
========================= */
db.prepare(`
CREATE TABLE IF NOT EXISTS tareas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT,
  descripcion TEXT,
  fecha_limite DATETIME,
  estado TEXT DEFAULT 'pendiente'
)
`).run();

/* =========================
   RECORDATORIOS
========================= */
db.prepare(`
CREATE TABLE IF NOT EXISTS recordatorios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tarea_id INTEGER,
  user_id TEXT,
  mensaje TEXT,
  fecha DATETIME,
  enviado INTEGER DEFAULT 0
)
`).run();

/* =========================
   MENSAJES PROGRAMADOS
========================= */
db.prepare(`
CREATE TABLE IF NOT EXISTS mensajes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contenido TEXT,
  canal_id TEXT,
  fecha_envio DATETIME,
  enviado INTEGER DEFAULT 0
)
`).run();


/* =========================
   FUNCIONES
========================= */
export default {
  /* config */
  setConfig: (k, v) =>
    db.prepare(`INSERT OR REPLACE INTO config VALUES (?,?)`).run(k, v),
  getConfig: k =>
    db.prepare(`SELECT valor FROM config WHERE clave=?`).get(k)?.valor,

  /* tareas */
  crearTarea: (u, d, f) =>
  db.prepare(`
    INSERT INTO tareas (user_id, descripcion, fecha_limite)
    VALUES (?,?,?)
  `).run(u, d, f).lastInsertRowid,

  obtenerTareas: u =>
    db.prepare(`SELECT * FROM tareas WHERE user_id=?`).all(u),

  completarTarea: (u, id) =>
    db.prepare(`UPDATE tareas SET estado='completada' WHERE id=? AND user_id=?`)
      .run(id, u).changes,

  eliminarTarea: (u, id) =>
    db.prepare(`DELETE FROM tareas WHERE id=? AND user_id=?`)
      .run(id, u).changes,
  actualizarTarea: (u, id, campos) => {
    const sets = Object.keys(campos).map(k => `${k}=?`).join(',');
    const values = Object.values(campos);
    return db.prepare(
      `UPDATE tareas SET ${sets} WHERE id=? AND user_id=?`
    ).run(...values, id, u).changes;
  },

  cancelarRecordatoriosTarea: (tareaId) =>
    db.prepare(
      `DELETE FROM recordatorios WHERE tarea_id=?`
    ).run(tareaId),

  /* recordatorios */
  crearRecordatorio: (t, u, m, f) =>
    db.prepare(`INSERT INTO recordatorios VALUES (NULL,?,?,?, ?,0)`)
      .run(t, u, m, f),

  recordatoriosPendientes: () =>
    db.prepare(`
      SELECT * FROM recordatorios
      WHERE enviado=0 AND datetime(fecha)<=datetime('now')
    `).all(),

  marcarRecordatorio: id =>
    db.prepare(`UPDATE recordatorios SET enviado=1 WHERE id=?`).run(id),

  /* mensajes */
  crearMensaje: d =>
    db.prepare(`
      INSERT INTO mensajes (contenido, canal_id, fecha_envio)
      VALUES (?,?,?)
    `).run(d.contenido, d.canal_id, d.fecha_envio),

  listarMensajes: () =>
    db.prepare(`SELECT * FROM mensajes WHERE enviado=0`).all(),

  editarMensaje: (id, campo, valor) => {
    const camposPermitidos = [
      'contenido',
      'fecha_envio',
      'activo',
      'canal_id'
    ];

    if (!camposPermitidos.includes(campo)) {
      throw new Error(`Campo inválido: ${campo}`);
    }

    return db.prepare(
      `UPDATE mensajes SET ${campo}=? WHERE id=?`
    ).run(valor, id).changes;
  },

  borrarMensaje: id =>
    db.prepare(`DELETE FROM mensajes WHERE id=?`).run(id),

  marcarMensajeEnviado: id =>
    db.prepare(`UPDATE mensajes SET enviado=1 WHERE id=?`).run(id),

  mensajesPendientes: () =>
    db.prepare(`
      SELECT * FROM mensajes
      WHERE enviado=0 AND datetime(fecha_envio)<=datetime('now')
    `).all(),

      
};
