import React from 'react';
import { Translations } from '../i18n/types';

interface FooterDisclaimerProps {
  t: Translations;
  darkChrome: boolean;
}

export const FooterDisclaimer: React.FC<FooterDisclaimerProps> = ({ t, darkChrome }) => {
  return (
    <footer
      className={`shrink-0 border-t px-4 py-1.5 text-center text-[11px] tracking-tight ${
        darkChrome
          ? 'border-[#252d29] bg-[#131715] text-[#8d9691]'
          : 'border-[#e3ded2] bg-[#f4f1ea] text-[#6b655c]'
      }`}
    >
      {t.footer.disclaimer}
    </footer>
  );
};
