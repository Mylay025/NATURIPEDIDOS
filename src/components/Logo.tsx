import React from 'react';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'on-dark' | 'on-light';
  imageSrc?: string;
}

export const Logo: React.FC<LogoProps> = ({
  className = '',
  size = 'md',
  variant = 'on-dark',
  imageSrc,
}) => {
  const sizeClasses = {
    sm: 'text-lg',
    md: 'text-xl sm:text-[26px]',
    lg: 'text-3xl sm:text-4xl',
    xl: 'text-4xl sm:text-5xl md:text-6xl',
  };

  const iconSizes = {
    sm: 'w-7 h-7',
    md: 'w-11 h-11 sm:w-14 sm:h-14',
    lg: 'w-12 h-12',
    xl: 'w-14 h-14 sm:w-16 sm:h-16',
  };

  const textColor = variant === 'on-dark' ? 'text-white' : 'text-[#003D27]';

  return (
    <div className={`inline-flex items-center gap-3 select-none whitespace-nowrap shrink-0 ${className}`}>
      {imageSrc ? (
        <div
          className={`relative flex items-center justify-center rounded-full overflow-hidden bg-[#133A1C] shadow-sm border border-[#20B65B]/50 shrink-0 ${iconSizes[size]}`}
        >
          <img
            src={imageSrc}
            alt="Naturi Frutaria"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover scale-[1.06]"
          />
        </div>
      ) : (
        <div
          className={`relative flex items-center justify-center rounded-xl bg-white shadow-sm border border-[#20B65B]/30 p-1.5 shrink-0 ${iconSizes[size]}`}
        >
          <svg
            viewBox="0 0 40 40"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-full"
            aria-hidden="true"
          >
            {/* Folha principal verde escuro e verde vivo */}
            <path
              d="M20 5C11.5 9 7 16.5 7 24C7 30.5 12.2 35 20 35C27.8 35 33 30.5 33 24C33 16.5 28.5 9 20 5Z"
              fill="#079447"
            />
            <path
              d="M20 5C11.5 9 7 16.5 7 24C7 30.5 12.2 35 20 35V5Z"
              fill="#003D27"
            />
            {/* Nervura central branca */}
            <path
              d="M20 12V34M20 21L14 17M20 26L26 22"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Detalhe laranja sutil no topo */}
            <circle cx="29" cy="10" r="4" fill="#F28C28" />
          </svg>
        </div>
      )}

      <span className={`font-heading font-black tracking-tight uppercase leading-none ${textColor} ${sizeClasses[size]}`}>
        NATU<span className="text-[#20B65B]">RI</span>
      </span>
    </div>
  );
};
