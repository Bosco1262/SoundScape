import { Schema, model } from 'mongoose';

const baseOptions = { timestamps: true, versionKey: false } as const;
const providerRefSchema = new Schema({
  provider: { type: String, required: true },
  providerTrackId: { type: String, required: true },
  previewUrl: String,
  deepLink: String,
  markets: [{ type: String, enum: ['cn', 'global'] }],
  supportsSeek: { type: Boolean, default: false }
}, { _id: false });

export const UserModel = model('User', new Schema({
  _id: String, displayName: { type: String, required: true },
  email: { type: String, trim: true, lowercase: true, unique: true, sparse: true },
  passwordHash: { type: String, select: false },
  role: { type: String, enum: ['listener', 'moderator', 'admin'], default: 'listener' },
  status: { type: String, enum: ['active', 'disabled'], default: 'active' },
  avatarColor: { type: String, default: '#8B5CF6' }
}, baseOptions));

export const SessionModel = model('Session', new Schema({
  _id: String, userId: { type: String, required: true, index: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } }
}, baseOptions));

export const TrackModel = model('Track', new Schema({
  _id: String, title: { type: String, required: true }, artist: { type: String, required: true },
  album: { type: String, default: '' }, durationMs: { type: Number, required: true },
  isrc: String, artworkUrl: { type: String, required: true }, providerRefs: [providerRefSchema]
}, baseOptions));
TrackModel.schema.index({ 'providerRefs.provider': 1, 'providerRefs.providerTrackId': 1 });
TrackModel.schema.index({ isrc: 1 });

export const RegionModel = model('Region', new Schema({
  _id: String, name: { type: String, required: true }, city: { type: String, required: true },
  market: { type: String, enum: ['cn', 'global'], required: true, index: true },
  description: String, geometry: { type: Schema.Types.Mixed, required: true },
  geoShape: { type: Schema.Types.Mixed, required: true, select: false },
  source: { type: String, enum: ['poi', 'manual', 'demo'], default: 'manual' },
  version: { type: Number, default: 1 }, status: { type: String, enum: ['active', 'pending', 'hidden'], default: 'active' },
  createdBy: { type: String, required: true }, winningCandidateId: { type: String, default: null },
  candidateCount: { type: Number, default: 0 }, totalVotes: { type: Number, default: 0 }
}, baseOptions));
RegionModel.schema.index({ geoShape: '2dsphere' });

export const CandidateModel = model('Candidate', new Schema({
  _id: String, regionId: { type: String, required: true, index: true }, trackId: { type: String, required: true },
  proposedBy: { type: String, required: true }, proposerName: { type: String, required: true },
  supportCount: { type: Number, default: 0, min: 0 }, proposedAt: { type: Date, default: Date.now },
  status: { type: String, enum: ['active', 'hidden'], default: 'active' }
}, baseOptions));
CandidateModel.schema.index({ regionId: 1, trackId: 1 }, { unique: true });
CandidateModel.schema.index({ regionId: 1, supportCount: -1, proposedAt: 1 });

export const VoteModel = model('Vote', new Schema({
  _id: String, userId: { type: String, required: true }, regionId: { type: String, required: true },
  candidateId: { type: String, required: true }
}, baseOptions));
VoteModel.schema.index({ userId: 1, regionId: 1 }, { unique: true });
VoteModel.schema.index({ candidateId: 1 });

export const ProviderConfigModel = model('ProviderConfig', new Schema({
  _id: String, name: String, kind: { type: String, enum: ['map', 'music'] },
  markets: [String], status: String, enabled: Boolean, isDefault: Boolean,
  priority: Number, capabilities: [String], usagePercent: { type: Number, default: 0 },
  latencyMs: { type: Number, default: 0 }, configured: Boolean, message: String,
  credentialCiphertext: { type: String, select: false }, configVersion: { type: Number, default: 1 }
}, baseOptions));

export const MusicBindingModel = model('MusicBinding', new Schema({
  _id: String, userId: { type: String, required: true }, provider: { type: String, required: true },
  status: { type: String, enum: ['connected', 'expired', 'revoked'], default: 'connected' },
  accountLabel: String, preferred: { type: Boolean, default: false },
  encryptedToken: { type: String, select: false }
}, baseOptions));
MusicBindingModel.schema.index({ userId: 1, provider: 1 }, { unique: true });

export const ReportModel = model('Report', new Schema({
  _id: String, reporterId: String, targetType: String, targetId: String,
  reason: String, status: { type: String, enum: ['pending', 'resolved', 'dismissed'], default: 'pending' }
}, baseOptions));

export const AuditModel = model('Audit', new Schema({
  _id: String, actorId: String, action: String, targetId: String, detail: String
}, baseOptions));
