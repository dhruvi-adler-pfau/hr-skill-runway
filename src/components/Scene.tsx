import { useI18n } from '../i18n';

/**
 * Header illustration (prototype scene.svg), animated with CSS only (styles in app.css, "hero scene").
 * The story: the older team on the left is about to leave, a gap opens on the runway, and a younger
 * hire (local, or by plane from abroad) moves into it. Inline so the labels are translated.
 * No inline styles (strict CSP); every animation stops with prefers-reduced-motion.
 */
export function Scene() {
  const { t } = useI18n();
  const wk = (cls: string, x: number, y: number, w: number, h: number, hat: string, skin: string, shirt: string, stripe: string) => (
    // The outer <g> carries the CSS animation, the inner one the position (a CSS transform would replace it).
    <g className={'sc-w ' + cls}>
      <g transform={`translate(${x} ${y}) scale(${w / 40} ${h / 90})`}>
        <path d="M6 90V54a14 14 0 0 1 28 0v36z" fill={shirt} />
        <rect x="6" y="64" width="28" height="5" fill={stripe} opacity=".85" />
        <circle cx="20" cy="30" r="9" fill={skin} />
        <path d="M9 28a11 11 0 0 1 22 0z" fill={hat} />
        <rect x="6" y="27" width="28" height="4" rx="2" fill={hat} />
      </g>
    </g>
  );
  return (
    <svg className="hero-scene" viewBox="0 0 520 340" role="img" aria-label={t('sceneAria')}>
      <defs>
        <linearGradient id="sr-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6B3AA0" stopOpacity="0" />
          <stop offset="1" stopColor="#8A62B8" stopOpacity=".35" />
        </linearGradient>
        <radialGradient id="sr-glow">
          <stop offset=".55" stopColor="#EFE6F7" stopOpacity=".45" />
          <stop offset="1" stopColor="#EFE6F7" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="520" height="340" rx="20" fill="url(#sr-sky)" />

      <circle className="sc-glow" cx="392" cy="112" r="110" fill="url(#sr-glow)" />
      <circle cx="392" cy="112" r="64" fill="#EFE6F7" />
      <circle className="sc-ring" cx="392" cy="112" r="84" fill="none" stroke="#EFE6F7" strokeOpacity=".35" strokeWidth="2" />

      <g className="sc-cloud sc-cloud-a">
        <ellipse cx="120" cy="70" rx="46" ry="12" fill="#fff" opacity=".14" />
        <ellipse cx="150" cy="60" rx="30" ry="10" fill="#fff" opacity=".14" />
      </g>
      <g className="sc-cloud sc-cloud-b">
        <ellipse cx="270" cy="40" rx="38" ry="10" fill="#fff" opacity=".12" />
      </g>

      <g fill="#4A2379">
        <rect x="30" y="170" width="46" height="100" /><rect x="82" y="150" width="38" height="120" /><rect x="126" y="184" width="52" height="86" />
        <rect x="330" y="176" width="44" height="94" /><rect x="380" y="158" width="52" height="112" /><rect x="438" y="190" width="48" height="80" />
      </g>
      <g className="sc-wins" fill="#CAAF66" opacity=".8">
        <rect x="40" y="184" width="8" height="8" /><rect x="58" y="184" width="8" height="8" /><rect x="40" y="206" width="8" height="8" /><rect x="92" y="166" width="8" height="8" />
        <rect x="106" y="190" width="8" height="8" /><rect x="92" y="212" width="8" height="8" /><rect x="342" y="192" width="8" height="8" /><rect x="392" y="176" width="8" height="8" />
        <rect x="410" y="200" width="8" height="8" /><rect x="450" y="206" width="8" height="8" />
      </g>

      {/* the runway */}
      <rect y="266" width="520" height="60" rx="10" fill="#2A1046" />
      <line className="sc-road" x1="16" y1="296" x2="504" y2="296" stroke="#CAAF66" strokeWidth="3" strokeDasharray="20 14" strokeLinecap="round" />

      {wk('sc-old sc-w1', 36, 184, 44, 99, '#CAAF66', '#E8B88E', '#8B6BB5', '#F1ECF7')}
      {wk('sc-old sc-w2', 92, 190, 42, 94, '#CAAF66', '#C98F63', '#6B3AA0', '#F1ECF7')}
      {wk('sc-old sc-w3', 146, 194, 40, 90, '#CAAF66', '#E8B88E', '#8B6BB5', '#F1ECF7')}
      {wk('sc-old sc-w4', 198, 198, 38, 86, '#CAAF66', '#D9A074', '#6B3AA0', '#F1ECF7')}

      {/* the open position, and the new hire who keeps stepping into it */}
      <rect className="sc-slot" x="250" y="216" width="40" height="66" rx="8" fill="none" stroke="#EFE6F7" strokeWidth="2.5" strokeDasharray="6 6" />
      {wk('sc-ghost', 252, 204, 36, 80, '#fff', '#E8B88E', '#F1ECF7', '#CAAF66')}

      {wk('sc-young sc-w5', 306, 200, 38, 86, '#fff', '#E8B88E', '#F1ECF7', '#CAAF66')}
      {wk('sc-young sc-w6', 352, 206, 36, 80, '#fff', '#C98F63', '#F1ECF7', '#CAAF66')}
      {wk('sc-young sc-w7', 396, 210, 34, 76, '#fff', '#D9A074', '#F1ECF7', '#CAAF66')}

      <path className="sc-trail" d="M470 40 C 400 30, 330 120, 270 210" fill="none" stroke="#fff" strokeWidth="2.5" strokeDasharray="2 8" strokeLinecap="round" />
      <g className="sc-plane">
        <g transform="translate(472 40) rotate(-25)" fill="#fff">
          <path d="M0-12 L5-3 L26 8 V13 L5 8 L4 20 L11 25 V28 L0 26 L-11 28 V25 L-4 20 L-5 8 L-26 13 V8 L-5-3 Z" />
        </g>
      </g>

      <g fontFamily="Roboto, system-ui, sans-serif" fontSize="14" fontWeight="500">
        <g className="sc-tag sc-tag-old">
          <rect x="24" y="118" width="136" height="28" rx="14" fill="#CAAF66" />
          <text x="92" y="137" textAnchor="middle" fill="#2A1046">{t('sceneOld')}</text>
        </g>
        <g className="sc-tag sc-tag-young">
          <rect x="292" y="146" width="148" height="28" rx="14" fill="#fff" />
          <text x="366" y="165" textAnchor="middle" fill="#3B1A5E">{t('sceneYoung')}</text>
        </g>
      </g>
    </svg>
  );
}
