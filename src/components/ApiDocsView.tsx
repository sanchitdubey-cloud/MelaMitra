import { Code2, Play } from 'lucide-react';
import { useState } from 'react';
import { apiFetch } from '../api';
import { getErrorMessage } from '../utils/errors';

const ENDPOINTS = [
  { method: 'GET', path: '/api/v1/health', desc: 'Service health check & timestamp' },
  { method: 'GET', path: '/api/v1/stats', desc: 'Live festival, stall, state & pass counters' },
  { method: 'GET', path: '/api/v1/events', desc: 'Paginated & filterable festival directory' },
  { method: 'GET', path: '/api/v1/verify/MM-PASS-2026-K8R4M2', desc: 'Verify a festival QR pass ID' },
  { method: 'POST', path: '/api/v1/auth/signup', desc: 'Register Organizer, Vendor, or Customer' },
  { method: 'POST', path: '/api/v1/auth/forgot-password', desc: 'Generate 6-digit OTP reset code' },
  { method: 'POST', path: '/api/v1/stalls', desc: 'Submit vendor stall registration (Auth)' },
  { method: 'POST', path: '/api/v1/passes', desc: 'Book pass & generate QR ID card (Auth)' },
  { method: 'GET', path: '/api/v1/export/stalls', desc: 'Export stall registrations as CSV (Organizer/Admin)' },
];

export function ApiDocsView() {
  const [output, setOutput] = useState<string>('');
  const [testing, setTesting] = useState<string>('');

  const tryEndpoint = async (p: string) => {
    setTesting(p);
    try {
      const data = await apiFetch(p);
      setOutput(JSON.stringify(data, null, 2));
    } catch (err: unknown) {
      setOutput(`Error: ${getErrorMessage(err)}`);
    } finally {
      setTesting('');
    }
  };

  return (
    <section className="min-h-screen bg-jali pt-28 pb-24 px-6">
      <div className="mx-auto max-w-5xl">
        <div className="flex items-center gap-3 mb-2">
          <Code2 className="h-7 w-7 text-[#E85D04]" />
          <h1 className="font-display text-3xl sm:text-4xl text-[#171933]">Public REST API</h1>
        </div>
        <p className="text-sm text-[#171933]/70 mb-8">
          Powered by Express + Node SQLite (`node:sqlite`). Click <strong>Try</strong> on any GET endpoint to inspect live JSON.
        </p>

        <div className="space-y-3">
          {ENDPOINTS.map((ep) => (
            <div key={ep.path} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#D4A037]/25 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <span className={`rounded-lg px-2.5 py-1 text-[10px] font-extrabold font-mono-code ${ep.method === 'GET' ? 'bg-emerald-100 text-emerald-800' : 'bg-orange-100 text-orange-800'}`}>
                  {ep.method}
                </span>
                <div>
                  <code className="text-xs sm:text-sm font-mono-code font-bold text-[#171933]">{ep.path}</code>
                  <p className="text-xs text-[#171933]/65">{ep.desc}</p>
                </div>
              </div>
              {ep.method === 'GET' && !ep.path.includes('export') && (
                <button
                  onClick={() => tryEndpoint(ep.path)}
                  className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-full bg-[#171933] px-4 py-1.5 text-xs font-bold text-[#F4D06F] hover:bg-[#E85D04] hover:text-white transition"
                >
                  <Play className="h-3 w-3" /> {testing === ep.path ? '...' : 'Try'}
                </button>
              )}
            </div>
          ))}
        </div>

        {output && (
          <pre className="mt-8 max-h-96 overflow-auto rounded-2xl bg-[#0F1020] p-5 text-xs text-[#F4D06F] font-mono-code shadow-xl border border-[#D4A037]/30">
            {output}
          </pre>
        )}
      </div>
    </section>
  );
}
