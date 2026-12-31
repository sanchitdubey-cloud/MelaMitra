import { useState, type FormEvent } from 'react';
import { Lock } from 'lucide-react';
import { apiFetch, setToken } from '../../api';
import { getErrorMessage } from '../../utils/errors';
import type { User } from '../../types';

interface AdminLoginScreenProps {
  onAdminLogin: (u: User) => void;
  onExit: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export function AdminLoginScreen({ onAdminLogin, onExit, onToast }: AdminLoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: User }>('/api/v1/admin/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setToken(data.token);
      onAdminLogin(data.user);
      onToast('Signed into MelaMitra Admin Console.', 'success');
    } catch (err: unknown) {
      setAuthError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-royal-night flex items-center justify-center p-6 text-[#FBF6EC]">
      <div className="w-full max-w-md rounded-[28px] border border-[#D4A037]/45 bg-[#15172E]/92 backdrop-blur-xl p-8 shadow-[0_30px_90px_rgba(0,0,0,0.6)]">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E85D04] to-[#D4A037] text-[#0F1020] shadow-lg">
            <Lock className="h-7 w-7" />
          </div>
          <img src="/images/melamitra-logo-light.svg" alt="MelaMitra" className="mt-4 h-9 w-auto" />
          <h1 className="mt-2 font-display text-2xl text-brass-gradient">Admin Console</h1>
          <p className="mt-1 text-xs text-white/65">
            Restricted governance portal. Organizer, Vendor, and Customer logins are not permitted here.
          </p>
        </div>

        <form onSubmit={handleLogin} className="mt-7 space-y-4">
          {authError && (
            <div className="rounded-xl border border-red-400/50 bg-red-950/60 px-4 py-2.5 text-xs font-semibold text-red-200">
              {authError}
            </div>
          )}
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Administrator Email"
            className="w-full rounded-xl border border-[#D4A037]/40 bg-[#0F1020] px-4 py-3 text-sm text-white focus:border-[#F4D06F] focus:outline-none"
          />
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Administrator Password"
            className="w-full rounded-xl border border-[#D4A037]/40 bg-[#0F1020] px-4 py-3 text-sm text-white focus:border-[#F4D06F] focus:outline-none"
          />
          <button
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-r from-[#D4A037] to-[#E85D04] py-3.5 text-sm font-extrabold text-[#0F1020] shadow-lg transition hover:brightness-110"
          >
            {loading ? 'Verifying...' : 'Sign In to Admin Console'}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between text-xs text-white/60">
          <button onClick={onExit} className="hover:text-[#F4D06F]">
            ← Back to MelaMitra
          </button>
          <button
            type="button"
            onClick={() => {
              setEmail('admin@melamitra.in');
              setPassword('Admin@123');
            }}
            className="text-[#F4D06F]/80 hover:text-[#F4D06F]"
          >
            Fill demo admin
          </button>
        </div>
      </div>
    </div>
  );
}
