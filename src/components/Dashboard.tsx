import { useEffect, useState } from 'react';
import { IndianRupee, FileText, Truck, Activity } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';


export function Dashboard() {
  const [data, setData] = useState<any>(null);

  const fetchData = async () => {
    try {
      const res = await fetch('/api/dashboard');
      const d = await res.json();
      setData(d);
    } catch (e) {
      // ignore fetch errors on unmount/restart
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 2000);
    return () => clearInterval(interval);
  }, []);

  if (!data) return <div className="p-8 text-center text-slate-500">Loading dashboard...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Procurement Overview</h1>
        <p className="text-slate-500 mt-1">Real-time insights and AI agent activity</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center shrink-0">
              <IndianRupee className="w-6 h-6" />
            </div>
            <div>
              <div className="text-sm font-medium text-slate-500">Total Spent</div>
              <div className="text-2xl font-black text-slate-800">₹{data.stats.totalSpent.toLocaleString()}</div>
            </div>
          </div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-xl flex items-center justify-center shrink-0">
              <Activity className="w-6 h-6" />
            </div>
            <div>
              <div className="text-sm font-medium text-slate-500">AI Savings</div>
              <div className="text-2xl font-black text-emerald-600">₹{data.stats.savings.toLocaleString()}</div>
            </div>
          </div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-amber-100 text-amber-600 rounded-xl flex items-center justify-center shrink-0">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <div className="text-sm font-medium text-slate-500">Active POs</div>
              <div className="text-2xl font-black text-slate-800">{data.stats.activePOs}</div>
            </div>
          </div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-indigo-100 text-indigo-600 rounded-xl flex items-center justify-center shrink-0">
              <Truck className="w-6 h-6" />
            </div>
            <div>
              <div className="text-sm font-medium text-slate-500">In Transit</div>
              <div className="text-2xl font-black text-slate-800">{data.stats.inTransit}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col h-[500px]">
          <h3 className="text-lg font-bold text-slate-800 mb-4">Spend & Savings Analysis</h3>
          <div className="flex-1 w-full h-full min-h-0">
            {data.chartData && data.chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dy={10} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dx={-10} tickFormatter={(value) => `₹${value}`} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    formatter={(value) => [`₹${value}`]}
                  />
                  <Area type="monotone" name="Total Spend" dataKey="spend" stroke="#3b82f6" fillOpacity={1} fill="url(#colorSpend)" />
                  <Area type="monotone" name="AI Savings" dataKey="savings" stroke="#10b981" fillOpacity={1} fill="url(#colorSavings)" />
                  <defs>
                    <linearGradient id="colorSpend" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorSavings" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-slate-500 italic text-sm">No confirmed orders yet to generate charts.</div>
            )}
          </div>
        </div>

        {/* Activity Log */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col h-[500px]">
          <h3 className="text-lg font-bold text-slate-800 mb-4">AI Activity Log</h3>
          <div className="flex-1 overflow-y-auto pr-2 space-y-4">
            {data.recentLogs.length === 0 ? (
               <div className="text-slate-500 italic text-sm">No activity recorded yet. Start a chat to generate purchase orders.</div>
            ) : (
              data.recentLogs.map((log: any) => (
                <div key={log.id} className="relative pl-4 border-l-2 border-slate-200">
                  <div className="absolute w-2 h-2 bg-blue-500 rounded-full -left-[5px] top-1.5 ring-4 ring-white"></div>
                  <div className="text-xs text-slate-400 font-medium mb-0.5">
                    {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </div>
                  <div className="text-sm font-semibold text-slate-700">{log.action}</div>
                  <div className="text-sm text-slate-500 mt-0.5">{log.details}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
