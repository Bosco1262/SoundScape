import { useEffect, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Headphones, ShieldCheck } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';
import { useAuth } from '../services/auth';
import { api } from '../services/api';

type Mode = 'login' | 'register' | 'demo';

export function AuthModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { login, loginEmail, register } = useAuth();
  const config = useQuery({ queryKey: ['config'], queryFn: api.config, staleTime: Infinity });
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('城市漫游者');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [admin, setAdmin] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (open) { setError(''); setMode('login'); }
  }, [open]);
  useEffect(() => {
    if (config.data && !config.data.demoMode) setMode('login');
  }, [config.data]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError('');
    const action = mode === 'demo' ? login(name, admin) : mode === 'login' ? loginEmail(email, password) : register(name, email, password);
    action.then(onClose).catch((reason: Error) => setError(reason.message)).finally(() => setPending(false));
  };
  const tab = (value: Mode, label: string, visible = true) => visible ? <button key={value} type="button" onClick={() => { setMode(value); setError(''); }} className={`flex-1 cursor-pointer rounded-lg px-3 py-2 text-xs transition ${mode === value ? 'bg-violet text-white' : 'text-[#AAB4C8] hover:bg-white/[.05]'}`}>{label}</button> : null;
  return <Modal open={open} onClose={onClose} title="加入城市声景">
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div className="flex rounded-xl border border-white/[.08] bg-white/[.03] p-1">
        {tab('login', '邮箱登录')}
        {tab('register', '注册')}
        {tab('demo', '演示登录', config.data?.demoMode !== false)}
      </div>
      <div className="flex gap-3 rounded-2xl border border-cyan/15 bg-cyan/[.06] p-4 text-sm leading-6 text-[#AAB4C8]">
        <Headphones className="mt-1 shrink-0 text-cyan" size={20} />
        <p>{mode === 'demo' ? '演示账号用于本地体验，不验证真实身份。' : '游客可以自由探索。登录后即可荐歌、每区单选投票并管理音乐绑定。'}</p>
      </div>
      {(mode === 'demo' || mode === 'register') && <label className="flex flex-col gap-2 text-sm font-medium text-[#F7F8FC]">
        显示名称
        <input value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={30} required autoComplete="nickname" className="h-11 rounded-xl border border-white/10 bg-white/[.06] px-3 text-white outline-none transition focus:border-cyan/60 focus:ring-2 focus:ring-cyan/15" />
      </label>}
      {mode !== 'demo' && <>
        <label className="flex flex-col gap-2 text-sm font-medium text-[#F7F8FC]">
          邮箱
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} required autoComplete="email" className="h-11 rounded-xl border border-white/10 bg-white/[.06] px-3 text-white outline-none transition focus:border-cyan/60 focus:ring-2 focus:ring-cyan/15" />
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium text-[#F7F8FC]">
          密码
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={10} maxLength={128} required autoComplete={mode === 'register' ? 'new-password' : 'current-password'} className="h-11 rounded-xl border border-white/10 bg-white/[.06] px-3 text-white outline-none transition focus:border-cyan/60 focus:ring-2 focus:ring-cyan/15" />
          <span className="text-xs font-normal text-[#8793A8]">至少 10 个字符；服务端仅保存 scrypt 哈希。</span>
        </label>
      </>}
      {mode === 'demo' && <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/[.08] p-3 text-sm text-[#AAB4C8] hover:bg-white/[.04]">
        <input type="checkbox" checked={admin} onChange={(event) => setAdmin(event.target.checked)} className="mt-1 accent-[#8B5CF6]" />
        <span className="flex flex-col gap-1"><span className="flex items-center gap-2 text-white"><ShieldCheck size={16} />以管理员身份体验</span><span className="text-xs">仅在 DEMO_MODE 开启时可用，用于服务商与内容治理演示。</span></span>
      </label>}
      {error && <p role="alert" className="rounded-xl bg-[#FB7185]/10 p-3 text-sm text-[#FDA4AF]">{error}</p>}
      <Button type="submit" size="lg" disabled={pending}>{pending ? '正在进入…' : mode === 'register' ? '创建账号并进入' : mode === 'demo' ? '进入演示环境' : '登录 SoundScape'}</Button>
      {mode !== 'demo' && <p className="text-center text-xs leading-5 text-[#8793A8]">生产管理员需将邮箱加入服务端 ADMIN_EMAILS 白名单。</p>}
    </form>
  </Modal>;
}
