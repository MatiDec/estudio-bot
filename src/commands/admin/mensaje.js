// ARCHIVO mensaje.js
import { SlashCommandBuilder } from 'discord.js';
import db from '../../database/db.js';
import { getAdminRoles, setAdminRoles, isAdmin } from '../utils/admin.js';

export default {
  data: new SlashCommandBuilder()
    .setName('mensajes')
    .setDescription('Gestionar mensajes programados')

    .addSubcommand(s =>
      s.setName('crear')
        .setDescription('Crear mensaje programado')
        .addStringOption(o =>
          o.setName('contenido')
            .setDescription('Contenido del mensaje')
            .setRequired(true)
        )
        .addChannelOption(o =>
          o.setName('canal')
            .setDescription('Canal destino')
            .setRequired(true)
        )
        .addStringOption(o =>
          o.setName('fecha')
            .setDescription('Fecha y hora (YYYY-MM-DD HH:MM)')
            .setRequired(true)
        )

    )

    .addSubcommand(s =>
      s.setName('listar')
        .setDescription('Listar mensajes activos')
    )

    .addSubcommand(s =>
      s.setName('borrar')
        .setDescription('Eliminar mensaje')
        .addIntegerOption(o =>
          o.setName('id')
            .setDescription('ID del mensaje')
            .setRequired(true)
        )
    )

    .addSubcommand(s =>
      s.setName('editar')
        .setDescription('Editar un mensaje programado')
        .addIntegerOption(o =>
          o.setName('id')
            .setDescription('ID del mensaje')
            .setRequired(true)
        )
        .addStringOption(o =>
          o.setName('contenido')
            .setDescription('Nuevo contenido')
        )
        .addStringOption(o =>
          o.setName('hora')
            .setDescription('Nueva hora HH:MM')
        )
        .addStringOption(o =>
          o.setName('dias')
            .setDescription('Nuevos días (0-6)')
        )
    )

    .addSubcommand(s =>
      s.setName('test')
        .setDescription('Enviar el mensaje ahora (prueba)')
        .addIntegerOption(o =>
          o.setName('id')
            .setDescription('ID del mensaje')
            .setRequired(true)
        )
    )


    .addSubcommand(s =>
      s.setName('setrol')
        .setDescription('Configurar rol administrador del bot')
        .addRoleOption(o =>
          o.setName('rol')
            .setDescription('Rol administrador')
            .setRequired(true)
          )
    ),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const adminRoles = getAdminRoles();

    // Si no está configurado y no es setrol
    if (adminRoles.length === 0 && sub !== 'setrol') {
      return interaction.reply({
        content: '⚠️ El rol administrador aún no fue configurado. Usá /mensajes setrol',
        flags: 64
      });
    }

    // Si está configurado y no es admin
    if (adminRoles.length > 0 && !isAdmin(interaction)) {
      return interaction.reply({
        content: '🔒 No tenés permisos para usar este comando.',
        flags: 64
      });
    }

    if (sub === 'setrol') {
      const rol = interaction.options.getRole('rol');
      const rolesActuales = getAdminRoles();

      // Primera vez → solo owner
      if (rolesActuales.length === 0) {
        if (interaction.guild.ownerId !== interaction.user.id) {
          return interaction.reply({
            content: '🔒 Solo el dueño del servidor puede configurar el rol inicial.',
            flags: 64
          });
        }
      }

      // Ya existe → solo admin
      else if (!isAdmin(interaction)) {
        return interaction.reply({
          content: '🔒 Solo un administrador puede modificar los roles.',
          flags: 64
        });
      }

      if (rolesActuales.includes(rol.id)) {
        return interaction.reply({
          content: '⚠️ Ese rol ya es administrador.',
          flags: 64
        });
      }

      rolesActuales.push(rol.id);
      setAdminRoles(rolesActuales);

      return interaction.reply({
        content: `✅ Rol administrador agregado: <@&${rol.id}>`,
          flags: 64
      });
    }

    // ➕ CREAR
    if (sub === 'crear') {

      const contenido = interaction.options.getString('contenido');
      const canal = interaction.options.getChannel('canal');

      const fechaStr = interaction.options.getString('fecha');
      const fecha = new Date(fechaStr.replace(' ', 'T'));

      if (isNaN(fecha.getTime()) || fecha < new Date()) {
        return interaction.reply({
          content: '❌ Fecha inválida o pasada.',
          flags: 64
        });
      }

      if (!canal.permissionsFor(interaction.guild.members.me)
        ?.has(['ViewChannel', 'SendMessages'])) {

        return interaction.reply({
          content: '❌ No tengo permisos para enviar mensajes en ese canal.',
          flags: 64
        });
      }

      db.crearMensaje({
        contenido,
        canal_id: canal.id,
        fecha_envio: fecha.toISOString()
      });

      return interaction.reply({
        content: '✅ Mensaje programado correctamente.',
        flags: 64
      });
    }

    // 📋 LISTAR
    if (sub === 'listar') {
      const mensajes = db.listarMensajes();

      if (mensajes.length === 0) {
        return interaction.reply({
          content: '📭 No hay mensajes programados.',
          flags: 64
        });
      }

      const texto = mensajes
        .map(m =>
          `• **#${m.id}**
        📨 ${m.contenido}
        📅 ${new Date(m.fecha_envio).toLocaleString('es-AR')}`
        ).join('\n');

      return interaction.reply({
        content: `📢 **Mensajes activos:**\n${texto}`,
        flags: 64
      });
    }

    // ❌ BORRAR
    if (sub === 'borrar') {
      const id = interaction.options.getInteger('id');
      const res = db.borrarMensaje(id);

      if (res.changes === 0) {
        return interaction.reply({
          content: '❌ No existe un mensaje con ese ID.',
          flags: 64
        });
      }

      return interaction.reply({
        content: '🗑️ Mensaje eliminado.',
        flags: 64
      });
    }

    // ✏️ EDITAR
    if (sub === 'editar') {
      const id = interaction.options.getInteger('id');
      const contenido = interaction.options.getString('contenido');
      const hora = interaction.options.getString('hora');
      const dias = interaction.options.getString('dias');

      let cambios = 0;

      if (hora && !/^\d{2}:\d{2}$/.test(hora)) {
        return interaction.reply({
          content: '❌ Hora inválida. Usá HH:MM',
          flags: 64
        });
      }

      if (dias && !/^[0-6](,[0-6])*$/.test(dias)) {
        return interaction.reply({
          content: '❌ Días inválidos.',
          flags: 64
        });
      }

      if (contenido) {
        db.editarMensaje(id, 'contenido', contenido);
        cambios++;
      }

      if (hora) {
        db.editarMensaje(id, 'hora', hora);
        cambios++;
      }

      if (dias) {
        db.editarMensaje(id, 'dias', dias);
        cambios++;
      }

      if (cambios === 0) {
        return interaction.reply({
          content: '⚠️ No se indicó ningún cambio.',
          flags: 64
        });
      }

      return interaction.reply({
        content: '✅ Mensaje actualizado correctamente.',
        flags: 64
      });
    }

    // 🧪 TEST
    if (sub === 'test') {
      const id = interaction.options.getInteger('id');

      const mensajes = db.listarMensajes();
      const msg = mensajes.find(m => m.id === id);

      if (!msg) {
        return interaction.reply({
          content: '❌ Mensaje no encontrado.',
          flags: 64
        });
      }

      const canal = interaction.client.channels.cache.get(msg.canal_id);

      if (!canal) {
        return interaction.reply({
          content: '❌ El canal no existe o no es accesible.',
          flags: 64
        });
      }

      await canal.send(`🧪 **TEST**\n${msg.contenido}`);

      return interaction.reply({
        content: '✅ Mensaje enviado en modo prueba.',
        flags: 64
      });
    }
  }
};
