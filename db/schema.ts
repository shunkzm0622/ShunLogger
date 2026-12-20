import {sqliteTable,integer,text,index,uniqueIndex,primaryKey} from 'drizzle-orm/sqlite-core';

export const runs = sqliteTable('logger_runs', {
  seq: integer('seq').primaryKey({ autoIncrement:true }),
  owner:text('owner').notNull(),
  runId:text('run_id').notNull(),
  started:integer('started').notNull(),
  output:text('output').notNull(),
  loggerCount:integer('logger_count').notNull(),
  readings:integer('readings').notNull(),
  demo:integer('demo').notNull()
}, t=>[index('runs_history').on(t.owner,t.seq),uniqueIndex('runs_id').on(t.owner,t.runId)]);
export const results = sqliteTable('logger_results',{
  owner:text('owner').notNull(),
  runId:text('run_id').notNull(),
  finished:integer('finished').notNull(),
  status:text('status').notNull(),
  elapsed:integer('elapsed').notNull()
}, t=>[primaryKey({columns:[t.owner,t.runId]})]);
