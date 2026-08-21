const fs = require('fs');
let code = fs.readFileSync('src/components/Dashboard.tsx', 'utf8');

const importRecharts = `import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';\n`;
code = code.replace(`import { IndianRupee, FileText, Truck, Activity } from 'lucide-react';`, `import { IndianRupee, FileText, Truck, Activity } from 'lucide-react';\n${importRecharts}`);

const graphComponent = `
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col h-[500px]">
          <h3 className="text-lg font-bold text-slate-800 mb-4">Spend & Savings Analysis</h3>
          <div className="flex-1 w-full h-full min-h-0">
            {data.chartData && data.chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dy={10} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dx={-10} tickFormatter={(value) => \`₹\${value}\`} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    formatter={(value) => [\`₹\${value}\`]}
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
`;

code = code.replace(/<div className="grid grid-cols-1 gap-6">/, '<div className="grid grid-cols-1 lg:grid-cols-2 gap-6">\n' + graphComponent);

fs.writeFileSync('src/components/Dashboard.tsx', code);
