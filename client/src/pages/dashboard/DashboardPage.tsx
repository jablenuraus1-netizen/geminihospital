import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area } from 'recharts';
import { apiFetch } from '../../lib/api';
import { fmtCurrency, fmtDate } from '../../lib/utils';
import { Badge, Card, Skeleton } from '../../components/ui/Primitives';

interface DashboardData {
  kpis: {
    totalPatients: number; activeStaff: number; todayAppointments: number;
    totalAppointments: number; activeAdmissions: number; occupancyRate: number;
    totalRevenue: number; pendingLabs: number; activeEmergency: number;
  };
  alerts: { id: string; label: string; count: number; severity: string }[];
  charts: {
    revenueTrend: { month: string; revenue: number; expenses: number }[];
    appointmentsByStatus: { name: string; value: number }[];
    bedDistribution: { name: string; value: number }[];
  };
  upcomingAppointments: { id: string; scheduledAt: string; status: string; patient: { firstName: string; lastName: string; patientCode: string }; doctor: { firstName: string; lastName: string } }[];
}

// Fictional records for the public GitHub Pages inspection build.
const DEMO_DATA: DashboardData = {
  kpis: { totalPatients: 1284, activeStaff: 96, todayAppointments: 42, totalAppointments: 836, activeAdmissions: 78, occupancyRate: 72, totalRevenue: 4850000, pendingLabs: 18, activeEmergency: 7 },
  alerts: [
    { id: 'a1', label: 'ICU beds nearing capacity', count: 3, severity: 'critical' },
    { id: 'a2', label: 'Lab results awaiting review', count: 18, severity: 'warning' },
    { id: 'a3', label: 'Pharmacy stock alerts', count: 5, severity: 'warning' },
  ],
  charts: {
    revenueTrend: [
      { month: 'Jul', revenue: 3200000, expenses: 2300000 }, { month: 'Aug', revenue: 3500000, expenses: 2450000 },
      { month: 'Sep', revenue: 3300000, expenses: 2400000 }, { month: 'Oct', revenue: 3900000, expenses: 2700000 },
      { month: 'Nov', revenue: 4200000, expenses: 2850000 }, { month: 'Dec', revenue: 4850000, expenses: 3100000 },
    ],
    appointmentsByStatus: [{ name: 'Completed', value: 54 }, { name: 'Scheduled', value: 28 }, { name: 'Waiting', value: 12 }, { name: 'Cancelled', value: 6 }],
    bedDistribution: [{ name: 'General', value: 48 }, { name: 'ICU', value: 18 }, { name: 'Cabin', value: 32 }, { name: 'Emergency', value: 12 }],
  },
  upcomingAppointments: [
    { id: 'd1', scheduledAt: '2026-12-22T09:30:00+06:00', status: 'SCHEDULED', patient: { firstName: 'Ayesha', lastName: 'Rahman', patientCode: 'DEMO-1001' }, doctor: { firstName: 'Nadia', lastName: 'Ahmed' } },
    { id: 'd2', scheduledAt: '2026-12-22T10:00:00+06:00', status: 'WAITING', patient: { firstName: 'Tanvir', lastName: 'Hasan', patientCode: 'DEMO-1002' }, doctor: { firstName: 'Farhan', lastName: 'Khan' } },
    { id: 'd3', scheduledAt: '2026-12-22T11:15:00+06:00', status: 'SCHEDULED', patient: { firstName: 'Maliha', lastName: 'Islam', patientCode: 'DEMO-1003' }, doctor: { firstName: 'Samira', lastName: 'Chowdhury' } },
    { id: 'd4', scheduledAt: '2026-12-22T12:00:00+06:00', status: 'CONFIRMED', patient: { firstName: 'Rafi', lastName: 'Hossain', patientCode: 'DEMO-1004' }, doctor: { firstName: 'Imran', lastName: 'Kabir' } },
  ],
};

const PIE_COLORS = ['#059669', '#0ea5e9', '#f59e0b', '#e11d48'];

export function DashboardPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: async () => {
      try { return await apiFetch<DashboardData>('/dashboard/summary'); }
      catch { return DEMO_DATA; }
    },
  });

  if (isLoading) return <div className="grid sm:grid-cols-3 gap-4">{Array.from({ length: 9 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>;
  if (error || !data) return <Card className="p-6 text-rose-600">Unable to load dashboard KPIs.</Card>;

  const kpiCards = [
    { label: 'Total Patients', value: data.kpis.totalPatients },
    { label: 'Active Staff', value: data.kpis.activeStaff },
    { label: "Today's Appointments", value: data.kpis.todayAppointments },
    { label: 'Total Appointments', value: data.kpis.totalAppointments },
    { label: 'Active Admissions', value: data.kpis.activeAdmissions },
    { label: 'Bed Occupancy', value: `${data.kpis.occupancyRate}%` },
    { label: 'Revenue Collected', value: fmtCurrency(data.kpis.totalRevenue) },
    { label: 'Pending Lab Orders', value: data.kpis.pendingLabs },
    { label: 'Emergency Queue', value: data.kpis.activeEmergency },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Executive Dashboard</h1>
        <p className="text-sm text-slate-500">Hospital operations, clinical load, and financial overview.</p>\n        <p className="mt-1 text-xs font-semibold text-amber-600">DEMO MODE · Fictional sample data for inspection only</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {kpiCards.map((k) => (
          <Card key={k.label} className="p-5">
            <p className="text-xs font-medium text-slate-500">{k.label}</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{k.value}</p>
          </Card>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="p-5 lg:col-span-2">
          <h2 className="font-semibold mb-4">Revenue vs Expenses Trend</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.charts.revenueTrend}>
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip />
                <Area type="monotone" dataKey="revenue" stroke="#059669" fill="#d1fae5" />
                <Area type="monotone" dataKey="expenses" stroke="#64748b" fill="#e2e8f0" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="font-semibold mb-4">Appointments by Status</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.charts.appointmentsByStatus} dataKey="value" nameKey="name" innerRadius={48} outerRadius={80}>
                  {data.charts.appointmentsByStatus.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="p-5">
          <h2 className="font-semibold mb-3">Critical Alerts</h2>
          <div className="space-y-3">
            {data.alerts.map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                <span className="text-sm">{a.label}</span>
                <Badge tone={a.severity === 'critical' ? 'rose' : a.severity === 'warning' ? 'amber' : 'blue'}>{a.count}</Badge>
              </div>
            ))}
          </div>
          <div className="h-36 mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.bedDistribution}>
                <XAxis dataKey="name" /><YAxis /><Tooltip />
                <Bar dataKey="value" fill="#059669" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-2">
          <h2 className="font-semibold mb-3">Upcoming Appointments</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr><th className="py-2">Patient</th><th>Doctor</th><th>Scheduled</th><th>Status</th></tr>
              </thead>
              <tbody>
                {data.upcomingAppointments.map((a) => (
                  <tr key={a.id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="py-2.5 font-medium">{a.patient.firstName} {a.patient.lastName} <span className="text-xs text-slate-400">({a.patient.patientCode})</span></td>
                    <td>Dr. {a.doctor.firstName} {a.doctor.lastName}</td>
                    <td>{fmtDate(a.scheduledAt)}</td>
                    <td><Badge tone="emerald">{a.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
