import React, { useEffect, useState } from 'react';
import { Image, MapPin, Layers } from 'lucide-react';
import { api, mediaUrl } from '../api/client';

interface PortfolioItem {
  _id: string;
  title: string;
  projectCode?: string;
  roomType: string;
  designStyle: string;
  description?: string;
  location?: string;
  afterImageUrls?: string[];
  beforeImageUrls?: string[];
  customerFeedback?: string;
  reviews?: { rating: number; comment?: string }[];
  budget?: number;
  duration?: string;
  materialsUsed?: string[];
  status?: string;
}

export const PortfolioPage: React.FC = () => {
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<PortfolioItem | null>(null);

  useEffect(() => {
    api.get('/portfolio').then(r => setItems(r.data.data || [])).catch(() => setItems([])).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-sm text-[#777777]">Loading portfolio…</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif text-[#242424]">Portfolio Showcase</h1>
        <p className="text-sm text-[#777777]">Genuine completed InterioX projects — strictly separated from AI concept previews.</p>
      </div>

      {items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-black/5 p-16 text-center">
          <Image className="w-12 h-12 text-[#B89B72]/40 mx-auto mb-4" />
          <p className="text-[#242424] font-semibold">Portfolio is empty</p>
          <p className="text-sm text-[#777777] mt-1">Genuine completed work appears here once an admin publishes it: open a Completed project in Projects → “Publish to portfolio”.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map(item => (
            <div key={item._id} onClick={() => setSelected(item)}
              className="bg-white rounded-2xl border border-black/5 shadow-sm overflow-hidden cursor-pointer hover:shadow-md transition group">
              <div className="relative h-48 overflow-hidden">
                {item.afterImageUrls?.[0]
                  ? <img src={mediaUrl(item.afterImageUrls[0])} alt={item.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-300" />
                  : <div className="w-full h-full bg-[#F0EDE8]" />}
                <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                <div className="absolute bottom-3 left-3 flex gap-2">
                  <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-[#B89B72] text-white">{item.roomType}</span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-white/90 text-[#242424]">{item.designStyle}</span>
                </div>
              </div>
              <div className="p-4">
                <h3 className="font-semibold text-[#242424]">{item.title}</h3>
                {item.location && (
                  <div className="flex items-center gap-1 mt-1 text-xs text-[#777777]">
                    <MapPin className="w-3 h-3" /> {item.location}
                  </div>
                )}
                {item.budget && (
                  <p className="text-xs text-[#B89B72] font-medium mt-2">
                    ₹{item.budget.toLocaleString('en-IN')} {item.duration ? `· ${item.duration}` : ''}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setSelected(null)} />
          <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            {selected.afterImageUrls?.[0] && <img src={mediaUrl(selected.afterImageUrls[0])} alt={selected.title} className="w-full h-64 object-cover rounded-t-2xl" />}
            <div className="p-6 space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-xl font-serif text-[#242424]">{selected.title}</h2>
                  <div className="flex gap-2 mt-2">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#B89B72]/20 text-[#B89B72]">{selected.roomType}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#242424]/10 text-[#242424]">{selected.designStyle}</span>
                  </div>
                </div>
                <button onClick={() => setSelected(null)} className="text-[#777777] hover:text-[#242424] text-xl">×</button>
              </div>
              {selected.description && <p className="text-sm text-[#777777]">{selected.description}</p>}
              <div className="grid grid-cols-2 gap-3 text-sm">
                {selected.location && <div><span className="text-[#777777]">Location: </span><span className="font-medium">{selected.location}</span></div>}
                {selected.budget && <div><span className="text-[#777777]">Budget: </span><span className="font-medium text-[#B89B72]">₹{selected.budget.toLocaleString('en-IN')}</span></div>}
                {selected.duration && <div><span className="text-[#777777]">Duration: </span><span className="font-medium">{selected.duration}</span></div>}
              </div>
              {(selected.beforeImageUrls?.length || 0) > 0 && (
                <div><div className="text-sm font-semibold mb-2">Before</div>
                  <div className="flex gap-2 flex-wrap">{selected.beforeImageUrls!.map(u => <img key={u} src={mediaUrl(u)} className="w-28 h-28 object-cover rounded-lg" />)}</div></div>
              )}
              {(selected.afterImageUrls?.length || 0) > 1 && (
                <div><div className="text-sm font-semibold mb-2">After</div>
                  <div className="flex gap-2 flex-wrap">{selected.afterImageUrls!.map(u => <img key={u} src={mediaUrl(u)} className="w-28 h-28 object-cover rounded-lg" />)}</div></div>
              )}
              {selected.customerFeedback && <blockquote className="p-3 bg-[#F7F4EF] rounded-xl text-sm italic">“{selected.customerFeedback}”</blockquote>}
              {selected.materialsUsed && selected.materialsUsed.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold mb-2"><Layers className="w-4 h-4" /> Materials Used</div>
                  <div className="flex flex-wrap gap-2">
                    {selected.materialsUsed.map(m => <span key={m} className="px-2.5 py-0.5 rounded-full text-xs bg-[#F7F4EF] text-[#242424]">{m}</span>)}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

