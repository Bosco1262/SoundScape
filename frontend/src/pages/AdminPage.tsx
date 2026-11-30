import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, AlertTriangle, Check, FileClock, Flag, Globe2, LayoutDashboard, MapPinned, Plug, RefreshCw, ScrollText, ShieldCheck, Users, Vote, X } from 'lucide-react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAuth } from '../services/auth';
import { api } from '../services/api';
import { Badge, Panel } from '../components/Panel';
import { Button } from '../components/Button';
import { AuthModal } from '../components/AuthModal';
import { ProviderTable } from '../features/admin/ProviderTable';

type Tab = 'overview' | 'providers' | 'moderation' | 'audit';
const allTabs = [{ id: 'overview', label: '运行概览', icon: LayoutDashboard, adminOnly: false }, { id: 'providers', label: '服务商', icon: Plug, adminOnly: true }, { id: 'moderation', label: '内容治理', icon: Flag, adminOnly: false }, { id: 'audit', label: '审计日志', icon: ScrollText, adminOnly: true }] as const;

export default function AdminPage() {
  const { user, loading } = useAuth();
  const [tab, setTab] = useState<Tab>('overview');
  const [loginOpen, setLoginOpen] = useState(false);
  const [market, setMarket] = useState<'all' | 'cn' | 'global'>('all');
  const [reconcileMessage, setReconcileMessage] = useState('');
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'admin';
  const allowed = isAdmin || user?.role === 'moderator';
  const visibleTabs = allTabs.filter((entry) => !entry.adminOnly || isAdmin);
  const metrics = useQuery({ queryKey: ['admin-metrics'], queryFn: api.metrics, enabled: allowed });
  const providers = useQuery({ queryKey: ['providers', 'admin'], queryFn: () => api.providers(), enabled: isAdmin });
  const reports = useQuery({ queryKey: ['admin-reports'], queryFn: api.reports, enabled: allowed });
  const versions = useQuery({ queryKey: ['admin-versions'], queryFn: api.regionVersions, enabled: allowed });
  const audit = useQuery({ queryKey: ['admin-audit'], queryFn: api.audit, enabled: isAdmin && tab === 'audit' });
  const users = useQuery({ queryKey: ['admin-users'], queryFn: api.adminUsers, enabled: isAdmin && tab === 'moderation' });
  const mapping = useQuery({ queryKey: ['admin-mapping'], queryFn: api.mappingExceptions, enabled: allowed && tab === 'moderation' });
  const refresh = () => { queryClient.invalidateQueries({ queryKey: ['admin-reports'] }); queryClient.invalidateQueries({ queryKey: ['admin-versions'] }); queryClient.invalidateQueries({ queryKey: ['admin-metrics'] }); };
  const moderate = useMutation({ mutationFn: ({ id, status, action }: { id: string; status: 'resolved' | 'dismissed'; action: 'none' | 'hide' }) => api.moderateReport(id, status, action), onSuccess: refresh });
  const review = useMutation({ mutationFn: ({ id, approved }: { id: string; approved: boolean }) => api.reviewRegionVersion(id, approved, approved ? '边界与说明符合社区规范。' : '请修正边界或补充地点说明后重新提交。'), onSuccess: refresh });
  const toggleUser = useMutation({ mutationFn: ({ id, status }: { id: string; status: 'active' | 'disabled' }) => api.setUserStatus(id, status), onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-users'] }) });
  const reconcileAll = useMutation({
    mutationFn: async () => {
      const [globalList, cnList] = await Promise.all([api.regions('global'), api.regions('cn')]);
      const ids = [...globalList.items, ...cnList.items].map((region) => region.id);
      let fixed = 0;
      for (const id of ids) {
        const res = await api.reconcileRegion(id);
        if (res.before !== res.after) fixed += 1;
      }
      return { total: ids.length, fixed };
    },
    onSuccess: ({ total, fixed }) => {
      setReconcileMessage(`已核对 ${total} 个区域投票明细，修复 ${fixed} 个计数偏差。`);
      refresh();
      queryClient.invalidateQueries({ queryKey: ['regions'] });
    },
    onError: (error: Error) => setReconcileMessage(error.message)
  });

  if (loading) return <main className="p-8"><Panel className="h-48 animate-pulse" /></main>;
  if (!allowed) return <main className="mx-auto max-w-2xl px-4 py-12"><Panel className="p-8 text-center"><ShieldCheck className="mx-auto text-lime" size={40} /><h1 className="mt-5 text-2xl font-bold">管理后台需要管理员权限</h1><p className="mt-3 text-sm leading-6 text-[#AAB4C8]">服务商密钥、用户授权与内容审核均受 RBAC 保护。本地体验可使用管理员演示登录。</p><Button className="mt-6" onClick={() => setLoginOpen(true)}>管理员演示登录</Button></Panel><AuthModal open={loginOpen} onClose={() => setLoginOpen(false)} /></main>;
  const filteredProviders = providers.data?.items.filter((provider) => market === 'all' || provider.markets.includes(market)) ?? [];
  const cards = [
    { label: '有效区域', value: metrics.data?.activeRegions ?? 0, icon: MapPinned, color: 'text-cyan' },
    { label: '有效投票', value: metrics.data?.totalVotes ?? 0, icon: Vote, color: 'text-violet' },
    { label: '待处理举报', value: metrics.data?.pendingReports ?? 0, icon: Flag, color: 'text-[#FB7185]' },
    { label: '映射异常', value: metrics.data?.mappingExceptions ?? 0, icon: AlertTriangle, color: 'text-[#FBBF24]' }
  ];
  return <main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6">
    <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><Badge tone="lime"><ShieldCheck size={12} />受保护管理域</Badge><h1 className="mt-3 text-2xl font-bold sm:text-3xl">SoundScape 控制台</h1><p className="mt-2 text-sm text-[#AAB4C8]">双市场服务商、区域版本、内容治理与配置审计。</p></div><div className="flex items-center gap-3">{isAdmin && <Button size="sm" variant="secondary" disabled={reconcileAll.isPending} onClick={() => reconcileAll.mutate()}><RefreshCw size={14} className={reconcileAll.isPending ? 'animate-spin' : ''} />投票对账</Button>}<span className="text-xs text-[#8793A8]">操作者：{user.displayName}</span></div></div>
    {reconcileMessage && <p role="status" className="mb-4 rounded-xl border border-cyan/20 bg-cyan/10 px-4 py-2 text-xs text-cyan">{reconcileMessage}</p>}
    <div className="mb-5 flex gap-2 overflow-x-auto rounded-2xl border border-white/[.07] bg-[#101827] p-2">{visibleTabs.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => setTab(id)} className={`flex shrink-0 cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm transition ${tab === id ? 'bg-violet text-white' : 'text-[#AAB4C8] hover:bg-white/[.05]'}`}><Icon size={16} />{label}</button>)}</div>
    {tab === 'overview' && <div className="flex flex-col gap-5"><section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(({ label, value, icon: Icon, color }) => <Panel key={label} className="p-5"><div className="flex items-center justify-between"><span className="text-sm text-[#AAB4C8]">{label}</span><Icon size={19} className={color} /></div><p className="mt-4 text-3xl font-bold">{value}</p><p className="mt-2 text-xs text-[#8793A8]">来自当前 MongoDB 数据集</p></Panel>)}</section><div className="grid gap-5 xl:grid-cols-[1fr_340px]"><Panel className="p-5"><div className="mb-5 flex items-center justify-between"><div><h2 className="font-semibold">市场服务健康</h2><p className="mt-1 text-xs text-[#8793A8]">演示指标；真实探测仅在账号配置后启用</p></div><Activity size={18} className="text-lime" /></div><div className="h-64"><ResponsiveContainer width="100%" height="100%"><LineChart data={metrics.data?.providerHealth ?? []}><XAxis dataKey="date" stroke="#8793A8" fontSize={11} /><YAxis domain={[90, 100]} stroke="#8793A8" fontSize={11} /><Tooltip contentStyle={{ background: '#101827', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12 }} /><Line type="monotone" dataKey="global" name="海外" stroke="#8B5CF6" strokeWidth={2} dot={false} /><Line type="monotone" dataKey="cn" name="中国大陆" stroke="#22D3EE" strokeWidth={2} dot={false} /></LineChart></ResponsiveContainer></div></Panel><Panel className="p-5"><div className="mb-4 flex items-center gap-2"><Globe2 size={18} className="text-cyan" /><h2 className="font-semibold">市场隔离</h2></div><div className="flex flex-col gap-3 text-sm"><div className="rounded-xl bg-violet/[.08] p-4"><p className="font-medium">海外</p><p className="mt-2 text-xs leading-5 text-[#AAB4C8]">MapTiler / Mapbox · 独立配额与回退链</p></div><div className="rounded-xl bg-cyan/[.07] p-4"><p className="font-medium">中国大陆</p><p className="mt-2 text-xs leading-5 text-[#AAB4C8]">高德 · GCJ-02 仅在适配层转换</p></div></div></Panel></div></div>}
    {tab === 'providers' && isAdmin && <Panel className="p-4 sm:p-5"><div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><h2 className="text-lg font-semibold">服务商注册与配置</h2><p className="mt-1 text-xs text-[#8793A8]">Mock 与实验状态不会被标记为真实已验证。</p></div><select value={market} onChange={(event) => setMarket(event.target.value as any)} aria-label="筛选市场" className="h-9 rounded-xl border border-white/10 bg-[#182235] px-3 text-xs outline-none"><option value="all">全部市场</option><option value="global">海外</option><option value="cn">中国大陆</option></select></div><ProviderTable providers={filteredProviders} /></Panel>}
    {tab === 'moderation' && <div className="grid gap-5 xl:grid-cols-2"><Panel className="p-5"><div className="mb-4 flex items-center gap-2"><Flag size={18} className="text-[#FB7185]" /><h2 className="font-semibold">举报处理</h2></div>{reports.data?.items.length ? <div className="flex flex-col gap-3">{reports.data.items.map((report) => <article key={report.id} className="rounded-xl border border-white/[.07] p-4"><div className="flex items-center justify-between"><Badge tone={report.status === 'pending' ? 'rose' : 'neutral'}>{report.status}</Badge><span className="text-[10px] text-[#8793A8]">{report.targetType} · {report.targetId}</span></div><p className="mt-3 text-sm leading-6">{report.reason}</p>{report.status === 'pending' && <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" onClick={() => moderate.mutate({ id: report.id, status: 'resolved', action: 'hide' })}><Check size={14} />隐藏并解决</Button><Button size="sm" variant="ghost" onClick={() => moderate.mutate({ id: report.id, status: 'dismissed', action: 'none' })}><X size={14} />驳回</Button></div>}</article>)}</div> : <p className="text-sm text-[#8793A8]">当前没有举报记录。</p>}</Panel><Panel className="p-5"><div className="mb-4 flex items-center gap-2"><FileClock size={18} className="text-cyan" /><h2 className="font-semibold">区域版本审核</h2></div>{versions.data?.items.length ? <div className="flex flex-col gap-3">{versions.data.items.map((version) => <article key={version.id} className="rounded-xl border border-white/[.07] p-4"><div className="flex items-center justify-between"><p className="font-medium">{version.payload.name}</p><Badge tone={version.status === 'pending' ? 'violet' : 'neutral'}>{version.status}</Badge></div><p className="mt-2 text-xs text-[#8793A8]">{version.payload.city} · {version.regionId}</p><p className="mt-3 text-sm leading-6 text-[#AAB4C8]">{version.payload.description}</p>{version.status === 'pending' && <div className="mt-3 flex gap-2"><Button size="sm" onClick={() => review.mutate({ id: version.id, approved: true })}><Check size={14} />批准应用</Button><Button size="sm" variant="ghost" onClick={() => review.mutate({ id: version.id, approved: false })}><X size={14} />拒绝</Button></div>}</article>)}</div> : <p className="text-sm text-[#8793A8]">当前没有区域版本提交。</p>}</Panel><Panel className="p-5 xl:col-span-2"><div className="grid gap-6 lg:grid-cols-2">{isAdmin && <div><div className="mb-4 flex items-center gap-2"><Users size={18} className="text-violet" /><h2 className="font-semibold">用户治理</h2></div><div className="flex max-h-72 flex-col gap-2 overflow-y-auto">{users.data?.items.map((entry) => <div key={entry.id} className="flex items-center gap-3 rounded-xl bg-white/[.03] p-3"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-violet/15 text-xs">{entry.displayName.slice(0, 1)}</span><div className="min-w-0 flex-1"><p className="truncate text-sm">{entry.displayName}</p><p className="text-[10px] text-[#8793A8]">{entry.role} · {entry.status}</p></div><Button size="sm" variant="ghost" onClick={() => toggleUser.mutate({ id: entry.id, status: entry.status === 'disabled' ? 'active' : 'disabled' })}>{entry.status === 'disabled' ? '恢复' : '停用'}</Button></div>)}</div></div>}<div><div className="mb-4 flex items-center gap-2"><AlertTriangle size={18} className="text-[#FBBF24]" /><h2 className="font-semibold">跨商映射异常</h2></div>{mapping.data?.items.length ? <div className="flex max-h-72 flex-col gap-2 overflow-y-auto">{mapping.data.items.map((entry) => <div key={entry.id} className="rounded-xl bg-white/[.03] p-3"><p className="text-sm">{entry.title}</p><p className="mt-1 text-[10px] text-[#8793A8]">{entry.artist} · 引用 {entry.providerRefs} 个{entry.missingIsrc ? ' · 缺少 ISRC' : ''}</p></div>)}</div> : <p className="text-sm text-[#8793A8]">当前没有缺 ISRC 或无服务引用的曲目。</p>}</div></div></Panel></div>}
    {tab === 'audit' && isAdmin && <Panel className="overflow-hidden"><div className="border-b border-white/[.07] p-5"><h2 className="font-semibold">配置与治理审计</h2><p className="mt-1 text-xs text-[#8793A8]">敏感字段已脱敏，不记录位置或令牌。</p></div><div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-white/[.03] text-xs text-[#8793A8]"><tr><th className="px-5 py-3">时间</th><th className="px-5 py-3">操作</th><th className="px-5 py-3">目标</th><th className="px-5 py-3">说明</th></tr></thead><tbody>{audit.data?.items.map((entry) => <tr key={entry.id} className="border-t border-white/[.05]"><td className="px-5 py-3 text-xs text-[#AAB4C8]">{new Date(entry.createdAt).toLocaleString('zh-CN')}</td><td className="px-5 py-3 font-mono text-xs text-cyan">{entry.action}</td><td className="px-5 py-3 text-xs">{entry.targetId}</td><td className="px-5 py-3 text-xs text-[#AAB4C8]">{entry.detail}</td></tr>)}</tbody></table>{audit.data?.items.length === 0 && <p className="p-8 text-center text-sm text-[#8793A8]">还没有审计记录。</p>}</div></Panel>}
  </main>;
}
