import { Disc3 } from 'lucide-react';
import { twMerge } from 'tailwind-merge';

export function TrackArtwork({ src, title, className, priority = false }: { src: string; title: string; className?: string; priority?: boolean }) {
  return <div className={twMerge('relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-violet/40 to-cyan/10', className)}>
    <img
      src={src}
      alt={`${title} 封面`}
      width={480}
      height={480}
      className="h-full w-full object-cover"
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding="async"
      onError={(event) => { event.currentTarget.style.display = 'none'; }}
    />
    <Disc3 className="absolute -z-0 text-white/40" size={24} />
  </div>;
}
