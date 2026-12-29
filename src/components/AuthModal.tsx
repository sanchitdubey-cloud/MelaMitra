import { useEffect, useState, FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, ArrowLeft, Building2, CheckCircle2, KeyRound, ShieldCheck, Store, Ticket, X } from 'lucide-react';
import { apiFetch, setToken } from '../api';
import type { User } from '../types';
import type { PortalRole } from './RoleGateway';

interface AuthModalProps {
  open: boolean;
  initialMode: 'login' | 'signup';
  initialRole?: PortalRole | null;
  allowedRoles?: PortalRole[];
  onClose: () => void;
  onSuccess: (user: User) => void;
}

const INDIAN_STATES = [
  'Andhra Pradesh', 'Assam', 'Bihar', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh',
  'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Odisha', 'Punjab', 'Rajasthan',
  'Tamil Nadu', 'Telangana', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

const ROLE_META: Record<PortalRole, { label: string; sub: string; icon: typeof Building2; demoEmail: string; demoPw: string; accent: string }> = {
  ORGANIZER: {
    label: 'Organizer',
    sub: 'Host & manage festivals',
    icon: Building2,
    demoEmail: 'organizer@melamitra.in',
    demoPw: 'Organizer@123',
    accent: 'from-[#E85D04] to-[#FF8A00]',
  },
  VENDOR: {
    label: 'Vendor',
    sub: 'Register & run stalls',
    icon: Store,
    demoEmail: 'vendor@melamitra.in',
    demoPw: 'Vendor@123',
    accent: 'from-[#C9184A] to-[#FF4D6D]',
  },
  CUSTOMER: {
    label: 'Customer',
    sub: 'Explore & book QR passes',
    icon: Ticket,
    demoEmail: 'customer@melamitra.in',
    demoPw: 'Customer@123',
    accent: 'from-[#0D7A5F] to-[#10B981]',
  },
};

export function AuthModal({ open, initialMode, initialRole = null, allowedRoles = ['ORGANIZER', 'VENDOR', 'CUSTOMER'], onClose, onSuccess }: AuthModalProps) {
  const [step, setStep] = useState<'pick-role' | 'form'>(initialRole ? 'form' : 'pick-role');
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>(initialMode);
  const [role, setRole] = useState<PortalRole>(initialRole || 'CUSTOMER');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Shared fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [pincode, setPincode] = useState('');
  const [pinStatus, setPinStatus] = useState<'idle' | 'loading' | 'found' | 'not-found'>('idle');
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

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError('');
      setNotice('');
      setOtpSent(false);
      if (initialRole) {
        setRole(initialRole);
        setStep('form');
      } else {
        setStep('pick-role');
      }
    }
  }, [open, initialMode, initialRole]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const resetMessages = () => {
    setError('');
    setNotice('');
  };

  const handleChooseRole = (chosen: PortalRole) => {
    setRole(chosen);
    setStep('form');
    resetMessages();
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    setLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: User }>('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, expectedRole: role }),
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

  const handlePhoneChange = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 10);
    setPhone(digits);
  };

  const handlePincodeChange = async (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 6);
    setPincode(digits);
    if (digits.length < 6) {
      setPinStatus('idle');
      return;
    }
    setPinStatus('loading');
    try {
      const resp = await fetch(`https://api.postalpincode.in/pincode/${digits}`);
      const json = await resp.json();
      const post = json?.[0]?.PostOffice?.[0];
      if (json?.[0]?.Status === 'Success' && post) {
        setCity(post.District || post.Block || post.Name || '');
        const matchedState = INDIAN_STATES.find(
          (st) => st.toLowerCase() === String(post.State || '').toLowerCase()
        );
        if (matchedState) setState(matchedState);
        else if (post.State) setState(post.State);
        setPinStatus('found');
      } else {
        setPinStatus('not-found');
      }
    } catch {
      setPinStatus('not-found');
    }
  };

  const handleSignup = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!/^\d{10}$/.test(phone)) {
      setError('Please enter a valid 10-digit mobile number (excluding +91).');
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: User }>('/api/v1/auth/signup', {
        method: 'POST',
        body: JSON.stringify({
          fullName, email, password, role, phone: `+91 ${phone}`, city, state,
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
        body: JSON.stringify({ email, role }),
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
        body: JSON.stringify({ email, role, otp, newPassword, confirmPassword }),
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

  const activeMeta = ROLE_META[role];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0F1020]/78 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-[28px] border border-[#D4A037]/40 bg-[#FBF6EC] text-[#171933] shadow-[0_30px_90px_rgba(0,0,0,0.5)]"
          >
            {/* Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between bg-[#0F1020] px-6 py-4 text-[#FBF6EC] border-b border-[#D4A037]/40">
              <div className="flex items-center gap-3">
                <img src="/images/melamitra-icon.svg" alt="MelaMitra" className="h-9 w-9" />
                <div>
                  <h3 className="font-display text-lg text-brass-gradient">
                    {step === 'pick-role'
                      ? 'Choose Your Role'
                      : mode === 'forgot'
                      ? 'Reset Password'
                      : `${activeMeta.label} ${mode === 'login' ? 'Sign In' : 'Sign Up'}`}
                  </h3>
                  <p className="text-[11px] text-[#FBF6EC]/65">
                    {step === 'pick-role'
                      ? 'Select Organizer, Vendor, or Customer to continue'
                      : activeMeta.sub}
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-[#E85D04] transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 sm:p-7">
              {/* STEP 1: CHOOSE AMONG THE 3 ROLES */}
              {step === 'pick-role' ? (
                <div className="space-y-4">
                  <p className="text-center text-sm text-[#171933]/75">
                    Before you {mode === 'login' ? 'sign in' : 'create an account'}, please choose your MelaMitra portal:
                  </p>
                  <div className="grid gap-3">
                    {allowedRoles.map((id) => {
                      const m = ROLE_META[id];
                      return (
                        <button
                          key={id}
                          onClick={() => handleChooseRole(id)}
                          className="group flex items-center gap-4 rounded-2xl border-2 border-[#D4A037]/30 bg-white p-4 text-left transition hover:border-[#E85D04] hover:shadow-lg"
                        >
                          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${m.accent} text-white shadow`}>
                            <m.icon className="h-6 w-6" />
                          </div>
                          <div className="flex-1">
                            <div className="font-serif-editorial text-lg font-bold text-[#171933] group-hover:text-[#E85D04] transition">
                              {m.label}
                            </div>
                            <div className="text-xs text-[#171933]/65">{m.sub}</div>
                          </div>
                          <span className="text-xs font-extrabold text-[#E85D04]">Continue →</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <>
                  {/* Change role link */}
                  <div className="flex items-center justify-between mb-4">
                    <button
                      type="button"
                      onClick={() => {
                        setStep('pick-role');
                        setMode('login');
                        resetMessages();
                      }}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#171933]/65 hover:text-[#E85D04]"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" /> Change role ({activeMeta.label})
                    </button>
                  </div>

                  {/* Mode switcher */}
                  {mode !== 'forgot' && (
                    <div className="grid grid-cols-2 rounded-full bg-[#F2E8D5] p-1 mb-5">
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
                          placeholder={activeMeta.demoEmail}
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
                        className={`w-full rounded-xl bg-gradient-to-r ${activeMeta.accent} py-3.5 text-sm font-extrabold text-white shadow-lg transition hover:brightness-105 disabled:opacity-60`}
                      >
                        {loading ? 'Signing in...' : `Sign In as ${activeMeta.label}`}
                      </button>

                      {/* Demo quick fill for this role ONLY (Admin has separate console) */}
                      <div className="pt-4 border-t border-[#D4A037]/25 flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEmail(activeMeta.demoEmail);
                            setPassword(activeMeta.demoPw);
                            resetMessages();
                          }}
                          className="rounded-lg border border-[#D4A037]/50 bg-white px-4 py-1.5 text-[11px] font-bold text-[#171933] hover:bg-[#171933] hover:text-[#F4D06F] transition"
                        >
                          Fill Demo {activeMeta.label}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* SIGNUP FORM */}
                  {mode === 'signup' && (
                    <form onSubmit={handleSignup} className="space-y-3.5">
                      <div className="grid sm:grid-cols-2 gap-3">
                        <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name *" className="rounded-xl border border-[#D4A037]/35 bg-white px-3.5 py-2.5 text-sm" />
                        <div className="flex items-center rounded-xl border border-[#D4A037]/35 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-[#E85D04]/25 focus-within:border-[#E85D04]">
                          <span className="px-3 py-2.5 text-xs font-extrabold text-[#171933]/70 bg-[#F2E8D5] border-r border-[#D4A037]/30 select-none">
                            +91
                          </span>
                          <input
                            required
                            type="tel"
                            inputMode="numeric"
                            pattern="[0-9]{10}"
                            maxLength={10}
                            value={phone}
                            onChange={(e) => handlePhoneChange(e.target.value)}
                            placeholder="10-digit Mobile *"
                            className="flex-1 px-3 py-2.5 text-sm bg-transparent focus:outline-none font-mono-code"
                          />
                        </div>
                      </div>
                      <div className="grid sm:grid-cols-2 gap-3">
                        <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email Address *" className="rounded-xl border border-[#D4A037]/35 bg-white px-3.5 py-2.5 text-sm" />
                        <input required minLength={6} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (min 6 chars) *" className="rounded-xl border border-[#D4A037]/35 bg-white px-3.5 py-2.5 text-sm" />
                      </div>
                      <div className="grid sm:grid-cols-3 gap-3">
                        <div>
                          <input
                            inputMode="numeric"
                            maxLength={6}
                            value={pincode}
                            onChange={(e) => handlePincodeChange(e.target.value)}
                            placeholder="Pincode (6 digits)"
                            className="w-full rounded-xl border border-[#D4A037]/35 bg-white px-3 py-2.5 text-sm font-mono-code"
                          />
                          {pinStatus === 'loading' && <span className="text-[10px] text-[#E85D04] font-semibold">Looking up...</span>}
                          {pinStatus === 'found' && <span className="text-[10px] text-[#0D7A5F] font-semibold">City &amp; State filled ✓</span>}
                          {pinStatus === 'not-found' && <span className="text-[10px] text-red-600 font-semibold">Pincode not found</span>}
                        </div>
                        <input required value={city} onChange={(e) => setCity(e.target.value)} placeholder="City *" className="rounded-xl border border-[#D4A037]/35 bg-white px-3.5 py-2.5 text-sm self-start" />
                        <select value={state} onChange={(e) => setState(e.target.value)} className="rounded-xl border border-[#D4A037]/35 bg-white px-3 py-2.5 text-sm self-start">
                          {INDIAN_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
                          {!INDIAN_STATES.includes(state) && <option value={state}>{state}</option>}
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
                          I pledge to support authentic Indian craftsmanship &amp; the Make in India vision.
                        </span>
                      </label>

                      <button
                        disabled={loading}
                        className={`w-full rounded-xl bg-gradient-to-r ${activeMeta.accent} py-3.5 text-sm font-extrabold text-white shadow-lg transition hover:brightness-105 disabled:opacity-60`}
                      >
                        {loading ? 'Creating account...' : `Create ${activeMeta.label} Account`}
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
                            Enter your registered email to receive a 6-digit OTP via Brevo email service.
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
                              <strong>Dev OTP Preview (set BREVO_API_KEY in .env for real email):</strong>{' '}
                              <span className="font-mono-code font-bold text-[#E85D04] tracking-widest text-sm">{demoOtp}</span>
                            </div>
                          )}
                          <input required value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="Enter 6-digit OTP" className="w-full rounded-xl border border-[#D4A037]/40 bg-white px-4 py-3 text-sm font-mono-code tracking-widest" />
                          <input required minLength={6} type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New Password (min 6 chars)" className="w-full rounded-xl border border-[#D4A037]/40 bg-white px-4 py-3 text-sm" />
                          <input required minLength={6} type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirm New Password" className="w-full rounded-xl border border-[#D4A037]/40 bg-white px-4 py-3 text-sm" />
                          <button disabled={loading} className="w-full rounded-xl bg-gradient-to-r from-[#E85D04] to-[#FF8A00] py-3.5 text-sm font-extrabold text-white">
                            {loading ? 'Verifying...' : 'Verify OTP & Update Password'}
                          </button>
                        </form>
                      )}
                      <button
                        type="button"
                        onClick={() => { setMode('login'); resetMessages(); }}
                        className="w-full text-center text-xs font-bold text-[#171933]/70 hover:text-[#E85D04]"
                      >
                        ← Back to Sign In
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
