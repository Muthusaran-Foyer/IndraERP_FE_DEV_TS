import React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  Tooltip,
} from "recharts";
import ChartCard from '../components/ChartCard';

export default function CYvsLY({ departmentData = [], activeFilter }) {
  const parsedYear = activeFilter?.startDate ? Number(activeFilter.startDate.split('-')[0]) : NaN;
  const currentYear = Number.isFinite(parsedYear) && parsedYear > 1900 ? parsedYear : new Date().getFullYear();
  const lastYear = currentYear - 1;

  return (
    <ChartCard title="Category Performance">
      <div className="h-[280px] w-full min-w-0 overflow-hidden flex flex-col justify-between pt-4 pb-2">
        <div className="flex-1 min-h-[220px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart 
              data={departmentData} 
              barGap={6} 
              barSize={18} 
              margin={{ top: 10, right: 10, left: 10, bottom: 0 }}
            >
              <XAxis
                dataKey="name"
                stroke="#64748b"
                tick={{ fill: "#94a3b8", fontSize: 10, fontWeight: 650 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip 
                cursor={{ fill: "rgba(0,0,0,0.02)" }}
                formatter={(val, name) => [`\u20AC${Number(val || 0).toFixed(2)}M`, name]}
                contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#fff', borderRadius: '8px', fontSize: '11px' }}
              />
              <Bar
                dataKey="current"
                name={`Current Year (${currentYear})`}
                fill="#3b82f6"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="last"
                name={`Last Year (${lastYear})`}
                fill="#94a3b8"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Legend */}
        <div className="flex items-center justify-center gap-6 mt-2 text-[10px] font-bold text-slate-500">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#3b82f6]" />
            <span>CURRENT YEAR ({currentYear})</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#94a3b8]" />
            <span>LAST YEAR ({lastYear})</span>
          </div>
        </div>
      </div>
    </ChartCard>
  );
}
