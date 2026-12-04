// Ikon: HugeIcons (gratis, gaya stroke) lewat @hugeicons/react.
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Note01Icon, Search01Icon, SparklesIcon, Settings01Icon, Folder01Icon, Delete02Icon, PencilEdit02Icon, Add01Icon,
  ArrowLeft01Icon, ChartColumnIcon, Logout01Icon, Download01Icon, SentIcon, WifiOffIcon, Tick02Icon, SecurityCheckIcon,
} from '@hugeicons/core-free-icons';

type P = { size?: number; strong?: boolean };
const mk = (icon: any, size = 22) => ({ size: s = size, strong }: P) => <HugeiconsIcon icon={icon} size={s} strokeWidth={strong ? 2 : 1.6} aria-hidden="true" />;
export const Compose = mk(PencilEdit02Icon);
export const Folder = mk(Folder01Icon);
export const Notes = mk(Note01Icon);
export const Sparkle = mk(SparklesIcon);
export const Trash = mk(Delete02Icon);
export const Search = mk(Search01Icon, 17);
export const Back = mk(ArrowLeft01Icon, 24);
export const Chart = mk(ChartColumnIcon);
export const Out = mk(Logout01Icon);
export const Download = mk(Download01Icon);
export const Send = mk(SentIcon, 20);
export const Wifi = mk(WifiOffIcon, 16);
export const Check = mk(Tick02Icon, 16);
export const Gear = mk(Settings01Icon);
export const Plus = mk(Add01Icon, 28);
export const Shield = mk(SecurityCheckIcon);

export function AppIcon({ size = 72 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#FFD60A" />
      <path d="M18 20h12M18 28h28M18 36h28M18 44h18" stroke="#1C1C1E" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}
