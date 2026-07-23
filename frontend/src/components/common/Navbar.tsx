// Placeholder navigation bar for top-level app navigation.
function Navbar() {
  return (
    <header className="border-b border-slate-200 bg-white px-6 py-4 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Cypher Mind</h1>
          <p className="text-sm text-slate-500">Secure vault workspace</p>
        </div>
        <nav className="flex gap-4 text-sm text-slate-600">
          <a href="/" className="hover:text-slate-900">Home</a>
          <a href="/dashboard" className="hover:text-slate-900">Dashboard</a>
          <a href="/settings" className="hover:text-slate-900">Settings</a>
        </nav>
      </div>
    </header>
  );
}

export default Navbar;
