import { Outlet } from 'react-router-dom';
import UserNavbar from './UserNavbar';
import Footer from './Footer';
import ServerStatusBanner from '../common/ServerStatusBanner';

export default function CustomerLayout() {
  return (
    <div className="flex min-h-screen flex-col pb-16 md:pb-0">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <UserNavbar />
      <ServerStatusBanner />
      <main id="main" className="container-page flex-1 py-8">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
