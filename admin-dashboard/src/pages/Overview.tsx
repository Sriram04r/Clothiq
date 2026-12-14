import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collectionGroup, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { TrendingUp, TrendingDown, Users, ShoppingBag, DollarSign, Activity } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';

type DateRange = 'this_month' | 'last_30_days' | 'all_time';

interface OrderRecord {
  revenue: number;
  status: string;
  userId: string | null;
  createdAt: Date | null;
}

const PENDING_STATUSES = new Set([
  'placed',
  'placed_cod',
  'placed_khata',
  'placed_upi_qr',
  'paid',
  'pickup',
]);

function toOrderDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    const parsed = (value as { toDate: () => Date }).toDate();
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (typeof value === 'object' && value !== null && 'seconds' in value && typeof (value as { seconds: number }).seconds === 'number') {
    return new Date((value as { seconds: number }).seconds * 1000);
  }
  const parsed = new Date(value as string | number);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

const RANGE_OPTIONS: { id: DateRange; label: string }[] = [
  { id: 'this_month', label: 'This Month' },
  { id: 'last_30_days', label: 'Last 30 Days' },
  { id: 'all_time', label: 'All Time' },
];

export default function Overview() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [dateRange, setDateRange] = useState<DateRange>('this_month');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const ordersSnap = await getDocs(collectionGroup(db, 'orders'));
        const parsedOrders: OrderRecord[] = [];

        ordersSnap.forEach((doc) => {
          const data = doc.data();
          parsedOrders.push({
            revenue: data.pricing?.total || 0,
            status: data.status || '',
            userId: doc.ref.parent.parent ? doc.ref.parent.parent.id : null,
            createdAt: toOrderDate(data.createdAt),
          });
        });

        setOrders(parsedOrders);
      } catch (err) {
        console.error('Error fetching stats:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, []);

  const { stats, revenueChangePct, prevMonthHasOrders, chartData } = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    const prevMonthDate = new Date(currentYear, currentMonth - 1, 1);
    const prevYear = prevMonthDate.getFullYear();
    const prevMonth = prevMonthDate.getMonth();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    let totalRevenue = 0;
    let pendingPickups = 0;
    const uniqueUsers = new Set<string>();
    let currentMonthRevenue = 0;
    let prevMonthRevenue = 0;
    let prevMonthCount = 0;

    const dateMap = new Map<string, { sortKey: number; date: string; revenue: number; orders: number }>();

    for (const order of orders) {
      totalRevenue += order.revenue;
      if (PENDING_STATUSES.has(order.status)) {
        pendingPickups++;
      }
      if (order.userId) {
        uniqueUsers.add(order.userId);
      }

      if (!order.createdAt) {
        if (dateRange === 'all_time') {
          const existing = dateMap.get('unknown') || { sortKey: Number.MAX_SAFE_INTEGER, date: 'Unknown', revenue: 0, orders: 0 };
          existing.revenue += order.revenue;
          existing.orders += 1;
          dateMap.set('unknown', existing);
        }
        continue;
      }

      const d = order.createdAt;
      const y = d.getFullYear();
      const m = d.getMonth();

      if (y === currentYear && m === currentMonth) {
        currentMonthRevenue += order.revenue;
      } else if (y === prevYear && m === prevMonth) {
        prevMonthRevenue += order.revenue;
        prevMonthCount++;
      }

      const inRange =
        dateRange === 'all_time' ||
        (dateRange === 'this_month' && y === currentYear && m === currentMonth) ||
        (dateRange === 'last_30_days' && d >= thirtyDaysAgo);

      if (!inRange) continue;

      const dayStart = new Date(y, m, d.getDate());
      const key = `${y}-${String(m + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = dayStart.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        ...(y !== currentYear ? { year: '2-digit' } : {}),
      });

      const existing = dateMap.get(key) || { sortKey: dayStart.getTime(), date: label, revenue: 0, orders: 0 };
      existing.revenue += order.revenue;
      existing.orders += 1;
      dateMap.set(key, existing);
    }

    const sortedChartData = Array.from(dateMap.values()).sort((a, b) => a.sortKey - b.sortKey);
    const changePct =
      prevMonthRevenue > 0
        ? ((currentMonthRevenue - prevMonthRevenue) / prevMonthRevenue) * 100
        : null;

    return {
      stats: {
        totalRevenue,
        totalOrders: orders.length,
        pendingPickups,
        activeCustomers: uniqueUsers.size,
      },
      revenueChangePct: changePct,
      prevMonthHasOrders: prevMonthCount > 0,
      chartData: sortedChartData,
    };
  }, [orders, dateRange]);

  if (loading) return <div>Loading...</div>;

  const isPositiveChange = revenueChangePct === null || revenueChangePct >= 0;

  return (
    <div className="animate-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px', marginBottom: '32px' }}>
        <div>
          <h1 className="page-title">Overview</h1>
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>Live metrics from your Clothiq platform</p>
        </div>

        <div style={{ display: 'flex', gap: '8px', background: 'var(--panel-bg)', padding: '4px', borderRadius: '12px', border: '1px solid var(--border-light)' }}>
          {RANGE_OPTIONS.map((option) => {
            const active = dateRange === option.id;
            return (
              <button
                key={option.id}
                onClick={() => setDateRange(option.id)}
                style={{
                  padding: '8px 14px',
                  borderRadius: '8px',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: active ? '600' : '500',
                  background: active ? 'var(--accent)' : 'transparent',
                  color: active ? '#ffffff' : 'var(--text-muted)',
                  transition: 'var(--transition)',
                }}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Top Metrics Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '24px', marginBottom: '32px' }}>

        <div
          className="glass-panel animate-in delay-1"
          style={{ cursor: 'pointer' }}
          onClick={() => navigate('/revenue')}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div style={{ color: 'var(--text-muted)', fontSize: '14px', fontWeight: '500' }}>Total Revenue</div>
            <div style={{ background: 'rgba(16, 185, 129, 0.1)', padding: '8px', borderRadius: '8px' }}>
              <DollarSign size={20} color="var(--success)" />
            </div>
          </div>
          <div style={{ fontSize: '32px', fontWeight: '700', marginBottom: '8px' }}>₹{stats.totalRevenue.toLocaleString()}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: revenueChangePct === null ? 'var(--text-muted)' : isPositiveChange ? 'var(--success)' : 'var(--danger)', fontSize: '14px' }}>
            {revenueChangePct !== null ? (
              <>
                {isPositiveChange ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                <span>{`${revenueChangePct >= 0 ? '+' : ''}${revenueChangePct.toFixed(1)}% from last month`}</span>
              </>
            ) : (
              <span>{prevMonthHasOrders ? '₹0 revenue last month' : 'No orders last month'}</span>
            )}
          </div>
        </div>

        <div 
          className="glass-panel animate-in delay-2"
          style={{ cursor: 'pointer' }}
          onClick={() => navigate('/orders')}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div style={{ color: 'var(--text-muted)', fontSize: '14px', fontWeight: '500' }}>Total Orders</div>
            <div style={{ background: 'rgba(59, 130, 246, 0.1)', padding: '8px', borderRadius: '8px' }}>
              <ShoppingBag size={20} color="var(--primary)" />
            </div>
          </div>
          <div style={{ fontSize: '32px', fontWeight: '700', marginBottom: '8px' }}>{stats.totalOrders}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-muted)', fontSize: '14px' }}>
            Across all time
          </div>
        </div>

        <div 
          className="glass-panel animate-in delay-3"
          style={{ cursor: 'pointer' }}
          onClick={() => navigate('/pending-pickups')}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div style={{ color: 'var(--text-muted)', fontSize: '14px', fontWeight: '500' }}>Pending Pickups</div>
            <div style={{ background: 'rgba(245, 158, 11, 0.1)', padding: '8px', borderRadius: '8px' }}>
              <Activity size={20} color="var(--warning)" />
            </div>
          </div>
          <div style={{ fontSize: '32px', fontWeight: '700', marginBottom: '8px' }}>{stats.pendingPickups}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--warning)', fontSize: '14px' }}>
            Needs attention
          </div>
        </div>

        <div 
          className="glass-panel animate-in delay-4"
          style={{ cursor: 'pointer' }}
          onClick={() => navigate('/customers')}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div style={{ color: 'var(--text-muted)', fontSize: '14px', fontWeight: '500' }}>Active Customers</div>
            <div style={{ background: 'rgba(139, 92, 246, 0.1)', padding: '8px', borderRadius: '8px' }}>
              <Users size={20} color="var(--accent)" />
            </div>
          </div>
          <div style={{ fontSize: '32px', fontWeight: '700', marginBottom: '8px' }}>{stats.activeCustomers}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-muted)', fontSize: '14px' }}>
            Unique accounts with orders
          </div>
        </div>
      </div>
      
      {/* Analytics Charts Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px', paddingBottom: '40px' }}>
        
        {/* Revenue Area Chart */}
        <div className="glass-panel animate-in delay-4" style={{ height: '400px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <TrendingUp size={20} color="var(--primary)" />
            Revenue Over Time
          </h2>
          <ResponsiveContainer width="100%" height="85%">
            <AreaChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="var(--primary)" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <XAxis dataKey="date" stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `₹${value}`} />
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <RechartsTooltip 
                contentStyle={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', boxShadow: '0 8px 32px rgba(0,0,0,0.4)' }}
                itemStyle={{ color: 'var(--text-light)', fontWeight: '600' }}
                formatter={(value: any) => [`₹${value.toLocaleString()}`, 'Revenue']}
              />
              <Area type="monotone" dataKey="revenue" stroke="var(--primary)" strokeWidth={3} fillOpacity={1} fill="url(#colorRevenue)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Order Volume Bar Chart */}
        <div className="glass-panel animate-in delay-5" style={{ height: '400px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShoppingBag size={20} color="var(--accent)" />
            Order Volume
          </h2>
          <ResponsiveContainer width="100%" height="85%">
            <BarChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
              <XAxis dataKey="date" stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} />
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <RechartsTooltip 
                contentStyle={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', boxShadow: '0 8px 32px rgba(0,0,0,0.4)' }}
                itemStyle={{ color: 'var(--accent)', fontWeight: '600' }}
                cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                formatter={(value: any) => [value, 'Orders']}
              />
              <Bar dataKey="orders" fill="var(--accent)" radius={[6, 6, 0, 0]} barSize={40} />
            </BarChart>
          </ResponsiveContainer>
        </div>

      </div>
    </div>
  );
}
