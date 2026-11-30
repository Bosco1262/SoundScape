import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CircleOff, KeyRound, ListChecks, PlugZap, RotateCcw, Star } from 'lucide-react';
import type { Provider } from '@soundscape/contracts';
import { api } from '../../services/api';
import { Badge } from '../../components/Panel';
import { Button } from '../../components/Button';

const statusText: Record<Provider['status'], string> = { verified: '已验证', experimental: '实验', authorization_required: '需授权', not_connected: '未接入', mock: 'Mock' };

function ProviderRow({ provider }: { provider: Provider }) {
  const queryClient = useQueryClient();
  const [credential, setCredential] = useState('');
  const [message, setMessage] = useState('');
  const [preflight, setPreflight] = useState<any>(null);
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['providers'] });
    queryClient.invalidateQueries({ queryKey: ['config'] });
    queryClient.invalidateQueries({ queryKey: ['admin-audit'] });
  };
  const update = useMutation({ mutationFn: (input: any) => api.updateProvider(provider.id, input), onSuccess: () => { setCredential(''); setMessage('配置已保存并写入审计。'); refresh(); }, onError: (error: Error) => setMessage(error.message) });
  const test = useMutation({ mutationFn: () => api.testProvider(provider.id), onSuccess: (result) => { setMessage(result.message); refresh(); }, onError: (error: Error) => setMessage(error.message) });
  const inspect = useMutation({ mutationFn: () => api.preflightProvider(provider.id), onSuccess: setPreflight, onError: (error: Error) => setMessage(error.message) });
  const rollback = useMutation({ mutationFn: () => api.rollbackProvider(provider.id), onSuccess: () => { setMessage('已恢复至上一配置版本并写入审计。'); refresh(); }, onError: (error: Error) => setMessage(error.message) });
  return <article className="rounded-2xl border border-white/[.07] bg-white/[.025] p-4">
    <div className="flex flex-col gap-4 xl:flex-row xl:items-center"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{provider.name}</h3><Badge tone={provider.status === 'verified' ? 'lime' : provider.status === 'mock' ? 'violet' : provider.status === 'authorization_required' ? 'rose' : 'neutral'}>{statusText[provider.status]}</Badge>{provider.isDefault && <Badge tone="cyan">默认</Badge>}</div><p className="mt-2 text-xs leading-5 text-[#8793A8]">{provider.message}</p><div className="mt-2 flex flex-wrap gap-1.5">{provider.capabilities.map((capability) => <span key={capability} className="rounded bg-white/[.05] px-1.5 py-0.5 font-mono text-[9px] text-[#AAB4C8]">{capability}</span>)}</div></div>
      <div className="flex items-center gap-2"><div className="w-28"><div className="mb-1 flex justify-between text-[10px] text-[#8793A8]"><span>配额</span><span>{provider.usagePercent}%</span></div><div className="h-1.5 overflow-hidden rounded-full bg-white/[.07]"><div className={`h-full rounded-full ${provider.usagePercent > 80 ? 'bg-[#FB7185]' : 'bg-cyan'}`} style={{ width: `${provider.usagePercent}%` }} /></div></div><span className="w-14 text-right font-mono text-xs text-[#AAB4C8]">{provider.latencyMs}ms</span></div>
      <div className="flex flex-wrap gap-2"><Button size="sm" variant={provider.enabled ? 'secondary' : 'ghost'} onClick={() => update.mutate({ enabled: !provider.enabled })}>{provider.enabled ? <><CircleOff size={14} />停用</> : <><CheckCircle2 size={14} />启用</>}</Button><Button size="sm" variant="ghost" disabled={!provider.configured} onClick={() => update.mutate({ isDefault: true })}><Star size={14} />设为默认</Button><Button size="sm" variant="ghost" onClick={() => test.mutate()}><PlugZap size={14} />测试</Button><Button size="sm" variant="ghost" onClick={() => inspect.mutate()}><ListChecks size={14} />预检</Button><Button size="sm" variant="ghost" onClick={() => rollback.mutate()} disabled={rollback.isPending}><RotateCcw size={14} />回滚</Button></div>
    </div>
    <details className="mt-3 border-t border-white/[.05] pt-3"><summary className="cursor-pointer text-xs text-cyan">凭据与优先级</summary><div className="mt-3 flex flex-col gap-2 sm:flex-row"><label className="flex h-9 flex-1 items-center gap-2 rounded-lg border border-white/10 bg-[#070B14] px-3"><KeyRound size={14} className="text-[#8793A8]" /><input type="password" value={credential} onChange={(event) => setCredential(event.target.value)} aria-label={`${provider.name} 新凭据`} placeholder={provider.configured ? '已配置 · 输入以轮换' : '输入服务端加密保存的凭据'} className="min-w-0 flex-1 bg-transparent text-xs text-white outline-none placeholder:text-[#8793A8]" /></label><input type="number" min={0} max={100} defaultValue={provider.priority} aria-label="优先级" onBlur={(event) => { if (Number(event.target.value) !== provider.priority) update.mutate({ priority: Number(event.target.value) }); }} className="h-9 w-full rounded-lg border border-white/10 bg-[#070B14] px-3 text-xs text-white outline-none sm:w-24" /><Button size="sm" disabled={!credential || update.isPending} onClick={() => update.mutate({ credential })}>加密保存</Button></div></details>
    {preflight && <div className="mt-3 rounded-xl border border-cyan/15 bg-cyan/[.04] p-3"><div className="flex flex-wrap gap-3 text-xs">{preflight.checks.map((check: any) => <span key={check.key} className={check.ok ? 'text-lime' : 'text-[#FDA4AF]'}>{check.ok ? '✓' : '×'} {check.label}</span>)}<span className="text-[#AAB4C8]">曲目映射 {preflight.mapping.coverage}%</span>{preflight.impactedMarkets && <span className="text-[#AAB4C8]">影响市场 {preflight.impactedMarkets.join(', ')}</span>}<span className={preflight.allowed ? 'text-cyan' : 'text-[#FBBF24]'}>{preflight.allowed ? '允许切换' : '尚未满足切换条件'}</span></div></div>}
    {message && <p role="status" className="mt-3 text-xs text-cyan">{message}</p>}
  </article>;
}

export function ProviderTable({ providers }: { providers: Provider[] }) {
  return <div className="flex flex-col gap-3">{providers.map((provider) => <ProviderRow key={provider.id} provider={provider} />)}</div>;
}
