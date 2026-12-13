import { useEffect, useState } from 'react';
import type { WeatherKind } from '../components/WeatherIcon';
import { runUntilSuccess } from './retry';

const REFRESH_MS = 30 * 60 * 1000;

export interface WeatherData {
    kind: WeatherKind;
    desc: string;
    temp: number;
    isDay: boolean;
    uv: number | null;
    aqi: number | null;
}

const describe = (weatherCode: number): { desc: string; kind: WeatherKind } => {
    if (weatherCode >= 1 && weatherCode <= 3) return { desc: "Berawan", kind: "partly" };
    if (weatherCode >= 45 && weatherCode <= 48) return { desc: "Kabut", kind: "fog" };
    if (weatherCode >= 51 && weatherCode <= 67) return { desc: "Gerimis", kind: "drizzle" };
    if (weatherCode >= 71 && weatherCode <= 77) return { desc: "Salju", kind: "snow" };
    if (weatherCode >= 80 && weatherCode <= 99) return { desc: "Hujan/Badai", kind: "storm" };
    return { desc: "Cerah", kind: "clear" };
};

// Cuaca saat ini + UV + kualitas udara (Open-Meteo), diperbarui tiap 30 menit.
// Dipakai bersama oleh kartu cuaca, latar cuaca, dan doa sesuai momen — jadi
// cukup satu kali ambil data untuk semuanya.
export const useWeather = (coords: { lat: number; lon: number } | null): WeatherData | null => {
    const [data, setData] = useState<WeatherData | null>(null);

    useEffect(() => {
        if (!coords) return;
        const { lat, lon } = coords;
        let alive = true;
        let lastSuccess = 0;
        let cancel = () => {};

        const fetchWeather = async () => {
            const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,uv_index,is_day`;
            const airUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi`;

            // Cuaca & kualitas udara diambil terpisah: kalau salah satu gagal, yang lain tetap tampil.
            const [weatherRes, airRes] = await Promise.allSettled([
                fetch(weatherUrl).then(r => r.json()),
                fetch(airUrl).then(r => r.json()),
            ]);

            if (!alive) return;
            if (weatherRes.status === 'rejected') console.error("Gagal mengambil data cuaca:", weatherRes.reason);
            if (airRes.status === 'rejected') console.error("Gagal mengambil kualitas udara:", airRes.reason);

            const current = weatherRes.status === 'fulfilled' ? weatherRes.value.current : null;
            const aqiValue = airRes.status === 'fulfilled' ? airRes.value.current?.us_aqi : undefined;

            setData(prev => {
                if (!current && !prev) return null;
                const base = current
                    ? {
                        ...describe(current.weather_code),
                        temp: current.temperature_2m,
                        isDay: current.is_day !== 0,
                        uv: typeof current.uv_index === 'number' ? current.uv_index : null,
                    }
                    : { kind: prev!.kind, desc: prev!.desc, temp: prev!.temp, isDay: prev!.isDay, uv: prev!.uv };
                return { ...base, aqi: typeof aqiValue === 'number' ? aqiValue : prev?.aqi ?? null };
            });

            // Yang berhasil sudah tampil; lempar error supaya sisanya dicoba lagi.
            if (!current || typeof aqiValue !== 'number') throw new Error('Data cuaca belum lengkap');
        };

        const refresh = () => {
            cancel();
            cancel = runUntilSuccess(fetchWeather, () => { lastSuccess = Date.now(); });
        };
        // Timer browser dibekukan saat HP terkunci → cek lagi ketika layar dibuka.
        const onVisible = () => {
            if (document.visibilityState === 'visible' && Date.now() - lastSuccess >= REFRESH_MS) refresh();
        };

        refresh();
        const interval = setInterval(refresh, REFRESH_MS);
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            alive = false;
            cancel();
            clearInterval(interval);
            document.removeEventListener('visibilitychange', onVisible);
        };
    }, [coords?.lat, coords?.lon]);

    return data;
};
