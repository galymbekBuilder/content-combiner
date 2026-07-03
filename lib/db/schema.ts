import { pgTable, uuid, text, jsonb, timestamp, pgEnum } from 'drizzle-orm/pg-core';

export const jobStatusEnum = pgEnum('job_status', ['pending', 'processing', 'done', 'error']);
export const inputTypeEnum = pgEnum('input_type', ['text', 'url', 'youtube', 'audio']);

export const jobs = pgTable('jobs', {
  id: uuid('id').primaryKey().defaultRandom(),
  user_id: text('user_id'),
  status: jobStatusEnum('status').notNull().default('pending'),
  input_type: inputTypeEnum('input_type').notNull(),
  input_payload: jsonb('input_payload').notNull(),
  result: jsonb('result'),
  error: text('error'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
