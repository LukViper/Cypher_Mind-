import { ReactNode } from 'react';
import Navbar from '../common/Navbar';
import Sidebar from '../common/Sidebar';

interface LayoutProps {
  children: ReactNode;
}

// Shared application layout container for page composition.
function Layout({ children }: LayoutProps) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}

export default Layout;
