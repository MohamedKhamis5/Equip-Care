import React from 'react';
import { BrandLogo, MetallicGear3D } from '../ui/BrandLogo';

/**
 * Pixel-faithful Auth Layout matching `p1_sign in` & `p2_create account` (and `figma-to-html`).
 */
export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#E6F1F1] flex flex-col justify-between">
      {/* Blurred bright industrial technician photo background */}
      <div
        className="pointer-events-none absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: `url('/images/auth-bg.jpg')` }}
      />
      {/* Light cool mint/white haze overlay matching Figma main.css */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#E6F1F1]/75 via-[#EDF0EB]/55 to-[#E6F1F1]/60 backdrop-blur-[1.5px]" />

      {/* 3D Metallic Gear on left side matching p1/p2 */}
      <div className="pointer-events-none absolute left-4 top-[22%] hidden lg:block">
        <MetallicGear3D className="h-[250px] w-[250px] opacity-95" />
      </div>

      {/* Top-left EquipCare Logo */}
      <header className="relative z-10 px-8 pt-6 md:px-14 md:pt-7">
        <BrandLogo size="lg" />
      </header>

      {/* Center White Card */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-6">
        <div className="auth-card-shadow w-full max-w-[469px] rounded-[22px] bg-white/[0.97] px-5 py-7 sm:px-10 sm:py-9">
          {children}
        </div>
      </main>

      {/* Bottom Legal Footer */}
      <footer className="relative z-10 pb-5 text-center text-[11px] text-[#596764]">
        By continuing, you agree to our{' '}
        <button type="button" className="text-[#176D68] hover:underline cursor-pointer">
          Terms of Service
        </button>{' '}
        and{' '}
        <button type="button" className="text-[#176D68] hover:underline cursor-pointer">
          Privacy Policy
        </button>
        .
      </footer>
    </div>
  );
}
