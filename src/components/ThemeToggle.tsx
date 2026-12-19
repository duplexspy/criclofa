import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';

export const ThemeToggle: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      className={`p-2 rounded-xl text-primary-foreground/80 hover:text-primary-foreground hover:bg-primary-foreground/15 transition-all flex items-center justify-center relative focus:outline-none focus:ring-2 focus:ring-primary-foreground/30 ${className}`}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      aria-label="Toggle theme"
    >
      {isDark ? (
        <Sun size={20} className="transition-transform duration-200 rotate-0 hover:rotate-45 text-yellow-300" />
      ) : (
        <Moon size={20} className="transition-transform duration-200 -rotate-12 hover:rotate-0 text-primary-foreground" />
      )}
    </button>
  );
};

export default ThemeToggle;
