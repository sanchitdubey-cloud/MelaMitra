import { useState, FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Building2, CheckCircle2, KeyRound, ShieldCheck, Store, Ticket, X } from 'lucide-react';
import { apiFetch, setToken } from '../api';
import type { User } from '../types';

interface AuthModalProps {
  open: boolean;
  initialMode: 'login' | 'signup';
  onClose: () => void;
  onSuccess: (user: User) => void;
}

const INDIAN_STATES = [
  'Andhra Pradesh', 'Assam', 'Bihar', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh',
  'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Odisha', 'Punjab', 'Rajasthan',
  'Tamil Nadu', 'Telangana', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

export function AuthModal({ open, initialMode, onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>(initialMode);
  const [role, setRole] = useState<'ORGANIZER' | 'VENDOR' | 'CUSTOMER'>('CUSTOMER');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Shared fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('Maharashtra');
  const [organizationName, setOrganizationName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [gstOrUdyam, setGstOrUdyam] = useState('');
  const [categoryFocus, setCategoryFocus] = useState('Handloom & Textiles');
  const [website, setWebsite] = useState('');
  const [pledge, setPledge] = useState(true);

  // Forgot Password + OTP
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtp, setDemoOtp] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const resetMessages = () => {
    setError('');
    setNotice('');
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    setLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: User }>('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setToken(data.token);
      onSuccess(data.user);
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    setLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: User }>('/api/v1/auth/signup', {
        method: 'POST',
        body: JSON.stringify({
          fullName, email, password, role, phone, city, state,
          organizationName: role === 'ORGANIZER' ? organizationName : undefined,
          businessName: role === 'VENDOR' ? businessName : undefined,
          gstOrUdyam: role !== 'CUSTOMER' ? gstOrUdyam : undefined,
          categoryFocus, website, makeInIndiaPledge: pledge,
        }),
      });
      setToken(data.token);
      onSuccess(data.user);
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    setLoading(true);
    try {
      const data = await apiFetch('/api/v1/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setOtpSent(true);
      setDemoOtp(data.demoOtp || '');
      setNotice(data.message);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (newPassword !== confirmPassword) {
      setError('New password and confirm password do not match.');
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch('/api/v1/auth/reset-password-otp', {
        method: 'POST',
        body: JSON.stringify({ email, otp, newPassword, confirmPassword }),
      });
      setNotice(data.message);
      setOtpSent(false);
      setOtp('');
      setNewPassword('');
      setConfirmPassword('');
      setPassword('');
      setMode('login');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (e: string, p: string) => {
    setEmail(e);
    setPassword(p);
    resetMessages();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0F1020]/75 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-[28px] border border-[#D4A037]/40 bg-[#FBF6EC] text-[#171933] shadow-[0_30px_90px_rgba(0,0,0,0.5)]"
          >
            {/* Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between bg-[#0F1020] px-6 py-5 text-[#FBF6EC] border-b border-[#D4A037]/40">
              <div>
                <h3 className="font-display text-xl text-brass-gradient">
                  {mode === 'login' ? 'Welcome Back' : mode === 'signup' ? 'Join UtsavHaat' : 'Reset Password'}
                </h3>
                <p className="text-xs text-[#FBF6EC]/65 mt-0.5">
                  {mode === 'login'
                    ? 'Sign in to manage events, stalls, or your QR ID passes.'
                    : mode === 'signup'
                    ? 'Select your role & support the Make in India movement.'
                    : 'Secure 6-digit OTP verification'}
                </p>
              </div>
              <button
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-[#E85D04] transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 sm:p-7">
              {/* Mode switcher */}
              {mode !== 'forgot' && (
                <div className="grid grid-cols-2 rounded-full bg-[#F2E8D5] p-1 mb-6">
                  {(['login', 'signup'] as const).map((m) => (
                    <button
                      key={m}
                      onClick={() => {
                        setMode(m);
                        resetMessages();
                      }}
                      className={`rounded-full py-2 text-sm font-bold transition ${
                        mode === m ? 'bg-[#171933] text-[#F4D06F] shadow' : 'text-[#171933]/70'
                      }`}
                    >
                      {m === 'login' ? 'Sign In' : 'Create Account'}
                    </button>
                  ))}
                </div>
              )}

              {error && (
                <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}
              {notice && (
                <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{notice}</span>
                </div>
              )}

              {/* LOGIN FORM */}
              {mode === 'login' && (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#171933]/70 mb-1.5">Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-[#D4A037]/40 bg-white px-4 py-3 text-sm focus:border-[#E85D04] focus:outline-none focus:ring-2 focus:ring-[#E85D04]/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#171933]/70 mb-1.5">Password</label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-[#D4A037]/40 bg-white px-4 py-3 text-sm focus:border-[#E85D04] focus:outline-none focus:ring-2 focus:ring-[#E85D04]/20"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setOtpSent(false);
                        resetMessages();
                      }}
                      className="text-xs font-bold text-[#E85D04] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <button
                    disabled={loading}
                    className="w-full rounded-xl bg-gradient-to-r from-[#E85D04] to-[#FF8A00] py-3.5 text-sm font-extrabold text-white shadow-lg transition hover:brightness-105 disabled:opacity-60"
                  >
                    {loading ? 'Signing in...' : 'Sign In to UtsavHaat'}
                  </button>

                  {/* Demo Quick Fill */}
                  <div className="pt-4 border-t border-[#D4A037]/25">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#171933]/55 mb-2.5 text-center">
                      Quick Demo Accounts
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { label: 'Organizer', email: 'organizer@utsavhaat.in', pw: 'Organizer@123' },
                        { label: 'Vendor', email: 'vendor@utsavhaat.in', pw: 'Vendor@123' },
                        { label: 'Customer', email: 'customer@utsavhaat.in', pw: 'Customer@123' },
                        { label: 'Admin', email: 'admin@utsavhaat.in', pw: 'Admin@123' },
                      ].map((d) => (
                        <button
                          key={d.label}
                          type="button"
                          onClick={() => fillDemo(d.email, d.pw)}
                          className="rounded-lg border border-[#D4A037]/40 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#171933] hover:bg-[#171933] hover:text-[#F4D06F] transition"
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </form>
              )}

              {/* SIGNUP FORM */}
              {mode === 'signup' && (
                <form onSubmit={handleSignup} className="space-y-4">
                  {/* Role cards */}
                  <div className="grid grid-cols-3 gap-2.5">
                    {[
                      { id: 'ORGANIZER' as const, label: 'Organizer', sub: 'Host Events', icon: Building2 },
                      { id: 'VENDOR' as const, label: 'Vendor', sub: 'Book Stalls', icon: Store },
                      { id: 'CUSTOMER' as const, label: 'Customer', sub: 'Buy Passes', icon: Ticket },
                    ].map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setRole(r.id)}
                        className={`rounded-2xl border-2 p-3 text-center transition ${
                          role === r.id
                            ? 'border-[#E85D04] bg-[#E85D04]/10 text-[#171933] shadow-sm'
                            : 'border-[#D4A037]/25 bg-white text-[#171933]/70'
                        }`}
                      >
                        <r.icon className={`mx-auto h-5 w-5 ${role === r.id ? 'text-[#E85D04]' : 'text-[#171933]/50'}`} />
                        <div className="mt-1 text-xs font-extrabold">{r.label}</div>
                        <div className="text-[10px] opacity-70">{r.sub}</div>
                      </button>
                    ))}
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name *" className="rounded-xl border border-[#D4A037]/35 bg-white px-3.5 py-2.5 text-sm" />
                    <input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Mobile Number (+91) *" className="rounded-xl border border-[#D4A037]/35 bg-white px-3.5 py-2.5 text-sm" />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email Address *" className="rounded-xl border border-[#D4A037]/35 bg-white px-3.5 py-2.5 text-sm" />
                    <input required minLength={6} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (min 6 chars) *" className="rounded-xl border border-[#D4A037]/35 bg-white px-3.5 py-2.5 text-sm" />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input required value={city} onChange={(e) => setCity(e.target.value)} placeholder="City *" className="rounded-xl border border-[#D4A037]/35 bg-white px-3.5 py-2.5 text-sm" />
                    <select value={state} onChange={(e) => setState(e.target.value)} className="rounded-xl border border-[#D4A037]/35 bg-white px-3.5 py-2.5 text-sm">
                      {INDIAN_STATES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>

                  {role === 'ORGANIZER' && (
                    <div className="grid sm:grid-cols-2 gap-3">
                      <input required value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} placeholder="Organization / Collective Name *" className="rounded-xl border border-[#D4A037]/35 bg-white px-3.5 py-2.5 text-sm" />
                      <input value={gstOrUdyam} onChange={(e) => setGstOrUdyam(e.target.value)} placeholder="GST / Registration ID" className="rounded-xl border border-[#D4A037]/35 bg-white px-3.5 py-2.5 text-sm" />
                    </div>
                  )}

                  {role === 'VENDOR' && (
                    <div className="grid sm:grid-cols-2 gap-3">
                      <input required value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder="Shop / Brand Name *" className="rounded-xl border border-[#D4A037]/35 bg-white px-3.5 py-2.5 text-sm" />
                      <input value={gstOrUdyam} onChange={(e) => setGstOrUdyam(e.target.value)} placeholder="Udyam / GST Number" className="rounded-xl border border-[#D4A037]/35 bg-white px-3.5 py-2.5 text-sm" />
                    </div>
                  )}

                  <div className="grid sm:grid-cols-2 gap-3">
                    <select value={categoryFocus} onChange={(e) => setCategoryFocus(e.target.value)} className="rounded-xl border border-[#D4A037]/35 bg-white px-3.5 py-2.5 text-sm">
                      <option>Handloom & Textiles</option>
                      <option>Pottery & Decor</option>
                      <option>Spices & Wellness</option>
                      <option>Eco & Bamboo</option>
                      <option>Jewellery & Art</option>
                      <option>Multi-Craft Festival</option>
                    </select>
                    <input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="Website / Instagram (optional)" className="rounded-xl border border-[#D4A037]/35 bg-white px-3.5 py-2.5 text-sm" />
                  </div>

                  <label className="flex items-start gap-2.5 rounded-xl bg-[#0D7A5F]/10 p-3 text-xs text-[#171933]/80 cursor-pointer">
                    <input type="checkbox" checked={pledge} onChange={(e) => setPledge(e.target.checked)} className="mt-0.5 accent-[#0D7A5F]" />
                    <span className="flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4 text-[#0D7A5F] shrink-0" />
                      I pledge to support authentic Indian craftsmanship & the Make in India vision.
                    </span>
                  </label>

                  <button
                    disabled={loading}
                    className="w-full rounded-xl bg-gradient-to-r from-[#E85D04] via-[#FF8A00] to-[#C9184A] py-3.5 text-sm font-extrabold text-white shadow-lg transition hover:brightness-105 disabled:opacity-60"
                  >
                    {loading ? 'Creating account...' : `Create ${role.charAt(0) + role.slice(1).toLowerCase()} Account`}
                  </button>
                </form>
              )}

              {/* FORGOT PASSWORD + OTP */}
              {mode === 'forgot' && (
                <div className="space-y-4">
                  {!otpSent ? (
                    <form onSubmit={handleSendOtp} className="space-y-4">
                      <div className="flex items-center gap-3 rounded-2xl bg-[#F2E8D5] p-4 text-xs text-[#171933]/80">
                        <KeyRound className="h-5 w-5 text-[#E85D04] shrink-0" />
                        Enter your registered email to receive a 6-digit OTP to securely reset your password.
                      </div>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Registered Email Address"
                        className="w-full rounded-xl border border-[#D4A037]/40 bg-white px-4 py-3 text-sm"
                      />
                      <button disabled={loading} className="w-full rounded-xl bg-[#171933] py-3.5 text-sm font-bold text-[#F4D06F]">
                        {loading ? 'Sending OTP...' : 'Send 6-Digit OTP'}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                      {demoOtp && (
                        <div className="rounded-xl border border-[#D4A037] bg-[#FFF8E7] px-4 py-2.5 text-xs text-[#171933]">
                          <strong>Dev OTP Preview:</strong>{' '}
                          <span className="font-mono-code font-bold text-[#E85D04] tracking-widest text-sm">{demoOtp}</span>
                        </div>
                      )}
                      <input
                        required
                        value={otp}
                        onChange={(e) => setOtp(e.target.value)}
                        placeholder="Enter 6-digit OTP"
                        className="w-full rounded-xl border border-[#D4A037]/40 bg-white px-4 py-3 text-sm font-mono-code tracking-widest"
                      />
                      <input
                        required
                        minLength={6}
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="New Password (min 6 chars)"
                        className="w-full rounded-xl border border-[#D4A037]/40 bg-white px-4 py-3 text-sm"
                      />
                      <input
                        required
                        minLength={6}
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm New Password"
                        className="w-full rounded-xl border border-[#D4A037]/40 bg-white px-4 py-3 text-sm"
                      />
                      <button disabled={loading} className="w-full rounded-xl bg-gradient-to-r from-[#E85D04] to-[#FF8A00] py-3.5 text-sm font-extrabold text-white">
                        {loading ? 'Verifying...' : 'Verify OTP & Update Password'}
                      </button>
                    </form>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      resetMessages();
                    }}
                    className="w-full text-center text-xs font-bold text-[#171933]/70 hover:text-[#E85D04]"
                  >
                    ← Back to Sign In
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
