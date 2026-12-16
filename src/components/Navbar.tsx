import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import type { SiteContent } from '../data/siteContent';

interface NavbarProps {
  cartCount: number;
  onOpenCart: () => void;
  siteContent: SiteContent;
}

export function Navbar({ cartCount, onOpenCart, siteContent }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { href: '#collection', label: siteContent.navCollection },
    { href: '#craft', label: siteContent.navCraft },
    { href: '#materials', label: siteContent.navMaterials },
    { href: '#custom-order', label: siteContent.navCustomOrder },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#F9F8F6]/95 backdrop-blur-sm border-b border-[#E4DFD6]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <a
          href="#top"
          className="font-display text-2xl font-semibold tracking-tight text-[#191816] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#283D32]"
        >
          {siteContent.brandName}
        </a>

        {/* Zone 2: 4 concise single-line navigation links */}
        <nav
          aria-label="Головна навігація"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#524C45]"
        >
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="hover:text-[#191816] transition-colors duration-150 whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#191816] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#283D32]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: 1 primary action (with mobile nav drawer button on small screens) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#283D32] hover:bg-[#1F3027] rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#283D32] cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{siteContent.cartButtonLabel}</span>
            <span className="tabular-nums opacity-90">({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Закрити меню' : 'Відкрити меню'}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 text-[#191816] border border-[#E4DFD6] rounded-md hover:bg-[#EFECE6] transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Мобільна навігація"
          className="md:hidden border-t border-[#E4DFD6] bg-[#F9F8F6] px-4 py-3 flex flex-col gap-1"
        >
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setMobileMenuOpen(false)}
              className="py-2.5 px-2 text-sm font-medium text-[#191816] hover:bg-[#EFECE6] rounded-md transition-colors"
            >
              {link.label}
            </a>
          ))}
        </nav>
      )}
    </header>
  );
}
