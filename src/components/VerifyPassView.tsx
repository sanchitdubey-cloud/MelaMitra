import { useEffect, useState, FormEvent } from 'react';
import { CheckCircle2, QrCode, Search, ShieldAlert } from 'lucide-react';
import { apiFetch } from '../api';
import { PassIdCard } from './PassIdCard';
import type { FestivalPass, User } from '../types';

interface VerifyPassViewProps {
  user: User | null;
  initialCode?: string;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export function VerifyPassView({ user, initialCode = '', onToast }: VerifyPassViewProps) {
  const [code, setCode] = useState(initialCode || 'MM-PASS-2026-K8R4M2');
  const [pass, setPass] = useState<FestivalPass | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const runVerify = async (target: string) => {
    const clean = target.trim();
    if (!clean) return;
    setError('');
    setPass(null);
    setLoading(true);
    try {
      const data = await apiFetch<{ valid: boolean; pass: FestivalPass }>(`/api/v1/verify/${encodeURIComponent(clean)}`);
      setPass(data.pass);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      setCode(initialCode);
      runVerify(initialCode);
    }
  }, [initialCode]);

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    runVerify(code);
  };

  const handleCheckIn = async () => {
    if (!pass) return;
    try {
      await apiFetch(`/api/v1/verify/${pass.pass_code}/checkin`, { method: 'POST' });
      setPass({ ...pass, checked_in: 1 });
      onToast(`${pass.holder_name} checked in successfully!`, 'success');
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  return (
    <section className="min-h-screen bg-jali pt-28 pb-24 px-6">
      <div className="mx-auto max-w-3xl text-center">
        <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#171933] text-[#F4D06F] shadow-lg">
          <QrCode className="h-7 w-7" />
        </div>
        <h1 className="mt-4 font-display text-3xl sm:text-5xl text-[#171933]">
          Verify Digital <span className="text-saffron-gradient">ID Pass</span>
        </h1>
        <p className="mt-2 text-sm text-[#171933]/70">
          Enter any MelaMitra Unique Pass ID (try <code className="font-mono-code font-bold text-[#E85D04]">MM-PASS-2026-K8R4M2</code>) or scan a pass QR code to verify authenticity at entry gates.
        </p>

        <form onSubmit={handleVerify} className="mt-8 flex flex-col sm:flex-row gap-3 max-w-xl mx-auto">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#171933]/45" />
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="MM-PASS-2026-XXXXXX"
              className="w-full rounded-full border-2 border-[#D4A037]/40 bg-white pl-10 pr-4 py-3 text-sm font-mono-code uppercase"
            />
          </div>
          <button disabled={loading} className="rounded-full bg-gradient-to-r from-[#E85D04] to-[#FF8A00] px-7 py-3 text-sm font-extrabold text-white shadow-lg">
            {loading ? 'Checking...' : 'Verify Pass'}
          </button>
        </form>

        {error && (
          <div className="mt-8 inline-flex items-center gap-2 rounded-2xl border border-red-300 bg-red-50 px-5 py-3 text-sm font-semibold text-red-700">
            <ShieldAlert className="h-5 w-5" /> {error}
          </div>
        )}

        {pass && (
          <div className="mt-10 flex flex-col items-center">
            {pass.status === 'CANCELLED' ? (
              <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-red-100 border border-red-300 px-5 py-2 text-xs font-extrabold uppercase tracking-wider text-red-800">
                <ShieldAlert className="h-4 w-4" /> Pass Cancelled — Deny Entry
              </div>
            ) : (
              <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-emerald-100 border border-emerald-300 px-5 py-2 text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                <CheckCircle2 className="h-4 w-4" /> Authentic Pass Verified
              </div>
            )}
            <PassIdCard pass={pass} />
            {(user?.role === 'ORGANIZER' || user?.role === 'ADMIN') && !pass.checked_in && pass.status !== 'CANCELLED' && (
              <button
                onClick={handleCheckIn}
                className="mt-6 rounded-full bg-[#0D7A5F] px-7 py-3 text-sm font-extrabold text-white shadow-lg hover:bg-emerald-700 transition"
              >
                Mark Attendee Checked In
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
