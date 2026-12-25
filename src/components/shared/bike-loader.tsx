'use client';

export function BikeLoader({
  slogan = "Starting the engine — let's hit the road!",
  className,
}: {
  slogan?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`w-full overflow-hidden rounded-xl border border-emerald-200/70 bg-emerald-50/60 px-5 py-5 dark:border-emerald-900/50 dark:bg-emerald-950/30 ${className ?? ''}`}
    >
      {/* Animated Road Track */}
      <div className="relative h-16 w-full overflow-hidden">
        {/* Moving Royal Enfield Bullet Container */}
        <div className="dr-bike-track-runner">
          <svg
            width="104"
            height="54"
            viewBox="0 0 104 54"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="dr-bike-body text-slate-900 dark:text-slate-100"
            aria-hidden="true"
          >
            {/* Classic Bullet "Thump" Exhaust Puffs */}
            <circle
              cx="11"
              cy="39"
              r="3"
              fill="currentColor"
              opacity="0.25"
              className="dr-speed-line-1"
            />
            <circle
              cx="6"
              cy="37"
              r="2.2"
              fill="currentColor"
              opacity="0.2"
              className="dr-speed-line-2"
            />
            <circle
              cx="14"
              cy="36"
              r="1.8"
              fill="currentColor"
              opacity="0.18"
              className="dr-speed-line-3"
            />

            {/* Long Horizontal Classic Peashooter Exhaust */}
            <path
              d="M52 36 L40 40 H15"
              stroke="#64748b"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect x="13" y="38.2" width="6" height="3.6" rx="1.2" fill="#475569" />

            {/* Rear Vintage Fender / Mudguard */}
            <path
              d="M19 37 A11.5 11.5 0 0 1 39 33"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
              fill="none"
            />
            {/* Front Vintage Fender / Mudguard */}
            <path
              d="M66 34 A11.5 11.5 0 0 1 85 37"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
              fill="none"
            />

            {/* Rear Heavy Spoke Wheel */}
            <g className="dr-bike-wheel">
              <circle cx="29" cy="40" r="10.5" stroke="currentColor" strokeWidth="3" fill="none" />
              <circle cx="29" cy="40" r="6.5" stroke="#94a3b8" strokeWidth="1" fill="none" />
              <circle cx="29" cy="40" r="2.2" fill="#94a3b8" />
              <line x1="29" y1="30" x2="29" y2="50" stroke="#94a3b8" strokeWidth="0.9" />
              <line x1="19" y1="40" x2="39" y2="40" stroke="#94a3b8" strokeWidth="0.9" />
              <line x1="22" y1="33" x2="36" y2="47" stroke="#94a3b8" strokeWidth="0.9" />
              <line x1="36" y1="33" x2="22" y2="47" stroke="#94a3b8" strokeWidth="0.9" />
            </g>

            {/* Front Heavy Spoke Wheel */}
            <g className="dr-bike-wheel">
              <circle cx="76" cy="40" r="10.5" stroke="currentColor" strokeWidth="3" fill="none" />
              <circle cx="76" cy="40" r="6.5" stroke="#94a3b8" strokeWidth="1" fill="none" />
              <circle cx="76" cy="40" r="2.2" fill="#94a3b8" />
              <line x1="76" y1="30" x2="76" y2="50" stroke="#94a3b8" strokeWidth="0.9" />
              <line x1="66" y1="40" x2="86" y2="40" stroke="#94a3b8" strokeWidth="0.9" />
              <line x1="69" y1="33" x2="83" y2="47" stroke="#94a3b8" strokeWidth="0.9" />
              <line x1="83" y1="33" x2="69" y2="47" stroke="#94a3b8" strokeWidth="0.9" />
            </g>

            {/* Heavy Engine Block with Cooling Fins */}
            <rect x="44" y="29" width="15" height="11" rx="2" fill="#475569" />
            <line x1="46" y1="32" x2="57" y2="32" stroke="#cbd5e1" strokeWidth="1" />
            <line x1="46" y1="34.5" x2="57" y2="34.5" stroke="#cbd5e1" strokeWidth="1" />
            <line x1="46" y1="37" x2="57" y2="37" stroke="#cbd5e1" strokeWidth="1" />
            {/* Front Fork Tubes */}
            <path
              d="M65 18 L76 40"
              stroke="#94a3b8"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            {/* Rear Suspension Shock */}
            <path
              d="M36 27 L29 40"
              stroke="#94a3b8"
              strokeWidth="2.2"
              strokeLinecap="round"
            />

            {/* Chassis / Frame */}
            <path
              d="M29 40 H44 L59 34 L67 24 H44"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Iconic Bullet Teardrop Fuel Tank (Emerald + Gold Pinstripe) */}
            <path
              d="M45 27 C46 21, 56 18.5, 64 21.5 C66 22.5, 65.5 26.5, 61.5 27.5 L45.5 28 Z"
              fill="#059669"
              stroke="#047857"
              strokeWidth="1"
            />
            <path
              d="M49 24.5 Q55.5 22.5 62 24"
              stroke="#fbbf24"
              strokeWidth="1.2"
              strokeLinecap="round"
            />

            {/* Flat Ribbed Leather Cruiser Seat */}
            <path
              d="M26 25.5 H45.5 C46.5 25.5, 46.5 28.5, 44.5 28.5 H27 C25 28.5, 25 25.5, 26 25.5 Z"
              fill="#78350f"
              stroke="#451a03"
              strokeWidth="1"
            />
            {/* Rear Tail Light */}
            <rect x="19" y="25.5" width="3" height="2.6" rx="0.8" fill="#ef4444" />

            {/* Tall Swept-back Bullet Handlebar & Mirror */}
            <path
              d="M65 20 L61 15 H55"
              stroke="#94a3b8"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <line x1="60" y1="15" x2="62" y2="10.5" stroke="#94a3b8" strokeWidth="1.2" />
            <circle cx="62" cy="10" r="1.6" fill="#cbd5e1" stroke="#475569" strokeWidth="0.7" />

            {/* Round Vintage Headlamp & Warm Beam */}
            <polygon
              points="71,19 102,10 102,29"
              fill="#fbbf24"
              opacity="0.22"
            />
            <path
              d="M66 19.5 H70.5 C72 19.5, 72.5 24, 70.5 24 H66 Z"
              fill="#334155"
            />
            <ellipse cx="71.2" cy="21.8" rx="1.3" ry="2.2" fill="#fef08a" />

            {/* Upright Bullet Rider (Classic Helmet + Jacket) */}
            <circle cx="43" cy="9.5" r="4.6" fill="#059669" />
            <path
              d="M44.5 9.8 H47.6"
              stroke="#e2e8f0"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M41.5 14 L38 24.5"
              stroke="currentColor"
              strokeWidth="5.2"
              strokeLinecap="round"
            />
            <path
              d="M42.5 16 L55 15.5"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M39 26 L46 31 L48 37"
              stroke="#334155"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Road Line */}
        <div className="absolute inset-x-0 bottom-1.5 h-[2px] rounded-full bg-emerald-200 dark:bg-emerald-900" />
        <div className="dr-road-dashes absolute inset-x-0 bottom-1.5 h-[2px] text-emerald-500/70 dark:text-emerald-400/60" />
      </div>

      {/* Riding Slogan */}
      <p className="mt-3 text-center text-sm font-medium tracking-wide text-emerald-900 dark:text-emerald-200">
        {slogan}
      </p>
    </div>
  );
}
