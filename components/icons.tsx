// Hand-drawn for costosucks: the same torn-receipt edge as the app icon.
const Icon = ({ children }: { children: React.ReactNode }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">{children}</svg>
);
const soft = { fill: "currentColor", fillOpacity: 0.22 };

export const OverviewIcon = () => <Icon><path d="M12 3a9 9 0 1 0 9 9h-9z" /><path d="M15.5 2.8a9 9 0 0 1 5.7 5.7h-5.7z" {...soft} /></Icon>;
export const PeopleIcon = () => <Icon><circle cx="9" cy="8" r="3.5" {...soft} /><path d="M3 20c0-3.6 2.7-6 6-6s6 2.4 6 6" /><path d="M15.5 4.8a3.2 3.2 0 0 1 0 6.2M17.5 14.4c2.1.7 3.5 2.800 3.5 5.600" /></Icon>;
export const TransactionsIcon = () => <Icon><path d="M5 3h14v18l-2.33-1.6L14.33 21 12 19.400 9.67 21l-2.340-1.600L5 21z" {...soft} /><path d="M8.500 8h7M8.500 11.500h7M8.500 15h4" /></Icon>;
export const GroupsIcon = () => <Icon><path d="M3.500 11 12 4l8.500 7" /><path d="M5.500 10v10h13V10" /><circle cx="9.500" cy="15" r="1.700" {...soft} /><circle cx="14.500" cy="15" r="1.700" {...soft} /></Icon>;
export const SettingsIcon = () => <Icon><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.600" {...soft} /><circle cx="8" cy="17" r="2.600" {...soft} /></Icon>;
export const SignOutIcon = () => <Icon><path d="M14 4H5v16h9" /><path d="M10 12h11M17 8l4 4-4 4" /></Icon>;
export const SunIcon = () => <Icon><circle cx="12" cy="12" r="4.200" {...soft} /><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M18.700 5.300l-1.400 1.400M6.700 17.300l-1.400 1.400" /></Icon>;
export const MoonIcon = () => <Icon><path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z" {...soft} /></Icon>;
export const HomeIcon = () => <Icon><path d="M4 10.5 12 4l8 6.5V20H4z" {...soft} /><path d="M9.500 20v-5h5v5" /></Icon>;
export const CalendarIcon = () => <Icon><rect x="4" y="5.500" width="16" height="15" rx="3" /><path d="M4 10.500h16M8.500 3v4M15.500 3v4" /><rect x="13" y="13.500" width="4" height="4" rx="1" {...soft} /></Icon>;
export const StatsIcon = () => <Icon><path d="M5 20v-6h3.500v6M10.300 20V4h3.500v16M15.500 20v-10H19v10" {...soft} /><path d="M3 20h18" /></Icon>;
export const ProfileIcon = () => <Icon><circle cx="12" cy="8.500" r="4" {...soft} /><path d="M4.500 20.500c0-4 3.400-6 7.500-6s7.500 2 7.500 6" /></Icon>;
export const MoneyIcon = () => <Icon><circle cx="12" cy="12" r="8.500" {...soft} /><path d="M14.500 9.500c-.5-1-1.500-1.500-2.500-1.500-1.400 0-2.500.8-2.500 2s1.100 1.700 2.500 2 2.500.8 2.500 2-1.100 2-2.500 2c-1 0-2-.5-2.500-1.500M12 6.500V8M12 16v1.500" /></Icon>;
