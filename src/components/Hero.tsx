import React, { useState, useEffect } from 'react';
import {
  Layers,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

export const MAX_BANNER_IMAGES = 5;
export const BANNER_INTERVAL_MS = 3000;

export interface BannerSlide {
  id: string;
  src: string;
  alt: string;
}

// Adicione aqui até 5 imagens reais para o banner automático (troca a cada 3 segundos)
const BANNER_SLIDES: BannerSlide[] = [
  {
    id: 'cestas-da-economia',
    src: '/assets/aistudio/SaveInta.com_920541463_18103748825651637_2999431740272624919_n_083080d3.jpg',
    alt: 'Cestas da Economia de Frutas e Verduras e Legumes — Naturi Frutaria',
  },
  {
    id: 'carnes-de-qualidade',
    src: '/assets/aistudio/Carnes_de_Qualidade_Garantida_7210da03.png',
    alt: 'Tem Carnes de Qualidade Garantida — Natury Frutaria',
  },
].slice(0, MAX_BANNER_IMAGES);

interface HeroProps {
  onOpenWhatsAppConfig?: () => void;
}

export const Hero: React.FC<HeroProps> = () => {
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    if (BANNER_SLIDES.length <= 1) return;

    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % BANNER_SLIDES.length);
    }, BANNER_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [activeSlide]);

  const handlePrevSlide = () => {
    if (BANNER_SLIDES.length <= 1) return;
    setActiveSlide((prev) => (prev - 1 + BANNER_SLIDES.length) % BANNER_SLIDES.length);
  };

  const handleNextSlide = () => {
    if (BANNER_SLIDES.length <= 1) return;
    setActiveSlide((prev) => (prev + 1) % BANNER_SLIDES.length);
  };

  return (
    <section className="relative overflow-hidden bg-naturi-pattern border-b border-[#079447]/30 py-8 sm:py-12 lg:py-16">
      <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center flex flex-col items-center">
        {/* Automatic 3s Image Banner Container (max 5 images) */}
        <div
          className="group relative w-full h-[360px] sm:h-[440px] md:h-[500px] rounded-2xl overflow-hidden border border-white/20 shadow-2xl bg-gradient-to-br from-[#002B1B] via-[#003D27] to-[#065738] mb-7 sm:mb-9 flex items-center justify-center"
          role="region"
          aria-roledescription="carousel"
          aria-label="Banner da Natury Frutaria"
        >
          {BANNER_SLIDES.length > 0 ? (
            <>
              {BANNER_SLIDES.map((slide, index) => {
                const isActive = index === activeSlide;
                return (
                  <div
                    key={slide.id}
                    className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                      isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                    }`}
                  >
                    <img
                      src={slide.src}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-35 scale-110 pointer-events-none"
                    />
                    <img
                      src={slide.src}
                      alt={slide.alt}
                      referrerPolicy="no-referrer"
                      loading={index === 0 ? 'eager' : 'lazy'}
                      className="relative w-full h-full object-contain p-1 sm:p-2"
                    />
                  </div>
                );
              })}

              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/45 to-transparent z-20 pointer-events-none"
              />

              {BANNER_SLIDES.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={handlePrevSlide}
                    aria-label="Banner anterior"
                    className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 z-30 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#003D27]/70 hover:bg-[#003D27] text-white border border-white/25 flex items-center justify-center opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                  >
                    <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>

                  <button
                    type="button"
                    onClick={handleNextSlide}
                    aria-label="Próximo banner"
                    className="absolute right-2.5 sm:right-3 top-1/2 -translate-y-1/2 z-30 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#003D27]/70 hover:bg-[#003D27] text-white border border-white/25 flex items-center justify-center opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                  >
                    <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>

                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2">
                    {BANNER_SLIDES.map((slide, index) => {
                      const isActive = index === activeSlide;
                      return (
                        <button
                          key={slide.id}
                          type="button"
                          onClick={() => setActiveSlide(index)}
                          aria-label={`Ir para banner ${index + 1}`}
                          aria-current={isActive ? 'true' : undefined}
                          className={`h-2 rounded-full transition-all duration-300 ${
                            isActive
                              ? 'w-6 bg-[#F28C28] shadow-xs'
                              : 'w-2 bg-white/60 hover:bg-white'
                          }`}
                        />
                      );
                    })}
                  </div>
                </>
              )}
            </>
          ) : (
            <div className="p-6 flex items-center justify-center">
              <img
                src="/assets/aistudio/logo__2__f0d82ee9.jpg"
                alt="NATURI Frutaria"
                referrerPolicy="no-referrer"
                className="max-h-44 sm:max-h-56 w-auto rounded-2xl shadow-lg border border-white/15 object-contain"
              />
            </div>
          )}
        </div>

        {/* Quick Access Navigation Button */}
        <div className="w-full max-w-xs mb-8 sm:mb-10">
          <a
            href="#produtos"
            className="group flex items-center justify-center gap-2.5 px-5 py-3.5 bg-white hover:bg-[#F5F7F5] text-[#003D27] rounded-xl shadow-md transition-all duration-150 whitespace-nowrap"
          >
            <Layers className="w-4 h-4 text-[#079447] group-hover:scale-110 transition-transform" />
            <span className="text-xs sm:text-sm font-bold uppercase tracking-wider">Ver Produtos</span>
          </a>
        </div>

        {/* Scroll Indicator */}
        <a
          href="#produtos"
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#D7EDE0] hover:text-white transition-colors uppercase tracking-widest"
        >
          <span>Consultar Catálogo</span>
          <ChevronDown className="w-4 h-4 text-[#F28C28] animate-bounce" />
        </a>
      </div>
    </section>
  );
};
