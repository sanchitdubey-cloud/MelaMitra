import { useRef, useState } from 'react';
import { Layers, Ticket } from 'lucide-react';
import { apiFetch } from '../../api';
import { getErrorMessage } from '../../utils/errors';
import { FloorLayoutView } from '../FloorLayoutView';
import { PassIdCard } from '../PassIdCard';
import type { FestivalPass } from '../../types';

interface CustomerPassesViewProps {
  passes: FestivalPass[];
  onReload: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export function CustomerPassesView({ passes, onReload, onToast }: CustomerPassesViewProps) {
  const [openPassLayoutId, setOpenPassLayoutId] = useState<number | null>(null);
  const passLayoutRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const handleCancelPass = async (id: number) => {
    try {
      await apiFetch(`/api/v1/passes/${id}/cancel`, { method: 'PATCH' });
      onToast('Pass cancelled.', 'success');
      onReload();
    } catch (err: unknown) {
      onToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <div>
      <div className="flex items-center gap-2 mb-5">
        <Ticket className="h-5 w-5 text-[#0D7A5F]" />
        <h3 className="font-serif-editorial text-2xl font-bold">My Digital ID Card Passes ({passes.length})</h3>
      </div>
      {passes.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#D4A037] bg-white/80 p-12 text-center text-sm text-[#171933]/65">
          You haven’t booked any festival passes yet. Browse Festivals to see coming vendors &amp; book your QR ID card!
        </div>
      ) : (
        <div className="grid gap-10 md:grid-cols-2">
          {passes.map((p) => (
            <div key={p.id} className="flex flex-col items-center space-y-3">
              <PassIdCard pass={p} />
              <div className="flex flex-wrap justify-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => {
                    setOpenPassLayoutId((cur) => {
                      const next = cur === p.id ? null : p.id;
                      if (next !== null) {
                        setTimeout(
                          () => passLayoutRefs.current[p.id]?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
                          90,
                        );
                      }
                      return next;
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0D7A5F] px-5 py-2 text-xs font-bold text-white shadow hover:bg-emerald-700 transition"
                >
                  <Layers className="h-3.5 w-3.5" />
                  {openPassLayoutId === p.id ? 'Hide Venue Floor Layout' : 'View Venue Floor Layout'}
                </button>
                {!p.admitted && p.status !== 'CANCELLED' && (
                  <button
                    type="button"
                    onClick={() => handleCancelPass(p.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-red-300 bg-white px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-50 transition"
                  >
                    Cancel Pass
                  </button>
                )}
              </div>
              {openPassLayoutId === p.id && (
                <div
                  ref={(el) => {
                    passLayoutRefs.current[p.id] = el;
                  }}
                  className="w-full print:hidden scroll-mt-24"
                >
                  <FloorLayoutView booths={p.booths} layout={p.layout} totalStalls={p.total_stalls} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
