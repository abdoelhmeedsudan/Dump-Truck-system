import React, { useState, useEffect } from 'react';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    PieChart, Pie, Cell
} from 'recharts';
import {
    Truck, Users, TrendingUp, Wallet, Route, Banknote, CalendarDays, Gauge,
    Activity, AlertCircle, AlertTriangle, Info, CheckCircle, Clock, DollarSign, RefreshCw, Printer
} from 'lucide-react';
import { dashboardApi, extractObjectFromResponse } from '../services/apiService';
import './Dashboard.css';

// Design-system colors for charts
const COLORS = {
    primary: '#003441',
    primaryContainer: '#0F4C5C',
    accent: '#D97706',
    success: '#15803D',
    warning: '#B45309',
    error: '#BA1A1A',
    grid: '#DCE4E7',
    axis: '#40484B',
};

const numberFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const currencyParts = new Intl.NumberFormat('ar-EG-u-nu-latn', { style: 'currency', currency: 'SDG' });

// Split the formatted currency into amount + unit so the unit can be rendered smaller
function money(value) {
    const parts = currencyParts.formatToParts(value || 0);
    const unit = parts.find(p => p.type === 'currency')?.value || '';
    const amount = parts
        .filter(p => p.type !== 'currency' && p.type !== 'literal')
        .map(p => p.value)
        .join('');
    return { amount, unit };
}

const ALERT_ICONS = { danger: AlertCircle, warning: AlertTriangle, info: Info };

const Dashboard = () => {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [data, setData] = useState(null);
    const [chartTab, setChartTab] = useState('revenue');

    useEffect(() => {
        loadDashboardData();
    }, []);

    async function loadDashboardData() {
        try {
            setLoading(true);
            const response = await dashboardApi.getStats();
            setData(extractObjectFromResponse(response));
        } catch (err) {
            console.error("Error loading dashboard data:", err);
            setError("حدث خطأ أثناء تحميل البيانات");
        } finally {
            setLoading(false);
        }
    }

    if (loading) {
        return (
            <div className="dashboard-container dashboard-loading">
                <div className="loading"></div> جاري التحميل...
            </div>
        );
    }

    if (error) {
        return (
            <div className="dashboard-container">
                <div className="badge badge-error" style={{ display: 'block', padding: '1rem' }}>{error}</div>
            </div>
        );
    }

    if (!data) return null;

    const s = data.stats || {};
    const fleet = data.fleetStatus || {};
    const revenue = s.monthlyRevenue || 0;
    const margin = revenue > 0 ? ((s.netProfit || 0) / revenue) * 100 : null;

    const kpis = [
        {
            title: 'إيرادات الشهر الحالي', icon: Banknote, tone: 'neutral',
            value: money(revenue),
        },
        {
            title: 'صافي الربح', icon: TrendingUp, tone: 'success',
            value: money(s.netProfit),
            chip: margin === null ? null : { text: `هامش ${margin.toFixed(1)}%`, tone: margin >= 0 ? 'success' : 'error' },
        },
        {
            title: 'مصروفات الشهر', icon: Wallet, tone: 'accent',
            value: money(s.monthlyExpenses),
            chip: { text: 'تشغيل + صيانة', tone: 'neutral' },
        },
        {
            title: 'إجمالي النقلات الشهرية', icon: Route, tone: 'secondary',
            value: { amount: numberFmt.format(s.monthlyTrips || 0), unit: 'نقلة' },
        },
    ];

    const pulse = [
        { label: 'إجمالي القلابات', icon: Truck, value: s.totalTrucks || 0, note: `(${fleet.activeTrucks || 0} نشط)`, noteTone: 'success' },
        { label: 'السائقين النشطين', icon: Users, value: s.activeDrivers || 0 },
        { label: 'الورديات الشهرية', icon: CalendarDays, value: s.monthlyShifts || 0, note: 'وردية' },
        { label: 'متوسط النقلات / يوم', icon: Gauge, value: numberFmt.format(s.averageDailyTrips || 0), note: 'نقلة', iconTone: 'warning' },
    ];

    const revenueData = (data.revenueExpenseChart || []).map(item => ({
        name: item.month,
        revenue: item.revenue,
        expenses: item.expenses
    }));

    const tripsData = (data.tripsChart || []).map(item => ({
        name: item.month,
        trips: item.tripsCount
    }));

    const totalTrucks = (fleet.activeTrucks || 0) + (fleet.maintenanceTrucks || 0) + (fleet.inactiveTrucks || 0);
    const fleetItems = [
        { name: 'نشط', value: fleet.activeTrucks || 0, color: COLORS.success, badge: 'badge-success' },
        { name: 'تحت الصيانة', value: fleet.maintenanceTrucks || 0, color: COLORS.warning, badge: 'badge-warning' },
        { name: 'متوقف', value: fleet.inactiveTrucks || 0, color: COLORS.error, badge: 'badge-error' },
    ];
    const readiness = totalTrucks > 0 ? Math.round(((fleet.activeTrucks || 0) / totalTrucks) * 100) : 0;

    const getActivityIcon = (type) => {
        switch (type) {
            case 'MaintenanceComplete': return { icon: CheckCircle, tone: 'success' };
            case 'PaymentReceipt': return { icon: DollarSign, tone: 'primary' };
            case 'Alert': return { icon: AlertCircle, tone: 'error' };
            case 'Shift': return { icon: Clock, tone: 'secondary' };
            default: return { icon: Activity, tone: 'neutral' };
        }
    };

    const formatTimeAgo = (dateString) => {
        const date = new Date(dateString);
        const now = new Date();
        const diffInSeconds = Math.floor((now - date) / 1000);

        if (diffInSeconds < 60) return 'منذ لحظات';
        if (diffInSeconds < 3600) return `منذ ${Math.floor(diffInSeconds / 60)} دقيقة`;
        if (diffInSeconds < 86400) return `منذ ${Math.floor(diffInSeconds / 3600)} ساعة`;
        return `منذ ${Math.floor(diffInSeconds / 86400)} يوم`;
    };

    const recentActivity = (data.recentActivities || []).map((activity, index) => {
        const style = getActivityIcon(activity.activityType);
        return {
            id: index,
            desc: activity.description,
            sub: activity.title,
            time: formatTimeAgo(activity.activityDate),
            icon: style.icon,
            tone: style.tone
        };
    });

    const topTrucks = data.topTrucks || [];
    const alerts = data.alerts || [];

    const tooltipStyle = {
        backgroundColor: '#fff', borderRadius: 8, border: `1px solid ${COLORS.grid}`,
        boxShadow: '0 4px 12px rgba(25,28,29,0.08)', textAlign: 'right', fontFamily: 'inherit'
    };

    return (
        <div className="dashboard-container">
            <div className="dashboard-header">
                <div>
                    <h2 className="dashboard-title">إحصائيات الشهر الحالي</h2>
                    <p className="dashboard-subtitle">مؤشرات الإيرادات والمصروفات والنقلات وحالة الأسطول</p>
                </div>
                <div className="dashboard-actions">
                    <button className="secondary" onClick={loadDashboardData}>
                        <RefreshCw size={16} /> تحديث البيانات
                    </button>
                    <button className="secondary" onClick={() => window.print()}>
                        <Printer size={16} /> طباعة
                    </button>
                </div>
            </div>

            {/* KPI cards */}
            <section className="stats-grid" aria-label="إحصائيات الشهر الحالي">
                {kpis.map((kpi) => (
                    <article key={kpi.title} className="stat-card">
                        <header className="stat-header">
                            <span className="stat-title">{kpi.title}</span>
                            <span className={`stat-icon tone-${kpi.tone}`}><kpi.icon size={20} /></span>
                        </header>
                        <div className="stat-body">
                            <p className="stat-value">
                                {kpi.value.amount} <span className="stat-unit">{kpi.value.unit}</span>
                            </p>
                            {kpi.chip && <span className={`chip tone-${kpi.chip.tone}`}>{kpi.chip.text}</span>}
                        </div>
                    </article>
                ))}
            </section>

            {/* Operational pulse strip */}
            <section className="pulse-strip">
                {pulse.map(item => (
                    <div key={item.label} className="pulse-item">
                        <div className="pulse-label">
                            <item.icon size={19} className={item.iconTone === 'warning' ? 'text-warning' : 'text-primary'} />
                            <span>{item.label}</span>
                        </div>
                        <div className="pulse-value">
                            <strong>{item.value}</strong>
                            {item.note && <span className={item.noteTone === 'success' ? 'text-success' : ''}>{item.note}</span>}
                        </div>
                    </div>
                ))}
            </section>

            {/* Alerts */}
            {alerts.length > 0 && (
                <section className="alerts-card">
                    <header className="card-header">
                        <div>
                            <h3 className="chart-title">التنبيهات</h3>
                            <p className="chart-subtitle">القلابات المتوقفة والصيانة المستحقة والمصروفات المرتفعة</p>
                        </div>
                        <span className="badge badge-warning">{alerts.length} تنبيه</span>
                    </header>
                    <ul className="alerts-list">
                        {alerts.map((alert, index) => {
                            const Icon = ALERT_ICONS[alert.level] || Info;
                            return (
                                <li key={index} className={`alert-item alert-${alert.level}`}>
                                    <span className="alert-icon"><Icon size={18} /></span>
                                    <div className="alert-text">
                                        <strong>{alert.title}</strong>
                                        <span>{alert.message}</span>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                </section>
            )}

            {/* Charts + fleet status */}
            <section className="charts-grid">
                <article className="chart-card">
                    <header className="card-header">
                        <div>
                            <h3 className="chart-title">الأداء المالي والتشغيلي (آخر 12 شهر)</h3>
                            <p className="chart-subtitle">
                                {chartTab === 'revenue'
                                    ? 'مقارنة الإيرادات الشهرية مقابل مصروفات التشغيل والصيانة'
                                    : 'عدد النقلات المنفذة شهرياً'}
                            </p>
                        </div>
                        <div className="segmented" role="tablist" aria-label="نوع الرسم البياني">
                            <button type="button" role="tab" aria-selected={chartTab === 'revenue'}
                                className={chartTab === 'revenue' ? 'active' : ''} onClick={() => setChartTab('revenue')}>
                                الإيرادات والمصروفات
                            </button>
                            <button type="button" role="tab" aria-selected={chartTab === 'trips'}
                                className={chartTab === 'trips' ? 'active' : ''} onClick={() => setChartTab('trips')}>
                                حركة النقلات
                            </button>
                        </div>
                    </header>

                    <div className="chart-legend">
                        {chartTab === 'revenue' ? (
                            <>
                                <span className="legend-item"><i style={{ background: COLORS.primary }} />الإيرادات</span>
                                <span className="legend-item"><i style={{ background: COLORS.accent }} />المصروفات</span>
                            </>
                        ) : (
                            <span className="legend-item"><i style={{ background: COLORS.primaryContainer }} />النقلات</span>
                        )}
                    </div>

                    <div className="chart-container">
                        <ResponsiveContainer width="100%" height="100%">
                            {chartTab === 'revenue' ? (
                                <BarChart data={revenueData} margin={{ top: 8, right: 0, left: 8, bottom: 0 }} barGap={2}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={COLORS.grid} />
                                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: COLORS.axis, fontSize: 11 }} dy={8} reversed />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fill: COLORS.axis, fontSize: 11, fontFamily: 'IBM Plex Mono' }} orientation="right"
                                        tickFormatter={(v) => new Intl.NumberFormat('en-US', { notation: 'compact' }).format(v)} />
                                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#F3F4F5' }}
                                        formatter={(value) => numberFmt.format(value)} />
                                    <Bar dataKey="revenue" name="الإيرادات" fill={COLORS.primary} radius={[4, 4, 0, 0]} maxBarSize={18} />
                                    <Bar dataKey="expenses" name="المصروفات" fill={COLORS.accent} radius={[4, 4, 0, 0]} maxBarSize={18} />
                                </BarChart>
                            ) : (
                                <BarChart data={tripsData} margin={{ top: 8, right: 0, left: 8, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={COLORS.grid} />
                                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: COLORS.axis, fontSize: 11 }} dy={8} reversed />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fill: COLORS.axis, fontSize: 11, fontFamily: 'IBM Plex Mono' }} orientation="right" allowDecimals={false} />
                                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#F3F4F5' }}
                                        formatter={(value) => numberFmt.format(value)} />
                                    <Bar dataKey="trips" name="النقلات" fill={COLORS.primaryContainer} radius={[4, 4, 0, 0]} maxBarSize={28} />
                                </BarChart>
                            )}
                        </ResponsiveContainer>
                    </div>
                </article>

                <article className="chart-card">
                    <header className="card-header">
                        <div>
                            <h3 className="chart-title">حالة الأسطول</h3>
                            <p className="chart-subtitle">توزيع الجاهزية الحالية لـ {totalTrucks} قلاب</p>
                        </div>
                        <span className={`badge ${readiness >= 70 ? 'badge-success' : 'badge-warning'}`}>{readiness}% جاهزية</span>
                    </header>

                    <div className="donut">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={totalTrucks > 0 ? fleetItems : [{ name: 'لا يوجد', value: 1, color: '#F3F4F5' }]}
                                    cx="50%" cy="50%"
                                    innerRadius={54} outerRadius={70}
                                    paddingAngle={totalTrucks > 0 ? 2 : 0}
                                    dataKey="value" stroke="none"
                                >
                                    {(totalTrucks > 0 ? fleetItems : [{ color: '#F3F4F5' }]).map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.color} />
                                    ))}
                                </Pie>
                                {totalTrucks > 0 && <Tooltip contentStyle={tooltipStyle} />}
                            </PieChart>
                        </ResponsiveContainer>
                        <div className="donut-center">
                            <strong>{totalTrucks}</strong>
                            <span>إجمالي القلابات</span>
                        </div>
                    </div>

                    <ul className="fleet-list">
                        {fleetItems.map(item => (
                            <li key={item.name}>
                                <span className="fleet-name"><i style={{ background: item.color }} />{item.name}</span>
                                <span className={`badge ${item.badge}`}>{item.value}</span>
                            </li>
                        ))}
                    </ul>
                </article>
            </section>

            {/* Top trucks + recent activity */}
            <section className="charts-grid">
                <article className="chart-card">
                    <header className="card-header">
                        <div>
                            <h3 className="chart-title">أفضل القلابات أداءً</h3>
                            <p className="chart-subtitle">حسب عدد النقلات والإيراد هذا الشهر</p>
                        </div>
                    </header>
                    {topTrucks.length === 0 ? (
                        <div className="empty-state">لا توجد بيانات لهذا الشهر</div>
                    ) : (
                        <div className="table-container bordered">
                            <table className="table">
                                <thead>
                                    <tr>
                                        <th>القلاب</th>
                                        <th>النقلات</th>
                                        <th>الإيراد</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {topTrucks.map(t => (
                                        <tr key={t.truckId}>
                                            <td><span className="code-chip">{t.truckNumber}</span></td>
                                            <td>{numberFmt.format(t.totalTrips || 0)}</td>
                                            <td>{numberFmt.format(t.totalRevenue || 0)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </article>

                <article className="chart-card">
                    <header className="card-header">
                        <h3 className="chart-title">النشاط الأخير</h3>
                    </header>
                    <div className="activity-list">
                        {recentActivity.length === 0 ? (
                            <div className="empty-state">لا يوجد نشاط مؤخرًا</div>
                        ) : (
                            recentActivity.map((activity) => (
                                <div key={activity.id} className="activity-item">
                                    <span className={`activity-icon tone-${activity.tone}`}>
                                        <activity.icon size={16} />
                                    </span>
                                    <div className="activity-content">
                                        <p className="activity-desc" title={activity.desc}>{activity.sub}</p>
                                        {activity.desc && <p className="activity-sub">{activity.desc}</p>}
                                        <p className="activity-time">{activity.time}</p>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </article>
            </section>
        </div>
    );
};

export default Dashboard;
