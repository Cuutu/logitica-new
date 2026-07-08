/** Inline SVG icons (Lucide-style) para email — sin emojis. */
const stroke = "stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"";

export function iconSvg(name: string, size = 20, color = "currentColor") {
  const paths: Record<string, string> = {
    package: `<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M12 8V4"/><path d="M3 12h18"/><path d="M7.5 8 12 4l4.5 4"/>`,
    truck: `<path d="M10 17h4V5H4v12h2"/><path d="M14 17h1"/><path d="M18 17h1"/><path d="M14 5h4l3 5v7h-3"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="17.5" cy="17.5" r="1.5"/>`,
    clock: `<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>`,
    mapPin: `<path d="M12 21s7-4.5 7-11a7 7 0 1 0-14 0c0 6.5 7 11 7 11"/><circle cx="12" cy="10" r="2.5"/>`,
    check: `<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2 2 4.5-4.5"/>`,
    user: `<circle cx="12" cy="8" r="3.5"/><path d="M5 19c0-3.5 3-6 7-6s7 2.5 7 6"/>`,
    calendar: `<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4"/><path d="M16 3v4"/><path d="M4 10h16"/>`,
    navigation: `<polygon points="3 11 22 2 13 21 11 13 3 11"/>`,
    phone: `<path d="M6.5 4h3l1.5 5-2 1.5a11 11 0 0 0 5 5L14 14l5 1.5v3a2 2 0 0 1-2.2 2A16 16 0 0 1 4 6.2 2 2 0 0 1 6 4"/>`,
    message: `<path d="M21 12a8 8 0 0 1-8 8H7l-4 3V12a8 8 0 0 1 8-8h4a8 8 0 0 1 4 8"/>`,
    mail: `<rect x="3" y="6" width="18" height="13" rx="2"/><path d="m3 8 9 6 9-6"/>`,
    shield: `<path d="M12 3 20 7v6c0 4-3.5 7-8 8-4.5-1-8-4-8-8V7z"/><path d="m9 12 2 2 4-4"/>`,
    circle: `<circle cx="12" cy="12" r="9"/>`,
    arrow: `<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>`,
  };

  const d = paths[name] ?? paths.circle;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" style="display:block;color:${color}" ${stroke}>${d}</svg>`;
}

/** Ilustración hero: caja + ruta + camión minimal. */
export function heroIllustration() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="160" viewBox="0 0 200 160" fill="none">
  <rect x="8" y="8" width="184" height="144" rx="20" fill="#F0FDF4"/>
  <path d="M40 110 Q80 90 120 100 T180 88" stroke="#BBF7D0" stroke-width="3" stroke-dasharray="6 6" stroke-linecap="round"/>
  <rect x="52" y="72" width="44" height="36" rx="6" fill="#166534" opacity="0.12" stroke="#166534" stroke-width="1.5"/>
  <rect x="60" y="80" width="28" height="20" rx="3" fill="#166534" opacity="0.25"/>
  <path d="M74 72V64" stroke="#166534" stroke-width="1.5" stroke-linecap="round"/>
  <rect x="118" y="86" width="52" height="28" rx="5" fill="#166534"/>
  <rect x="158" y="90" width="18" height="16" rx="3" fill="#15803D"/>
  <circle cx="132" cy="118" r="7" fill="#111827" opacity="0.15"/><circle cx="132" cy="118" r="4" fill="#374151"/>
  <circle cx="162" cy="118" r="7" fill="#111827" opacity="0.15"/><circle cx="162" cy="118" r="4" fill="#374151"/>
  <circle cx="120" cy="100" r="10" fill="#F59E0B" opacity="0.2"/><circle cx="120" cy="100" r="5" fill="#F59E0B"/>
</svg>`;
}

/** Mini mapa ilustrativo con pin. */
export function miniMapIllustration() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="100" viewBox="0 0 120 100" fill="none">
  <rect width="120" height="100" rx="12" fill="#ECFDF5"/>
  <path d="M0 70 Q30 50 60 65 T120 55 V100 H0Z" fill="#DCFCE7"/>
  <path d="M0 85 Q40 75 80 82 T120 78 V100 H0Z" fill="#BBF7D0" opacity="0.5"/>
  <path d="M20 40h80M20 55h60M20 70h40" stroke="#E5E7EB" stroke-width="1"/>
  <circle cx="72" cy="42" r="14" fill="#166534" opacity="0.15"/>
  <circle cx="72" cy="42" r="6" fill="#166534"/>
  <path d="M72 48v8" stroke="#166534" stroke-width="2" stroke-linecap="round"/>
</svg>`;
}

export function logoMark(size = 36) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 36 36" fill="none">
  <rect width="36" height="36" rx="10" fill="#166534"/>
  <rect x="9" y="14" width="18" height="12" rx="2" stroke="#fff" stroke-width="1.5" fill="none"/>
  <path d="M18 14V10" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M9 18h18" stroke="#fff" stroke-width="1.5"/>
</svg>`;
}
