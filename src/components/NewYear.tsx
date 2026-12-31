import React, { useMemo } from 'react';

const COUNTDOWN_SEC = 30;
/** Detik terakhir yang angkanya berwarna emas. */
const FINAL_SEC = 10;
const CELEBRATE_SEC = 20;

type Phase = 'countdown' | 'celebrate' | 'day';

export interface NewYearState {
    phase: Phase;
    /** Tahun yang disambut. */
    year: number;
    /** Sisa detik, hanya saat 'countdown'. */
    left: number;
}

// Pergantian tahun Masehi: 30 detik terakhir → perayaan 20 detik → spanduk
// sepanjang 1 Januari. Di luar itu null, jadi hilang sendiri.
export const newYearOf = (d: Date): NewYearState | null => {
    const sec = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
    if (d.getMonth() === 11 && d.getDate() === 31) {
        const left = 24 * 3600 - sec;
        return left <= COUNTDOWN_SEC ? { phase: 'countdown', year: d.getFullYear() + 1, left } : null;
    }
    if (d.getMonth() === 0 && d.getDate() === 1) {
        return { phase: sec < CELEBRATE_SEC ? 'celebrate' : 'day', year: d.getFullYear(), left: 0 };
    }
    return null;
};

/** 23:55–00:01: halaman tidak boleh memuat ulang sendiri. */
export const isNewYearMoment = (d: Date): boolean =>
    (d.getMonth() === 11 && d.getDate() === 31 && d.getHours() === 23 && d.getMinutes() >= 55)
    || (d.getMonth() === 0 && d.getDate() === 1 && d.getHours() === 0 && d.getMinutes() === 0);

// Titik ledak (persen layar), jeda mulai, dan radius (vmin). Menghindari
// bagian tengah supaya angka tahun tetap terbaca.
const BURSTS = [
    { x: 20, y: 28, delay: 0, r: 20, tone: 'gold' },
    { x: 80, y: 24, delay: 0.7, r: 22, tone: 'sky' },
    { x: 50, y: 14, delay: 1.5, r: 17, tone: 'light' },
    { x: 12, y: 58, delay: 2.2, r: 15, tone: 'sky' },
    { x: 88, y: 56, delay: 2.8, r: 16, tone: 'gold' },
    { x: 33, y: 17, delay: 3.4, r: 15, tone: 'light' },
    { x: 68, y: 18, delay: 4, r: 18, tone: 'gold' },
];
// Jangkauan & kemiringan tiap percikan dibuat tak seragam (pola tetap, bukan
// acak) supaya ledakannya terlihat alami, bukan lingkaran sempurna.
const reach = (k: number, burst: number) => 0.45 + (((k * 7 + burst * 5) % 11) / 10) * 0.6;
const angle = (k: number, burst: number, total: number) => (k * 360) / total + (((k * 5 + burst * 3) % 7) - 3) * 2;

const Burst: React.FC<{ index: number; tone: string; sparks: number; style: React.CSSProperties }> = ({ index, tone, sparks, style }) => (
    <div className={`ny-burst is-${tone}`} style={style}>
        <i className="ny-rocket" />
        <i className="ny-core" />
        <div className="ny-fall">
            {Array.from({ length: sparks }, (_, k) => (
                <span key={k} style={{ transform: `rotate(${angle(k, index, sparks)}deg)`, ['--k' as string]: reach(k, index) }}><i /></span>
            ))}
        </div>
    </div>
);

const Fireworks: React.FC = () => (
    <div className="ny-fireworks">
        {BURSTS.map((b, i) => (
            <Burst
                key={i}
                index={i}
                tone={b.tone}
                sparks={26}
                style={{ left: `${b.x}%`, top: `${b.y}%`, ['--d' as string]: `${b.delay}s`, ['--r' as string]: `${b.r}vmin` }}
            />
        ))}
    </div>
);

// Hanya angka yang berubah yang bergulir (2026 → 2027: cukup angka terakhir).
const YearRoll: React.FC<{ year: number }> = ({ year }) => {
    const prev = String(year - 1);
    return (
        <div className="ny-year">
            {String(year).split('').map((ch, i) => (
                <span key={i} className={`ny-digit ${ch !== prev[i] ? 'is-rolling' : ''}`}>
                    {ch !== prev[i] && <span className="ny-old">{prev[i]}</span>}
                    <span className="ny-new">{ch}</span>
                </span>
            ))}
        </div>
    );
};

interface NewYearProps {
    now: Date;
    /** Adzan/tarhim/doa berjalan → perayaan mengalah. */
    suppressed: boolean;
}

export const NewYearOverlay: React.FC<NewYearProps> = ({ now, suppressed }) => {
    const state = newYearOf(now);
    if (!state || state.phase === 'day' || suppressed) return null;

    if (state.phase === 'countdown') {
        return (
            <div className="ny-overlay is-countdown" aria-hidden="true">
                <span className="ny-kicker">Menuju {state.year}</span>
                {/* key = detik → denyut terputar ulang tiap detik */}
                <span className={`ny-count ${state.left <= FINAL_SEC ? 'is-final' : ''}`} key={state.left}>{state.left}</span>
            </div>
        );
    }

    return (
        <div className="ny-overlay is-celebrate" role="status">
            <Fireworks />
            <span className="ny-kicker">Selamat Tahun Baru</span>
            <YearRoll year={state.year} />
            <span className="ny-wish">Semoga menjadi tahun yang penuh berkah</span>
        </div>
    );
};

// Kembang api kecil di kiri-kanan spanduk (em, jadi ikut ukuran spanduk).
const BANNER_BURSTS = [
    { side: 'left', x: -2, y: -0.6, delay: 0, tone: 'gold' },
    { side: 'left', x: -4.4, y: 1.2, delay: 1.7, tone: 'sky' },
    { side: 'right', x: -2, y: -0.4, delay: 0.9, tone: 'light' },
    { side: 'right', x: -4.4, y: 1.4, delay: 2.8, tone: 'gold' },
] as const;

// Spanduk sepanjang 1 Januari: angka tahun emas, panel berkilau, kembang api kecil.
export const NewYearBanner: React.FC<{ now: Date }> = ({ now }) => {
    const state = newYearOf(now);
    if (!state || state.phase === 'countdown') return null;
    return (
        <div className="ny-banner" role="note">
            <div className="ny-banner-fireworks" aria-hidden="true">
                {BANNER_BURSTS.map((b, i) => (
                    <Burst
                        key={i}
                        index={i}
                        tone={b.tone}
                        sparks={16}
                        style={{ [b.side]: `${b.x}em`, top: `${b.y}em`, ['--d' as string]: `${b.delay}s` }}
                    />
                ))}
            </div>
            <div className="ny-panel">
                <span className="ny-banner-year">{state.year}</span>
                <span className="ny-banner-text">
                    <strong>Selamat Tahun Baru</strong>
                    <small>Semoga menjadi tahun penuh berkah</small>
                </span>
            </div>
        </div>
    );
};

// Pratinjau ?demo=tahunbaru: waktu digeser sehingga hitung mundur
// mulai ±3 detik setelah halaman dibuka. Hanya dipakai komponen di file ini, bukan jam aplikasi.
export const useNewYearClock = (now: Date, preview: boolean): Date => {
    const offset = useMemo(() => {
        const t = new Date();
        return new Date(t.getFullYear() + 1, 0, 1).getTime() - (t.getTime() + (COUNTDOWN_SEC + 3) * 1000);
    }, []);
    return preview ? new Date(now.getTime() + offset) : now;
};
