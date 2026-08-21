import { ReactNode } from "react";
import { Package, ShoppingCart, LayoutDashboard, MessageSquare, Menu, FileText, Bell } from "lucide-react";

export function Sidebar({ currentTab, setCurrentTab }: { currentTab: string, setCurrentTab: (t: string) => void }) {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'chat', label: 'Procurement AI', icon: MessageSquare },
    { id: 'orders', label: 'Purchase Orders', icon: ShoppingCart },
    { id: 'inventory', label: 'Inventory', icon: Package },
  ];

  return (
    <div className="w-64 bg-slate-900 text-slate-300 flex flex-col h-screen shrink-0">
      <div className="p-6 flex items-center gap-3 text-white">
        <Package className="text-blue-500 w-8 h-8" />
        <span className="text-xl font-bold tracking-tight">ProcureAI</span>
      </div>
      <nav className="flex-1 px-4 space-y-2 mt-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setCurrentTab(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${
                isActive ? 'bg-blue-600 text-white shadow-md' : 'hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="font-medium">{item.label}</span>
            </button>
          );
        })}
      </nav>
      <div className="p-6 text-sm text-slate-500">
        &copy; 2026 ProcureAI ERP
      </div>
    </div>
  );
}

export function Topbar() {
  return (
    <header className="bg-white border-b border-slate-200 h-16 flex items-center justify-between px-6 shrink-0 z-10">
      <div className="flex items-center gap-4">
        <button className="lg:hidden text-slate-500 hover:text-slate-700">
          <Menu className="w-6 h-6" />
        </button>
        <h2 className="text-xl font-semibold text-slate-800">ERP Procurement System</h2>
      </div>
      <div className="flex items-center gap-4">
        <button className="relative p-2 text-slate-400 hover:bg-slate-100 rounded-full">
          <Bell className="w-5 h-5" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full"></span>
        </button>
        <div className="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold border border-blue-200">
          OW
        </div>
      </div>
    </header>
  );
}

export function Layout({ children, currentTab, setCurrentTab }: { children: ReactNode, currentTab: string, setCurrentTab: (t: string) => void }) {
  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans">
      <Sidebar currentTab={currentTab} setCurrentTab={setCurrentTab} />
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        <Topbar />
        <main className="flex-1 overflow-y-auto p-6 relative">
          {children}
        </main>
      </div>
    </div>
  );
}
