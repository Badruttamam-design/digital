import { useEffect, useState } from 'react';
import { fetchLocationName } from '../services/prayerService';
import { runUntilSuccess } from './retry';

export interface Coords { lat: number; lon: number }

const CHECK_MS = 10 * 60 * 1000;
const RETRY_MS = 30 * 1000;
// ±1,1 km. Di bawah ini dianggap getaran GPS, bukan perpindahan.
const MOVE_DEG = 0.01;

// Lokasi yang selalu segar: dicek tiap 10 menit dan saat layar dibuka kembali.
// `coords` hanya berganti kalau benar-benar berpindah, sehingga cuaca & jadwal
// (yang bergantung padanya) tidak diambil ulang tanpa perlu.
export const useLiveLocation = () => {
    const [coords, setCoords] = useState<Coords | null>(null);
    const [location, setLocation] = useState('Mendeteksi Lokasi...');

    useEffect(() => {
        if (!navigator.geolocation) {
            setLocation('Lokasi tidak dapat diakses');
            return;
        }

        let alive = true;
        let known = false;
        let denied = false;
        let pending = false;
        let lastCheck = 0;
        let retryTimer: number | undefined;
        let permission: PermissionStatus | undefined;

        const check = () => {
            if (pending || denied) return;
            pending = true;
            lastCheck = Date.now();
            clearTimeout(retryTimer);

            navigator.geolocation.getCurrentPosition(
                ({ coords: { latitude, longitude } }) => {
                    pending = false;
                    if (!alive) return;
                    known = true;
                    setCoords(prev =>
                        prev && Math.abs(prev.lat - latitude) <= MOVE_DEG && Math.abs(prev.lon - longitude) <= MOVE_DEG
                            ? prev
                            : { lat: latitude, lon: longitude }
                    );
                },
                (error) => {
                    pending = false;
                    if (!alive) return;
                    console.error('Gagal membaca lokasi:', error);
                    // Izin ditolak: jangan dicoba terus (memunculkan dialog izin
                    // berulang). Dilanjutkan saat izinnya diberikan.
                    denied = error.code === error.PERMISSION_DENIED;
                    if (known) return; // lokasi lama tetap dipakai
                    setLocation('Lokasi tidak dapat diakses');
                    if (!denied) retryTimer = window.setTimeout(check, RETRY_MS);
                },
                { timeout: 30_000, maximumAge: 60_000 }
            );
        };

        const onVisible = () => {
            if (document.visibilityState === 'visible' && (!known || Date.now() - lastCheck >= CHECK_MS)) check();
        };
        const onPermission = () => {
            if (permission?.state !== 'granted') return;
            denied = false;
            check();
        };

        check();
        const interval = setInterval(check, CHECK_MS);
        document.addEventListener('visibilitychange', onVisible);
        navigator.permissions?.query({ name: 'geolocation' }).then(p => {
            if (!alive) return;
            permission = p;
            p.addEventListener('change', onPermission);
        }).catch(() => { /* browser tanpa Permissions API */ });

        return () => {
            alive = false;
            clearInterval(interval);
            clearTimeout(retryTimer);
            document.removeEventListener('visibilitychange', onVisible);
            permission?.removeEventListener('change', onPermission);
        };
    }, []);

    // Nama tempat menyusul koordinat; sementara gagal, koordinatnya yang tampil.
    useEffect(() => {
        if (!coords) return;
        return runUntilSuccess(
            () => fetchLocationName(coords.lat, coords.lon),
            setLocation,
            err => {
                console.error('Gagal mengambil nama lokasi:', err);
                setLocation(`Lat: ${coords.lat.toFixed(2)}, Lon: ${coords.lon.toFixed(2)}`);
            }
        );
    }, [coords]);

    return { coords, location };
};
