import type { AuditLogItem } from '../../types';

export function AdminOverviewTab({ kpis, auditLogs }: { kpis: Record<string, number>; auditLogs: AuditLogItem[] }) {
  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl text-[#171933]">Admin Dashboard</h1>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Events', val: kpis.totalEvents },
          { label: 'Organizers', val: kpis.totalOrganizers },
          { label: 'Vendors', val: kpis.totalVendors },
          { label: 'Customers', val: kpis.totalCustomers },
          { label: 'Stalls', val: kpis.totalStalls },
          { label: 'Passes', val: kpis.totalPasses },
          { label: 'Banners', val: kpis.totalBanners },
          { label: 'Admins', val: kpis.totalAdmins },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl bg-white border border-[#D4A037]/25 p-5 shadow-sm">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#171933]/55">{k.label}</div>
            <div className="font-display text-3xl text-[#E85D04] mt-1">{k.val ?? 0}</div>
          </div>
        ))}
      </div>
      <div className="rounded-2xl bg-white border border-[#D4A037]/25 p-6 shadow-sm">
        <h2 className="font-serif-editorial text-xl font-bold mb-3">Recent Audit Activity</h2>
        <div className="space-y-2 text-xs">
          {auditLogs.slice(0, 6).map((l) => (
            <div key={l.id} className="flex justify-between gap-3 border-b border-[#F2E8D5] pb-2">
              <span>
                <strong>{l.action}</strong> — {l.details}
              </span>
              <span className="text-[#171933]/50 shrink-0">{l.actor_email}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
