import { type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, CheckCircle2, MapPin, Store, Ticket, X } from 'lucide-react';
import { apiFetch } from '../../api';
import { getErrorMessage } from '../../utils/errors';
import { FloorLayoutView } from '../FloorLayoutView';
import { PassIdCard } from '../PassIdCard';
import type { FestivalEvent, FestivalPass, StallRegistration, User } from '../../types';

interface EventDetailModalProps {
  activeEvent: FestivalEvent | null;
  approvedStalls: StallRegistration[];
  catalog: string[];
  modalTab: 'overview' | 'pass' | 'stall';
  onTabChange: (tab: 'overview' | 'pass' | 'stall') => void;
  issuedPass: FestivalPass | null;
  passType: 'GENERAL' | 'FAMILY' | 'VIP_ARTISAN';
  onPassTypeChange: (t: 'GENERAL' | 'FAMILY' | 'VIP_ARTISAN') => void;
  holderName: string;
  onHolderNameChange: (v: string) => void;
  holderPhone: string;
  onHolderPhoneChange: (v: string) => void;
  stallName: string;
  onStallNameChange: (v: string) => void;
  stallCat: string;
  onStallCatChange: (v: string) => void;
  stallDesc: string;
  onStallDescChange: (v: string) => void;
  spaceSize: string;
  onSpaceSizeChange: (v: string) => void;
  preferredFloor: string;
  onPreferredFloorChange: (v: string) => void;
  needsPower: boolean;
  onNeedsPowerChange: (v: boolean) => void;
  submitting: boolean;
  user: User | null;
  path: string;
  canApply: (ev: FestivalEvent) => boolean;
  onClose: () => void;
  onSignIn: (action: 'stall' | 'pass') => void;
  onBookPass: (e: FormEvent) => void;
  onRegisterStall: (e: FormEvent, quick?: boolean) => void;
  onUpdateEvent: (updater: (prev: FestivalEvent | null) => FestivalEvent | null) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
  t: (en: string, hindi: string) => string;
}

export function EventDetailModal({
  activeEvent,
  approvedStalls,
  catalog,
  modalTab,
  onTabChange,
  issuedPass,
  passType,
  onPassTypeChange,
  holderName,
  onHolderNameChange,
  holderPhone,
  onHolderPhoneChange,
  stallName,
  onStallNameChange,
  stallCat,
  onStallCatChange,
  stallDesc,
  onStallDescChange,
  spaceSize,
  onSpaceSizeChange,
  preferredFloor,
  onPreferredFloorChange,
  needsPower,
  onNeedsPowerChange,
  submitting,
  user,
  path,
  canApply,
  onClose,
  onSignIn,
  onBookPass,
  onRegisterStall,
  onUpdateEvent,
  onToast,
  t,
}: EventDetailModalProps) {
  return (
    <AnimatePresence>
      {activeEvent && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[85] flex items-center justify-center bg-[#0F1020]/75 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.93, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            role="dialog"
            aria-modal="true"
            aria-label={activeEvent.title}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-[28px] border border-[#D4A037]/40 bg-[#FBF6EC] shadow-2xl"
          >
            <button
              aria-label="Close festival"
              onClick={onClose}
              className="absolute top-4 right-4 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-[#0F1020]/80 text-white hover:bg-[#E85D04] transition"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative h-56 sm:h-64 overflow-hidden">
              <img src={activeEvent.image_url} alt={activeEvent.title} className="h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0F1020] via-[#0F1020]/30 to-transparent" />
              <div className="absolute bottom-5 left-6 right-6 text-white">
                <span className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#F4D06F]">
                  {activeEvent.heritage_theme}
                </span>
                <h2 className="mt-1 font-display text-2xl sm:text-3xl">{activeEvent.title}</h2>
                <p className="mt-1 text-xs text-white flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#FF9F1C]" />
                    {activeEvent.venue}, {activeEvent.city}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-[#FF9F1C]" />
                    {activeEvent.start_date} – {activeEvent.end_date}
                  </span>
                </p>
              </div>
            </div>

            <div className="mx-6 mt-4 flex flex-wrap items-center gap-3 text-xs font-bold text-emerald-800">
              <a
                target="_blank"
                rel="noreferrer"
                href={'https://wa.me/?text=' + encodeURIComponent(activeEvent.title + ' ' + window.location.origin + path)}
              >
                WhatsApp
              </a>
              <button
                onClick={() =>
                  navigator.clipboard
                    .writeText(window.location.origin + path)
                    .then(() => onToast('Link copied'))
                    .catch(() => onToast('Copy the URL in the address bar.', 'error'))
                }
              >
                {t('Copy link', 'लिंक कॉपी करें')}
              </button>
              <a
                target="_blank"
                rel="noreferrer"
                href={
                  'https://www.google.com/maps/search/?api=1&query=' +
                  encodeURIComponent(
                    activeEvent.latitude != null && activeEvent.longitude != null
                      ? activeEvent.latitude + ',' + activeEvent.longitude
                      : activeEvent.venue + ', ' + activeEvent.city,
                  )
                }
              >
                {t('Directions', 'रास्ता देखें')}
              </a>
              {activeEvent.accepting && (
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={
                    'https://calendar.google.com/calendar/render?' +
                    new URLSearchParams({
                      action: 'TEMPLATE',
                      text: activeEvent.title,
                      location: activeEvent.venue + ', ' + activeEvent.city,
                      dates:
                        activeEvent.start_date.replaceAll('-', '') +
                        '/' +
                        new Date(Date.parse(activeEvent.end_date) + 86400000)
                          .toISOString()
                          .slice(0, 10)
                          .replaceAll('-', ''),
                    })
                  }
                >
                  {t('Add to calendar', 'कैलेंडर में जोड़ें')}
                </a>
              )}
              {activeEvent.accepting && user?.role === 'CUSTOMER' && (
                <button
                  onClick={async () => {
                    try {
                      const { saved } = await apiFetch<{ saved: boolean }>('/api/v1/saved/' + activeEvent.id, {
                        method: 'PUT',
                        body: JSON.stringify({ save: !activeEvent.saved }),
                      });
                      onUpdateEvent((prev) => (prev?.id === activeEvent.id ? { ...prev, saved } : prev));
                      onToast(saved ? 'Saved. We’ll remind you the day before.' : 'Removed from saved events.');
                    } catch (e: unknown) {
                      onToast(getErrorMessage(e), 'error');
                    }
                  }}
                >
                  {activeEvent.saved ? t('Saved · Remove', 'सहेजा · हटाएँ') : t('Save & remind me', 'सहेजें और याद दिलाएँ')}
                </button>
              )}
              <span>
                {activeEvent.organizer_org || activeEvent.organizer_name}{' '}
                {activeEvent.organizer_review === 'VERIFIED' && '· Profile reviewed'}
              </span>
              {activeEvent.deadline && <span>Exhibitor deadline · {activeEvent.deadline}</span>}
              {canApply(activeEvent) && !user && (
                <button onClick={() => onSignIn('stall')}>{t('Exhibit here', 'स्टॉल लगाएँ')}</button>
              )}
              {!activeEvent.accepting && (
                <strong className="text-red-700">
                  {activeEvent.status === 'CANCELLED' ? 'Festival cancelled' : 'Registration closed'}
                </strong>
              )}
            </div>

            {/* Role-isolated Tabs */}
            <div className="flex gap-1 bg-[#F2E8D5] p-1.5 mx-6 mt-5 rounded-full">
              <button
                onClick={() => onTabChange('overview')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold transition ${
                  modalTab === 'overview' ? 'bg-[#171933] text-[#F4D06F]' : 'text-[#171933]/70'
                }`}
              >
                {t('Overview & layout', 'विवरण और नक्शा')}
              </button>
              {activeEvent.accepting && (!user || user.role === 'CUSTOMER') && (
                <button
                  onClick={() => onTabChange('pass')}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold transition ${
                    modalTab === 'pass' ? 'bg-[#171933] text-[#F4D06F]' : 'text-[#171933]/70'
                  }`}
                >
                  <Ticket className="h-3.5 w-3.5" />
                  {t('Book QR Pass', 'पास बुक करें')}
                </button>
              )}
              {canApply(activeEvent) && user?.role === 'VENDOR' && (
                <button
                  onClick={() => onTabChange('stall')}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold transition ${
                    modalTab === 'stall' ? 'bg-[#171933] text-[#F4D06F]' : 'text-[#171933]/70'
                  }`}
                >
                  <Store className="h-3.5 w-3.5" />
                  Book My Stall
                </button>
              )}
            </div>

            <div className="p-6">
              {modalTab === 'overview' && (
                <div className="space-y-5">
                  <p className="text-sm leading-relaxed text-[#171933]/80">{activeEvent.description}</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                    <div className="rounded-2xl bg-white p-3 border border-[#D4A037]/20">
                      <div className="text-[10px] uppercase font-bold text-[#171933]/55">{t('Entry Pass', 'प्रवेश पास')}</div>
                      <div className="font-serif-editorial text-xl font-bold text-[#0D7A5F]">₹{activeEvent.pass_price}</div>
                    </div>
                    <div className="rounded-2xl bg-white p-3 border border-[#D4A037]/20">
                      <div className="text-[10px] uppercase font-bold text-[#171933]/55">{t('Stall Fee', 'स्टॉल शुल्क')}</div>
                      <div className="font-serif-editorial text-xl font-bold text-[#E85D04]">
                        ₹{activeEvent.stall_fee.toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-white p-3 border border-[#D4A037]/20">
                      <div className="text-[10px] uppercase font-bold text-[#171933]/55">{t('Stall Slots', 'कुल स्टॉल')}</div>
                      <div className="font-serif-editorial text-xl font-bold text-[#171933]">
                        {activeEvent.booked_stalls || 0}/{activeEvent.total_stalls}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-white p-3 border border-[#D4A037]/20">
                      <div className="text-[10px] uppercase font-bold text-[#171933]/55">{t('Active passes', 'सक्रिय पास')}</div>
                      <div className="font-serif-editorial text-xl font-bold text-[#C9184A]">
                        {activeEvent.customer_count_hidden ? 'Hidden' : (activeEvent.passes_issued ?? 0)}
                      </div>
                    </div>
                  </div>

                  <FloorLayoutView
                    layout={activeEvent.layout}
                    booths={activeEvent.booths}
                    totalStalls={activeEvent.total_stalls}
                  />

                  <div className="flex flex-wrap gap-3 pt-1">
                    {activeEvent.accepting && (!user || user.role === 'CUSTOMER') && (
                      <button
                        type="button"
                        onClick={() => (user ? onTabChange('pass') : onSignIn('pass'))}
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0D7A5F] to-[#10B981] py-3.5 px-5 text-sm font-extrabold text-white shadow-lg hover:brightness-105 transition"
                      >
                        <Ticket className="h-4 w-4" />
                        {t('Book QR Pass', 'पास बुक करें')} (₹{activeEvent.pass_price})
                      </button>
                    )}
                    {canApply(activeEvent) && user?.role === 'VENDOR' && (
                      <button
                        type="button"
                        onClick={() => onTabChange('stall')}
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E85D04] to-[#C9184A] py-3.5 px-5 text-sm font-extrabold text-white shadow-lg hover:brightness-105 transition"
                      >
                        <Store className="h-4 w-4" />
                        Apply for a stall (₹{activeEvent.stall_fee.toLocaleString('en-IN')})
                      </button>
                    )}
                  </div>
                  {activeEvent.application && user?.role === 'VENDOR' && (
                    <div role="status" className="rounded-xl bg-amber-50 p-4 text-sm">
                      <strong>
                        Your application · {(activeEvent.application.stage || activeEvent.application.status).replaceAll('_', ' ')}
                      </strong>
                      {activeEvent.application.stall_number && <p>Stall {activeEvent.application.stall_number}</p>}
                      {activeEvent.application.rejection_reason && <p>{activeEvent.application.rejection_reason}</p>}
                    </div>
                  )}
                  {canApply(activeEvent) &&
                    user?.role === 'VENDOR' &&
                    user.business_name &&
                    user.category_focus &&
                    activeEvent.booths?.some(
                      (b) => !b.blocked && !b.registration_id && b.power && (!b.size || b.size === '10x10 ft'),
                    ) && (
                      <div className="rounded-xl bg-white p-4 text-sm">
                        <p>
                          {user.business_name} · {user.category_focus} · 10x10 ft with power · Any floor
                        </p>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={(e) => onRegisterStall(e, true)}
                          className="mt-2 font-bold text-emerald-800 underline"
                        >
                          Apply now with my storefront
                        </button>
                      </div>
                    )}
                  {approvedStalls.length > 0 && (
                    <div>
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#171933]/65 mb-2.5">
                        {t('Confirmed Artisan Stalls', 'पुष्टि किए गए स्टॉल')} ({approvedStalls.length})
                      </h4>
                      <div className="grid sm:grid-cols-2 gap-2.5">
                        {approvedStalls.map((s) => (
                          <div key={s.id} className="rounded-xl bg-white border border-[#D4A037]/20 p-3 text-xs">
                            <div className="flex justify-between font-bold">
                              <Link className="text-emerald-800 underline" to={'/makers/' + s.vendor_id}>
                                {s.stall_name}
                              </Link>
                              <span className="font-mono-code text-[#0D7A5F]">{s.stall_number}</span>
                            </div>
                            <div className="text-[#171933]/60 mt-0.5">
                              {s.category} · {s.vendor_city}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {modalTab === 'pass' &&
                (issuedPass ? (
                  <div className="flex flex-col items-center">
                    <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-emerald-100 px-4 py-1.5 text-xs font-bold text-emerald-800">
                      <CheckCircle2 className="h-4 w-4" /> Your Digital ID Pass is Ready! Click card to flip.
                    </div>
                    <PassIdCard pass={issuedPass} />
                  </div>
                ) : (
                  <form onSubmit={onBookPass} className="space-y-4">
                    <div className="grid sm:grid-cols-3 gap-3">
                      {[
                        { id: 'GENERAL' as const, label: t('General Entry', 'सामान्य प्रवेश'), mult: 1 },
                        { id: 'FAMILY' as const, label: t('Family (4x)', 'परिवार (4 सदस्य)'), mult: 3 },
                        { id: 'VIP_ARTISAN' as const, label: 'VIP Artisan', mult: 4.5 },
                      ].map((tier) => (
                        <button
                          key={tier.id}
                          type="button"
                          onClick={() => onPassTypeChange(tier.id)}
                          className={`rounded-2xl border-2 p-3 text-left transition ${
                            passType === tier.id ? 'border-[#E85D04] bg-[#E85D04]/10' : 'border-[#D4A037]/25 bg-white'
                          }`}
                        >
                          <div className="text-xs font-extrabold">{tier.label}</div>
                          <div className="font-serif-editorial text-lg font-bold text-[#0D7A5F]">
                            ₹{Math.round(activeEvent.pass_price * tier.mult)}
                          </div>
                        </button>
                      ))}
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <input
                        required
                        value={holderName}
                        onChange={(e) => onHolderNameChange(e.target.value)}
                        placeholder={t('Full Name on ID Card *', 'पास पर पूरा नाम *')}
                        className="rounded-xl border border-[#D4A037]/35 bg-white px-4 py-2.5 text-sm"
                      />
                      <div className="flex items-center rounded-xl border border-[#D4A037]/35 bg-white overflow-hidden">
                        <span className="px-3 py-2.5 text-xs font-extrabold text-[#171933]/70 bg-[#F2E8D5] border-r border-[#D4A037]/30 select-none">
                          +91
                        </span>
                        <input
                          type="tel"
                          inputMode="numeric"
                          pattern="[0-9]{10}"
                          maxLength={10}
                          value={holderPhone.replace(/^\+91\s*/, '').replace(/\D/g, '').slice(0, 10)}
                          onChange={(e) => onHolderPhoneChange(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          placeholder="10-digit Mobile"
                          className="flex-1 px-3 py-2.5 text-sm bg-transparent focus:outline-none font-mono-code"
                        />
                      </div>
                    </div>
                    <button
                      disabled={submitting}
                      className="w-full rounded-xl bg-gradient-to-r from-[#0D7A5F] to-[#10B981] py-3.5 text-sm font-extrabold text-white shadow-lg"
                    >
                      {user
                        ? submitting
                          ? 'Generating QR Pass...'
                          : t('Confirm & Generate Digital ID Card', 'पास की पुष्टि करें')
                        : t('Sign In to Book Pass', 'पास के लिए लॉग इन करें')}
                    </button>
                  </form>
                ))}

              {modalTab === 'stall' && (
                <form onSubmit={onRegisterStall} className="space-y-4">
                  {user && user.role !== 'VENDOR' && user.role !== 'ADMIN' && (
                    <div className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-2.5 text-xs text-amber-800 font-semibold">
                      Tip: Stall registrations require a Vendor account. Sign up as a Vendor to showcase your brand!
                    </div>
                  )}
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input
                      required
                      value={stallName}
                      onChange={(e) => onStallNameChange(e.target.value)}
                      placeholder="Shop / Brand Name *"
                      className="rounded-xl border border-[#D4A037]/35 bg-white px-4 py-2.5 text-sm"
                    />
                    <select
                      value={stallCat}
                      onChange={(e) => onStallCatChange(e.target.value)}
                      className="rounded-xl border border-[#D4A037]/35 bg-white px-4 py-2.5 text-sm"
                    >
                      {Array.from(new Set([...catalog, stallCat])).map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <select
                      value={spaceSize}
                      onChange={(e) => onSpaceSizeChange(e.target.value)}
                      className="rounded-xl border border-[#D4A037]/35 bg-white px-4 py-2.5 text-sm"
                    >
                      <option>8x8 ft</option>
                      <option>10x10 ft</option>
                      <option>12x12 ft Corner</option>
                    </select>
                    <label className="flex items-center gap-2 rounded-xl bg-white border border-[#D4A037]/35 px-4 py-2.5 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={needsPower}
                        onChange={(e) => onNeedsPowerChange(e.target.checked)}
                        className="accent-[#E85D04]"
                      />
                      Include Power & Lighting Point
                    </label>
                  </div>
                  {activeEvent.layout?.floors && activeEvent.layout.floors.length > 0 && (
                    <select
                      value={preferredFloor}
                      onChange={(e) => onPreferredFloorChange(e.target.value)}
                      className="w-full rounded-xl border border-[#D4A037]/35 bg-white px-4 py-2.5 text-sm"
                    >
                      <option value="">Preferred Floor (Optional)</option>
                      {activeEvent.layout.floors.map((f, i) => (
                        <option key={f.id || i} value={f.id}>
                          F{i + 1}: {f.name} ({f.stalls} stalls)
                        </option>
                      ))}
                    </select>
                  )}
                  <textarea
                    value={stallDesc}
                    onChange={(e) => onStallDescChange(e.target.value)}
                    rows={3}
                    placeholder="Tell visitors about your handmade / Make in India products..."
                    className="w-full rounded-xl border border-[#D4A037]/35 bg-white px-4 py-2.5 text-sm"
                  />
                  <button
                    disabled={submitting}
                    className="w-full rounded-xl bg-gradient-to-r from-[#E85D04] to-[#C9184A] py-3.5 text-sm font-extrabold text-white shadow-lg"
                  >
                    {submitting
                      ? 'Submitting...'
                      : `Submit Stall Application (₹${activeEvent.stall_fee.toLocaleString('en-IN')})`}
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
