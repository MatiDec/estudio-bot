// ARCHIVO index.js
import { Client, GatewayIntentBits, Collection } from 'discord.js';
import { config } from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import iniciarScheduler from './scheduler/reminders.js';

config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

client.commands = new Collection();

// 🔹 Cargar comandos (con subcarpetas)
async function cargarComandos(dir) {
  for (const file of fs.readdirSync(dir)) {
    const fullPath = path.join(dir, file);

    if (fs.statSync(fullPath).isDirectory()) {
      await cargarComandos(fullPath);
      continue;
    }

    if (!file.endsWith('.js')) continue;

    const commandPath = pathToFileURL(fullPath).href;
    const { default: command } = await import(commandPath);

    // ⚠️ Comprobamos que tenga .data y .name
    if (!command || !command.data || !command.data.name) {
      console.warn(`⚠️ El archivo ${file} no exporta un comando válido (falta "data.name"). Se ignora.`);
      continue;
    }

    client.commands.set(command.data.name, command);
  }
}


await cargarComandos(path.join(__dirname, 'commands'));

client.once('clientReady', () => {
  console.log(`🤖 Bot conectado como ${client.user.tag}`);
  iniciarScheduler(client);
});

client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand()) return;

  const command = client.commands.get(interaction.commandName);
  if (!command) return;

  try {
    await command.execute(interaction);
  } catch (err) {
    console.error(err);

    if (interaction.deferred || interaction.replied) {
      await interaction.editReply('❌ Error ejecutando el comando');
    } else {
      await interaction.reply({
        content: '❌ Error ejecutando el comando',
        flags: 64
      });
    }
  }
});

client.login(process.env.DISCORD_TOKEN);
