// ARCHIVO tarea.js
import { SlashCommandBuilder } from 'discord.js';
import db from '../../database/db.js';

export default {
  data: new SlashCommandBuilder()
    .setName('tarea')
    .setDescription('Gestión de tareas personales')

    // ➕ CREAR
    .addSubcommand(sub =>
      sub.setName('crear')
        .setDescription('Crear una tarea')
        .addStringOption(o =>
          o.setName('descripcion')
            .setDescription('Descripción')
            .setRequired(true)
        )
        .addStringOption(o =>
          o.setName('fecha_limite')
            .setDescription('YYYY-MM-DD')
            .setRequired(true)
        )
        .addBooleanOption(o =>
          o.setName('recordatorios')
            .setDescription('Activar recordatorios (3 y 1 día antes)')
        )
    )

    // 📋 LISTAR
    .addSubcommand(sub =>
      sub.setName('listar')
        .setDescription('Listar tus tareas')
    )

    // ✏️ EDITAR
    .addSubcommand(sub =>
      sub.setName('editar')
        .setDescription('Editar una tarea')
        .addIntegerOption(o =>
          o.setName('id')
            .setDescription('ID de la tarea')
            .setRequired(true)
        )
        .addStringOption(o =>
          o.setName('descripcion')
            .setDescription('Nueva descripción de la tarea')
        )
        .addStringOption(o =>
          o.setName('fecha_limite')
            .setDescription('Nueva fecha límite (YYYY-MM-DD)')
        )
    )

    // ✅ COMPLETAR
    .addSubcommand(sub =>
      sub.setName('completar')
        .setDescription('Marcar tarea como completada')
        .addIntegerOption(o =>
          o.setName('id')
            .setDescription('ID de la tarea')
            .setRequired(true)
        )
    ),

  async execute(interaction) {
    await interaction.deferReply({ flags: 64 });

    const sub = interaction.options.getSubcommand();
    const userId = interaction.user.id;

    // ➕ CREAR
    if (sub === 'crear') {
      const desc = interaction.options.getString('descripcion').trim();
      const fechaStr = interaction.options.getString('fecha_limite');
      const recordatorios = interaction.options.getBoolean('recordatorios');

      const fecha = new Date(fechaStr + 'T00:00:00');

      if (isNaN(fecha.getTime())) {
        return interaction.editReply('❌ Fecha inválida. Usá YYYY-MM-DD');
      }

      if (fecha < new Date()) {
        return interaction.editReply('❌ La fecha no puede ser pasada.');
      }

      const id = await db.crearTarea(userId, desc, fecha.toISOString());

      if (recordatorios) {
        const unDia = new Date(fecha);
        unDia.setDate(unDia.getDate() - 1);

        if (unDia > new Date()) {
          await db.crearRecordatorio(
            id,
            userId,
            `⏰ Tarea: ${desc}`,
            unDia.toISOString()
          );
        }
      }

      return interaction.editReply(`✅ Tarea creada (#${id})`);
    }

    // 📋 LISTAR
    if (sub === 'listar') {
      const todasLasTareas = await db.obtenerTareas(userId);
      const tareas = todasLasTareas.filter(t => t.estado === 'pendiente');

      if (!tareas.length) {
        return interaction.editReply('🔭 No tenés tareas pendientes.');
      }

      const texto = tareas.map((t, i) =>
        `**${i + 1}.** ${t.descripcion} *(ID: ${t.id})*\n📅 ${new Date(t.fecha_limite).toLocaleDateString('es-AR')}`
      ).join('\n\n');

      return interaction.editReply(texto);
    }

    // ✏️ EDITAR
    if (sub === 'editar') {
      const id = interaction.options.getInteger('id');
      const desc = interaction.options.getString('descripcion');
      const fechaStr = interaction.options.getString('fecha_limite');

      const cambios = {};

      if (desc) {
        cambios.descripcion = desc.trim();
      }

      if (fechaStr) {
        const fecha = new Date(fechaStr + 'T00:00:00');

        if (isNaN(fecha.getTime())) {
          return interaction.editReply('❌ Fecha inválida. Usá YYYY-MM-DD');
        }

        cambios.fecha_limite = fecha.toISOString();
      }

      if (!Object.keys(cambios).length) {
        return interaction.editReply('⚠️ No se indicó ningún cambio.');
      }

      const result = await db.actualizarTarea(userId, id, cambios);

      if (result === 0) {
        return interaction.editReply('❌ No existe una tarea con ese ID.');
      }

      return interaction.editReply('✅ Tarea actualizada correctamente.');
    }

    // ✅ COMPLETAR
    if (sub === 'completar') {
      const id = interaction.options.getInteger('id');

      const res = await db.completarTarea(userId, id);

      if (res === 0) {
        return interaction.editReply('❌ No existe una tarea pendiente con ese ID.');
      }

      await db.cancelarRecordatoriosTarea(id);

      return interaction.editReply('🎉 Tarea completada.');
    }
  }
};