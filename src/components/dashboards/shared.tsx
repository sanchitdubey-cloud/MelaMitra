import type { ChangeEvent } from 'react';
import { ExternalLink } from 'lucide-react';

export const FLOOR_COLORS = ['#E85D04', '#0D7A5F', '#C9184A', '#3B82F6', '#D4A037', '#7C3AED'];

export function smoothScrollTo(el: HTMLElement | null) {
  if (!el) return;
  setTimeout(() => {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 90);
}

export function handleFileToDataUrl(
  e: ChangeEvent<HTMLInputElement>,
  onDone: (dataUrl: string) => void,
  onToast: (msg: string, type?: 'success' | 'error') => void,
) {
  const file = e.target.files?.[0];
  if (!file) return;
  if (file.size > 2.2 * 1024 * 1024) {
    onToast('Image is larger than 2 MB. Please compress it with Squoosh or iLoveIMG first!', 'error');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === 'string') onDone(reader.result);
  };
  reader.readAsDataURL(file);
}

export function BannerHelperNote() {
  return (
    <div className="rounded-xl border border-[#D4A037]/40 bg-[#FFF8E7] p-3 text-[11px] text-[#171933]/85 space-y-1.5">
      <div>
        <strong>Recommended Banner Dimensions:</strong>{' '}
        <span className="font-mono-code font-bold text-[#E85D04]">1600 × 900 px</span> (16:9 widescreen · JPG/PNG/WebP ·
        max 2 MB)
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold text-[#171933]/65">Free tools to resize / compress:</span>
        <a
          href="https://squoosh.app"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-full bg-white border border-[#D4A037]/40 px-2.5 py-0.5 font-bold text-[#0D7A5F] hover:bg-[#0D7A5F] hover:text-white transition"
        >
          Squoosh <ExternalLink className="h-2.5 w-2.5" />
        </a>
        <a
          href="https://www.iloveimg.com/resize-image"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-full bg-white border border-[#D4A037]/40 px-2.5 py-0.5 font-bold text-[#E85D04] hover:bg-[#E85D04] hover:text-white transition"
        >
          iLoveIMG Resize <ExternalLink className="h-2.5 w-2.5" />
        </a>
        <a
          href="https://www.canva.com"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-full bg-white border border-[#D4A037]/40 px-2.5 py-0.5 font-bold text-[#7C3AED] hover:bg-[#7C3AED] hover:text-white transition"
        >
          Canva Free <ExternalLink className="h-2.5 w-2.5" />
        </a>
      </div>
    </div>
  );
}
