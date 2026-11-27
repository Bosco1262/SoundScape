import { lazy, Suspense } from 'react';
import { Outlet, Route, Routes, Link } from 'react-router-dom';
import { AppHeader, BottomNavigation } from '../components/AppHeader';
import { PlayerBar } from '../components/PlayerBar';
const MapPage = lazy(() => import('../pages/MapPage'));
const RegionPage = lazy(() => import('../pages/RegionPage'));
const CreateRegionPage = lazy(() => import('../pages/CreateRegionPage'));
const ProposePage = lazy(() => import('../pages/ProposePage'));
const LeaderboardPage = lazy(() => import('../pages/LeaderboardPage'));
const ProfilePage = lazy(() => import('../pages/ProfilePage'));
const AdminPage = lazy(() => import('../pages/AdminPage'));

function PageFallback() {
  return <div className="mx-auto max-w-5xl px-4 py-8"><div className="h-56 animate-pulse rounded-3xl border border-white/[.06] bg-white/[.03]" /><div className="mt-4 grid gap-4 sm:grid-cols-2"><div className="h-36 animate-pulse rounded-2xl bg-white/[.03]" /><div className="h-36 animate-pulse rounded-2xl bg-white/[.03]" /></div></div>;
}

function AppLayout() {
  return <div className="min-h-screen bg-ink"><AppHeader /><div className="pt-[76px] pb-[160px] lg:pb-[100px]"><Suspense fallback={<PageFallback />}><Outlet /></Suspense></div><PlayerBar /><BottomNavigation /></div>;
}

function NotFound() {
  return <main className="mx-auto max-w-xl px-4 py-16 text-center"><p className="font-mono text-7xl font-black text-violet/30">404</p><h1 className="mt-4 text-2xl font-bold">这段声景不存在</h1><p className="mt-3 text-sm text-[#AAB4C8]">回到地图，继续探索由社区共同塑造的城市声音。</p><Link to="/" className="mt-6 inline-flex h-11 items-center rounded-xl bg-violet px-5 text-sm font-semibold">返回地图</Link></main>;
}

export function AppRouter() {
  return <Routes><Route element={<AppLayout />}><Route path="/" element={<MapPage />} /><Route path="/region/:id" element={<RegionPage />} /><Route path="/create" element={<CreateRegionPage />} /><Route path="/propose/:regionId" element={<ProposePage />} /><Route path="/leaderboard" element={<LeaderboardPage />} /><Route path="/profile" element={<ProfilePage />} /><Route path="/admin" element={<AdminPage />} /><Route path="*" element={<NotFound />} /></Route></Routes>;
}
