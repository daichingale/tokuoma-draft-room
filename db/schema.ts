import { sql } from 'drizzle-orm';
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
export const rooms=sqliteTable('rooms',{id:text('id').primaryKey(),data:text('data').notNull(),version:integer('version').notNull().default(0),expires:integer('expires').notNull()});
export const statsTransfer=sqliteTable('stats_transfer',{
 code:text('code').primaryKey(),
 source:text('source').notNull(),
 expires:integer('expires').notNull(),
 claimedBy:text('claimed_by'),
});
export const omayowaBoards=sqliteTable('omayowa_boards',{
 id:text('id').primaryKey(),
 name:text('name').notNull(),
 owner:text('owner').notNull(),
 lobby:text('lobby').notNull().default('{}'),
});
export const omayowaEntries=sqliteTable('omayowa_entries',{
 id:text('id').primaryKey(),
 boardId:text('board_id').notNull().references(()=>omayowaBoards.id),
 day:text('day').notNull(),
 player:text('player').notNull(),
 source:text('source').notNull(),
 points:integer('points').notNull(),
 mainFighter:integer('main_fighter'),
 note:text('note').notNull(),
 created:integer('created').notNull(),
 voided:integer('voided').notNull().default(0),
});

export const omayowaMatches=sqliteTable('omayowa_matches',{
 id:text('id').primaryKey(),
 boardId:text('board_id').notNull().references(()=>omayowaBoards.id),
 day:text('day').notNull(),
 first:text('first').notNull(),
 second:text('second').notNull(),
 winner:integer('winner'),
 stocks:integer('stocks'),
 heldAfter:integer('held_after'),
 lossFlags:integer('loss_flags').notNull().default(0),
 nextOpponent:text('next_opponent'),
 eventFlags:integer('event_flags').notNull().default(0),
 kind:text('kind').notNull().default('regular'),
 created:integer('created').notNull(),
 cancelled:integer('cancelled').notNull().default(0),
}, table=>[
 uniqueIndex('omayowa_one_active_match').on(table.boardId).where(sql`${table.winner} IS NULL AND ${table.cancelled}=0`),
 index('omayowa_match_history').on(table.boardId,table.day,table.created),
]);

export const omayowaFinals=sqliteTable('omayowa_finals',{
 boardId:text('board_id').notNull().references(()=>omayowaBoards.id),
 day:text('day').notNull(),
 closeId:text('close_id').notNull(),
 phase:text('phase').notNull().default('closed'),
 chicken:text('chicken'),
 stake:integer('stake'),
 invite:text('invite'),
}, table=>[primaryKey({columns:[table.boardId,table.day]})]);

export const communityProfiles=sqliteTable('community_profiles',{
 id:text('id').primaryKey(),
 owner:text('owner').notNull().unique(),
 name:text('name').notNull(),
 bio:text('bio').notNull(),
 details:text('details').notNull().default('{}'),
 stats:text('stats'),
 title:text('title'),
 roomKey:text('room_key').unique(),
 visits:integer('visits').notNull().default(0),
 milestones:text('milestones').notNull().default('[]'),
});
export const communityFriends=sqliteTable('community_friends',{
 profile:text('profile').notNull().references(()=>communityProfiles.id,{onDelete:'cascade'}),
 friend:text('friend').notNull().references(()=>communityProfiles.id,{onDelete:'cascade'}),
 created:integer('created').notNull(),
},table=>[primaryKey({columns:[table.profile,table.friend]}),index('community_friends_friend').on(table.friend)]);
export const communityProfileTitles=sqliteTable('community_profile_titles',{
 profile:text('profile').notNull().references(()=>communityProfiles.id),
 title:text('title').notNull(),
},table=>[primaryKey({columns:[table.profile,table.title]})]);
export const communityVisits=sqliteTable('community_visits',{
 key:text('key').primaryKey(),
 day:text('day').notNull(),
},table=>[index('community_visits_day').on(table.day)]);
export const communityIntroductions=sqliteTable('community_introductions',{
 author:text('author').notNull().references(()=>communityProfiles.id),
 target:text('target').notNull().references(()=>communityProfiles.id),
 body:text('body').notNull(),
 approved:integer('approved').notNull().default(0),
},table=>[primaryKey({columns:[table.author,table.target]}),index('community_introductions_target').on(table.target)]);
export const communityDiaries=sqliteTable('community_diaries',{
 id:text('id').primaryKey(),
 author:text('author').notNull().references(()=>communityProfiles.id),
 room:text('room').notNull(),
 round:integer('round').notNull(),
 card:text('card').notNull(),
 body:text('body').notNull(),
 created:integer('created').notNull(),
},table=>[uniqueIndex('community_diaries_author_round').on(table.author,table.room,table.round),
 index('community_diaries_created').on(table.created)]);

export const communityDiscordAccounts=sqliteTable('community_discord_accounts',{
 discordId:text('discord_id').primaryKey(),
 owner:text('owner').notNull().unique(),
});
export const communityDiscordSessions=sqliteTable('community_discord_sessions',{
 token:text('token').primaryKey(),
 owner:text('owner').notNull(),
 expires:integer('expires').notNull(),
},table=>[index('community_discord_sessions_expires').on(table.expires)]);

export const gachaParticipation=sqliteTable('gacha_participation',{
 player:text('player').notNull(),
 mode:text('mode').notNull(),
 event:text('event').notNull(),
},table=>[primaryKey({columns:[table.player,table.mode,table.event]})]);

export const gachaDraws=sqliteTable('gacha_draws',{
 player:text('player').notNull(),
 request:text('request').notNull(),
 item:text('item').notNull(),
 freeDay:text('free_day'),
},table=>[
 primaryKey({columns:[table.player,table.request]}),
 uniqueIndex('gacha_draws_player_free_day').on(table.player,table.freeDay),
 uniqueIndex('gacha_draws_player_item').on(table.player,table.item),
]);

export const gachaEquipment=sqliteTable('gacha_equipment',{
 player:text('player').notNull(),
 category:text('category').notNull(),
 item:text('item').notNull(),
},table=>[primaryKey({columns:[table.player,table.category]})]);

export const miniGameResults=sqliteTable('mini_game_results',{
 player:text('player').notNull(),
 id:text('id').notNull(),
 result:text('result').notNull(),
},table=>[primaryKey({columns:[table.player,table.id]})]);

export const fighterFlow=sqliteTable('fighter_flow',{
 id:integer('id').primaryKey(),
 data:text('data').notNull(),
 revision:integer('revision').notNull(),
});
