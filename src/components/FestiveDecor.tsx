import React, { useEffect, useMemo, useState } from 'react';
import { hijriParts } from '../utils/converter';

export type FestiveKey = 'fitri' | 'adha' | 'maulid' | 'hijriah';

interface Festive {
    key: FestiveKey;
    title: string;
    sub?: string;
    arabic: string;
}

// Hari besar menurut tanggal Hijriah (konvensi hijriParts). Dekorasi hilang
// sendiri begitu tanggalnya lewat — tidak perlu dimatikan manual.
export const festiveOf = (date: Date): Festive | null => {
    const { day, month, year } = hijriParts(date);
    if (month === 10 && day <= 3) {
        return { key: 'fitri', title: `Selamat Hari Raya Idul Fitri ${year} H`, sub: 'Mohon Maaf Lahir & Batin', arabic: 'تَقَبَّلَ اللَّهُ مِنَّا وَمِنْكُمْ' };
    }
    if (month === 12 && day >= 10 && day <= 13) {
        return {
            key: 'adha',
            title: `Selamat Hari Raya Idul Adha ${year} H`,
            sub: day === 10 ? undefined : `Hari Tasyrik ke-${day - 10}`,
            arabic: 'اللَّهُ أَكْبَرُ اللَّهُ أَكْبَرُ وَلِلَّهِ الْحَمْدُ',
        };
    }
    if (month === 3 && day === 12) {
        return { key: 'maulid', title: 'Maulid Nabi Muhammad ﷺ', arabic: 'اللَّهُمَّ صَلِّ عَلَى سَيِّدِنَا مُحَمَّدٍ' };
    }
    if (month === 1 && day === 1) {
        return { key: 'hijriah', title: `Selamat Tahun Baru Islam ${year} H`, arabic: 'كُلُّ عَامٍ وَأَنْتُمْ بِخَيْرٍ' };
    }
    return null;
};

/** Contoh isi tiap hari besar, untuk pratinjau ?demo=fitri|adha|maulid|hijriah. */
export const DEMO_FESTIVE: Record<FestiveKey, Festive> = {
    fitri: { key: 'fitri', title: 'Selamat Hari Raya Idul Fitri 1448 H', sub: 'Mohon Maaf Lahir & Batin', arabic: 'تَقَبَّلَ اللَّهُ مِنَّا وَمِنْكُمْ' },
    adha: { key: 'adha', title: 'Selamat Hari Raya Idul Adha 1448 H', arabic: 'اللَّهُ أَكْبَرُ اللَّهُ أَكْبَرُ وَلِلَّهِ الْحَمْدُ' },
    maulid: { key: 'maulid', title: 'Maulid Nabi Muhammad ﷺ', arabic: 'اللَّهُمَّ صَلِّ عَلَى سَيِّدِنَا مُحَمَّدٍ' },
    hijriah: { key: 'hijriah', title: 'Selamat Tahun Baru Islam 1449 H', arabic: 'كُلُّ عَامٍ وَأَنْتُمْ بِخَيْرٍ' },
};

// Acak bertetap → posisi butiran & bangunan sama di tiap render.
const seeded = (seed: number) => () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// Lengkung tali (viewBox 100×10): "M0 1 Q25 9 50 4 T100 1". Karena x linear
// terhadap t di kedua segmen, tinggi tali di posisi x bisa dihitung langsung —
// dipakai agar ornamen & lampu benar-benar menggantung DI tali.
const ropeY = (x: number): number => {
    if (x <= 50) {
        const t = x / 50;
        return (1 - t) ** 2 * 1 + 2 * t * (1 - t) * 9 + t * t * 4;
    }
    const t = (x - 50) / 50;
    return (1 - t) ** 2 * 4 + 2 * t * (1 - t) * -1 + t * t * 1;
};

// --- Gradien & pola bersama (sekali per halaman) ------------------------
const SharedDefs: React.FC = () => (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
            <linearGradient id="fd-gold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" className="fd-stop-light" />
                <stop offset="55%" className="fd-stop-gold" />
                <stop offset="100%" className="fd-stop-deep" />
            </linearGradient>
            <radialGradient id="fd-glass" cx="50%" cy="55%" r="65%">
                <stop offset="0%" stopColor="#fffbe8" />
                <stop offset="45%" className="fd-stop-gold" />
                <stop offset="100%" className="fd-stop-a2" />
            </radialGradient>
            <radialGradient id="fd-halo">
                <stop offset="0%" className="fd-stop-gold" stopOpacity="0.55" />
                <stop offset="100%" className="fd-stop-gold" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="fd-shine" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fff" stopOpacity="0.45" />
                <stop offset="45%" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            {/* Anyaman ketupat: kotak-kotak dua warna diputar 45° */}
            <pattern id="fd-weave" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="7" height="7" className="fd-fill-a" />
                <rect width="3.5" height="3.5" className="fd-fill-a2" />
                <rect x="3.5" y="3.5" width="3.5" height="3.5" className="fd-fill-a2" />
            </pattern>
        </defs>
    </svg>
);

// --- Ornamen gantung (viewBox 0 0 60 100, digantung dari titik 30,0) ----

const Ketupat: React.FC = () => (
    <>
        <path className="fd-ribbon a" d="M28 70 C22 80 31 88 24 99" />
        <path className="fd-ribbon b" d="M32 70 C38 79 30 89 37 98" />
        <path d="M30 4 V22" className="fd-cord" />
        <path d="M30 22 L53 46 L30 70 L7 46 Z" fill="url(#fd-weave)" />
        <path d="M30 22 L53 46 L30 70 L7 46 Z" fill="url(#fd-shine)" />
        <path d="M30 22 L53 46 L30 70 L7 46 Z M18.5 34 L41.5 57 M41.5 34 L18.5 57" className="fd-frame" />
        <circle cx="30" cy="22" r="2.4" className="fd-gold" />
    </>
);

const Lantern: React.FC = () => (
    <>
        <circle cx="30" cy="54" r="30" fill="url(#fd-halo)" className="fd-halo" />
        <path d="M30 4 V14" className="fd-cord" />
        <circle cx="30" cy="17" r="3" className="fd-ring" />
        <path d="M19 32 Q30 15 41 32 Z" className="fd-gold" />
        <rect x="17" y="31" width="26" height="4.5" rx="1" className="fd-gold" />
        <path d="M18 35.5 H42 L47 46 V64 L42 74 H18 L13 64 V46 Z" fill="url(#fd-glass)" className="fd-glass" />
        <path d="M18 35.5 H42 L47 46 V64 L42 74 H18 L13 64 V46 Z M13 46 H47 M13 64 H47 M24 35.5 V74 M36 35.5 V74" className="fd-frame" />
        <path d="M30 47 C34 52 35 56 32 60 C31 62 29 62 28 60 C25 56 26 52 30 47 Z" className="fd-flame" />
        <rect x="17" y="74" width="26" height="4.5" rx="1" className="fd-gold" />
        <path d="M23 78.5 L30 90 L37 78.5 Z" className="fd-gold" />
        <path d="M30 90 V97" className="fd-cord" />
        <circle cx="30" cy="98" r="2" className="fd-gold" />
    </>
);

const Crescent: React.FC = () => (
    <>
        <circle cx="30" cy="54" r="28" fill="url(#fd-halo)" className="fd-halo" />
        <path d="M30 4 V30" className="fd-cord" />
        <path d="M36 32 A20 20 0 1 0 36 72 A24 24 0 0 1 36 32 Z" fill="url(#fd-gold)" />
        <path d="M42 45 l2.3 4.7 5.2 .8 -3.8 3.6 .9 5.1 -4.6 -2.4 -4.6 2.4 .9 -5.1 -3.8 -3.6 5.2 -.8 Z" fill="url(#fd-gold)" />
    </>
);

const Star8: React.FC = () => (
    <>
        <circle cx="30" cy="52" r="28" fill="url(#fd-halo)" className="fd-halo" />
        <path d="M30 4 V32" className="fd-cord" />
        <g className="fd-spin">
            <rect x="16" y="38" width="28" height="28" fill="url(#fd-gold)" />
            <rect x="16" y="38" width="28" height="28" fill="url(#fd-gold)" transform="rotate(45 30 52)" />
            <circle cx="30" cy="52" r="8" className="fd-fill-a2" />
            <circle cx="30" cy="52" r="8" className="fd-frame" />
            <circle cx="30" cy="52" r="3" className="fd-gold" />
        </g>
    </>
);

const ORNAMENT: Record<FestiveKey, React.FC[]> = {
    fitri: [Ketupat, Lantern, Ketupat, Star8],
    adha: [Lantern, Crescent, Lantern, Star8],
    maulid: [Star8, Lantern, Crescent, Lantern],
    hijriah: [Crescent, Star8, Lantern, Star8],
};

// Satu untaian: tali + lampu kelap-kelip + ornamen yang tergantung di tali.
const Strand: React.FC<{ festive: FestiveKey; count: number; layer: 'front' | 'back'; offset: number }> = ({ festive, count, layer, offset }) => {
    const pieces = ORNAMENT[festive];
    const bulbs = 26;
    return (
        <div className={`fd-strand is-${layer}`}>
            <svg className="fd-rope" viewBox="0 0 100 10" preserveAspectRatio="none">
                <path d="M0 1 Q 25 9 50 4 T 100 1" />
            </svg>
            {Array.from({ length: bulbs }, (_, i) => {
                const x = (i + 0.5) * (100 / bulbs);
                return (
                    <i
                        key={`b${i}`}
                        className={`fd-bulb c${i % 3}`}
                        style={{ left: `${x}%`, ['--ry' as string]: ropeY(x), animationDelay: `${(i % 6) * -0.35}s` }}
                    />
                );
            })}
            {Array.from({ length: count }, (_, i) => {
                const x = (i + 0.5 + offset) * (100 / count);
                if (x > 100) return null;
                const Piece = pieces[(i + (layer === 'back' ? 1 : 0)) % pieces.length];
                const drop = [0, 2.5, 1, 3, 0.5, 2, 1.5, 3, 0.5, 2.5, 1][i % 11];
                return (
                    <div
                        key={i}
                        className="fd-piece"
                        style={{
                            left: `${x}%`,
                            ['--ry' as string]: ropeY(x),
                            ['--drop' as string]: drop,
                            animationDelay: `${-i * 0.7}s`,
                        }}
                    >
                        <svg viewBox="0 0 60 100"><Piece /></svg>
                    </div>
                );
            })}
        </div>
    );
};

// Butiran cahaya emas yang melayang naik pelan.
const Sparkles: React.FC = () => {
    const dots = useMemo(() => {
        const rnd = seeded(11);
        return Array.from({ length: 34 }, () => ({
            left: rnd() * 100,
            size: 6 + rnd() * 12,
            dur: 14 + rnd() * 14,
            delay: -rnd() * 28,
            sway: (rnd() - 0.5) * 8,
            star: rnd() > 0.45,
        }));
    }, []);
    return (
        <div className="fd-sparkles" aria-hidden="true">
            {dots.map((d, i) => (
                <span
                    key={i}
                    style={{
                        left: `${d.left}%`,
                        width: d.size, height: d.size,
                        animationDuration: `${d.dur}s`,
                        animationDelay: `${d.delay}s`,
                        ['--sway' as string]: `${d.sway}vw`,
                    }}
                >
                    {d.star
                        ? <svg viewBox="0 0 10 10"><path d="M5 0 L6 4 L10 5 L6 6 L5 10 L4 6 L0 5 L4 4 Z" /></svg>
                        : <i />}
                </span>
            ))}
        </div>
    );
};

// Siluet kubah & menara di tepi bawah layar, jendelanya menyala.
const Skyline: React.FC = () => {
    const houses = useMemo(() => {
        const rnd = seeded(5);
        // Lebar 1800 (≈ rasio 16:9 pada tinggi 15vh) → masjid utama di tengah (700–1100).
        return Array.from({ length: 24 }, (_, i) => {
            const x = i * 78 + rnd() * 30 - 20;
            return { x, w: 50 + rnd() * 40, h: 22 + rnd() * 26, dome: rnd() > 0.55 };
        }).filter(h => h.x < 690 || h.x > 1080);
    }, []);

    return (
        <svg className="fd-skyline" viewBox="0 0 1800 160" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
            <g className="fd-sky-back">
                {houses.map((s, i) => (
                    <g key={i}>
                        <rect x={s.x} y={160 - s.h} width={s.w} height={s.h} />
                        {s.dome && <ellipse cx={s.x + s.w / 2} cy={160 - s.h} rx={s.w * 0.32} ry={s.w * 0.3} />}
                        <rect x={s.x + s.w * 0.3} y={160 - s.h * 0.6} width="5" height="8" className="fd-win" style={{ animationDelay: `${-i * 0.9}s` }} />
                    </g>
                ))}
            </g>
            {/* Masjid utama di tengah */}
            <g className="fd-sky-front" transform="translate(300 0)">
                <rect x="470" y="104" width="260" height="56" />
                <path d="M520 106 C520 52 568 40 600 18 C632 40 680 52 680 106 Z" />
                <path d="M600 18 V6" className="fd-sky-line" />
                <path d="M604 -2 a5 5 0 1 0 0 8 a4 4 0 1 1 0 -8" className="fd-sky-moon" />
                <ellipse cx="500" cy="106" rx="26" ry="24" />
                <ellipse cx="700" cy="106" rx="26" ry="24" />
                <rect x="438" y="44" width="16" height="116" />
                <path d="M436 46 L446 14 L456 46 Z" />
                <rect x="746" y="44" width="16" height="116" />
                <path d="M744 46 L754 14 L764 46 Z" />
                <path d="M586 160 V134 a14 14 0 0 1 28 0 V160 Z" className="fd-win door" />
                {[500, 535, 665, 700].map((x, i) => (
                    <path key={x} d={`M${x - 6} 150 V134 a6 6 0 0 1 12 0 V150 Z`} className="fd-win" style={{ animationDelay: `${-i * 1.3}s` }} />
                ))}
                <rect x="443" y="70" width="6" height="10" className="fd-win" />
                <rect x="751" y="70" width="6" height="10" className="fd-win" style={{ animationDelay: '-2s' }} />
            </g>
        </svg>
    );
};

// Sambutan pembuka: ucapan besar di tengah layar sesaat setelah halaman dibuka,
// lalu memudar ke spanduk biasa.
const Splash: React.FC<{ festive: Festive }> = ({ festive }) => {
    const [show, setShow] = useState(true);
    useEffect(() => {
        const t = setTimeout(() => setShow(false), 7000);
        return () => clearTimeout(t);
    }, []);
    if (!show) return null;
    return (
        <div className="fd-splash" aria-hidden="true">
            <div className="fd-splash-rays" />
            <div className="fd-splash-arabic" lang="ar" dir="rtl">{festive.arabic}</div>
            <div className="fd-splash-title">{festive.title}</div>
            {festive.sub && <div className="fd-splash-sub">{festive.sub}</div>}
        </div>
    );
};

// Dekorasi hari besar: dua lapis untaian, butiran cahaya, siluet masjid, dan
// sambutan pembuka. Murni dekorasi — tanpa pointer events.
const FestiveDecor: React.FC<{ festive: Festive }> = ({ festive }) => (
    <div className={`festive fd-${festive.key}`}>
        <SharedDefs />
        <Skyline />
        <Sparkles />
        <div className="festive-garland" aria-hidden="true">
            <Strand festive={festive.key} count={9} layer="back" offset={0.5} />
            <Strand festive={festive.key} count={9} layer="front" offset={0} />
        </div>
        <Splash festive={festive} />
    </div>
);

const Rosette: React.FC = () => (
    <svg className="fd-rosette" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="9" y="9" width="22" height="22" fill="url(#fd-gold)" />
        <rect x="9" y="9" width="22" height="22" fill="url(#fd-gold)" transform="rotate(45 20 20)" />
        <circle cx="20" cy="20" r="5" className="fd-fill-a2" />
    </svg>
);

// Spanduk ucapan. Dirender di dalam grid: di layar lebar melayang di tengah
// bawah (fixed), di HP ikut alur halaman paling atas agar tidak menutupi kartu.
export const FestiveBanner: React.FC<{ festive: Festive }> = ({ festive }) => (
    <div className={`festive-banner fd-${festive.key}`} role="note">
        <Rosette />
        <span className="festive-arabic" lang="ar" dir="rtl">{festive.arabic}</span>
        <span className="festive-text">
            <strong>{festive.title}</strong>
            {festive.sub && <small>{festive.sub}</small>}
        </span>
        <Rosette />
    </div>
);

export default FestiveDecor;
