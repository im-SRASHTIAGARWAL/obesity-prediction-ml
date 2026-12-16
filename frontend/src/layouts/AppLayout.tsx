import React, { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Activity,
  GitCompare,
  History,
  LayoutDashboard,
  Menu,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { apiClient } from '../services/apiClient';
import { V2HealthResponse } from '../types/api';
import { Badge } from '../components/ui';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  subtitle: string;
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/',
    label: 'Overview',
    icon: LayoutDashboard,
    subtitle: 'System summary & three-model architecture',
  },
  {
    to: '/predict',
    label: 'Prediction',
    icon: Activity,
    subtitle: '16-feature assessment & multi-model inference',
  },
  {
    to: '/explain',
    label: 'Explainability',
    icon: Sparkles,
    subtitle: 'Global & local SHAP feature attributions',
  },
  {
    to: '/simulator',
    label: 'What-If Simulator',
    icon: SlidersHorizontal,
    subtitle: 'Interactive model sensitivity exploration',
  },
  {
    to: '/comparison',
    label: 'Model Comparison',
    icon: GitCompare,
    subtitle: 'Holdout evaluation metrics & feature ablation',
  },
  {
    to: '/history',
    label: 'History',
    icon: History,
    subtitle: 'Consent-based anonymized prediction records',
  },
  {
    to: '/about',
    label: 'About & Responsible AI',
    icon: ShieldCheck,
    subtitle: 'Dataset, methodology, privacy & limitations',
  },
];

export const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [health, setHealth] = useState<V2HealthResponse | null>(null);
  const [healthError, setHealthError] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    apiClient
      .getHealth()
      .then((res) => {
        if (active) {
          setHealth(res);
          setHealthError(false);
        }
      })
      .catch(() => {
        if (active) {
          setHealthError(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const currentNav =
    NAV_ITEMS.find((item) => item.to === location.pathname) ?? NAV_ITEMS[0];

  const availableCount = health
    ? Object.values(health.models_available).filter(Boolean).length
    : 0;
  const totalCount = health
    ? Object.keys(health.models_available).length
    : 3;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        aria-label="Primary Navigation"
        className={`fixed inset-y-0 left-0 z-40 w-72 bg-slate-900 text-slate-100 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-teal-500/20 border border-teal-400/40 flex items-center justify-center text-teal-300 font-bold text-sm">
              OS
            </div>
            <div>
              <div className="font-semibold text-white tracking-tight leading-tight">
                ObesitySense AI
              </div>
              <div className="text-xs text-teal-300 font-medium">
                V2.0 Analytics Suite
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-400"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-teal-400 ${
                    isActive
                      ? 'bg-teal-600 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 m-3 rounded-xl bg-slate-800/80 border border-slate-700/80 text-xs text-slate-300 space-y-1.5">
          <div className="font-semibold text-slate-100">Educational ML Tool</div>
          <p className="leading-relaxed text-slate-400">
            Predictions &amp; SHAP attributions explore statistical patterns in UCI
            Dataset #544. Not a medical diagnosis.
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-8 py-4">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-semibold text-slate-900 truncate">
                  {currentNav.label}
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 truncate">
                  {currentNav.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {healthError ? (
                <Badge variant="rose">API Offline</Badge>
              ) : health ? (
                <Badge
                  variant={
                    health.status === 'ok'
                      ? 'emerald'
                      : health.status === 'degraded'
                      ? 'amber'
                      : 'rose'
                  }
                >
                  API {health.status.toUpperCase()} · {availableCount}/{totalCount} Models
                </Badge>
              ) : (
                <Badge variant="neutral">Checking API…</Badge>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 sm:px-8 py-4 text-xs text-slate-500">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <span>
              ObesitySense AI V2.0 · Educational ML &amp; Explainability Platform
            </span>
            <span>
              For educational &amp; exploratory use only — not a medical diagnosis or
              clinical risk score.
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
};
