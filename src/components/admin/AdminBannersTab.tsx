import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../../api';
import { getErrorMessage } from '../../utils/errors';
import type { BannerAsset, SiteSettings } from '../../types';

interface AdminBannersTabProps {
  banners: BannerAsset[];
  initialHeroUrl: string;
  onReload: () => void;
  onSettingsUpdated: (s: SiteSettings) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export function AdminBannersTab({
  banners,
  initialHeroUrl,
  onReload,
  onSettingsUpdated,
  onToast,
}: AdminBannersTabProps) {
  const [heroUrl, setHeroUrl] = useState(initialHeroUrl);
  const [assetTitle, setAssetTitle] = useState('');
  const [assetUrl, setAssetUrl] = useState('');

  const handleSaveHero = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/admin/banners/hero', { method: 'POST', body: JSON.stringify({ imageUrl: heroUrl }) });
      onToast('Homepage hero banner updated!', 'success');
      onReload();
      const d = await apiFetch<{ settings: SiteSettings }>('/api/v1/settings');
      onSettingsUpdated(d.settings);
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    }
  };

  const handleAddBannerAsset = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/admin/banners/assets', {
        method: 'POST',
        body: JSON.stringify({ title: assetTitle, imageUrl: assetUrl }),
      });
      setAssetTitle('');
      setAssetUrl('');
      onToast('Banner asset added!', 'success');
      onReload();
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    }
  };

  const handleDeleteAsset = async (id: number) => {
    try {
      await apiFetch(`/api/v1/admin/banners/assets/${id}`, { method: 'DELETE' });
      onToast('Banner asset deleted.', 'success');
      onReload();
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl">Banner &amp; Photo Studio</h1>
      <form onSubmit={handleSaveHero} className="rounded-2xl bg-white border border-[#D4A037]/25 p-6 space-y-3 shadow-sm">
        <h2 className="font-serif-editorial text-lg font-bold">Homepage Hero Banner</h2>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            value={heroUrl}
            onChange={(e) => setHeroUrl(e.target.value)}
            placeholder="/images/melamitra-hero.jpg or image URL"
            className="flex-1 rounded-xl border border-[#D4A037]/40 px-4 py-2.5 text-sm"
          />
          <button className="rounded-xl bg-[#171933] px-5 py-2.5 text-xs font-bold text-[#F4D06F]">Save Hero</button>
        </div>
      </form>
      <form
        onSubmit={handleAddBannerAsset}
        className="rounded-2xl bg-white border border-[#D4A037]/25 p-6 space-y-3 shadow-sm"
      >
        <h2 className="font-serif-editorial text-lg font-bold">Add Reusable Banner Asset</h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <input
            required
            value={assetTitle}
            onChange={(e) => setAssetTitle(e.target.value)}
            placeholder="Asset Title"
            className="rounded-xl border border-[#D4A037]/40 px-3.5 py-2.5 text-sm"
          />
          <input
            required
            value={assetUrl}
            onChange={(e) => setAssetUrl(e.target.value)}
            placeholder="/images/... or https://..."
            className="rounded-xl border border-[#D4A037]/40 px-3.5 py-2.5 text-sm"
          />
          <button className="rounded-xl bg-[#E85D04] px-4 py-2.5 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5">
            <Plus className="h-4 w-4" /> Add Asset
          </button>
        </div>
      </form>
      <div className="grid sm:grid-cols-3 gap-4">
        {banners.map((b) => (
          <div key={b.id} className="overflow-hidden rounded-2xl bg-white border border-[#D4A037]/25 shadow-sm">
            <img src={b.image_url} alt={b.title} className="h-36 w-full object-cover" />
            <div className="p-3 flex items-center justify-between text-xs">
              <span className="font-bold truncate">{b.title}</span>
              <button onClick={() => handleDeleteAsset(b.id)} className="text-red-600 hover:text-red-800">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
