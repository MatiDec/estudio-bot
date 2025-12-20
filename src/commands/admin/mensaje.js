// ARCHIVO mensaje.js
import { SlashCommandBuilder } from 'discord.js';
import db from '../../database/db.js';
import { getAdminRoles, setAdminRoles, isAdmin } from '../../utils/admin.js';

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
          o.setName('fecha')
            .setDescription('Nueva fecha (YYYY-MM-DD HH:MM)')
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
    const adminRoles = await getAdminRoles();

    // Si no está configurado y no es setrol
    if (adminRoles.length === 0 && sub !== 'setrol') {
      return interaction.reply({
        content: '⚠️ El rol administrador aún no fue configurado. Usá /mensajes setrol',
        flags: 64
      });
    }

    // Si está configurado y no es admin
    if (adminRoles.length > 0 && !(await isAdmin(interaction))) {
      return interaction.reply({
        content: '🔒 No tenés permisos para usar este comando.',
        flags: 64
      });
    }

    if (sub === 'setrol') {
      const rol = interaction.options.getRole('rol');
      const rolesActuales = await getAdminRoles();

      const esOwner = interaction.guild.ownerId === interaction.user.id;
      const esAdministrador = interaction.member.permissions.has('Administrator');

      if (!esOwner && !esAdministrador) {
        return interaction.reply({
          content: '🔒 Solo el dueño del servidor o un administrador pueden configurar este rol.',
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
      await setAdminRoles(rolesActuales);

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
      
      // Parsear fecha en timezone de Argentina
      const [datePart, timePart] = fechaStr.split(' ');
      
      if (!datePart || !timePart || !/^\d{4}-\d{2}-\d{2}$/.test(datePart) || !/^\d{2}:\d{2}$/.test(timePart)) {
        return interaction.reply({
          content: '❌ Formato inválido. Usá: YYYY-MM-DD HH:MM (ej: 2025-12-20 15:07)',
          flags: 64
        });
      }

      // Crear la fecha en UTC y luego ajustar a Argentina
      // Si en Argentina queremos que sean las 15:18, en UTC son las 18:18 (UTC+3)
      const [year, month, day] = datePart.split('-').map(Number);
      const [hour, minute] = timePart.split(':').map(Number);
      
      // Crear fecha en UTC
      const fecha = new Date(Date.UTC(year, month - 1, day, hour + 3, minute, 0, 0));

      if (isNaN(fecha.getTime())) {
        return interaction.reply({
          content: '❌ Fecha inválida.',
          flags: 64
        });
      }

      // Verificar que sea fecha futura
      const ahora = new Date();
      if (fecha <= ahora) {
        return interaction.reply({
          content: '❌ La fecha debe ser futura.',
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

      await db.crearMensaje({
        contenido,
        canal_id: canal.id,
        fecha_envio: fecha.toISOString()
      });

      // Confirmar con la hora que se guardó
      const horaConfirmacion = `${datePart} ${timePart}`;

      return interaction.reply({
        content: `✅ Mensaje programado para: ${horaConfirmacion} (hora Argentina)`,
        flags: 64
      });
    }

    // 📋 LISTAR
    if (sub === 'listar') {
      const mensajes = await db.listarMensajes();

      if (mensajes.length === 0) {
        return interaction.reply({
          content: '🔭 No hay mensajes programados.',
          flags: 64
        });
      }

      const texto = mensajes
        .map(m => {
          // Convertir la fecha a hora argentina
          const fecha = new Date(m.fecha_envio);
          const fechaArgentina = fecha.toLocaleString('es-AR', {
            timeZone: 'America/Argentina/Buenos_Aires',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
          });
          
          return `• **#${m.id}**\n📨 ${m.contenido}\n📅 ${fechaArgentina}`;
        })
        .join('\n\n');

      return interaction.reply({
        content: `📢 **Mensajes activos:**\n${texto}`,
        flags: 64
      });
    }

    // ❌ BORRAR
    if (sub === 'borrar') {
      const id = interaction.options.getInteger('id');
      const res = await db.borrarMensaje(id);

      if (res.rowCount === 0) {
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
      const fechaStr = interaction.options.getString('fecha');

      let cambios = 0;

      if (contenido) {
        await db.editarMensaje(id, 'contenido', contenido);
        cambios++;
      }

      if (fechaStr) {
        const [datePart, timePart] = fechaStr.split(' ');
        
        if (!datePart || !timePart || !/^\d{4}-\d{2}-\d{2}$/.test(datePart) || !/^\d{2}:\d{2}$/.test(timePart)) {
          return interaction.reply({
            content: '❌ Formato inválido. Usá: YYYY-MM-DD HH:MM',
            flags: 64
          });
        }

        const [year, month, day] = datePart.split('-').map(Number);
        const [hour, minute] = timePart.split(':').map(Number);
        
        // Crear fecha en UTC sumando 3 horas (Argentina es UTC-3)
        const fecha = new Date(Date.UTC(year, month - 1, day, hour + 3, minute, 0, 0));

        if (isNaN(fecha.getTime())) {
          return interaction.reply({
            content: '❌ Fecha inválida.',
            flags: 64
          });
        }

        await db.editarMensaje(id, 'fecha_envio', fecha.toISOString());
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

      const mensajes = await db.listarMensajes();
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