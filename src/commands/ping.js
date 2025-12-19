import { SlashCommandBuilder } from 'discord.js';

export default {
  data: new SlashCommandBuilder()
    .setName('ping')
    .setDescription('Comprueba si el bot responde'),

  async execute(interaction) {
    await interaction.reply('🏓 Pong!');
  }
};
