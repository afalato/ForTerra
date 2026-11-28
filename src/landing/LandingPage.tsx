// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useEffect } from 'react';
import { LandingHeader } from './LandingHeader';
import { LandingHero } from './LandingHero';
import { LandingProblems } from './LandingProblems';
import { LandingFeaturesZigZag } from './LandingFeaturesZigZag';
import { LandingColture } from './LandingColture';
import { LandingOfflineSection } from './LandingOfflineSection';
import { LandingInstallGuide } from './LandingInstallGuide';
import { LandingFaqAndCta } from './LandingFaqAndCta';
import { LandingFooter } from './LandingFooter';
import { tracciaEventoAnonimo } from '../utils/telemetry';

interface LandingPageProps {
  onApriApp: (targetPath?: string) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onApriApp }) => {
  useEffect(() => {
    tracciaEventoAnonimo('landing_view', 'landing_view');
  }, []);

  const vaiAdApp = (e: React.MouseEvent, target: string) => {
    e.preventDefault();
    tracciaEventoAnonimo(target.includes('mode=demo') ? 'cta_demo' : 'cta_app');
    onApriApp(target);
  };

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#1C1917] flex flex-col antialiased selection:bg-[#E7EFEA] selection:text-[#244235]">
      <LandingHeader onNavigateApp={vaiAdApp} />

      <main className="flex-1">
        <LandingHero onNavigateApp={vaiAdApp} />
        <LandingProblems />
        <LandingFeaturesZigZag />
        <LandingColture onNavigateApp={vaiAdApp} />
        <LandingOfflineSection />
        <LandingInstallGuide />
        <LandingFaqAndCta onNavigateApp={vaiAdApp} />
      </main>

      <LandingFooter onNavigateApp={vaiAdApp} />
    </div>
  );
};

export default LandingPage;
