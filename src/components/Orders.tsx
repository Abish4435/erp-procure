import { useEffect, useState } from "react";
import { Search, Filter, ShoppingCart, Clock, Truck, CheckCircle2 } from "lucide-react";
import clsx from "clsx";

export function Orders() {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 h-full flex flex-col">
      <div className="p-6 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-800">Purchase Orders</h2>
          <p className="text-sm text-slate-500">Track and manage all procurements</p>
        </div>
        <div className="flex items-center gap-3">
           <div className="relative">
             <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
             <input type="text" placeholder="Search POs..." className="pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-64" />
           </div>
           <button className="flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50">
             <Filter className="w-4 h-4" /> Filter
           </button>
        </div>
      </div>
      <div className="flex-1 p-8 flex flex-col items-center justify-center text-center">
         <div className="w-16 h-16 bg-blue-50 text-blue-500 rounded-2xl flex items-center justify-center mb-4">
           <ShoppingCart className="w-8 h-8" />
         </div>
         <h3 className="text-lg font-bold text-slate-800 mb-2">No Active Purchase Orders</h3>
         <p className="text-slate-500 max-w-sm mb-6">You haven't approved any purchase orders yet. Use the AI Procurement Chat to source products and generate your first PO.</p>
         <button disabled className="px-6 py-2.5 bg-slate-100 text-slate-400 font-medium rounded-lg cursor-not-allowed">
           View Archives
         </button>
      </div>
    </div>
  );
}
