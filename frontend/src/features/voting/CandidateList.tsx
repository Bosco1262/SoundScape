import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronUp, Undo2 } from 'lucide-react';
import type { RegionDetail } from '@soundscape/contracts';
import { useAuth } from '../../services/auth';
import { api } from '../../services/api';
import { Button } from '../../components/Button';
import { TrackArtwork } from '../../components/TrackArtwork';
import { AuthModal } from '../../components/AuthModal';

export function CandidateList({ detail }: { detail: RegionDetail }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [loginOpen, setLoginOpen] = useState(false);
  const [error, setError] = useState('');
  const mutation = useMutation({
    mutationFn: ({ candidateId, clear }: { candidateId: string; clear: boolean }) => clear ? api.clearVote(detail.region.id) : api.vote(detail.region.id, candidateId),
    onSuccess: (result) => {
      setError('');
      queryClient.setQueryData(['region', detail.region.id], result);
      queryClient.invalidateQueries({ queryKey: ['regions'] });
      queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
    },
    onError: (reason: Error) => setError(reason.message)
  });
  const vote = (candidateId: string, clear: boolean) => {
    if (!user) { setLoginOpen(true); return; }
    mutation.mutate({ candidateId, clear });
  };
  return <>
    <div className="mb-4 flex items-center justify-between"><div><h2 className="text-lg font-semibold">社区候选</h2><p className="mt-1 text-xs text-[#8793A8]">每个区域只能选择一首，改选会原子转移你的支持票。</p></div><span className="rounded-full bg-white/[.05] px-3 py-1 text-xs text-[#AAB4C8]">{detail.candidates.length} 首</span></div>
    {error && <p role="alert" className="mb-3 rounded-xl bg-[#FB7185]/10 p-3 text-sm text-[#FDA4AF]">{error}</p>}
    <div className="flex flex-col gap-2">{detail.candidates.map((candidate, index) => <article key={candidate.id} className={`flex items-center gap-3 rounded-2xl border p-3 transition sm:gap-4 ${candidate.selectedByMe ? 'border-cyan/30 bg-cyan/[.07]' : 'border-white/[.07] bg-white/[.025] hover:bg-white/[.05]'}`}>
      <span className={`w-5 text-center font-mono text-sm ${index === 0 && candidate.supportCount > 0 ? 'text-lime' : 'text-[#8793A8]'}`}>{String(index + 1).padStart(2, '0')}</span>
      <TrackArtwork src={candidate.track.artworkUrl} title={candidate.track.title} className="h-14 w-14 sm:h-16 sm:w-16" />
      <div className="min-w-0 flex-1"><h3 className="truncate text-sm font-semibold sm:text-base">{candidate.track.title}</h3><p className="mt-1 truncate text-xs text-[#AAB4C8]">{candidate.track.artist}</p><p className="mt-2 truncate text-[11px] text-[#8793A8]">由 {candidate.proposerName} 推荐 · {candidate.supportCount} 票</p></div>
      <Button variant={candidate.selectedByMe ? 'secondary' : 'ghost'} size="sm" disabled={mutation.isPending} onClick={() => vote(candidate.id, candidate.selectedByMe)} aria-label={candidate.selectedByMe ? `撤销对${candidate.track.title}的支持` : `支持${candidate.track.title}`} className={candidate.selectedByMe ? 'text-cyan' : 'shrink-0'}>{candidate.selectedByMe ? <><Undo2 size={14} /><span className="hidden sm:inline">撤销</span></> : <><ChevronUp size={15} /><span className="hidden sm:inline">支持</span></>}</Button>
      {candidate.selectedByMe && <Check size={15} className="hidden text-cyan sm:block" />}
    </article>)}</div>
    <AuthModal open={loginOpen} onClose={() => setLoginOpen(false)} />
  </>;
}
