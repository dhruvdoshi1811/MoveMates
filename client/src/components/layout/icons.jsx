// Small inline SVG icons (stroke = currentColor). Add more here as needed.
const base = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
};

export const SearchIcon = (p) => (
  <svg {...base} {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);

export const PlusIcon = (p) => (
  <svg {...base} {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v8M8 12h8" />
  </svg>
);

export const BriefcaseIcon = (p) => (
  <svg {...base} {...p}>
    <rect x="3" y="7" width="18" height="13" rx="2" />
    <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18" />
  </svg>
);

export const InboxIcon = (p) => (
  <svg {...base} {...p}>
    <path d="M22 12h-6l-2 3h-4l-2-3H2" />
    <path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z" />
  </svg>
);

export const BellIcon = (p) => (
  <svg {...base} {...p}>
    <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
  </svg>
);

export const TruckLogo = (p) => (
  <svg width="28" height="28" viewBox="0 0 64 64" aria-hidden="true" focusable="false" {...p}>
    <rect width="64" height="64" rx="14" fill="var(--color-primary)" />
    <path
      d="M14 40V24h22v16M36 30h8l6 6v4H36"
      fill="none"
      stroke="#fff"
      strokeWidth="4"
      strokeLinejoin="round"
    />
    <circle cx="22" cy="44" r="4" fill="var(--color-accent)" />
    <circle cx="44" cy="44" r="4" fill="var(--color-accent)" />
  </svg>
);
