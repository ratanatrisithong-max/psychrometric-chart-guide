import React from 'react';
import { Translations } from '../i18n/types';

interface FooterDisclaimerProps {
  t: Translations;
  darkChrome: boolean;
}

export const FooterDisclaimer: React.FC<FooterDisclaimerProps> = ({ t, darkChrome }) => {
  return (
    <footer
      className={`shrink-0 border-t px-3 py-1.5 text-center text-[11px] ${
        darkChrome
          ? 'border-slate-800 bg-slate-950 text-slate-400'
          : 'border-slate-200 bg-slate-50 text-slate-500'
      }`}
    >
      {t.footer.disclaimer}
    </footer>
  );
};
