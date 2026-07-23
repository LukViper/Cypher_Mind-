// Placeholder sidebar for section navigation and app context.
function Sidebar() {
  return (
    <aside className="hidden w-64 border-r border-slate-200 bg-white p-6 md:block">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-400">Menu</h2>
      <ul className="space-y-2 text-sm text-slate-600">
        <li><a href="/dashboard" className="block rounded px-3 py-2 hover:bg-slate-100">Dashboard</a></li>
        <li><a href="/unlock" className="block rounded px-3 py-2 hover:bg-slate-100">Unlock Vault</a></li>
        <li><a href="/settings" className="block rounded px-3 py-2 hover:bg-slate-100">Settings</a></li>
      </ul>
    </aside>
  );
}

export default Sidebar;
