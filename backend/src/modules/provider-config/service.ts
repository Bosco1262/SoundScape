import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import type { Market, Provider, User } from '@soundscape/contracts';
import { AuditModel, MusicBindingModel, ProviderConfigModel, TrackModel } from '../../db/models';
import { ProviderHistoryModel } from '../../db/providerHistoryModel';
import { env } from '../../config/env';
import { HttpError } from '../../middleware/errors';

export const mapProvider = (entry: any): Provider => ({
  id: entry._id, name: entry.name, kind: entry.kind, markets: entry.markets,
  status: entry.status, enabled: entry.enabled, isDefault: entry.isDefault,
  priority: entry.priority, capabilities: entry.capabilities, usagePercent: entry.usagePercent,
  latencyMs: entry.latencyMs, configured: entry.configured, message: entry.message
});

export async function listProviders(market?: Market): Promise<Provider[]> {
  const entries = await ProviderConfigModel.find(market ? { markets: market } : {}).sort({ kind: 1, priority: 1 });
  return entries.map(mapProvider);
}

function cipherKey(): Buffer {
  if (!env.TOKEN_ENCRYPTION_KEY) throw new HttpError(400, '服务器尚未配置 TOKEN_ENCRYPTION_KEY，不能保存密钥。', 'ENCRYPTION_NOT_CONFIGURED');
  return createHash('sha256').update(env.TOKEN_ENCRYPTION_KEY).digest();
}

export function encryptSecret(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', cipherKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString('base64url')).join('.');
}

export function decryptSecret(value: string): string {
  const [iv, tag, encrypted] = value.split('.').map((part) => Buffer.from(part, 'base64url'));
  const decipher = createDecipheriv('aes-256-gcm', cipherKey(), iv!);
  decipher.setAuthTag(tag!);
  return decipher.update(encrypted!).toString('utf8') + decipher.final().toString('utf8');
}

export async function updateProvider(id: string, input: any, actor: User): Promise<Provider> {
  const session = await mongoose.startSession();
  let updated: any;
  await session.withTransaction(async () => {
    const provider = await ProviderConfigModel.findById(id).select('+credentialCiphertext').session(session);
    if (!provider) throw new HttpError(404, '服务商不存在。', 'PROVIDER_NOT_FOUND');
    const siblingDefaults = await ProviderConfigModel.find({ kind: provider.kind, markets: { $in: provider.markets }, isDefault: true }).select('_id').session(session);
    await ProviderHistoryModel.create([{
      _id: randomUUID(), providerId: id, actorId: actor.id,
      snapshot: { enabled: provider.enabled, isDefault: provider.isDefault, priority: provider.priority, configVersion: provider.configVersion, siblingDefaultIds: siblingDefaults.map((entry) => entry._id) },
      reason: 'before update'
    }], { session });
    if (input.credential) { provider.credentialCiphertext = encryptSecret(input.credential); provider.configured = true; }
    if (input.enabled !== undefined) provider.enabled = input.enabled;
    if (input.priority !== undefined) provider.priority = input.priority;
    if (input.isDefault) {
      if (!provider.configured || !provider.enabled) throw new HttpError(422, '服务商须先配置凭据并启用，才能设为默认。', 'PROVIDER_NOT_READY');
      await ProviderConfigModel.updateMany({ kind: provider.kind, markets: { $in: provider.markets } }, { isDefault: false }).session(session);
      provider.isDefault = true;
    }
    provider.configVersion += 1;
    await provider.save({ session });
    await AuditModel.create([{ _id: randomUUID(), actorId: actor.id, action: 'provider.updated', targetId: id, detail: `版本 ${provider.configVersion}` }], { session });
    updated = provider;
  });
  await session.endSession();
  return mapProvider(updated);
}

export async function preflightProvider(id: string) {
  const provider = await ProviderConfigModel.findById(id);
  if (!provider) throw new HttpError(404, '服务商不存在。', 'PROVIDER_NOT_FOUND');
  const trackCount = provider.kind === 'music' ? await TrackModel.countDocuments() : 0;
  const mapped = provider.kind === 'music' ? await TrackModel.countDocuments({ 'providerRefs.provider': provider._id === 'demo-full' ? 'demo' : provider._id }) : 0;
  return {
    providerId: id, allowed: provider.enabled && provider.configured, configVersion: provider.configVersion,
    checks: [
      { key: 'credentials', ok: provider.configured, label: '凭据完整' },
      { key: 'enabled', ok: provider.enabled, label: '适配器已启用' },
      { key: 'capabilities', ok: provider.capabilities.length > 0, label: '已声明能力' }
    ],
    mapping: { mapped, total: trackCount, coverage: trackCount ? Math.round((mapped / trackCount) * 100) : 100 }
  };
}

export async function rollbackProvider(id: string, actor: User): Promise<Provider> {
  const history = await ProviderHistoryModel.findOne({ providerId: id }).sort({ createdAt: -1 });
  if (!history) throw new HttpError(404, '没有可回滚的配置版本。', 'HISTORY_NOT_FOUND');
  const session = await mongoose.startSession();
  let provider: any;
  await session.withTransaction(async () => {
    provider = await ProviderConfigModel.findById(id).session(session);
    if (!provider) throw new HttpError(404, '服务商不存在。', 'PROVIDER_NOT_FOUND');
    const snapshot = history.snapshot as any;
    await ProviderHistoryModel.create([{ _id: randomUUID(), providerId: id, actorId: actor.id, snapshot: { enabled: provider.enabled, isDefault: provider.isDefault, priority: provider.priority, configVersion: provider.configVersion, siblingDefaultIds: [] }, reason: 'before rollback' }], { session });
    await ProviderConfigModel.updateMany({ kind: provider.kind, markets: { $in: provider.markets } }, { isDefault: false }).session(session);
    if (snapshot.siblingDefaultIds?.length) await ProviderConfigModel.updateMany({ _id: { $in: snapshot.siblingDefaultIds } }, { isDefault: true }).session(session);
    provider.enabled = snapshot.enabled; provider.isDefault = snapshot.isDefault;
    provider.priority = snapshot.priority; provider.configVersion += 1;
    await provider.save({ session });
    await AuditModel.create([{ _id: randomUUID(), actorId: actor.id, action: 'provider.rolled_back', targetId: id, detail: `恢复至版本 ${snapshot.configVersion}` }], { session });
  });
  await session.endSession();
  return mapProvider(provider);
}

export async function bindMusicAccount(user: User, provider: string, accountLabel?: string) {
  const config = await ProviderConfigModel.findById(provider === 'demo' ? 'demo-full' : provider);
  if (!config || !config.enabled || !config.capabilities.includes('oauth')) throw new HttpError(400, '此服务商当前不可绑定。', 'PROVIDER_UNAVAILABLE');
  if (config.status !== 'mock') throw new HttpError(422, '该服务商的真实 OAuth 授权尚未验证，请使用演示绑定。', 'OAUTH_NOT_VERIFIED');
  await MusicBindingModel.updateMany({ userId: user.id }, { preferred: false });
  const binding = await MusicBindingModel.findOneAndUpdate(
    { userId: user.id, provider },
    { $set: { status: 'connected', accountLabel: accountLabel ?? `${user.displayName} 的演示账号`, preferred: true }, $setOnInsert: { _id: crypto.randomUUID() } },
    { upsert: true, new: true }
  );
  return { id: binding!._id, provider, status: binding!.status, accountLabel: binding!.accountLabel, preferred: true };
}

export async function listBindings(userId: string) {
  const entries = await MusicBindingModel.find({ userId }).sort({ preferred: -1, updatedAt: -1 });
  return entries.map((entry) => ({ id: entry._id, provider: entry.provider, status: entry.status, accountLabel: entry.accountLabel, preferred: entry.preferred }));
}
