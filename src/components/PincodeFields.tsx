import { useState } from 'react';

export const INDIAN_STATES = [
  'Andaman and Nicobar Islands','Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chandigarh',
  'Chhattisgarh','Dadra and Nagar Haveli and Daman and Diu','Delhi','Goa','Gujarat','Haryana',
  'Himachal Pradesh','Jammu and Kashmir','Jharkhand','Karnataka','Kerala','Ladakh','Lakshadweep',
  'Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Puducherry',
  'Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal',
];

interface PincodeFieldsProps {
  pincode: string;
  city: string;
  state: string;
  onPincodeChange: (pin: string) => void;
  onCityChange: (city: string) => void;
  onStateChange: (state: string) => void;
  required?: boolean;
}

export function PincodeFields({
  pincode,
  city,
  state,
  onPincodeChange,
  onCityChange,
  onStateChange,
  required = true,
}: PincodeFieldsProps) {
  const [status, setStatus] = useState<'idle' | 'loading' | 'found' | 'not-found'>('idle');

  const handlePin = async (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 6);
    onPincodeChange(digits);
    if (digits.length < 6) {
      setStatus('idle');
      return;
    }
    setStatus('loading');
    try {
      const resp = await fetch(`https://api.postalpincode.in/pincode/${digits}`);
      const json = await resp.json();
      const post = json?.[0]?.PostOffice?.[0];
      if (json?.[0]?.Status === 'Success' && post) {
        onCityChange(post.District || post.Block || post.Name || '');
        const matched = INDIAN_STATES.find(
          (st) => st.toLowerCase() === String(post.State || '').toLowerCase()
        );
        onStateChange(matched || post.State || state);
        setStatus('found');
      } else {
        setStatus('not-found');
      }
    } catch {
      setStatus('not-found');
    }
  };

  return (
    <div className="grid sm:grid-cols-3 gap-3">
      <div>
        <input
          inputMode="numeric"
          maxLength={6}
          value={pincode}
          onChange={(e) => handlePin(e.target.value)}
          placeholder="Pincode (6 digits)"
          className="w-full rounded-xl border border-[#D4A037]/40 bg-white px-3 py-2.5 text-sm font-mono-code"
        />
        {status === 'loading' && <span className="text-[10px] text-[#E85D04] font-semibold">Looking up...</span>}
        {status === 'found' && <span className="text-[10px] text-[#0D7A5F] font-semibold">City &amp; State filled ✓</span>}
        {status === 'not-found' && <span className="text-[10px] text-red-600 font-semibold">Pincode not found</span>}
      </div>
      <input
        required={required}
        value={city}
        onChange={(e) => onCityChange(e.target.value)}
        placeholder="City *"
        className="rounded-xl border border-[#D4A037]/40 bg-white px-3.5 py-2.5 text-sm self-start"
      />
      <select
        value={state}
        onChange={(e) => onStateChange(e.target.value)}
        className="rounded-xl border border-[#D4A037]/40 bg-white px-3 py-2.5 text-sm self-start"
      >
        {INDIAN_STATES.map((st) => (
          <option key={st} value={st}>{st}</option>
        ))}
        {state && !INDIAN_STATES.includes(state) && <option value={state}>{state}</option>}
      </select>
    </div>
  );
}
