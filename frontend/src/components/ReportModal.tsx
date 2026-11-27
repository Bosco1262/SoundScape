import { useState, type FormEvent } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { api } from '../services/api';

export function ReportModal({ open, onClose, targetType, targetId }: { open: boolean; onClose: () => void; targetType: 'region' | 'candidate'; targetId: string }) {
  const [reason, setReason] = useState('此内容与真实地点不符，或存在不合适的歌曲信息。');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setPending(true);
    api.report({ targetType, targetId, reason }).then(() => setMessage('举报已提交，审核员将在后台处理。')).catch((error: Error) => setMessage(error.message)).finally(() => setPending(false));
  };
  return <Modal open={open} onClose={onClose} title="举报此内容">
    <form onSubmit={submit} className="flex flex-col gap-4"><label className="flex flex-col gap-2 text-sm">问题说明<textarea value={reason} onChange={(event) => setReason(event.target.value)} minLength={8} maxLength={500} required rows={4} className="resize-none rounded-xl border border-white/10 bg-white/[.05] p-3 text-white outline-none focus:border-cyan/50" /></label><p className="text-xs leading-5 text-[#8793A8]">举报仅记录内容 ID、原因和必要审计信息，不收集当前位置。</p>{message && <p role="status" className="text-sm text-cyan">{message}</p>}<Button type="submit" disabled={pending || message.includes('已提交')}>{pending ? '正在提交…' : '提交举报'}</Button></form>
  </Modal>;
}
