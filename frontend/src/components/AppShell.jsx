import Navbar from './Navbar.jsx';
import Footer from './Footer.jsx';

export default function AppShell({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#080B14] text-slate-100">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
