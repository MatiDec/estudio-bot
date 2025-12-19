// ARCHIVO deploy-commands.js
import { REST, Routes } from 'discord.js';
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const commands = [];
const commandsPath = path.join(__dirname, 'commands');

async function cargarComandos(dir) {
  for (const file of fs.readdirSync(dir)) {
    const fullPath = path.join(dir, file);

    if (fs.statSync(fullPath).isDirectory()) {
      await cargarComandos(fullPath);
      continue;
    }

    if (!file.endsWith('.js')) continue;

    try {
      const commandPath = pathToFileURL(fullPath).href;
      const { default: command } = await import(commandPath);

      if (!command?.data) {
        console.log(`⚠️ ${file} no exporta data`);
        continue;
      }

      commands.push(command.data.toJSON());
      console.log(`✅ Cargado /${command.data.name}`);
    } catch (err) {
      console.error(`❌ Error en ${file}: ${err.message}`);
    }
  }
}

await cargarComandos(commandsPath);

const rest = new REST({ version: '10' })
  .setToken(process.env.DISCORD_TOKEN);

console.log(`⏳ Registrando ${commands.length} comandos slash...`);

await rest.put(
  Routes.applicationCommands(process.env.CLIENT_ID),
  { body: commands }
);

console.log('✅ Comandos registrados correctamente');
