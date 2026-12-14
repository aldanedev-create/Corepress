import React from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Navbar } from './Navbar';

/**
 * App shell: fixed sidebar on desktop, slide-over on mobile, sticky navbar.
 */
export const Layout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <Sidebar
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen((open) => !open)}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="lg:pl-72">
        <Navbar onMenuClick={() => setSidebarOpen(true)} />
        <main className="mx-auto max-w-7xl px-4 py-6 md:px-6">
          <Outlet />
        </main>
        <footer className="mx-auto max-w-7xl px-4 py-6 text-xs text-gray-500 md:px-6 dark:text-gray-400">
          CorePress admin · v{__APP_VERSION__}
        </footer>
      </div>
    </div>
  );
};

export default Layout;
