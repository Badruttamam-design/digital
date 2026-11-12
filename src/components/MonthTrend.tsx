import React, { useEffect, useState } from 'react';
import { fetchPrayerCalendar } from '../services/prayerService';
import type { DayTimings } from '../services/prayerService';
import { MONTH_NAMES } from '../constants';

// "03:41 (WIB)" → menit sejak tengah malam. toSeconds() tidak bisa dipakai:
// akhiran " (WIB)" membuat menitnya NaN.
const toMinutes = (t: string): number => {
    const m = t.match(/(\d{1,2}):(\d{2})/);
    return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
};

const fmt = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

const W = 100;
const H = 30;
const PAD = 3;

interface RowProps {
    label: string;
    values: number[];
    today: number; // indeks hari ini (0-based)
    monthName: string;
}

// Satu deret = satu grafik kecil dengan skala y sendiri. Subuh (~03:40) dan
// Maghrib (~17:30) sengaja dipisah — satu grafik dua sumbu menyesatkan.
const TrendRow: React.FC<RowProps> = ({ label, values, today, monthName }) => {
    const [hover, setHover] = useState<number | null>(null);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = Math.max(max - min, 1);
    const x = (i: number) => (values.length === 1 ? W / 2 : (i / (values.length - 1)) * W);
    const y = (v: number) => H - PAD - ((v - min) / span) * (H - PAD * 2);
    const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(2)} ${y(v).toFixed(2)}`).join(' ');
    const area = `${line} L${W} ${H} L0 ${H} Z`;

    const shown = hover ?? today;
    const delta = values[values.length - 1] - values[0];
    const trend = delta === 0 ? 'tetap' : `${delta > 0 ? 'mundur' : 'maju'} ${Math.abs(delta)} mnt`;

    const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        const i = Math.round(((e.clientX - r.left) / r.width) * (values.length - 1));
        setHover(Math.min(Math.max(i, 0), values.length - 1));
    };

    return (
        <div className="trend-row">
            <div className="trend-head">
                <span className="trend-label">{label}</span>
                <span className="trend-value">
                    {hover !== null ? <>{hover + 1} {monthName} · </> : null}
                    <b>{fmt(values[shown])}</b>
                </span>
            </div>
            <div
                className="trend-plot"
                onPointerMove={onMove}
                onPointerLeave={() => setHover(null)}
                role="img"
                aria-label={`${label} bulan ${monthName}: ${fmt(values[0])} di awal bulan, ${fmt(values[values.length - 1])} di akhir bulan`}
            >
                <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
                    <path className="trend-area" d={area} />
                    <path className="trend-line" d={line} vectorEffect="non-scaling-stroke" />
                </svg>
                {/* Titik & garis bantu sebagai HTML agar tetap bulat walau SVG diregangkan. */}
                {hover !== null && <i className="trend-cross" style={{ left: `${x(hover)}%` }} />}
                <i
                    className={`trend-dot ${hover !== null ? 'is-hover' : ''}`}
                    style={{ left: `${x(shown)}%`, top: `${(y(values[shown]) / H) * 100}%` }}
                />
            </div>
            <div className="trend-foot">
                <span>{fmt(values[0])}</span>
                <span className="trend-delta">{trend} sebulan</span>
                <span>{fmt(values[values.length - 1])}</span>
            </div>
        </div>
    );
};

// Jadwal sebulan berjalan, diambil sekali per bulan & lokasi. Dipakai dua kartu
// grafik (sidebar kanan di layar lebar, carousel di HP) tanpa fetch dobel.
export const useMonthTimings = (coords: { lat: number; lon: number } | null, now: Date): DayTimings[] | null => {
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const [days, setDays] = useState<DayTimings[] | null>(null);

    useEffect(() => {
        if (!coords) return;
        let alive = true;
        setDays(null);
        fetchPrayerCalendar(year, month, coords.lat, coords.lon)
            .then(d => { if (alive) setDays(d); })
            .catch(err => console.error('Gagal mengambil jadwal sebulan:', err));
        return () => { alive = false; };
    }, [year, month, coords?.lat, coords?.lon]);

    return days;
};

// Kartu "Pergeseran Jadwal": kurva Subuh & Maghrib sepanjang bulan berjalan.
const MonthTrend: React.FC<{ days: DayTimings[] | null; now: Date; className?: string }> = ({ days, now, className = '' }) => {
    if (!days || days.length === 0) return null;

    const fajr = days.map(d => toMinutes(d.timings.Fajr));
    const maghrib = days.map(d => toMinutes(d.timings.Maghrib));
    if (fajr.some(isNaN) || maghrib.some(isNaN)) return null;

    const todayIdx = Math.min(now.getDate() - 1, days.length - 1);
    const monthName = MONTH_NAMES[now.getMonth()];

    return (
        <div className={`zen-meta-item trend-card ${className}`}>
            <span className="label">Pergeseran Jadwal · {monthName}</span>
            <div className="content trend-content">
                <TrendRow label="Subuh" values={fajr} today={todayIdx} monthName={monthName} />
                <TrendRow label="Maghrib" values={maghrib} today={todayIdx} monthName={monthName} />
            </div>
        </div>
    );
};

export default MonthTrend;
