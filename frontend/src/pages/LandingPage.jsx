import Navbar from '../components/Navbar.jsx';
import Hero from '../components/Hero.jsx';
import EventPreview from '../components/EventPreview.jsx';
import FeatureHighlights from '../components/FeatureHighlights.jsx';
import CtaSection from '../components/CtaSection.jsx';
import Footer from '../components/Footer.jsx';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#080B14] text-slate-100">
      <Navbar />
      <main>
        <Hero />
        <EventPreview />
        <FeatureHighlights />
        <CtaSection />
      </main>
      <Footer />
    </div>
  );
}
