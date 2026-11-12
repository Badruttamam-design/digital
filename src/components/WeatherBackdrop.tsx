import React, { useMemo } from 'react';
import type { WeatherKind } from './WeatherIcon';

// Acak bertetap (mulberry32): posisi rintik/bintang sama tiap render, jadi
// tidak "meloncat" saat komponen dirender ulang tiap detik.
const seeded = (seed: number) => () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

type Layer = 'rain' | 'snow' | 'clouds' | 'stars';

// Cuaca → lapisan latar. Hujan/gerimis/badai = rintik; berawan/kabut = awan;
// malam yang cerah atau berawan tipis = bintang.
const layersFor = (kind: WeatherKind, isDay: boolean): Layer[] => {
    const layers: Layer[] = [];
    if (kind === 'drizzle' || kind === 'storm') layers.push('rain');
    if (kind === 'snow') layers.push('snow');
    if (kind === 'partly' || kind === 'fog') layers.push('clouds');
    if (!isDay && (kind === 'clear' || kind === 'partly')) layers.push('stars');
    return layers;
};

// Latar yang mengikuti cuaca asli. Di belakang semua konten, tanpa pointer events.
// Hanya transform & opacity yang dianimasikan (tanpa filter blur — sumber kedip
// yang dulu sudah dibuang dari bg-mesh).
const WeatherBackdrop: React.FC<{ kind: WeatherKind; isDay: boolean }> = ({ kind, isDay }) => {
    const layers = layersFor(kind, isDay);
    const heavy = kind === 'storm';

    const drops = useMemo(() => {
        const rnd = seeded(7);
        return Array.from({ length: 70 }, () => ({
            left: rnd() * 100,
            delay: -rnd() * 2,
            dur: 0.9 + rnd() * 0.7,
            len: 0.6 + rnd() * 0.8,
            op: 0.25 + rnd() * 0.35,
        }));
    }, []);

    const stars = useMemo(() => {
        const rnd = seeded(42);
        return Array.from({ length: 60 }, () => ({
            left: rnd() * 100,
            top: rnd() * 70,
            size: 1 + rnd() * 1.8,
            delay: -rnd() * 6,
            dur: 3 + rnd() * 4,
        }));
    }, []);

    if (layers.length === 0) return null;

    return (
        <div className={`wx-backdrop ${heavy ? 'is-heavy' : ''}`} aria-hidden="true">
            {layers.includes('stars') && (
                <div className="wx-stars">
                    {stars.map((s, i) => (
                        <i
                            key={i}
                            style={{
                                left: `${s.left}%`, top: `${s.top}%`,
                                width: s.size, height: s.size,
                                animationDelay: `${s.delay}s`, animationDuration: `${s.dur}s`,
                            }}
                        />
                    ))}
                </div>
            )}

            {layers.includes('clouds') && (
                <div className={`wx-clouds ${kind === 'fog' ? 'is-fog' : ''}`}>
                    <i className="c0" /><i className="c1" /><i className="c2" /><i className="c3" />
                </div>
            )}

            {(layers.includes('rain') || layers.includes('snow')) && (
                <div className={layers.includes('snow') ? 'wx-snow' : 'wx-rain'}>
                    {/* Gerimis cukup separuh rintik; badai penuh. */}
                    {drops.slice(0, kind === 'drizzle' ? 35 : drops.length).map((d, i) => (
                        <i
                            key={i}
                            style={{
                                left: `${d.left}%`,
                                opacity: d.op,
                                animationDelay: `${d.delay * (layers.includes('snow') ? 4 : 1)}s`,
                                animationDuration: `${d.dur * (layers.includes('snow') ? 6 : 1)}s`,
                                ['--len' as string]: d.len,
                            }}
                        />
                    ))}
                </div>
            )}

            {/* Badai: kilat sangat halus sesekali (bukan kedip terang — aman untuk mata). */}
            {heavy && <div className="wx-flash" />}
        </div>
    );
};

export default WeatherBackdrop;
