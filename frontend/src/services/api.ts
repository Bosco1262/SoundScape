import type { Candidate, CreateCandidateInput, CreateRegionInput, DashboardMetrics, MusicBinding, Provider, PublicConfig, Region, RegionDetail, Track, User, Market } from '@soundscape/contracts';

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) { super(message); }
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`/v1${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-soundscape-client': 'web',
      ...options.headers
    },
    signal: options.signal ?? AbortSignal.timeout(12_000)
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({ message: '服务暂时不可用，请稍后重试。' }));
    throw new ApiError(response.status, payload.message, payload.code);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const api = {
  config: () => apiFetch<PublicConfig>('/config/public'),
  me: () => apiFetch<{ user: User | null }>('/me'),
  login: (displayName: string, admin = false) => apiFetch<{ user: User }>('/auth/demo', { method: 'POST', body: JSON.stringify({ displayName, admin }) }),
  loginEmail: (email: string, password: string) => apiFetch<{ user: User }>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  register: (displayName: string, email: string, password: string) => apiFetch<{ user: User }>('/auth/register', { method: 'POST', body: JSON.stringify({ displayName, email, password }) }),
  logout: () => apiFetch<{ ok: boolean }>('/auth/logout', { method: 'POST' }),
  regions: (market: Market, bbox?: string, signal?: AbortSignal) => apiFetch<{ items: Region[] }>(`/regions?market=${market}${bbox ? `&bbox=${bbox}` : ''}`, { signal }),
  region: (id: string) => apiFetch<RegionDetail>(`/regions/${id}`),
  searchPoi: (query: string, market: Market) => apiFetch<{ items: Array<{ id: string; name: string; displayName: string; center: [number, number]; geometry?: any; boundaryNote: string }>; source: string }>(`/regions/boundaries/search?q=${encodeURIComponent(query)}&market=${market}`),
  createRegion: (input: CreateRegionInput) => apiFetch<RegionDetail>('/regions', { method: 'POST', body: JSON.stringify(input) }),
  updateRegion: (id: string, input: CreateRegionInput) => apiFetch<RegionDetail>(`/regions/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
  submitRegionVersion: (id: string, input: CreateRegionInput) => apiFetch<{ id: string; status: string; regionId: string }>(`/regions/${id}/versions`, { method: 'POST', body: JSON.stringify(input) }),
  deleteRegion: (id: string) => apiFetch<void>(`/regions/${id}`, { method: 'DELETE' }),
  searchTracks: (query: string, market: Market, signal?: AbortSignal) => apiFetch<{ items: Track[]; mode: 'live' | 'demo' }>(`/tracks/search?q=${encodeURIComponent(query)}&market=${market}`, { signal }),
  addCandidate: (input: CreateCandidateInput) => apiFetch<RegionDetail>('/candidates', { method: 'POST', body: JSON.stringify(input) }),
  vote: (regionId: string, candidateId: string) => apiFetch<RegionDetail>(`/regions/${regionId}/vote`, { method: 'POST', body: JSON.stringify({ candidateId }) }),
  clearVote: (regionId: string) => apiFetch<RegionDetail>(`/regions/${regionId}/vote`, { method: 'DELETE' }),
  providers: (market?: Market) => apiFetch<{ items: Provider[] }>(`/providers${market ? `?market=${market}` : ''}`),
  updateProvider: (id: string, input: { enabled?: boolean; isDefault?: boolean; priority?: number; credential?: string }) => apiFetch<{ provider: Provider }>(`/admin/providers/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
  testProvider: (id: string) => apiFetch<{ ok: boolean; message: string }>(`/admin/providers/${id}/test`, { method: 'POST' }),
  preflightProvider: (id: string) => apiFetch<any>(`/admin/providers/${id}/preflight`),
  rollbackProvider: (id: string) => apiFetch<{ provider: Provider }>(`/admin/providers/${id}/rollback`, { method: 'POST' }),
  adminUsers: () => apiFetch<{ items: any[] }>('/admin/users'),
  setUserStatus: (id: string, status: 'active' | 'disabled') => apiFetch<{ ok: boolean }>(`/admin/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  mappingExceptions: () => apiFetch<{ items: any[] }>('/admin/mapping-exceptions'),
  bindings: () => apiFetch<{ items: MusicBinding[] }>('/me/bindings'),
  bind: (provider: string) => apiFetch<{ binding: MusicBinding }>('/me/bindings', { method: 'POST', body: JSON.stringify({ provider }) }),
  unbind: (provider: string) => apiFetch<void>(`/me/bindings/${provider}`, { method: 'DELETE' }),
  deleteAccount: () => apiFetch<void>('/me', { method: 'DELETE' }),
  contributions: () => apiFetch<{ proposals: Array<{ id: string; regionId: string; regionName: string; trackId: string; trackTitle: string; supportCount: number }>; votes: Array<{ regionId: string; regionName: string; candidateId: string; trackTitle: string }> }>('/me/contributions'),
  leaderboard: (market: Market, type: 'tracks' | 'architects') => apiFetch<{ items: any[] }>(`/leaderboards?market=${market}&type=${type}`),
  report: (input: { targetType: 'region' | 'candidate'; targetId: string; reason: string }) => apiFetch<{ ok: boolean }>('/reports', { method: 'POST', body: JSON.stringify(input) }),
  metrics: () => apiFetch<DashboardMetrics>('/admin/metrics'),
  reports: () => apiFetch<{ items: any[] }>('/admin/reports'),
  audit: () => apiFetch<{ items: any[] }>('/admin/audit'),
  moderateReport: (id: string, status: 'resolved' | 'dismissed', action: 'none' | 'hide') => apiFetch<{ ok: boolean }>(`/admin/reports/${id}`, { method: 'PATCH', body: JSON.stringify({ status, action }) }),
  regionVersions: () => apiFetch<{ items: any[] }>('/admin/region-versions'),
  reviewRegionVersion: (id: string, approved: boolean, reason: string) => apiFetch<{ id: string; status: string }>(`/admin/region-versions/${id}`, { method: 'PATCH', body: JSON.stringify({ approved, reason }) }),
  reconcileRegion: (id: string) => apiFetch<{ before: number; after: number }>(`/admin/regions/${id}/reconcile`, { method: 'POST' })
};

export function winningCandidate(detail?: RegionDetail): Candidate | undefined {
  return detail?.candidates.find((candidate) => candidate.id === detail.region.winningCandidateId);
}
