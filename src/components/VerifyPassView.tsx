import { useEffect, useRef, useState } from 'react';
import { Camera, QrCode } from 'lucide-react';
import { apiFetch } from '../api';
import { getErrorMessage } from '../utils/errors';
import type { FestivalPass, User } from '../types';

interface Gate {
  id: number;
  title: string;
  arrivals: number;
  reserved: number;
}
interface Result {
  valid: boolean;
  decision: string;
  remaining: number;
  pass: FestivalPass;
}
interface Props {
  user: User | null;
  initialCode?: string;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export function VerifyPassView({ initialCode = '', onToast }: Props) {
  const [code, setCode] = useState(initialCode);
  const [events, setEvents] = useState<Gate[]>([]);
  const [eventId, setEventId] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [count, setCount] = useState(1);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [camera, setCamera] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const request = useRef(0);
  const current = events.find((e) => String(e.id) === eventId);

  useEffect(() => {
    const refresh = () =>
      apiFetch<{ events: Gate[] }>('/api/v1/gates')
        .then((d) => setEvents(d.events))
        .catch(() => setError('Could not refresh attendance.'));
    refresh();
    const timer = setInterval(refresh, 15000);
    return () => clearInterval(timer);
  }, []);

  async function verify(value: string) {
    const key = value.split('#verify/').pop()?.trim().toUpperCase();
    if (!key) return;
    const seq = ++request.current;
    setBusy(true);
    setCode(key);
    setResult(null);
    setError('');
    try {
      const data = await apiFetch<Result>('/api/v1/verify/' + encodeURIComponent(key) + '?eventId=' + eventId);
      if (seq !== request.current) return;
      setResult(data);
      setCount(data.remaining);
      if (!eventId) setEventId(String(data.pass.event_id));
    } catch (e: unknown) {
      if (seq === request.current) setError(getErrorMessage(e));
    } finally {
      if (seq === request.current) setBusy(false);
    }
  }
  useEffect(() => {
    if (initialCode) verify(initialCode);
  }, [initialCode]);

  useEffect(() => {
    if (!camera) return;
    let active = true;
    let stream: MediaStream | undefined;
    let timer: number;
    const run = async () => {
      try {
        const Detector = (window as any).BarcodeDetector;
        if (!Detector) throw new Error();
        const scanner = new Detector({ formats: ['qr_code'] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } });
        if (!active || !video.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        video.current.srcObject = stream;
        await video.current.play();
        while (active && video.current) {
          const hits = await scanner.detect(video.current);
          if (active && hits[0]) {
            setCamera(false);
            verify(hits[0].rawValue);
            return;
          }
          await new Promise((resolve) => {
            timer = window.setTimeout(resolve, 200);
          });
        }
      } catch {
        if (active) {
          setError('Camera unavailable. Use your phone camera to open the QR link or enter the pass ID.');
          setCamera(false);
        }
      }
    };
    run();
    return () => {
      active = false;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [camera, eventId]);

  async function checkIn() {
    if (!result?.valid || busy) return;
    setBusy(true);
    try {
      const data = await apiFetch<Result>('/api/v1/verify/' + result.pass.pass_code + '/checkin', {
        method: 'POST',
        body: JSON.stringify({ count, eventId }),
      });
      setEvents((rows) =>
        rows.map((e) => (e.id === data.pass.event_id ? { ...e, arrivals: e.arrivals + count } : e)),
      );
      setResult(null);
      setCode('');
      onToast('Checked in ' + count + ' · ' + data.pass.holder_name);
    } catch (e: unknown) {
      setError(getErrorMessage(e));
      setResult(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="min-h-screen bg-jali px-4 py-32">
      <div className="mx-auto max-w-xl space-y-5 rounded-3xl bg-white p-6 shadow-lg">
        <div className="flex items-center gap-3">
          <QrCode size={36} />
          <h1 className="font-serif-editorial text-3xl font-bold">Gate check-in</h1>
        </div>
        <select
          aria-label="Festival"
          disabled={busy}
          value={eventId}
          onChange={(e) => {
            setEventId(e.target.value);
            setResult(null);
          }}
          className="w-full rounded-xl border p-3"
        >
          <option value="">Select festival or scan a pass</option>
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title} · {e.arrivals} of {e.reserved} arrived
            </option>
          ))}
        </select>
        {current && (
          <p className="text-sm">
            {current.arrivals} attendees admitted · {current.reserved} places reserved
          </p>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            verify(code);
          }}
          className="flex gap-2"
        >
          <input
            disabled={busy || camera}
            className="min-w-0 flex-1 rounded-xl border px-3"
            placeholder="Pass ID or QR link"
            required
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setResult(null);
            }}
          />
          <button disabled={busy || camera} className="rounded-xl bg-[#171933] p-3 font-bold text-white">
            Verify
          </button>
        </form>
        <button
          disabled={busy}
          onClick={() => {
            setResult(null);
            setError('');
            setCamera(!camera);
          }}
          className="flex gap-2 font-bold text-emerald-800"
        >
          <Camera />
          {camera ? 'Stop camera' : 'Scan QR with camera'}
        </button>
        {camera && <video ref={video} muted playsInline className="w-full rounded-xl" />}
        {error && (
          <p role="alert" className="text-red-800">
            {error}
          </p>
        )}
        {result && (
          <div
            role="status"
            className={
              'space-y-3 rounded-xl p-5 ' +
              (result.valid ? 'bg-emerald-50 text-emerald-950' : 'bg-red-50 text-red-950')
            }
          >
            <h2 className="text-2xl font-bold">{result.decision}</h2>
            <p>
              {result.pass.holder_name} · {result.pass.event_title}
            </p>
            <p>
              {result.pass.entry_gate} · {result.pass.start_date} – {result.pass.end_date}
            </p>
            {result.pass.checked_in_at && (
              <p>
                Last entry · {new Date(result.pass.checked_in_at.replace(' ', 'T') + 'Z').toLocaleString('en-IN')}
              </p>
            )}
            {result.valid && (
              <div className="flex gap-2">
                <select
                  aria-label="Group size"
                  className="rounded-lg border p-2"
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                >
                  {Array.from({ length: result.remaining }, (_, i) => (
                    <option key={i} value={i + 1}>
                      {i + 1} of {result.remaining}
                    </option>
                  ))}
                </select>
                <button
                  disabled={busy}
                  onClick={checkIn}
                  className="rounded-xl bg-emerald-800 px-4 py-3 font-bold text-white disabled:opacity-50"
                >
                  Check in {count}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
