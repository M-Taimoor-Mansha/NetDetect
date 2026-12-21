import { useState, useEffect, lazy, Suspense } from 'react';
import { Toaster } from 'sonner';
import { I18nProvider } from './i18n/I18nContext.tsx';
import { ErrorBoundary } from './components/ui/ErrorBoundary.tsx';
import { Navbar } from './components/layout/Navbar.tsx';
import { HeroSection } from './features/diagnostics/HeroSection.tsx';
import { DiagnosticsDashboard } from './features/diagnostics/components/DiagnosticsDashboard.tsx';
import { ProductExplorationSection } from './features/diagnostics/ProductExplorationSection.tsx';
const TroubleshootingSection = lazy(() =>
  import('./features/diagnostics/TroubleshootingSection.tsx').then((m) => ({
    default: m.TroubleshootingSection,
  })),
);
import { NetworkMonitorPreview } from './features/network-monitor/NetworkMonitorPreview.tsx';
import { PrivacyAndTrustSection } from './features/diagnostics/PrivacyAndTrustSection.tsx';
import { TechnicalFaqSection } from './features/diagnostics/TechnicalFaqSection.tsx';
import { Footer } from './components/layout/Footer.tsx';
import type { FullDiagnosticReport } from './features/diagnostics/types/dashboard.ts';

const EquipmentSection = lazy(() =>
  import('./features/equipment/components/EquipmentSection.tsx').then((m) => ({
    default: m.EquipmentSection,
  })),
);

const DiagnosticsDashboardModal = lazy(() =>
  import('./features/diagnostics/components/DiagnosticsDashboardModal.tsx').then((m) => ({
    default: m.DiagnosticsDashboardModal,
  })),
);

export function NetDetectApp() {
  const [isTestModalOpen, setIsTestModalOpen] = useState(false);
  const [activeReport, setActiveReport] = useState<FullDiagnosticReport | null>(null);

  // Allow synthetic fixture injection in automated tests & local development
  useEffect(() => {
    const handleTestReport = (e: Event) => {
      const customEvent = e as CustomEvent<FullDiagnosticReport>;
      if (customEvent.detail) {
        setActiveReport(customEvent.detail);
      }
    };
    window.addEventListener('nd:set-diagnostic-report', handleTestReport);
    return () => window.removeEventListener('nd:set-diagnostic-report', handleTestReport);
  }, []);

  return (
    <div className="min-h-screen bg-nd-bg text-nd-text flex flex-col font-sans selection:bg-nd-teal/20">
      {/* Ask Sonner: Single Toaster mounted at root */}
      <Toaster
        position="top-right"
        richColors
        toastOptions={{
          style: {
            background: 'var(--nd-surface, #FCFAF5)',
            color: 'var(--nd-text-primary, #202B32)',
            border: '1px solid var(--nd-border-primary, #DDD3C1)',
            fontFamily: "var(--nd-font-sans, 'Inter', sans-serif)",
            fontSize: '13px',
          },
        }}
      />

      {/* Navigation */}
      <Navbar onOpenTestModal={() => setIsTestModalOpen(true)} />

      {/* Main Page Content */}
      <main className="flex-1" id="main-content">
        {/* Hero Section with Live Telemetry & Trust Pillars */}
        <HeroSection onStartDiagnostics={() => setIsTestModalOpen(true)} />

        {/* Primary Diagnostics Dashboard Section */}
        <section id="diagnostics" className="border-b border-nd-border bg-nd-bg-secondary/20">
          <DiagnosticsDashboard
            onReportComplete={setActiveReport}
            onRunStart={() => setActiveReport(null)}
          />
        </section>

        {/* Five Major Product Areas */}
        <ProductExplorationSection />

        {/* Equipment Inspector & Verified Catalog — Phase 3 Stage 3.3 (Lazy loaded) */}
        <ErrorBoundary>
          <Suspense fallback={<div className="py-12 bg-nd-bg min-h-[300px]" />}>
            <EquipmentSection report={activeReport} />
          </Suspense>
        </ErrorBoundary>

        {/* Evidence-Based Network Troubleshooting — Phase 3 Stage 3.2 (Lazy loaded) */}
        <ErrorBoundary>
          <Suspense fallback={<div className="py-12 bg-nd-bg min-h-[250px]" />}>
            <TroubleshootingSection
              report={activeReport}
              onOpenDiagnosticsModal={() => setIsTestModalOpen(true)}
            />
          </Suspense>
        </ErrorBoundary>

        {/* Network Monitor Preview (Stageshow Inspired) */}
        <NetworkMonitorPreview />

        {/* Privacy & Trust Philosophy */}
        <PrivacyAndTrustSection />

        {/* Technical FAQ (AEO & GEO optimized) */}
        <TechnicalFaqSection />
      </main>

      {/* Global Footer */}
      <Footer />

      {/* Live Diagnostics Dashboard Modal (dynamically loaded when requested) */}
      {isTestModalOpen && (
        <ErrorBoundary onReset={() => setIsTestModalOpen(false)}>
          <Suspense fallback={null}>
            <DiagnosticsDashboardModal
              isOpen={isTestModalOpen}
              onClose={() => setIsTestModalOpen(false)}
              onReportComplete={setActiveReport}
              onRunStart={() => setActiveReport(null)}
            />
          </Suspense>
        </ErrorBoundary>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <I18nProvider>
        <NetDetectApp />
      </I18nProvider>
    </ErrorBoundary>
  );
}
