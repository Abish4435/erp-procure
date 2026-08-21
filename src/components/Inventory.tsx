import { useEffect, useState } from "react";
import { Package, Truck, CheckCircle2, Clock } from "lucide-react";

export function Inventory() {
  const [inventory, setInventory] = useState<any[]>([]);

  useEffect(() => {
    const fetchInv = async () => {
      try {
        const res = await fetch('/api/dashboard');
        const data = await res.json();
        setInventory(data.inventory);
      } catch (e) {}
    };
    fetchInv();
    const interval = setInterval(fetchInv, 2000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="p-6 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-800">Warehouse Inventory</h2>
          <p className="text-sm text-slate-500">Real-time stock levels across all facilities</p>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200">
            <tr>
              <th className="px-6 py-4">Product ID</th>
              <th className="px-6 py-4">Product Name</th>
              <th className="px-6 py-4">Category</th>
              <th className="px-6 py-4 text-right">In Stock (Units)</th>
              <th className="px-6 py-4 text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {inventory.map((item) => (
              <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-6 py-4 font-mono text-slate-500">{item.id}</td>
                <td className="px-6 py-4 font-semibold text-slate-800">{item.name}</td>
                <td className="px-6 py-4 text-slate-600">{item.category}</td>
                <td className="px-6 py-4 text-right font-bold text-slate-700">{item.stock.toLocaleString()}</td>
                <td className="px-6 py-4 text-center">
                  {item.stock > 1000 ? (
                     <span className="bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full text-xs font-bold">Healthy</span>
                  ) : item.stock > 500 ? (
                     <span className="bg-amber-100 text-amber-700 px-3 py-1 rounded-full text-xs font-bold">Adequate</span>
                  ) : (
                     <span className="bg-red-100 text-red-700 px-3 py-1 rounded-full text-xs font-bold">Low Stock</span>
                  )}
                </td>
              </tr>
            ))}
            {inventory.length === 0 && (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-slate-500">No inventory found</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
