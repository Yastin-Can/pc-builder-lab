import { ComponentCategoryId } from '../types/hardware';

interface PartThumbnailProps {
  category: ComponentCategoryId;
  variant: string;
  active?: boolean;
}

function FanCircle({
  cx,
  cy,
  r,
  accent = '#475569',
}: {
  cx: number;
  cy: number;
  r: number;
  accent?: string;
}) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#0e1218" stroke={accent} strokeWidth="1.5" />
      <circle cx={cx} cy={cy} r={r * 0.3} fill="#334155" stroke="#64748b" strokeWidth="1" />
      {[0, 60, 120, 180, 240, 300].map((deg) => (
        <line
          key={deg}
          x1={cx}
          y1={cy}
          x2={cx + Math.cos((deg * Math.PI) / 180) * (r * 0.85)}
          y2={cy + Math.sin((deg * Math.PI) / 180) * (r * 0.85)}
          stroke="#475569"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      ))}
      <circle cx={cx} cy={cy} r={r * 0.16} fill="#94a3b8" />
    </g>
  );
}

export function PartThumbnail({ category, variant, active }: PartThumbnailProps) {
  const strokeAccent = active ? '#2563eb' : '#475569';

  return (
    <svg
      viewBox="0 0 180 88"
      className="h-full w-full select-none"
      role="img"
      aria-hidden="true"
    >
      {/* Subtle neutral stage plate (inverts with theme, objects keep true physical colors) */}
      <defs>
        <pattern
          id={`grid-${category}-${variant}`}
          width="14"
          height="14"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 14 0 L 0 0 0 14"
            fill="none"
            stroke="rgba(100,116,139,0.14)"
            strokeWidth="0.7"
          />
        </pattern>
      </defs>
      <rect width="180" height="88" fill="var(--bg-thumb)" />
      <rect width="180" height="88" fill={`url(#grid-${category}-${variant})`} />

      {/* ===================== CPU + COOLER (DESKTOP & LAPTOP) ===================== */}
      {category === 'cpu' && variant.startsWith('lap_') && (
        <g>
          {/* Laptop direct-die BGA CPU (no metal IHS!) */}
          <rect
            x={variant === 'lap_hx' ? 48 : 54}
            y="18"
            width={variant === 'lap_hx' ? 84 : 72}
            height="52"
            fill="#125447"
            stroke="#2d8a74"
            strokeWidth="1.4"
          />
          <rect
            x={variant === 'lap_hx' ? 66 : 72}
            y="28"
            width={variant === 'lap_hx' ? 48 : 36}
            height="32"
            fill="#3b485e"
            stroke="#94a3b8"
            strokeWidth="1.2"
          />
          {/* Specular silicon diagonal glint */}
          <line x1="74" y1="54" x2="96" y2="32" stroke="rgba(255,255,255,0.28)" strokeWidth="2.5" />
          {/* Tiny perimeter gold caps */}
          {[62, 74, 86, 98, 110].map((cx) => (
            <g key={cx}>
              <rect x={cx} y="22" width="4" height="2.5" fill="#d9a438" />
              <rect x={cx} y="63.5" width="4" height="2.5" fill="#d9a438" />
            </g>
          ))}
          <text x="90" y="79" textAnchor="middle" fill="#94a3b8" fontSize="7" fontFamily="monospace" fontWeight="bold">
            {variant === 'lap_u' ? 'BGA 28W' : variant === 'lap_hs' ? 'BGA 45W' : 'BGA 65W+ HX'}
          </text>
        </g>
      )}

      {category === 'cpu' && !variant.startsWith('lap_') && (
        <g>
          {/* CPU chip reference on the left */}
          <rect x="20" y="25" width="36" height="36" fill="#145345" stroke="#2d7a67" strokeWidth="1.2" />
          <rect x="25" y="30" width="26" height="26" fill="#b6becb" stroke="#64748b" strokeWidth="1" />
          <polygon points="27,54 33,54 27,48" fill="#f59e0b" />
          <text x="38" y="46" textAnchor="middle" fill="#1e2430" fontSize="6.5" fontFamily="monospace" fontWeight="bold">
            CPU
          </text>
          <line x1="60" y1="43" x2="72" y2="43" stroke={strokeAccent} strokeWidth="1" strokeDasharray="2 2" />

          {(variant === 'entry' || variant === 'hot_stock') && (
            <g>
              <circle
                cx="114"
                cy="44"
                r="28"
                fill={variant === 'hot_stock' ? '#2c181a' : '#1b2029'}
                stroke={variant === 'hot_stock' ? '#ef4444' : '#475569'}
                strokeWidth="2"
              />
              <FanCircle
                cx={114}
                cy={44}
                r={21}
                accent={variant === 'hot_stock' ? '#ef4444' : '#64748b'}
              />
              {variant === 'hot_stock' && (
                <text x="150" y="24" fill="#ef4444" fontSize="8" fontFamily="monospace" fontWeight="bold">
                  HOT
                </text>
              )}
            </g>
          )}

          {variant === 'mid' && (
            <g>
              {/* Fin tower + copper pipes + single side fan */}
              <rect x="86" y="15" width="38" height="58" fill="#475569" stroke="#94a3b8" strokeWidth="1.2" />
              {[21, 27, 33, 39, 45, 51, 57, 63].map((y) => (
                <line key={y} x1="86" y1={y} x2="124" y2={y} stroke="#1e2532" strokeWidth="1.5" />
              ))}
              {[94, 102, 110, 118].map((x) => (
                <circle key={x} cx={x} cy="15" r="2.2" fill="#d97736" />
              ))}
              <rect x="125" y="18" width="14" height="52" fill="#171c26" stroke="#64748b" strokeWidth="1.2" />
              <line x1="143" y1="34" x2="154" y2="34" stroke="#38bdf8" strokeWidth="1.5" />
              <line x1="143" y1="44" x2="156" y2="44" stroke="#38bdf8" strokeWidth="1.5" />
              <line x1="143" y1="54" x2="154" y2="54" stroke="#38bdf8" strokeWidth="1.5" />
            </g>
          )}

          {variant === 'high' && (
            <g>
              {/* Dual tower black heatsink + 2 fans */}
              <rect x="76" y="13" width="24" height="62" fill="#1c222d" stroke="#64748b" strokeWidth="1.2" />
              <rect x="103" y="16" width="12" height="56" fill="#0f131b" stroke="#475569" strokeWidth="1" />
              <rect x="118" y="13" width="24" height="62" fill="#1c222d" stroke="#64748b" strokeWidth="1.2" />
              <rect x="144" y="16" width="12" height="56" fill="#0f131b" stroke="#f59e0b" strokeWidth="1.1" />
              {[82, 88, 94, 124, 130, 136].map((x) => (
                <circle key={x} cx={x} cy="13" r="2.2" fill="#d97736" />
              ))}
            </g>
          )}

          {variant === 'aio' && (
            <g>
              {/* Top 240mm Radiator + dual fans + curved hoses + LCD pump */}
              <rect x="76" y="10" width="84" height="16" fill="#1b222e" stroke="#64748b" strokeWidth="1.2" />
              <line x1="80" y1="18" x2="156" y2="18" stroke="#38bdf8" strokeWidth="1.2" strokeDasharray="3 2" />
              <path d="M 104 54 C 135 54, 150 42, 148 26" fill="none" stroke="#334155" strokeWidth="4" />
              <path d="M 104 60 C 142 60, 158 46, 155 26" fill="none" stroke="#1e293b" strokeWidth="4" />
              <circle cx="96" cy="57" r="19" fill="#0c1017" stroke="#38bdf8" strokeWidth="2" />
              <text x="96" y="60" textAnchor="middle" fill="#f8fafc" fontSize="9.5" fontFamily="monospace" fontWeight="bold">
                63°C
              </text>
            </g>
          )}
        </g>
      )}

      {/* ===================== MOTHERBOARD ===================== */}
      {category === 'motherboard' && (
        <g>
          <rect
            x="48"
            y={variant === 'basic' ? 14 : 8}
            width={variant === 'basic' ? 84 : 88}
            height={variant === 'basic' ? 60 : 72}
            fill={variant === 'basic' ? '#163529' : variant === 'high' ? '#11151d' : '#19202b'}
            stroke={variant === 'high' ? '#f59e0b' : '#475569'}
            strokeWidth="1.4"
          />
          {/* Rear I/O */}
          <rect x="48" y="14" width="12" height="24" fill={variant === 'high' ? '#252d3d' : '#94a3b8'} />
          {/* VRM heatsinks */}
          {variant !== 'basic' && (
            <>
              <rect x="63" y="13" width="8" height="24" fill={variant === 'high' ? '#262f40' : '#64748b'} />
              <rect x="74" y="12" width="24" height="7" fill={variant === 'high' ? '#262f40' : '#64748b'} />
            </>
          )}
          {/* CPU Socket */}
          <rect x="75" y="23" width="20" height="19" fill="#2a3242" stroke="#94a3b8" strokeWidth="1" />
          {/* RAM Slots (2 vs 4) */}
          {(variant === 'basic' ? [107, 114] : [102, 108, 114, 120]).map((rx) => (
            <rect key={rx} x={rx} y="16" width="3" height="26" fill="#334155" stroke="#64748b" strokeWidth="0.6" />
          ))}
          {/* PCIe x16 Slot */}
          <rect
            x="58"
            y="52"
            width="42"
            height="5"
            fill={variant === 'high' ? '#cbd5e1' : '#334155'}
          />
          {variant !== 'basic' && (
            <rect x="58" y="64" width="38" height="4" fill="#334155" />
          )}
          {/* Chipset heatsink */}
          <rect x="108" y={variant === 'basic' ? 50 : 56} width="18" height="14" fill="#2b3446" stroke="#64748b" strokeWidth="0.9" />
          {/* POST code LED on Pro */}
          {variant === 'high' && (
            <g>
              <rect x="121" y="11" width="11" height="8" fill="#07090d" stroke="#334155" strokeWidth="0.8" />
              <text x="126.5" y="17.2" textAnchor="middle" fill="#22c55e" fontSize="6" fontFamily="monospace" fontWeight="bold">
                A0
              </text>
            </g>
          )}
        </g>
      )}

      {/* ===================== RAM (DESKTOP & LAPTOP) ===================== */}
      {category === 'ram' && variant.startsWith('lap_') && (
        <g>
          {variant === 'lap_ram_soldered' ? (
            <g>
              <rect x="28" y="20" width="124" height="48" fill="#111a26" stroke="#475569" strokeWidth="1.2" />
              {[38, 66, 94, 122].map((rx) => (
                <rect key={rx} x={rx} y="30" width="20" height="28" fill="#0d1118" stroke="#64748b" strokeWidth="1" />
              ))}
              <text x="90" y="79" textAnchor="middle" fill="#ef4444" fontSize="7" fontFamily="monospace" fontWeight="bold">
                LPDDR SOLDADA (SIN SLOTS)
              </text>
            </g>
          ) : (
            <g>
              {[22, 48].map((ry) => (
                <g key={ry}>
                  <rect
                    x="32"
                    y={ry}
                    width="116"
                    height="20"
                    fill={variant === 'lap_ram_32' ? '#141821' : '#164e38'}
                    stroke="#64748b"
                    strokeWidth="1.1"
                  />
                  <rect x="36" y={ry + 17} width="108" height="3" fill="#d9a438" />
                  {[44, 68, 92, 116].map((cx) => (
                    <rect key={cx} x={cx} y={ry + 4} width="16" height="10" fill="#0c0f15" />
                  ))}
                </g>
              ))}
              <text x="90" y="80" textAnchor="middle" fill="#94a3b8" fontSize="7" fontFamily="monospace" fontWeight="bold">
                2x SO-DIMM AMPLIABLE
              </text>
            </g>
          )}
        </g>
      )}

      {category === 'ram' && !variant.startsWith('lap_') && (
        <g>
          {[0, 1, 2, 3].map((slot) => {
            const x = 44 + slot * 26;
            const populated =
              (variant === 'single8' && slot === 0) ||
              ((variant === 'dual16' || variant === 'dual32') && (slot === 1 || slot === 3)) ||
              variant === 'quad64';

            if (!populated) {
              return (
                <rect
                  key={slot}
                  x={x}
                  y="14"
                  width="12"
                  height="60"
                  fill="none"
                  stroke="#334155"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
              );
            }

            const stickFill =
              variant === 'single8'
                ? '#165338'
                : variant === 'dual16'
                  ? '#1f2633'
                  : variant === 'dual32'
                    ? '#2b3547'
                    : '#171c26';
            const topLed =
              variant === 'quad64' ? '#f59e0b' : variant === 'dual32' ? '#e2e8f0' : null;

            return (
              <g key={slot}>
                <rect x={x} y="12" width="13" height="62" fill={stickFill} stroke="#64748b" strokeWidth="1" />
                {topLed && <rect x={x + 1} y="12" width="11" height="4" fill={topLed} />}
                {variant === 'single8' ? (
                  [20, 30, 40, 50, 60].map((cy) => (
                    <rect key={cy} x={x + 3} y={cy} width="7" height="6" fill="#0f1218" />
                  ))
                ) : (
                  <rect x={x + 3} y="24" width="7" height="36" fill="#3b465a" />
                )}
                {/* Gold edge fingers */}
                <rect x={x + 1} y="73" width="11" height="3" fill="#d9a438" />
              </g>
            );
          })}
        </g>
      )}

      {/* ===================== GPU (DESKTOP & LAPTOP) ===================== */}
      {category === 'gpu' && variant.startsWith('lap_') && (
        <g>
          {variant === 'lap_igpu' ? (
            <g>
              <rect x="30" y="22" width="120" height="44" fill="#1a202b" stroke="#64748b" strokeWidth="1.3" strokeDasharray="5 4" />
              <text x="90" y="42" textAnchor="middle" fill="#e2e8f0" fontSize="8.5" fontFamily="monospace" fontWeight="bold">
                SOLO iGPU INTEGRADA
              </text>
              <text x="90" y="55" textAnchor="middle" fill="#94a3b8" fontSize="7" fontFamily="monospace">
                0 W extra · Más batería
              </text>
            </g>
          ) : (
            <g>
              {/* Mobile BGA GPU Die + surrounding GDDR6 VRAM chips */}
              <rect x="66" y="24" width="48" height="40" fill="#164e3f" stroke="#2d8a74" strokeWidth="1.2" />
              <rect x="76" y="32" width="28" height="24" fill="#45536b" stroke="#cbd5e1" strokeWidth="1.1" />
              {/* VRAM chips left & right */}
              <rect x="46" y="25" width="14" height="16" fill="#11151d" stroke="#64748b" strokeWidth="0.9" />
              <rect x="46" y="47" width="14" height="16" fill="#11151d" stroke="#64748b" strokeWidth="0.9" />
              <rect x="120" y="25" width="14" height="16" fill="#11151d" stroke="#64748b" strokeWidth="0.9" />
              <rect x="120" y="47" width="14" height="16" fill="#11151d" stroke="#64748b" strokeWidth="0.9" />
              {variant === 'lap_gpu_high' && (
                <>
                  <rect x="70" y="8" width="16" height="12" fill="#11151d" stroke="#3b82f6" strokeWidth="0.9" />
                  <rect x="94" y="8" width="16" height="12" fill="#11151d" stroke="#3b82f6" strokeWidth="0.9" />
                </>
              )}
              <text x="90" y="79" textAnchor="middle" fill="#94a3b8" fontSize="7" fontFamily="monospace" fontWeight="bold">
                {variant === 'lap_gpu_high' ? 'GPU 140W + 6x VRAM' : 'GPU 65W + 4x VRAM'}
              </text>
            </g>
          )}
        </g>
      )}

      {category === 'gpu' && !variant.startsWith('lap_') && (
        <g>
          {variant === 'integrated' ? (
            <g>
              <rect
                x="30"
                y="22"
                width="120"
                height="44"
                fill="#1a202b"
                stroke="#64748b"
                strokeWidth="1.4"
                strokeDasharray="5 4"
              />
              <text x="90" y="41" textAnchor="middle" fill="#e2e8f0" fontSize="8.5" fontFamily="monospace" fontWeight="bold">
                RANURA PCIe x16 LIBRE
              </text>
              <text x="90" y="54" textAnchor="middle" fill="#94a3b8" fontSize="7.2" fontFamily="monospace">
                Gráficos desde la CPU
              </text>
            </g>
          ) : (
            (() => {
              const cfg =
                variant === 'entry'
                  ? { w: 72, h: 36, fans: 1, x: 54, accent: null }
                  : variant === 'mid'
                    ? { w: 106, h: 40, fans: 2, x: 37, accent: '#94a3b8' }
                    : variant === 'high'
                      ? { w: 132, h: 44, fans: 3, x: 24, accent: '#f59e0b' }
                      : { w: 146, h: 52, fans: 3, x: 17, accent: '#f59e0b' };
              const y = 44 - cfg.h / 2;
              return (
                <g>
                  {/* Rear silver I/O bracket */}
                  <rect x={cfg.x - 5} y={y - 4} width="5" height={cfg.h + 8} fill="#94a3b8" />
                  {/* Main GPU shroud */}
                  <rect
                    x={cfg.x}
                    y={y}
                    width={cfg.w}
                    height={cfg.h}
                    fill="#1b212d"
                    stroke={variant === 'ultra' ? '#f59e0b' : '#64748b'}
                    strokeWidth="1.4"
                  />
                  {/* Gold PCIe edge connector */}
                  <rect x={cfg.x + 12} y={y + cfg.h} width="40" height="4" fill="#d9a438" />
                  {/* Accent bar */}
                  {cfg.accent && (
                    <rect x={cfg.x + 14} y={y + 3} width={cfg.w * 0.45} height="3" fill={cfg.accent} />
                  )}
                  {/* Fans */}
                  {Array.from({ length: cfg.fans }).map((_, i) => {
                    const spacing = cfg.w / cfg.fans;
                    const fx = cfg.x + spacing * (i + 0.5);
                    return (
                      <FanCircle
                        key={i}
                        cx={fx}
                        cy={y + cfg.h / 2 + 2}
                        r={Math.min(14, cfg.h * 0.34)}
                        accent={variant === 'ultra' ? '#f59e0b' : '#475569'}
                      />
                    );
                  })}
                </g>
              );
            })()
          )}
        </g>
      )}

      {/* ===================== STORAGE (DESKTOP & LAPTOP) ===================== */}
      {category === 'storage' && variant.startsWith('lap_') && (
        <g>
          {variant === 'lap_ssd_dual' ? (
            <g>
              {[22, 48].map((sy, idx) => (
                <g key={sy}>
                  <rect x="30" y={sy} width="114" height="19" fill="#141a24" stroke="#d97736" strokeWidth="1.3" />
                  <rect x="144" y={sy + 3} width="7" height="13" fill="#d9a438" />
                  <text x="87" y={sy + 12.5} textAnchor="middle" fill="#f8fafc" fontSize="7.5" fontFamily="monospace" fontWeight="bold">
                    {`NVMe M.2 #${idx + 1} · 1 TB`}
                  </text>
                </g>
              ))}
            </g>
          ) : (
            <g>
              <rect
                x="28"
                y="31"
                width="120"
                height="26"
                fill={variant === 'lap_ssd_copper' ? '#2c1e16' : '#141a24'}
                stroke={variant === 'lap_ssd_copper' ? '#d97736' : '#38bdf8'}
                strokeWidth="1.5"
              />
              <rect x="148" y="34" width="7" height="20" fill="#d9a438" />
              <text x="88" y="47" textAnchor="middle" fill="#f8fafc" fontSize="8.5" fontFamily="monospace" fontWeight="bold">
                {variant === 'lap_ssd_copper' ? 'NVMe 1TB + COBRE' : 'NVMe M.2 256GB'}
              </text>
            </g>
          )}
        </g>
      )}

      {category === 'storage' && !variant.startsWith('lap_') && (
        <g>
          {variant === 'hdd' && (
            <g>
              <rect x="44" y="14" width="92" height="60" fill="#232934" stroke="#94a3b8" strokeWidth="1.5" />
              <rect x="49" y="19" width="82" height="50" fill="#9aa4b2" />
              <circle cx="80" cy="44" r="19" fill="#cbd5e1" stroke="#475569" strokeWidth="1.5" />
              <circle cx="80" cy="44" r="6" fill="#334155" />
              <path d="M 116 58 L 93 46" stroke="#1e2430" strokeWidth="3.5" strokeLinecap="round" />
              <circle cx="116" cy="58" r="4" fill="#f97316" />
              <text x="115" y="30" textAnchor="middle" fill="#1e2430" fontSize="6.5" fontFamily="monospace" fontWeight="bold">
                7200
              </text>
            </g>
          )}

          {variant === 'sata' && (
            <g>
              <rect x="46" y="16" width="88" height="56" fill="#162032" stroke="#38bdf8" strokeWidth="1.5" />
              <rect x="46" y="16" width="88" height="9" fill="#38bdf8" />
              <text x="90" y="45" textAnchor="middle" fill="#f8fafc" fontSize="11" fontFamily="monospace" fontWeight="bold">
                SSD SATA
              </text>
              <text x="90" y="59" textAnchor="middle" fill="#38bdf8" fontSize="8" fontFamily="monospace">
                2.5&quot; · 550 MB/s
              </text>
            </g>
          )}

          {(variant === 'nvme4' || variant === 'nvme5') && (
            <g>
              {/* Slim M.2 2280 stick */}
              <rect
                x="28"
                y={variant === 'nvme5' ? 26 : 31}
                width="122"
                height={variant === 'nvme5' ? 36 : 26}
                fill="#161c28"
                stroke={variant === 'nvme5' ? '#f59e0b' : '#22c55e'}
                strokeWidth="1.5"
              />
              {/* Gold M.2 connector fingers on right */}
              <rect x="148" y="34" width="7" height="20" fill="#d9a438" />
              {/* Mounting notch on left */}
              <circle cx="28" cy="44" r="3.5" fill="#0d1118" stroke="#94a3b8" strokeWidth="1.2" />
              {variant === 'nvme5' && (
                <>
                  <line x1="36" y1="30" x2="142" y2="30" stroke="#d97736" strokeWidth="2" />
                  <line x1="36" y1="58" x2="142" y2="58" stroke="#d97736" strokeWidth="2" />
                </>
              )}
              <text x="89" y="43" textAnchor="middle" fill="#f8fafc" fontSize="9.5" fontFamily="monospace" fontWeight="bold">
                {variant === 'nvme5' ? 'NVMe GEN5' : 'NVMe M.2'}
              </text>
              <text
                x="89"
                y="54"
                textAnchor="middle"
                fill={variant === 'nvme5' ? '#f59e0b' : '#22c55e'}
                fontSize="7"
                fontFamily="monospace"
              >
                {variant === 'nvme5' ? '12.000 MB/s' : '5.000 MB/s'}
              </text>
            </g>
          )}
        </g>
      )}

      {/* ===================== PSU ===================== */}
      {category === 'psu' && (
        <g>
          {(() => {
            const map: Record<string, { w: number; label: string; cert: string; accent: string; fill: string; modular: boolean }> = {
              psu400: { w: 96, label: '400W', cert: 'GENÉRICA', accent: '#94a3b8', fill: '#4b5563', modular: false },
              psu550: { w: 104, label: '550W', cert: '80+ BRONZE', accent: '#d97706', fill: '#1b2029', modular: false },
              psu750: { w: 114, label: '750W', cert: '80+ GOLD', accent: '#f59e0b', fill: '#151a24', modular: true },
              psu1000: { w: 126, label: '1000W', cert: '80+ PLATINUM', accent: '#e2e8f0', fill: '#131822', modular: true },
            };
            const cfg = map[variant] ?? map.psu750;
            const x = 90 - cfg.w / 2;
            return (
              <g>
                <rect x={x} y="16" width={cfg.w} height="56" fill={cfg.fill} stroke={cfg.accent} strokeWidth="1.5" />
                <rect x={x + 6} y="22" width="4" height="44" fill={cfg.accent} />
                <text x={x + 17} y="46" fill="#f8fafc" fontSize="16" fontFamily="monospace" fontWeight="bold">
                  {cfg.label}
                </text>
                <text x={x + 17} y="60" fill={cfg.accent} fontSize="7.5" fontFamily="monospace" fontWeight="bold">
                  {cfg.cert}
                </text>
                {cfg.modular && (
                  <g>
                    {[0, 1, 2].map((i) => (
                      <rect
                        key={i}
                        x={x + cfg.w - 18}
                        y={24 + i * 14}
                        width="11"
                        height="9"
                        fill="#090c12"
                        stroke="#475569"
                        strokeWidth="0.8"
                      />
                    ))}
                  </g>
                )}
              </g>
            );
          })()}
        </g>
      )}

      {/* ===================== CASE & AIRFLOW ===================== */}
      {category === 'case' && (
        <g>
          {/* Tower outline */}
          <rect
            x="54"
            y="10"
            width="72"
            height="68"
            fill="#151922"
            stroke={variant === 'pro' ? '#f59e0b' : '#64748b'}
            strokeWidth="1.5"
          />
          {/* PSU basement divider */}
          <line x1="55" y1="62" x2="125" y2="62" stroke="#334155" strokeWidth="1.5" />
          {/* Rear exhaust fan */}
          <rect x="57" y="18" width="6" height="16" fill="#334155" stroke="#64748b" strokeWidth="0.8" />
          <path d="M 53 26 L 38 26" stroke={variant === 'closed' ? '#ef4444' : '#f59e0b'} strokeWidth="2" markerEnd="none" />
          <polygon points="35,26 41,23 41,29" fill={variant === 'closed' ? '#ef4444' : '#f59e0b'} />

          {/* Front panel & intake fans */}
          {variant === 'closed' ? (
            <>
              <rect x="122" y="10" width="6" height="68" fill="#334155" />
              <text x="90" y="45" textAnchor="middle" fill="#ef4444" fontSize="8" fontFamily="monospace" fontWeight="bold">
                CERRADO
              </text>
            </>
          ) : (
            <>
              <line x1="126" y1="12" x2="126" y2="76" stroke="#38bdf8" strokeWidth="2" strokeDasharray="3 2" />
              {(variant === 'pro' ? [18, 36, 54] : [22, 44]).map((fy) => (
                <g key={fy}>
                  <rect x="116" y={fy} width="6" height="14" fill="#1e293b" stroke="#38bdf8" strokeWidth="0.9" />
                  <line x1="142" y1={fy + 7} x2="128" y2={fy + 7} stroke="#38bdf8" strokeWidth="1.8" />
                  <polygon points={`125,${fy + 7} 131,${fy + 4} 131,${fy + 10}`} fill="#38bdf8" />
                </g>
              ))}
              {variant === 'pro' && (
                <>
                  <rect x="74" y="12" width="16" height="5" fill="#1e293b" stroke="#38bdf8" strokeWidth="0.8" />
                  <rect x="94" y="12" width="16" height="5" fill="#1e293b" stroke="#38bdf8" strokeWidth="0.8" />
                </>
              )}
            </>
          )}
        </g>
      )}
      {/* ===================== LAPTOP COOLING ===================== */}
      {category === 'cooling' && (
        <g>
          {variant === 'lap_cool_single' && (
            <g>
              <FanCircle cx={52} cy={46} r={22} accent="#64748b" />
              <path d="M 68 38 C 90 36, 108 46, 128 46" fill="none" stroke="#d97736" strokeWidth="7" strokeLinecap="round" />
              <rect x="116" y="36" width="26" height="20" fill="#b45c26" stroke="#d97736" strokeWidth="1" />
            </g>
          )}
          {variant === 'lap_cool_dual' && (
            <g>
              <FanCircle cx={38} cy={46} r={20} accent="#64748b" />
              <FanCircle cx={142} cy={46} r={20} accent="#64748b" />
              <path d="M 42 26 Q 90 48 138 26" fill="none" stroke="#d97736" strokeWidth="5" />
              <path d="M 46 32 Q 90 54 134 32" fill="none" stroke="#b45c26" strokeWidth="4.5" />
              <rect x="64" y="36" width="20" height="18" fill="#d97736" />
              <rect x="96" y="36" width="22" height="18" fill="#d97736" />
            </g>
          )}
          {variant === 'lap_cool_vapor' && (
            <g>
              <FanCircle cx={34} cy={46} r={21} accent="#38bdf8" />
              <FanCircle cx={146} cy={46} r={21} accent="#38bdf8" />
              <rect x="52" y="20" width="76" height="44" fill="#c86b32" stroke="#f59e0b" strokeWidth="1.2" />
              <rect x="38" y="16" width="104" height="10" fill="#a85525" />
              <text x="90" y="45" textAnchor="middle" fill="#0d1118" fontSize="7.5" fontFamily="monospace" fontWeight="bold">
                VAPOR CHAMBER
              </text>
            </g>
          )}
        </g>
      )}

      {/* ===================== LAPTOP BATTERY + CHARGER ===================== */}
      {category === 'battery' && (
        <g>
          {(() => {
            const b =
              variant === 'lap_bat_45'
                ? { w: 72, label: '45 Wh', cw: 24, ch: 22, cLabel: '65W', accent: '#94a3b8' }
                : variant === 'lap_bat_75'
                  ? { w: 92, label: '75 Wh', cw: 30, ch: 24, cLabel: '140W', accent: '#38bdf8' }
                  : { w: 104, label: '99 Wh', cw: 40, ch: 28, cLabel: '280W', accent: '#22c55e' };
            return (
              <g>
                {/* Internal Battery Pack */}
                <rect x="16" y="24" width={b.w} height="40" fill="#141820" stroke={b.accent} strokeWidth="1.4" />
                <rect x="16" y="24" width="6" height="40" fill={b.accent} />
                <text x={22 + b.w / 2} y="48" textAnchor="middle" fill="#f8fafc" fontSize="11" fontFamily="monospace" fontWeight="bold">
                  {b.label}
                </text>
                {/* External Charger Brick on right */}
                <rect x={166 - b.cw} y={44 - b.ch / 2} width={b.cw} height={b.ch} fill="#181d26" stroke={b.accent} strokeWidth="1.2" />
                <text x={166 - b.cw / 2} y="47" textAnchor="middle" fill={b.accent} fontSize="7.5" fontFamily="monospace" fontWeight="bold">
                  {b.cLabel}
                </text>
              </g>
            );
          })()}
        </g>
      )}

      {/* ===================== LAPTOP CHASSIS & SCREEN ===================== */}
      {category === 'chassis' && (
        <g>
          {(() => {
            const c =
              variant === 'lap_slim'
                ? { baseH: 6, lidW: 86, hz: '14" · 60 Hz', color: '#6c7584', accent: '#94a3b8' }
                : variant === 'lap_balanced'
                  ? { baseH: 9, lidW: 94, hz: '15.6" · 120 Hz', color: '#2e3542', accent: '#38bdf8' }
                  : { baseH: 13, lidW: 102, hz: '16" · 165 Hz', color: '#1b2029', accent: '#3b82f6' };
            const lx = 90 - c.lidW / 2;
            return (
              <g>
                <rect x={lx} y="10" width={c.lidW} height="52" fill={c.color} stroke={c.accent} strokeWidth="1.4" />
                <rect x={lx + 5} y="15" width={c.lidW - 10} height="42" fill="#0e131b" />
                <text x="90" y="39" textAnchor="middle" fill="#f8fafc" fontSize="8.5" fontFamily="monospace" fontWeight="bold">
                  {c.hz}
                </text>
                <rect x={lx - 10} y="63" width={c.lidW + 20} height={c.baseH} fill={c.color} stroke="#64748b" strokeWidth="1.2" />
              </g>
            );
          })()}
        </g>
      )}
    </svg>
  );
}
