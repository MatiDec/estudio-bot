// ARCHIVO db.js
import pg from 'pg';
import 'dotenv/config';

const { Pool } = pg;

// Helper para convertir fecha a timestamp de Argentina
function toArgentinaTimestamp(dateString) {
  // Si viene en formato "YYYY-MM-DD HH:MM", convertir a fecha de Argentina
  if (dateString.includes(' ')) {
    const [date, time] = dateString.split(' ');
    dateString = `${date}T${time}:00-03:00`;
  }
  return new Date(dateString).toISOString();
}

// Helper para obtener la hora actual de Argentina
function nowArgentina() {
  return new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Argentina/Buenos_Aires' }));
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Inicializar tablas
async function inicializarDB() {
  const client = await pool.connect();
  
  try {
    // Tabla de configuración
    await client.query(`
      CREATE TABLE IF NOT EXISTS config (
        clave TEXT PRIMARY KEY,
        valor TEXT
      )
    `);

    // Tabla de tareas
    await client.query(`
      CREATE TABLE IF NOT EXISTS tareas (
        id SERIAL PRIMARY KEY,
        user_id TEXT,
        descripcion TEXT,
        fecha_limite TIMESTAMPTZ,
        estado TEXT DEFAULT 'pendiente'
      )
    `);

    // Tabla de recordatorios
    await client.query(`
      CREATE TABLE IF NOT EXISTS recordatorios (
        id SERIAL PRIMARY KEY,
        tarea_id INTEGER,
        user_id TEXT,
        mensaje TEXT,
        fecha TIMESTAMPTZ,
        enviado INTEGER DEFAULT 0
      )
    `);

    // Tabla de mensajes programados
    await client.query(`
      CREATE TABLE IF NOT EXISTS mensajes (
        id SERIAL PRIMARY KEY,
        contenido TEXT,
        canal_id TEXT,
        fecha_envio TIMESTAMPTZ,
        enviado INTEGER DEFAULT 0
      )
    `);

    console.log('✅ Base de datos PostgreSQL inicializada (UTC-3)');
  } catch (err) {
    console.error('❌ Error inicializando DB:', err);
    throw err;
  } finally {
    client.release();
  }
}

// Ejecutar inicialización
await inicializarDB();

/* =========================
   FUNCIONES
========================= */
export default {
  /* config */
  setConfig: async (k, v) => {
    const client = await pool.connect();
    try {
      await client.query(
        `INSERT INTO config (clave, valor) VALUES ($1, $2)
         ON CONFLICT (clave) DO UPDATE SET valor = $2`,
        [k, v]
      );
    } finally {
      client.release();
    }
  },

  getConfig: async (k) => {
    const client = await pool.connect();
    try {
      const result = await client.query(
        `SELECT valor FROM config WHERE clave = $1`,
        [k]
      );
      return result.rows[0]?.valor;
    } finally {
      client.release();
    }
  },

  /* tareas */
  crearTarea: async (u, d, f) => {
    const client = await pool.connect();
    try {
      const result = await client.query(
        `INSERT INTO tareas (user_id, descripcion, fecha_limite)
         VALUES ($1, $2, $3) RETURNING id`,
        [u, d, f]
      );
      return result.rows[0].id;
    } finally {
      client.release();
    }
  },

  obtenerTareas: async (u) => {
    const client = await pool.connect();
    try {
      const result = await client.query(
        `SELECT * FROM tareas WHERE user_id = $1`,
        [u]
      );
      return result.rows;
    } finally {
      client.release();
    }
  },

  completarTarea: async (u, id) => {
    const client = await pool.connect();
    try {
      const result = await client.query(
        `UPDATE tareas SET estado = 'completada' 
         WHERE id = $1 AND user_id = $2`,
        [id, u]
      );
      return result.rowCount;
    } finally {
      client.release();
    }
  },

  eliminarTarea: async (u, id) => {
    const client = await pool.connect();
    try {
      const result = await client.query(
        `DELETE FROM tareas WHERE id = $1 AND user_id = $2`,
        [id, u]
      );
      return result.rowCount;
    } finally {
      client.release();
    }
  },

  actualizarTarea: async (u, id, campos) => {
    const client = await pool.connect();
    try {
      const sets = Object.keys(campos).map((k, i) => `${k} = $${i + 1}`).join(', ');
      const values = [...Object.values(campos), id, u];
      
      const result = await client.query(
        `UPDATE tareas SET ${sets} WHERE id = $${values.length - 1} AND user_id = $${values.length}`,
        values
      );
      return result.rowCount;
    } finally {
      client.release();
    }
  },

  cancelarRecordatoriosTarea: async (tareaId) => {
    const client = await pool.connect();
    try {
      const result = await client.query(
        `DELETE FROM recordatorios WHERE tarea_id = $1`,
        [tareaId]
      );
      return result.rowCount;
    } finally {
      client.release();
    }
  },

  /* recordatorios */
  crearRecordatorio: async (t, u, m, f) => {
    const client = await pool.connect();
    try {
      await client.query(
        `INSERT INTO recordatorios (tarea_id, user_id, mensaje, fecha, enviado)
         VALUES ($1, $2, $3, $4, 0)`,
        [t, u, m, f]
      );
    } finally {
      client.release();
    }
  },

  recordatoriosPendientes: async () => {
    const client = await pool.connect();
    try {
      const result = await client.query(
        `SELECT * FROM recordatorios
         WHERE enviado = 0 
         AND fecha AT TIME ZONE 'America/Argentina/Buenos_Aires' <= NOW() AT TIME ZONE 'America/Argentina/Buenos_Aires'`
      );
      return result.rows;
    } finally {
      client.release();
    }
  },

  marcarRecordatorio: async (id) => {
    const client = await pool.connect();
    try {
      await client.query(
        `UPDATE recordatorios SET enviado = 1 WHERE id = $1`,
        [id]
      );
    } finally {
      client.release();
    }
  },

  /* mensajes */
  crearMensaje: async (d) => {
    const client = await pool.connect();
    try {
      await client.query(
        `INSERT INTO mensajes (contenido, canal_id, fecha_envio)
         VALUES ($1, $2, $3)`,
        [d.contenido, d.canal_id, d.fecha_envio]
      );
    } finally {
      client.release();
    }
  },

  listarMensajes: async () => {
    const client = await pool.connect();
    try {
      const result = await client.query(
        `SELECT * FROM mensajes WHERE enviado = 0 ORDER BY fecha_envio`
      );
      return result.rows;
    } finally {
      client.release();
    }
  },

  editarMensaje: async (id, campo, valor) => {
    const camposPermitidos = ['contenido', 'fecha_envio', 'activo', 'canal_id'];

    if (!camposPermitidos.includes(campo)) {
      throw new Error(`Campo inválido: ${campo}`);
    }

    const client = await pool.connect();
    try {
      const result = await client.query(
        `UPDATE mensajes SET ${campo} = $1 WHERE id = $2`,
        [valor, id]
      );
      return result.rowCount;
    } finally {
      client.release();
    }
  },

  borrarMensaje: async (id) => {
    const client = await pool.connect();
    try {
      const result = await client.query(
        `DELETE FROM mensajes WHERE id = $1`,
        [id]
      );
      return result;
    } finally {
      client.release();
    }
  },

  marcarMensajeEnviado: async (id) => {
    const client = await pool.connect();
    try {
      await client.query(
        `UPDATE mensajes SET enviado = 1 WHERE id = $1`,
        [id]
      );
    } finally {
      client.release();
    }
  },

  mensajesPendientes: async () => {
    const client = await pool.connect();
    try {
      const result = await client.query(
        `SELECT * FROM mensajes
         WHERE enviado = 0 
         AND fecha_envio AT TIME ZONE 'America/Argentina/Buenos_Aires' <= NOW() AT TIME ZONE 'America/Argentina/Buenos_Aires'`
      );
      return result.rows;
    } finally {
      client.release();
    }
  }
};