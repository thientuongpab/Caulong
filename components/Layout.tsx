
import React from 'react';

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="bg-indigo-700 text-white py-4 md:py-6 px-4 md:px-6 shadow-md no-print">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-2 md:space-x-3">
            <div className="bg-white text-indigo-700 font-black px-2 py-0.5 md:px-3 md:py-1 rounded-lg text-lg md:text-2xl tracking-tighter shadow-sm shrink-0">PAB</div>
            <h1 className="text-sm md:text-xl font-bold tracking-tight uppercase truncate">TOCHUCGIAIDAU</h1>
          </div>
        </div>
      </header>
      <main className="flex-grow max-w-6xl w-full mx-auto px-2 py-6 md:p-8">
        {children}
      </main>
      <footer className="bg-white border-t border-slate-200 p-4 md:p-6 no-print">
        <div className="max-w-6xl mx-auto text-center text-slate-400 text-[10px] md:text-xs font-medium uppercase tracking-widest">
          &copy; {new Date().getFullYear()} TOCHUCGIAIDAU
        </div>
      </footer>
    </div>
  );
};