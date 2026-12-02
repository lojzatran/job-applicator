import { resolve } from 'path';
import {
  combineEnvSchemas,
  createEnv,
  rabbitmqEnvSchema,
  sharedEnvSchema,
} from '@apps/shared/env-utils';
import { z } from 'zod';

const workspaceEnvPath = resolve(process.cwd(), '.env');

const websiteEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1).optional(),
  STORAGE_DIR: z.string(),
});

export const env = createEnv({
  envPaths: [workspaceEnvPath],
  schema: combineEnvSchemas(
    combineEnvSchemas(sharedEnvSchema, rabbitmqEnvSchema),
    websiteEnvSchema,
  ),
});
