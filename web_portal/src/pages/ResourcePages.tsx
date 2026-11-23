import React, { useEffect, useState } from 'react';
import { api } from '../api/client';

interface ResourceTableProps {
  title: string;
  subtitle: string;
  endpoint: string;
  columns: { key: string; label: string; render?: (row: any) => React.ReactNode }[];
}

export const ResourceTablePage: React.FC<ResourceTableProps> = ({
  title,
  subtitle,
  endpoint,
  columns,
}) => {
  const [rows, setRows] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get(endpoint)
      .then((res) => {
        const list = res.data?.data?.items || res.data?.data || [];
        setRows(Array.isArray(list) ? list : []);
      })
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [endpoint]);

  const filtered = rows.filter((r) =>
    JSON.stringify(r).toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif text-[#242424]">{title}</h1>
          <p className="text-sm text-[#777777]">{subtitle}</p>
        </div>
        <input
          type="search"
          placeholder="Search records..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="px-4 py-2 rounded-xl bg-white border border-black/10 text-sm w-full sm:w-64"
        />
      </div>

      <div className="bg-white rounded-2xl border border-black/5 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 text-sm text-[#777777]">Loading records...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-sm text-[#777777]">No records found for this module yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F7F4EF] text-[#777777] text-xs uppercase">
                <tr>
                  {columns.map((col) => (
                    <th key={col.key} className="px-6 py-3.5 font-semibold">
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {filtered.map((row, idx) => (
                  <tr key={row._id || idx} className="hover:bg-[#F7F4EF]/50">
                    {columns.map((col) => (
                      <td key={col.key} className="px-6 py-4">
                        {col.render ? col.render(row) : String(row[col.key] ?? '—')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
