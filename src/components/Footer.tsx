import React from 'react';
import { Logo } from './Logo.tsx';

export const Footer: React.FC = () => {
  return (
    <footer className="w-full overflow-x-clip bg-[#003D27] border-t-2 border-[#F28C28] py-10 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          {/* Brand */}
          <div className="flex flex-col items-center md:items-start gap-2">
            <Logo size="sm" variant="on-dark" />
            <p className="text-xs text-[#D7EDE0] font-semibold tracking-widest uppercase">
              Frescor · Qualidade · Variedade
            </p>
          </div>

          {/* Quick anchor links (no shipping) */}
          <div className="flex items-center gap-6 text-xs uppercase font-bold tracking-wider text-[#D7EDE0]">
            <a href="#produtos" className="hover:text-[#F28C28] transition-colors whitespace-nowrap">
              Produtos
            </a>
            <a href="#orcamento" className="hover:text-[#F28C28] transition-colors whitespace-nowrap">
              Meu Orçamento
            </a>
          </div>

          {/* Copyright */}
          <div className="text-center md:text-right text-xs text-[#B9D9C6]">
            <span>&copy; {new Date().getFullYear()} NATURI. Todos os direitos reservados.</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
