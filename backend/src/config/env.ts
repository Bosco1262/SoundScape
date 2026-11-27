import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: ['.env', '../.env'] });

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  WEB_ORIGIN: z.string().url().default('http://localhost:5173'),
  DEMO_MODE: z.enum(['true', 'false']).default('true').transform((value) => value === 'true'),
  MONGODB_URI: z.string().optional(),
  ADMIN_EMAILS: z.string().default(''),
  MAPTILER_API_KEY: z.string().default(''),
  MAPBOX_ACCESS_TOKEN: z.string().default(''),
  AMAP_WEB_KEY: z.string().default(''),
  AMAP_SECURITY_CODE: z.string().default(''),
  SPOTIFY_CLIENT_ID: z.string().default(''),
  SPOTIFY_CLIENT_SECRET: z.string().default(''),
  SPOTIFY_REDIRECT_URI: z.string().url().default('http://localhost:4000/v1/auth/music/spotify/callback'),
  TOKEN_ENCRYPTION_KEY: z.string().default(''),
  DEFAULT_MAP_STYLE_URL: z.string().url().default('https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json')
});

export const env = schema.parse(process.env);
export const isProduction = env.NODE_ENV === 'production';
