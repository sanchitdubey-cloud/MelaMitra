import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { FestivalEvent } from '../../types';

export function OrganizerChart({ events }: { events: FestivalEvent[] }) {
  const chartData = events.map((ev) => ({
    name: ev.title,
    stalls: ev.approved_stalls ?? 0,
    passes: ev.passes_issued ?? 0,
  }));

  return (
    <div className="rounded-3xl border border-[#D4A037]/25 bg-white p-6 shadow-md">
      <h3 className="font-serif-editorial text-lg font-bold mb-3">My Event Velocity</h3>
      {chartData.length === 0 ? (
        <div className="flex h-52 items-center justify-center text-xs text-[#171933]/55">
          Host a festival to see stall and pass velocity.
        </div>
      ) : (
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#efe3c8" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="stalls" fill="#E85D04" radius={[6, 6, 0, 0]} name="Stalls" />
              <Bar dataKey="passes" fill="#0D7A5F" radius={[6, 6, 0, 0]} name="Passes" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
