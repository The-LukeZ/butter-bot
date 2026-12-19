import {
  Client,
  Events,
  GatewayIntentBits,
  Options,
  type GuildMember,
  type PartialGuildMember,
} from "discord.js";

const token = Bun.env.DISCORD_TOKEN;
const guildId = Bun.env.GUILD_ID;
const butterRoleId = Bun.env.TARGET_ROLE_ID;
const targetNick = Bun.env.TARGET_NICK ?? "butter";

if (!token || !guildId || !butterRoleId) {
  throw new Error(
    "Missing DISCORD_TOKEN, GUILD_ID, or TARGET_ROLE_ID in environment.",
  );
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
  makeCache: Options.cacheWithLimits({
    ...Options.DefaultMakeCacheSettings,
    MessageManager: 0,
    ReactionManager: 0,
    PresenceManager: 0,
  }),
});

async function enforceButter(member: GuildMember | PartialGuildMember | null) {
  if (!member || member.user?.bot) return;

  // 1. Enforce nickname
  if (targetNick && member.nickname !== targetNick) {
    try {
      await member.setNickname(targetNick, "Butter enforcement");
    } catch (err: unknown) {
      const code = (err as { code?: number } | null)?.code;
      if (code !== 50013) {
        console.warn(`Failed to rename ${member.user?.tag ?? member.id}:`, err);
      }
    }
  }

  // 2. Enforce "butter" role
  if (butterRoleId && !member.roles.cache.has(butterRoleId)) {
    try {
      await member.roles.add(butterRoleId, "Butter enforcement");
    } catch (err: unknown) {
      const code = (err as { code?: number } | null)?.code;
      if (code !== 50013) {
        console.warn(
          `Failed to add role to ${member.user?.tag ?? member.id}:`,
          err,
        );
      }
    }
  }
}

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}`);

  const guild = await readyClient.guilds.fetch(guildId);
  const members = await guild.members.fetch();

  for (const [, member] of members) {
    await enforceButter(member);
    await Bun.sleep(350);
  }

  console.log("Initial butter sweep complete.");
});

client.on(Events.GuildMemberAdd, async (member) => {
  if (member.guild.id !== guildId) return;
  await enforceButter(member);
});

client.on(Events.GuildMemberUpdate, async (_oldMember, newMember) => {
  if (newMember.guild.id !== guildId) return;

  const missingRole = !newMember.roles.cache.has(butterRoleId);
  const wrongNick = newMember.nickname !== targetNick;

  if (wrongNick || missingRole) {
    await enforceButter(newMember);
  }
});

client.login(token);
