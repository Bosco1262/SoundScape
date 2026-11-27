import { z } from 'zod';

export const marketSchema = z.enum(['cn', 'global']);
export const roleSchema = z.enum(['listener', 'moderator', 'admin']);
export const positionSchema = z.tuple([
  z.number().min(-180).max(180),
  z.number().min(-90).max(90)
]);

export const polygonGeometrySchema = z.object({
  type: z.literal('polygon'),
  coordinates: z.array(z.array(positionSchema).min(4)).min(1)
});
export const circleGeometrySchema = z.object({
  type: z.literal('circle'),
  center: positionSchema,
  radius: z.number().min(20).max(50_000)
});
export const regionGeometrySchema = z.discriminatedUnion('type', [
  polygonGeometrySchema,
  circleGeometrySchema
]);

export const regionSchema = z.object({
  id: z.string(),
  name: z.string(),
  city: z.string(),
  market: marketSchema,
  description: z.string(),
  geometry: regionGeometrySchema,
  source: z.enum(['poi', 'manual', 'demo']),
  version: z.number().int().positive(),
  status: z.enum(['active', 'pending', 'hidden']),
  createdBy: z.string(),
  winningCandidateId: z.string().nullable(),
  candidateCount: z.number().int().nonnegative(),
  totalVotes: z.number().int().nonnegative(),
  updatedAt: z.string()
});

export const providerRefSchema = z.object({
  provider: z.string(),
  providerTrackId: z.string(),
  previewUrl: z.string().url().optional(),
  deepLink: z.string().url().optional(),
  markets: z.array(marketSchema),
  supportsSeek: z.boolean().default(false)
});
export const trackSchema = z.object({
  id: z.string(),
  title: z.string(),
  artist: z.string(),
  album: z.string(),
  durationMs: z.number().int().positive(),
  isrc: z.string().optional(),
  artworkUrl: z.string().url(),
  providerRefs: z.array(providerRefSchema)
});

export const candidateSchema = z.object({
  id: z.string(),
  regionId: z.string(),
  track: trackSchema,
  proposedBy: z.string(),
  proposerName: z.string(),
  supportCount: z.number().int().nonnegative(),
  proposedAt: z.string(),
  status: z.enum(['active', 'hidden']),
  selectedByMe: z.boolean().default(false)
});

export const userSchema = z.object({
  id: z.string(),
  displayName: z.string(),
  role: roleSchema,
  avatarColor: z.string()
});
export const musicBindingSchema = z.object({
  id: z.string(),
  provider: z.string(),
  status: z.enum(['connected', 'expired', 'revoked']),
  accountLabel: z.string(),
  preferred: z.boolean()
});
export const providerSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(['map', 'music']),
  markets: z.array(marketSchema),
  status: z.enum(['verified', 'experimental', 'authorization_required', 'not_connected', 'mock']),
  enabled: z.boolean(),
  isDefault: z.boolean(),
  priority: z.number().int(),
  capabilities: z.array(z.string()),
  usagePercent: z.number().min(0).max(100),
  latencyMs: z.number().nonnegative(),
  configured: z.boolean(),
  message: z.string()
});

export const createRegionSchema = z.object({
  name: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(60),
  market: marketSchema,
  description: z.string().trim().min(8).max(500),
  geometry: regionGeometrySchema,
  source: z.enum(['poi', 'manual'])
});
export const createCandidateSchema = z.object({
  regionId: z.string(),
  track: trackSchema.omit({ id: true }).extend({ id: z.string().optional() })
});
export const voteSchema = z.object({ candidateId: z.string() });
export const demoLoginSchema = z.object({
  displayName: z.string().trim().min(2).max(30),
  admin: z.boolean().optional().default(false)
});
export const emailSchema = z.string().trim().toLowerCase().email().max(254);
export const localLoginSchema = z.object({
  email: emailSchema,
  password: z.string().min(10).max(128)
});
export const registerSchema = localLoginSchema.extend({
  displayName: z.string().trim().min(2).max(30)
});
export const reportSchema = z.object({
  targetType: z.enum(['region', 'candidate']),
  targetId: z.string(),
  reason: z.string().trim().min(8).max(500)
});
export const bindingSchema = z.object({
  provider: z.string(),
  accountLabel: z.string().trim().min(2).max(80).optional()
});
export const providerUpdateSchema = z.object({
  enabled: z.boolean().optional(),
  isDefault: z.boolean().optional(),
  priority: z.number().int().min(0).max(100).optional(),
  credential: z.string().max(2000).optional()
});

export type Market = z.infer<typeof marketSchema>;
export type Position = z.infer<typeof positionSchema>;
export type RegionGeometry = z.infer<typeof regionGeometrySchema>;
export type Region = z.infer<typeof regionSchema>;
export type Track = z.infer<typeof trackSchema>;
export type Candidate = z.infer<typeof candidateSchema>;
export type User = z.infer<typeof userSchema>;
export type MusicBinding = z.infer<typeof musicBindingSchema>;
export type Provider = z.infer<typeof providerSchema>;
export type CreateRegionInput = z.infer<typeof createRegionSchema>;
export type CreateCandidateInput = z.infer<typeof createCandidateSchema>;
export type Role = z.infer<typeof roleSchema>;

export const overlapStrategies = [
  'keep_current',
  'nearest_center',
  'hottest',
  'latest_entry',
  'manual'
] as const;
export type OverlapStrategy = (typeof overlapStrategies)[number];

export interface RegionDetail {
  region: Region;
  candidates: Candidate[];
}

export interface PublicConfig {
  demoMode: boolean;
  maptilerKey: string;
  mapboxToken: string;
  amapKey: string;
  amapSecurityCode: string;
  defaultStyleUrl: string;
}

export interface DashboardMetrics {
  activeRegions: number;
  totalVotes: number;
  pendingReports: number;
  mappingExceptions: number;
  providerHealth: Array<{ date: string; global: number; cn: number }>;
}
