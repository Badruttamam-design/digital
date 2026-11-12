import React, { useMemo } from 'react';
import { moonLitPath } from '../utils/astro';
import { sunPosition, moonState } from '../utils/sunMoon';
import type { WeatherKind } from './WeatherIcon';

const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1);
const smoothstep = (a: number, b: number, v: number) => {
    const t = clamp01((v - a) / (b - a));
    return t * t * (3 - 2 * t);
};

// Posisi langit → posisi layar. Ufuk = tepi bawah layar.
// x: komponen timur–barat sebenarnya (cos alt × sin azimut): timur di kiri,
//    barat di kanan. Bukan azimut mentah — di Indonesia matahari siang lewat
//    hampir di zenit, azimutnya berputar cepat dan benda langit akan "melompat".
// y: makin tinggi altitudenya makin ke atas; puncak langit ±12% dari atas.
const toScreen = (alt: number, az: number) => {
    const a = (Math.max(alt, -10) * Math.PI) / 180;
    return {
        x: 50 + 46 * Math.cos(a) * Math.sin((az * Math.PI) / 180),
        y: 100 - 88 * Math.sin(a) - 3,
    };
};

// Opacity benda langit di dekat ufuk: memudar saat tenggelam.
const horizonFade = (alt: number) => smoothstep(-3, 2, alt);

// "?jam=17:40" → pratinjau langit pada jam itu (hari ini). Hanya memengaruhi latar.
const previewTime = (): { h: number; m: number } | null => {
    const v = new URLSearchParams(window.location.search).get('jam');
    const match = v?.match(/^(\d{1,2})[:.](\d{2})$/);
    return match ? { h: Number(match[1]), m: Number(match[2]) } : null;
};

interface SkyBodiesProps {
    lat: number;
    lon: number;
    now: Date;
    weather?: WeatherKind;
}

// Matahari & bulan di posisi aslinya + cahaya fajar/senja di ufuk.
// Dihitung ulang tiap menit (gerak sebenarnya ±0,25°/menit — tak perlu tiap detik).
const SkyBodies: React.FC<SkyBodiesProps> = ({ lat, lon, now, weather }) => {
    const minuteKey = Math.floor(now.getTime() / 60000);

    const sky = useMemo(() => {
        const preview = previewTime();
        const t = new Date(now);
        if (preview) t.setHours(preview.h, preview.m, 0, 0);

        const sun = sunPosition(t, lat, lon);
        const moon = moonState(t, lat, lon);

        // Cahaya ufuk: kuat saat matahari antara -14° dan +6°, puncak di sekitar ufuk.
        const strength = smoothstep(-16, -8, sun.altitude) * (1 - smoothstep(3, 10, sun.altitude));
        // Hangat (jingga-merah) dekat ufuk, ungu-biru saat matahari makin dalam di bawah ufuk.
        const warmth = smoothstep(-9, 1, sun.altitude);
        // Pagi (matahari di timur, azimut negatif) vs sore.
        const morning = sun.azimuth < 0;

        return { sun, moon, strength, warmth, morning };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [minuteKey, lat, lon]);

    const { sun, moon, strength, warmth, morning } = sky;
    const sunPos = toScreen(sun.altitude, sun.azimuth);
    const moonPos = toScreen(moon.altitude, moon.azimuth);

    // Hujan/awan tebal meredupkan benda langit.
    const veil = weather === 'storm' || weather === 'drizzle' ? 0.25 : weather === 'fog' ? 0.4 : weather === 'partly' ? 0.75 : 1;
    // Bulan siang hari tampak pucat.
    const moonDay = sun.altitude > 0 ? 0.35 : 1;

    // Sisi terang bulan: moonLitPath meletakkannya di kanan (membesar) / kiri (mengecil);
    // diputar agar menghadap arah sebenarnya relatif zenit.
    const base = moon.phase < 0.5 ? -90 : 90;
    const moonRotate = base - moon.limbFromZenith;
    const R = 40;

    return (
        <div
            className="sky-bodies"
            aria-hidden="true"
            style={{
                ['--hz-strength' as string]: strength.toFixed(3),
                ['--hz-warm' as string]: `${Math.round(warmth * 100)}%`,
                ['--hz-x' as string]: `${(morning ? Math.min(sunPos.x, 45) : Math.max(sunPos.x, 55)).toFixed(1)}%`,
            }}
        >
            {/* Cahaya fajar / senja dari tepi bawah */}
            {strength > 0.01 && <div className={`sky-horizon ${morning ? 'is-dawn' : 'is-dusk'}`} />}

            {sun.altitude > -3 && (
                <div
                    className="sky-sun"
                    style={{
                        left: `${sunPos.x}%`,
                        top: `${sunPos.y}%`,
                        opacity: horizonFade(sun.altitude) * veil,
                        // Dekat ufuk matahari memerah.
                        ['--sun-warm' as string]: `${Math.round((1 - smoothstep(2, 20, sun.altitude)) * 100)}%`,
                    }}
                >
                    <i className="sky-sun-glow" />
                    <i className="sky-sun-disc" />
                </div>
            )}

            {moon.altitude > -3 && (
                <div
                    className="sky-moon"
                    style={{
                        left: `${moonPos.x}%`,
                        top: `${moonPos.y}%`,
                        opacity: horizonFade(moon.altitude) * veil * moonDay,
                    }}
                >
                    <i className="sky-moon-glow" style={{ opacity: 0.15 + 0.85 * moon.fraction }} />
                    <svg viewBox="-50 -50 100 100" style={{ transform: `translate(-50%, -50%) rotate(${moonRotate.toFixed(1)}deg)` }}>
                        <defs>
                            <radialGradient id="skyMoonLit" cx="40%" cy="35%" r="75%">
                                <stop offset="0%" stopColor="#fffdf5" />
                                <stop offset="70%" stopColor="#f1e3c3" />
                                <stop offset="100%" stopColor="#cbb58b" />
                            </radialGradient>
                        </defs>
                        <circle r={R} className="sky-moon-dark" />
                        <path d={moonLitPath(moon.phase, R)} fill="url(#skyMoonLit)" />
                    </svg>
                </div>
            )}
        </div>
    );
};

export default SkyBodies;
