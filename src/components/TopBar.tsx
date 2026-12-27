import { ChevronDown, Info, MapPin, RefreshCw } from 'lucide-react';
import type { CityInfo } from '../types';
import type { LocationState } from '../lib/news';
import { BrandMark } from './BrandMark';

interface TopBarProps {
  edition: CityInfo;
  location: LocationState;
  onOpenLocation: () => void;
  onOpenAbout: () => void;
  onHome: () => void;
  onRefresh: () => void;
}

export function TopBar({ edition, location, onOpenLocation, onOpenAbout, onHome, onRefresh }: TopBarProps) {
  const locateHint =
    location.source === 'gps' && location.matched
      ? 'Edition matched from your location.'
      : location.source === 'gps' && location.nearestFallback
        ? `Nearest supported edition from your location${location.distanceKm ? `, about ${location.distanceKm} km away` : ''}.`
        : location.source === 'manual'
          ? 'Edition chosen manually.'
          : 'Default launch edition.';
  return (
    <header className="topbar">
      <button type="button" className="brand" onClick={onHome} aria-label="News Compiler — go to For You">
        <BrandMark size={27} />
        <span className="brand-text">
          <span className="brand-name">
            NEWS<span>COMPILER</span>
          </span>
          <span className="brand-sub">{edition.name} edition</span>
        </span>
      </button>
      <div className="topbar-actions">
        <button
          type="button"
          className="loc-chip"
          onClick={onOpenLocation}
          aria-label={`Edition: ${edition.name}, ${edition.stateName}. ${locateHint} Change edition or use your location.`}
        >
          <MapPin size={13} strokeWidth={2.5} aria-hidden="true" />
          <span className="loc-name">{edition.name}</span>
          <ChevronDown size={13} strokeWidth={2.5} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-btn topbar-refresh"
          onClick={onRefresh}
          aria-label="Refresh: start fresh from the first story in For You"
          title="Start fresh from the top"
        >
          <RefreshCw size={16} strokeWidth={2.3} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-btn topbar-info"
          onClick={onOpenAbout}
          aria-label="About, trust notes and sources"
        >
          <Info size={18} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
