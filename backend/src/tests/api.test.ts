import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { connectDatabase, disconnectDatabase } from '../db/connection';
import { seedDatabase } from '../db/seed';
import { createApp } from '../app';
import { env } from '../config/env';
import { validateGeometry } from '../modules/regions/geometry';
import { CandidateModel, UserModel, VoteModel } from '../db/models';

let app: Express;
const clientHeader = { 'x-soundscape-client': 'web' };

beforeAll(async () => {
  await connectDatabase();
  await seedDatabase();
  app = createApp();
});
afterAll(disconnectDatabase);

describe('SoundScape API', () => {
  it('serves health and both markets to guests', async () => {
    const health = await request(app).get('/health').expect(200);
    expect(health.body.ok).toBe(true);
    const global = await request(app).get('/v1/regions?market=global').expect(200);
    const cn = await request(app).get('/v1/regions?market=cn').expect(200);
    expect(global.body.items).toHaveLength(2);
    expect(cn.body.items).toHaveLength(2);
  });

  it('rejects writes for guests and invalid CSRF headers', async () => {
    await request(app).post('/v1/regions/central-park/vote').set(clientHeader).send({ candidateId: 'candidate-hudson' }).expect(401);
    await request(app).post('/v1/auth/demo').send({ displayName: 'No CSRF' }).expect(400);
  });

  it('registers, rejects bad credentials and logs in a local email account', async () => {
    const agent = request.agent(app);
    const email = 'local-user@soundscape.test';
    await agent.post('/v1/auth/register').set(clientHeader).send({ displayName: '邮箱用户', email, password: 'strong-pass-2026' }).expect(201);
    const me = await agent.get('/v1/me').expect(200);
    expect(me.body.user.displayName).toBe('邮箱用户');
    expect(me.body.user.passwordHash).toBeUndefined();
    await request(app).post('/v1/auth/register').set(clientHeader).send({ displayName: '重复用户', email, password: 'strong-pass-2026' }).expect(409);
    await request(app).post('/v1/auth/login').set(clientHeader).send({ email, password: 'wrong-password' }).expect(401);
    await agent.post('/v1/auth/logout').set(clientHeader).expect(200);
    const login = await request(app).post('/v1/auth/login').set(clientHeader).send({ email, password: 'strong-pass-2026' }).expect(200);
    expect(login.body.user.id).toBe(me.body.user.id);
  });

  it('keeps one vote per region across idempotent concurrent requests', async () => {
    const agent = request.agent(app);
    await agent.post('/v1/auth/demo').set(clientHeader).send({ displayName: '并发测试者' }).expect(201);
    const responses = await Promise.all(Array.from({ length: 4 }, () => agent
      .post('/v1/regions/central-park/vote').set(clientHeader).send({ candidateId: 'candidate-glasshouse' })));
    expect(responses.every((entry) => entry.status === 200)).toBe(true);
    const me = await agent.get('/v1/me').expect(200);
    const votes = await VoteModel.find({ userId: me.body.user.id, regionId: 'central-park' });
    expect(votes).toHaveLength(1);
    expect(responses[0]!.body.candidates.find((entry: any) => entry.id === 'candidate-glasshouse').supportCount).toBe(3);
    await agent.delete('/v1/regions/central-park/vote').set(clientHeader).expect(200);
  });

  it('changes and revokes a vote without double counting', async () => {
    const agent = request.agent(app);
    await agent.post('/v1/auth/demo').set(clientHeader).send({ displayName: '改票测试者' }).expect(201);
    const first = await agent.post('/v1/regions/central-park/vote').set(clientHeader).send({ candidateId: 'candidate-glasshouse' }).expect(200);
    const changed = await agent.post('/v1/regions/central-park/vote').set(clientHeader).send({ candidateId: 'candidate-hudson' }).expect(200);
    expect(changed.body.region.totalVotes).toBe(first.body.region.totalVotes);
    expect(changed.body.candidates.find((entry: any) => entry.id === 'candidate-hudson').selectedByMe).toBe(true);
    const revoked = await agent.delete('/v1/regions/central-park/vote').set(clientHeader).expect(200);
    expect(revoked.body.region.totalVotes).toBe(first.body.region.totalVotes - 1);
  });

  it('creates circles and rejects self-intersecting polygons', async () => {
    const agent = request.agent(app);
    await agent.post('/v1/auth/demo').set(clientHeader).send({ displayName: '区域测试者' }).expect(201);
    const created = await agent.post('/v1/regions').set(clientHeader).send({
      name: '测试音乐花园', city: '杭州', market: 'cn', source: 'manual',
      description: '用于验证圆形区域创建与前台命中。',
      geometry: { type: 'circle', center: [120.1, 30.2], radius: 200 }
    }).expect(201);
    expect(created.body.region.geometry.radius).toBe(200);
    expect(() => validateGeometry({ type: 'polygon', coordinates: [[[0, 0], [2, 2], [2, 0], [0, 2], [0, 0]]] })).toThrow('自交');
    const ring200 = Array.from({ length: 200 }, (_, index) => {
      const angle = (index / 200) * Math.PI * 2;
      return [120.1 + 0.01 * Math.cos(angle), 30.2 + 0.01 * Math.sin(angle)] as [number, number];
    });
    ring200.push(ring200[0]!);
    expect(validateGeometry({ type: 'polygon', coordinates: [ring200] }).type).toBe('polygon');
    const ring201 = Array.from({ length: 201 }, (_, index) => {
      const angle = (index / 201) * Math.PI * 2;
      return [120.1 + 0.01 * Math.cos(angle), 30.2 + 0.01 * Math.sin(angle)] as [number, number];
    });
    ring201.push(ring201[0]!);
    expect(() => validateGeometry({ type: 'polygon', coordinates: [ring201] })).toThrow('200 个顶点');
  });

  it('protects admin routes and updates provider configuration with audit', async () => {
    const agent = request.agent(app);
    await agent.post('/v1/auth/demo').set(clientHeader).send({ displayName: '后台测试', admin: true }).expect(201);
    const metrics = await agent.get('/v1/admin/metrics').expect(200);
    const exceptions = await agent.get('/v1/admin/mapping-exceptions').expect(200);
    expect(metrics.body.activeRegions).toBeGreaterThanOrEqual(4);
    expect(metrics.body.mappingExceptions).toBe(exceptions.body.items.length);
    const updated = await agent.patch('/v1/admin/providers/mapbox-global').set(clientHeader).send({ priority: 15 }).expect(200);
    expect(updated.body.provider.priority).toBe(15);
    const audit = await agent.get('/v1/admin/audit').expect(200);
    expect(audit.body.items[0].action).toBe('provider.updated');
    const preflight = await agent.get('/v1/admin/providers/mapbox-global/preflight').expect(200);
    expect(preflight.body.allowed).toBe(false);
    const rolledBack = await agent.post('/v1/admin/providers/mapbox-global/rollback').set(clientHeader).expect(200);
    expect(rolledBack.body.provider.priority).toBe(20);

    const prevKey = env.TOKEN_ENCRYPTION_KEY;
    env.TOKEN_ENCRYPTION_KEY = 'soundscape-test-key-32-bytes-minimum';
    try {
      const configured = await agent.patch('/v1/admin/providers/mapbox-global').set(clientHeader).send({ credential: 'pk.test_mapbox_token' }).expect(200);
      expect(configured.body.provider.configured).toBe(true);
      expect(configured.body.provider.status).toBe('experimental');
      await agent.post('/v1/admin/providers/mapbox-global/test').set(clientHeader).expect(200);
      const pub = await agent.get('/v1/config/public').expect(200);
      expect(pub.body.mapboxToken).toBe('pk.test_mapbox_token');
      const reverted = await agent.post('/v1/admin/providers/mapbox-global/rollback').set(clientHeader).expect(200);
      expect(reverted.body.provider.configured).toBe(false);
      expect(reverted.body.provider.status).toBe('not_connected');
    } finally {
      env.TOKEN_ENCRYPTION_KEY = prevKey;
    }
  });

  it('requires version review after a region receives votes', async () => {
    const creator = request.agent(app);
    await creator.post('/v1/auth/demo').set(clientHeader).send({ displayName: '版本创建者' }).expect(201);
    const created = await creator.post('/v1/regions').set(clientHeader).send({
      name: '版本审核测试区域', city: '杭州', market: 'cn', source: 'manual',
      description: '验证有投票后的边界修改必须进入管理员审核。',
      geometry: { type: 'circle', center: [120.12, 30.21], radius: 180 }
    }).expect(201);
    const regionId = created.body.region.id;
    const candidate = await creator.post('/v1/candidates').set(clientHeader).send({
      regionId, track: created.body.candidates?.[0]?.track ?? {
        title: '审核测试曲', artist: '边界乐队', album: '审核采样', durationMs: 30000,
        artworkUrl: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f', providerRefs: [{ provider: 'demo', providerTrackId: `audit-${regionId}`, previewUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3', markets: ['cn'], supportsSeek: true }]
      }
    }).expect(201);
    await creator.post(`/v1/regions/${regionId}/vote`).set(clientHeader).send({ candidateId: candidate.body.candidates[0].id }).expect(200);
    await creator.patch(`/v1/regions/${regionId}`).set(clientHeader).send({
      name: '版本审核测试区域', city: '杭州', market: 'cn', source: 'manual', description: '此修改应被要求走版本审核。',
      geometry: { type: 'circle', center: [120.12, 30.21], radius: 300 }
    }).expect(409);
    const version = await creator.post(`/v1/regions/${regionId}/versions`).set(clientHeader).send({
      name: '版本审核测试区域', city: '杭州', market: 'cn', source: 'manual', description: '管理员批准后此边界和半径才会生效。',
      geometry: { type: 'circle', center: [120.12, 30.21], radius: 300 }
    }).expect(202);
    const admin = request.agent(app);
    await admin.post('/v1/auth/demo').set(clientHeader).send({ displayName: '版本审核员', admin: true }).expect(201);
    await admin.patch(`/v1/regions/${regionId}`).set(clientHeader).send({
      name: '版本审核测试区域', city: '杭州', market: 'cn', source: 'manual', description: '有投票区域对所有角色返回 409。',
      geometry: { type: 'circle', center: [120.12, 30.21], radius: 300 }
    }).expect(409);
    await admin.patch(`/v1/admin/region-versions/${version.body.id}`).set(clientHeader).send({ approved: true, reason: '边界清晰且说明完整。' }).expect(200);
    const detail = await creator.get(`/v1/regions/${regionId}`).expect(200);
    expect(detail.body.region.version).toBe(2);
    expect(detail.body.region.geometry.radius).toBe(300);

    await CandidateModel.updateOne({ _id: candidate.body.candidates[0].id }, { supportCount: 99 });
    const reconciled = await admin.post(`/v1/admin/regions/${regionId}/reconcile`).set(clientHeader).expect(200);
    expect(reconciled.body).toEqual({ before: 99, after: 1 });
  });

  it('deletes an account, its votes, bindings and sessions', async () => {
    const agent = request.agent(app);
    await agent.post('/v1/auth/demo').set(clientHeader).send({ displayName: '注销测试者' }).expect(201);
    const me = await agent.get('/v1/me').expect(200);
    const userId = me.body.user.id;
    await agent.post('/v1/regions/central-park/vote').set(clientHeader).send({ candidateId: 'candidate-hudson' }).expect(200);
    await agent.post('/v1/me/bindings').set(clientHeader).send({ provider: 'demo' }).expect(201);
    await agent.delete('/v1/me/bindings/demo').set(clientHeader).expect(204);
    await agent.delete('/v1/me').set(clientHeader).expect(204);
    await agent.get('/v1/me').expect(200).expect(({ body }) => expect(body.user).toBeNull());
    expect(await UserModel.findById(userId)).toBeNull();
    expect(await VoteModel.countDocuments({ userId })).toBe(0);
  });

  it('allows admins to disable users and hides reported candidates', async () => {
    const listener = request.agent(app);
    const login = await listener.post('/v1/auth/demo').set(clientHeader).send({ displayName: '可停用用户' }).expect(201);
    const userId = login.body.user.id;
    const admin = request.agent(app);
    await admin.post('/v1/auth/demo').set(clientHeader).send({ displayName: '治理管理员', admin: true }).expect(201);
    await admin.patch(`/v1/admin/users/${userId}/status`).set(clientHeader).send({ status: 'disabled' }).expect(200);
    const me = await listener.get('/v1/me').expect(200);
    expect(me.body.user).toBeNull();
    await listener.post('/v1/reports').set(clientHeader).send({
      targetType: 'candidate', targetId: 'candidate-garden', reason: '歌曲信息与地点氛围严重不符，请管理员复核。'
    }).expect(401);
    await admin.post('/v1/reports').set(clientHeader).send({
      targetType: 'candidate', targetId: 'candidate-garden', reason: '歌曲信息与地点氛围严重不符，请管理员复核。'
    }).expect(201);
    const reports = await admin.get('/v1/admin/reports').expect(200);
    const report = reports.body.items.find((entry: any) => entry.targetId === 'candidate-garden');
    await admin.patch(`/v1/admin/reports/${report.id}`).set(clientHeader).send({ status: 'resolved', action: 'hide' }).expect(200);
    const region = await admin.get('/v1/regions/brooklyn-garden').expect(200);
    expect(region.body.candidates).toHaveLength(0);
    expect(region.body.region.winningCandidateId).toBeNull();
    const globalArch = await admin.get('/v1/leaderboards?market=global&type=architects').expect(200);
    const cnArch = await admin.get('/v1/leaderboards?market=cn&type=architects').expect(200);
    expect(globalArch.body.items.some((entry: any) => entry.name === 'Aya')).toBe(true);
    expect(globalArch.body.items.some((entry: any) => entry.name === '林川')).toBe(false);
    expect(cnArch.body.items.some((entry: any) => entry.name === '林川')).toBe(true);
    expect(cnArch.body.items.some((entry: any) => entry.name === 'Aya')).toBe(false);
  });
});
