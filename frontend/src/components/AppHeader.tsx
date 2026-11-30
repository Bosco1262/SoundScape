import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { AudioLines, Globe2, LogOut, Map, Shield, Trophy, UserRound } from 'lucide-react';
import { useSettings } from '../services/market';
import { useAuth } from '../services/auth';
import { Button } from './Button';
import { AuthModal } from './AuthModal';

export function AppHeader() {
  const { market, setMarket } = useSettings();
  const { user, logout } = useAuth();
  const [loginOpen, setLoginOpen] = useState(false);
  const navClass = ({ isActive }: { isActive: boolean }) => `flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition ${isActive ? 'bg-white/[.08] text-white' : 'text-[#AAB4C8] hover:text-white'}`;
  return <>
    <header className="fixed inset-x-0 top-0 z-50 flex h-[76px] items-center gap-4 border-b border-white/[.07] bg-[#070B14]/80 px-4 backdrop-blur-2xl sm:px-6">
      <Link to="/" className="flex shrink-0 items-center gap-3" aria-label="SoundScape 首页">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-violet to-[#5B45C7] shadow-glow"><AudioLines size={22} /></span>
        <span className="hidden flex-col sm:flex"><span className="text-[15px] font-bold tracking-[.14em]">SOUNDSCAPE</span><span className="text-[10px] tracking-[.22em] text-[#8793A8]">城市有声，此刻共鸣</span></span>
      </Link>
      <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="主导航">
        <NavLink to="/" className={navClass}><Map size={16} />地图</NavLink>
        <NavLink to="/leaderboard" className={navClass}><Trophy size={16} />排行榜</NavLink>
        <NavLink to="/profile" className={navClass}><UserRound size={16} />个人中心</NavLink>
        {(user?.role === 'admin' || user?.role === 'moderator') && <NavLink to="/admin" className={navClass}><Shield size={16} />管理后台</NavLink>}
      </nav>
      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <div className="flex rounded-xl border border-white/[.08] bg-white/[.04] p-1" aria-label="首发市场">
          <button onClick={() => setMarket('global')} className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs transition sm:px-3 ${market === 'global' ? 'bg-violet text-white' : 'text-[#AAB4C8] hover:text-white'}`}><Globe2 className="mr-1 inline" size={13} />海外</button>
          <button onClick={() => setMarket('cn')} className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs transition sm:px-3 ${market === 'cn' ? 'bg-violet text-white' : 'text-[#AAB4C8] hover:text-white'}`}>中国大陆</button>
        </div>
        {user ? <div className="flex items-center gap-2">
          <Link to="/profile" className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-white/[.06]"><span className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-[#070B14]" style={{ background: user.avatarColor }}>{user.displayName.slice(0, 1)}</span><span className="hidden max-w-24 truncate text-sm md:block">{user.displayName}</span></Link>
          <Button variant="ghost" size="icon" onClick={() => logout()} aria-label="退出登录"><LogOut size={17} /></Button>
        </div> : <Button size="sm" onClick={() => setLoginOpen(true)}>登录</Button>}
      </div>
    </header>
    <AuthModal open={loginOpen} onClose={() => setLoginOpen(false)} />
  </>;
}

export function BottomNavigation() {
  const { user } = useAuth();
  return <nav className="fixed inset-x-3 bottom-3 z-50 flex h-16 items-center justify-around rounded-2xl border border-white/10 bg-[#101827]/90 px-2 backdrop-blur-2xl lg:hidden" aria-label="移动导航">
    <NavLink to="/" className={navClass}><Map size={18} /><span>地图</span></NavLink>
    <NavLink to="/leaderboard" className={navClass}><Trophy size={18} /><span>榜单</span></NavLink>
    <NavLink to="/profile" className={navClass}><UserRound size={18} /><span>我的</span></NavLink>
    {(user?.role === 'admin' || user?.role === 'moderator') && <NavLink to="/admin" className={navClass}><Shield size={18} /><span>管理</span></NavLink>}
  </nav>;
}

const navClass = ({ isActive }: { isActive: boolean }) => `flex min-w-16 flex-col items-center gap-1 rounded-xl px-3 py-2 text-[10px] transition ${isActive ? 'bg-violet/15 text-[#C4B5FD]' : 'text-[#AAB4C8]'}`;
