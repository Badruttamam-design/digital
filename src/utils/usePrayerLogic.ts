import { useState, useEffect, useCallback, useRef } from 'react';
import { toSeconds } from './converter';

interface PrayerTimings {
    Imsak: string;
    Fajr: string;
    Dhuhr: string;
    Asr: string;
    Maghrib: string;
    Isha: string;
    [key: string]: string;
}

const getPrayerDisplayName = (prayerKey: string, date: Date = new Date()) => {
    const isFriday = date.getDay() === 5;
    const names: Record<string, string> = {
        Imsak: 'Imsak',
        Fajr: 'Subuh',
        Dhuhr: isFriday ? 'Jumat' : 'Dhuhur',
        Asr: 'Ashar',
        Maghrib: 'Maghrib',
        Isha: 'Isya'
    };
    return names[prayerKey] || prayerKey;
};

// Sholat yang didahului tarhim (5 waktu fardhu; Imsak dilewati karena bukan waktu sholat).
const TARHIM_PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

// Durasi tarhim ~5 menit 2 detik. Jadi nilai awal & cadangan bila metadata audio belum termuat,
// sehingga tarhim tetap mulai ~5:02 sebelum adzan meski durasi asli belum terbaca.
const TARHIM_FALLBACK_SECONDS = 302;

export const usePrayerLogic = (prayerTimes: PrayerTimings | null, isRamadhan: boolean) => {
    const [nextPrayer, setNextPrayer] = useState<{ name: string; time: string; secondsUntil: number; totalSeconds: number } | null>(null);
    const [isAdzanRunning, setIsAdzanRunning] = useState(false);
    const [isImsakRunning, setIsImsakRunning] = useState(false);
    const [isDoaRunning, setIsDoaRunning] = useState(false);
    const [isTarhimRunning, setIsTarhimRunning] = useState(false);
    const [runningText, setRunningText] = useState<string | null>(null);
    const doaAudioRef = useRef<HTMLAudioElement | null>(null);
    const doaTimeoutRef = useRef<number | null>(null);
    const doaLastPlayedDateRef = useRef<string | null>(null);
    const tarhimAudioRef = useRef<HTMLAudioElement | null>(null);
    const tarhimDurationRef = useRef<number>(TARHIM_FALLBACK_SECONDS);
    const tarhimPlayedRef = useRef<string | null>(null);
    // Penjaga "adzan sedang berjalan" disimpan di ref, bukan state, supaya playAzan
    // punya identitas tetap. Sebelumnya playAzan bergantung pada isAdzanRunning →
    // tiap adzan mulai/selesai, effect detik ikut dipasang ulang dan cleanup-nya
    // mematikan doa yang sedang berjalan.
    const adzanRunningRef = useRef(false);

    const setAdzanRunning = useCallback((on: boolean) => {
        adzanRunningRef.current = on;
        setIsAdzanRunning(on);
    }, []);

    const playAzan = useCallback((prayerName: string) => {
        if (adzanRunningRef.current) return;

        setAdzanRunning(true);

        if (prayerName === 'Imsak') {
            setRunningText('Sekarang Sudah Masuk Waktu Imsak, Segera Bersiap Untuk Puasa!');
            setIsImsakRunning(true);
            setTimeout(() => {
                setAdzanRunning(false);
                setIsImsakRunning(false);
                setRunningText(null);
            }, 60000);
        } else {
            setRunningText(`Masuk Adzan Sholat ${getPrayerDisplayName(prayerName)}`);
            const audio = document.getElementById('azanAudio') as HTMLAudioElement;
            if (audio) {
                const basePath = import.meta.env.BASE_URL;
                // prayerName di sini adalah KEY jadwal ('Fajr'), bukan nama tampilan ('Subuh').
                audio.src = prayerName === 'Fajr'
                    ? `${basePath}assets/audio/azan_subuh.mp3`
                    : `${basePath}assets/audio/adan.mp3`;
                audio.play().catch(console.error);
                audio.onended = () => {
                    setAdzanRunning(false);
                    setRunningText(null);
                };
            }
            // Fallback 4 mins
            setTimeout(() => {
                setAdzanRunning(false);
                setRunningText(null);
            }, 240000);
        }
    }, [setAdzanRunning]);

    const playDoaForFiveMinutes = useCallback(() => {
        if (!doaAudioRef.current) {
            const basePath = import.meta.env.BASE_URL;
            doaAudioRef.current = new Audio(`${basePath}assets/audio/doa.mp3`);
            doaAudioRef.current.preload = 'auto';
        }

        const doaAudio = doaAudioRef.current;
        doaAudio.loop = true;
        doaAudio.currentTime = 0;
        doaAudio.play().catch(console.error);
        setIsDoaRunning(true);

        if (doaTimeoutRef.current) {
            clearTimeout(doaTimeoutRef.current);
        }

        doaTimeoutRef.current = window.setTimeout(() => {
            doaAudio.pause();
            doaAudio.currentTime = 0;
            doaAudio.loop = false;
            doaTimeoutRef.current = null;
            setIsDoaRunning(false);
        }, 5 * 60 * 1000);
    }, []);

    // Mulai tarhim sekali, di-offset agar SELESAI tepat saat waktu sholat, lalu tersambung ke adzan.
    const playTarhim = useCallback((prayerName: string, secondsUntilNext: number) => {
        const tarhim = tarhimAudioRef.current;
        if (!tarhim) return;

        tarhim.loop = false;
        // Sisa durasi tarhim dibuat = waktu menuju adzan, jadi tarhim berakhir persis di waktu sholat.
        const offset = Math.max(0, tarhimDurationRef.current - secondsUntilNext);
        try { tarhim.currentTime = offset; } catch { /* sebagian browser belum siap di-seek */ }
        tarhim.play().catch(console.error);
        setIsTarhimRunning(true);
        setRunningText(`Tarhim Menjelang Adzan ${getPrayerDisplayName(prayerName)}`);

        // Begitu tarhim habis, langsung sambung ke adzan.
        tarhim.onended = () => {
            setIsTarhimRunning(false);
            playAzan(prayerName);
        };
    }, [playAzan]);

    const stopTarhim = useCallback(() => {
        const tarhim = tarhimAudioRef.current;
        if (tarhim) {
            tarhim.pause();
            tarhim.onended = null;
        }
        setIsTarhimRunning(false);
    }, []);

    // Siapkan audio tarhim & baca durasinya. Durasi file = seberapa awal tarhim mulai sebelum adzan.
    useEffect(() => {
        const basePath = import.meta.env.BASE_URL;
        const audio = new Audio(`${basePath}assets/audio/tarhim.mp3`);
        audio.preload = 'auto';
        const onMeta = () => { tarhimDurationRef.current = audio.duration || TARHIM_FALLBACK_SECONDS; };
        audio.addEventListener('loadedmetadata', onMeta);
        tarhimAudioRef.current = audio;
        return () => {
            audio.removeEventListener('loadedmetadata', onMeta);
            audio.pause();
            audio.onended = null;
            tarhimAudioRef.current = null;
        };
    }, []);

    useEffect(() => {
        if (!prayerTimes) return;

        const tick = () => {
            const now = new Date();
            const hours = now.getHours();
            const minutes = now.getMinutes();
            const seconds = now.getSeconds();
            const currentTimeInSeconds = hours * 3600 + minutes * 60 + seconds;
            const todayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

            if (hours === 3 && minutes === 0 && doaLastPlayedDateRef.current !== todayKey) {
                doaLastPlayedDateRef.current = todayKey;
                playDoaForFiveMinutes();
            }

            const keys = ['Imsak', 'Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
            let nextKey: string | null = null;
            let prevKey: string | null = null;
            let currentKey: string | null = null;

            for (let i = 0; i < keys.length; i++) {
                const timeInSec = toSeconds(prayerTimes[keys[i]]);
                if (timeInSec === currentTimeInSeconds) {
                    currentKey = keys[i];
                }
                if (timeInSec > currentTimeInSeconds && !nextKey) {
                    nextKey = keys[i];
                    prevKey = i === 0 ? keys[keys.length - 1] : keys[i - 1];
                }
            }

            if (!nextKey) {
                nextKey = 'Imsak';
                prevKey = 'Isha';
            }

            if (nextKey && prayerTimes[nextKey]) {
                const nextTimeInSeconds = toSeconds(prayerTimes[nextKey]);
                const prevTimeInSeconds = prevKey ? toSeconds(prayerTimes[prevKey]) : nextTimeInSeconds;

                let secondsUntilNext = nextTimeInSeconds - currentTimeInSeconds;
                if (secondsUntilNext < 0) secondsUntilNext += 24 * 3600;

                let totalBetween = nextTimeInSeconds - prevTimeInSeconds;
                if (totalBetween < 0) totalBetween += 24 * 3600;

                setNextPrayer({
                    name: nextKey,
                    time: prayerTimes[nextKey],
                    secondsUntil: secondsUntilNext,
                    totalSeconds: totalBetween
                });
            }

            // Tarhim menjelang adzan: mulai agar tarhim selesai tepat saat waktu sholat, lalu tersambung ke adzan.
            if (nextKey && TARHIM_PRAYERS.includes(nextKey) && tarhimDurationRef.current > 0) {
                const nextTimeInSeconds = toSeconds(prayerTimes[nextKey]);
                let secondsUntilNext = nextTimeInSeconds - currentTimeInSeconds;
                if (secondsUntilNext < 0) secondsUntilNext += 24 * 3600;

                const tarhimKey = `${todayKey}-${nextKey}`;
                if (secondsUntilNext > 0 && secondsUntilNext <= tarhimDurationRef.current && tarhimPlayedRef.current !== tarhimKey) {
                    tarhimPlayedRef.current = tarhimKey;
                    playTarhim(nextKey, secondsUntilNext);
                }
            }

            // Peringatan Imsak hanya relevan saat Ramadhan.
            if (currentKey && (currentKey !== 'Imsak' || isRamadhan)) {
                stopTarhim();
                playAzan(currentKey);
            }

        };

        const interval = setInterval(tick, 1000);
        tick();
        // Cleanup hanya menghentikan pencacah. Audio doa TIDAK dimatikan di sini:
        // effect ini dipasang ulang tiap jadwal sholat diambil ulang, dan dulu
        // cleanup-nya langsung membunuh doa yang baru saja mulai — sementara
        // doaLastPlayedDateRef sudah terisi, jadi doa tak pernah diputar lagi.
        // Penghentian audio ditangani effect pelepasan terpisah di bawah.
        return () => clearInterval(interval);
    }, [prayerTimes, isRamadhan, playAzan, playDoaForFiveMinutes, playTarhim, stopTarhim]);

    // Hanya berjalan saat komponen dilepas: satu-satunya tempat audio doa dihentikan.
    useEffect(() => () => {
        if (doaTimeoutRef.current) {
            clearTimeout(doaTimeoutRef.current);
            doaTimeoutRef.current = null;
        }
        if (doaAudioRef.current) {
            doaAudioRef.current.pause();
            doaAudioRef.current.currentTime = 0;
            doaAudioRef.current.loop = false;
        }
    }, []);

    return { nextPrayer, isAdzanRunning, isImsakRunning, isDoaRunning, isTarhimRunning, runningText };
};
