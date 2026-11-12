import React from 'react';
import WeatherIcon from './WeatherIcon';
import type { WeatherData } from '../utils/useWeather';

// Kartu cuaca. Datanya diambil sekali di App (useWeather) karena juga dipakai
// latar cuaca dan doa sesuai momen.
interface WeatherProps {
    data: WeatherData | null;
}

interface Level {
    label: string;
    color: string;
}

// Kategori AQI (skala US EPA).
const aqiLevel = (aqi: number): Level => {
    if (aqi <= 50) return { label: "Baik", color: "#4ade80" };
    if (aqi <= 100) return { label: "Sedang", color: "#facc15" };
    if (aqi <= 150) return { label: "Tdk Sehat (Sensitif)", color: "#fb923c" };
    if (aqi <= 200) return { label: "Tidak Sehat", color: "#f87171" };
    if (aqi <= 300) return { label: "Sangat Tdk Sehat", color: "#c084fc" };
    return { label: "Berbahaya", color: "#be123c" };
};

// Kategori indeks UV (WHO).
const uvLevel = (uv: number): Level => {
    if (uv < 3) return { label: "Rendah", color: "#4ade80" };
    if (uv < 6) return { label: "Sedang", color: "#facc15" };
    if (uv < 8) return { label: "Tinggi", color: "#fb923c" };
    if (uv < 11) return { label: "Sangat Tinggi", color: "#f87171" };
    return { label: "Ekstrem", color: "#c084fc" };
};

const Weather: React.FC<WeatherProps> = ({ data }) => {
    const weatherInfo = data;
    const uv = data?.uv ?? null;
    const aqi = data?.aqi ?? null;

    const uvInfo = uv !== null ? uvLevel(uv) : null;
    const aqiInfo = aqi !== null ? aqiLevel(aqi) : null;

    return (
        <div id="weather-info" className="weather-hud">
            {weatherInfo && (
                <div className="weather-main">
                    <span className="weather-cond">
                        <WeatherIcon kind={weatherInfo.kind} isDay={weatherInfo.isDay} />
                        {weatherInfo.desc}
                    </span>
                    <span className="weather-sep">|</span>
                    <span>{weatherInfo.temp}°C</span>
                </div>
            )}
            {(uvInfo || aqiInfo) && (
                <div className="weather-extra">
                    {uvInfo && (
                        <span className="weather-chip">
                            <i className="weather-dot" style={{ background: uvInfo.color }} />
                            UV {Math.round(uv!)} · {uvInfo.label}
                        </span>
                    )}
                    {aqiInfo && (
                        <span className="weather-chip">
                            {/* Berdenyut pelan mulai kategori "Tidak Sehat" (>150) sebagai peringatan halus. */}
                            <i
                                className={`weather-dot ${aqi! > 150 ? 'pulse' : ''}`}
                                style={{ background: aqiInfo.color, color: aqiInfo.color }}
                            />
                            Udara {aqi} · {aqiInfo.label}
                        </span>
                    )}
                </div>
            )}
        </div>
    );
};

export default Weather;
