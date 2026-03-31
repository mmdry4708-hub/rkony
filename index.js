const { Client, GatewayIntentBits } = require('discord.js');
const { joinVoiceChannel, createAudioPlayer, createAudioResource, AudioPlayerStatus } = require('@discordjs/voice');
const play = require('play-dl');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

const queues = new Map();

client.on('ready', () => {
  console.log(`✅ Logged in as ${client.user.tag}`);
});

client.on('messageCreate', async (message) => {
  if (message.author.bot) return;

  const args = message.content.split(" ");
  const command = args[0];

  const serverQueue = queues.get(message.guild.id);

  // 🎵 تشغيل (!ش)
  if (command === "!ش") {
    const query = args.slice(1).join(" ");
    if (!query) return message.reply("❌ حط اسم أو رابط الأغنية");

    const voiceChannel = message.member.voice.channel;
    if (!voiceChannel) return message.reply("❌ لازم تدخل روم صوتي");

    let song;

    if (play.yt_validate(query) === "video") {
      const video = await play.video_info(query);
      song = {
        title: video.video_details.title,
        url: video.video_details.url
      };
    } else {
      const result = await play.search(query, { limit: 1 });
      song = {
        title: result[0].title,
        url: result[0].url
      };
    }

    if (!serverQueue) {
      const queue = {
        voiceChannel,
        connection: null,
        player: createAudioPlayer(),
        songs: [],
        loop: false
      };

      queues.set(message.guild.id, queue);
      queue.songs.push(song);

      const connection = joinVoiceChannel({
        channelId: voiceChannel.id,
        guildId: message.guild.id,
        adapterCreator: message.guild.voiceAdapterCreator
      });

      queue.connection = connection;
      connection.subscribe(queue.player);

      playSong(message.guild, queue.songs[0]);

      message.reply(`🎶 شغلت: **${song.title}**`);
    } else {
      serverQueue.songs.push(song);
      message.reply(`➕ انضافت: **${song.title}**`);
    }
  }

  // ⏭️ سكب (!س)
  if (command === "!س") {
    if (!serverQueue) return message.reply("❌ ما في أغنية");

    serverQueue.player.stop();
    message.reply("⏭️ تم السكب");
  }

  // 🔁 تكرار (!كرر)
  if (command === "!كرر") {
    if (!serverQueue) return message.reply("❌ ما في أغنية");

    serverQueue.loop = !serverQueue.loop;
    message.reply(serverQueue.loop ? "🔁 تم تفعيل التكرار" : "⏹️ تم إيقاف التكرار");
  }

  // ⏹️ خروج (!وقف)
  if (command === "!وقف") {
    if (!serverQueue) return;

    serverQueue.songs = [];
    serverQueue.player.stop();
    serverQueue.connection.destroy();
    queues.delete(message.guild.id);

    message.reply("🛑 تم إيقاف البوت");
  }
});

async function playSong(guild, song) {
  const queue = queues.get(guild.id);

  if (!song) {
    queue.connection.destroy();
    queues.delete(guild.id);
    return;
  }

  const stream = await play.stream(song.url);
  const resource = createAudioResource(stream.stream, {
    inputType: stream.type
  });

  queue.player.play(resource);

  queue.player.once(AudioPlayerStatus.Idle, () => {
    if (!queue.loop) queue.songs.shift();
    playSong(guild, queue.songs[0]);
  });
}

client.login(process.env.TOKEN);