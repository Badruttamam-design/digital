import { useEffect, useRef } from 'react';

const CHECK_MS = 15 * 60 * 1000;
const IDLE_MS = 60 * 1000;

// Service worker baru langsung aktif (registerType: autoUpdate), tapi halaman
// yang sedang terbuka tetap memakai kode lama sampai dimuat ulang.
let updateReady = false;

if ('serviceWorker' in navigator) {
    // Tanpa controller = kunjungan pertama: klaim pertama bukan pembaruan.
    let controlled = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (controlled) updateReady = true;
        controlled = true;
    });
}

// Cek versi baru berkala, lalu muat ulang halaman begitu aman: tidak `busy`
// (adzan/tarhim/doa), online, dan layar tidak sedang disentuh orang.
export const useAutoUpdate = (busy: boolean) => {
    const busyRef = useRef(busy);
    useEffect(() => { busyRef.current = busy; }, [busy]);

    useEffect(() => {
        if (!('serviceWorker' in navigator)) return;

        let lastInput = 0;
        const onInput = () => { lastInput = Date.now(); };
        const check = () => {
            navigator.serviceWorker.getRegistration()
                .then(reg => reg?.update())
                .catch(() => { /* offline: dicoba lagi di putaran berikutnya */ });
        };
        const onVisible = () => { if (document.visibilityState === 'visible') check(); };
        const reloadIfSafe = () => {
            if (!updateReady || busyRef.current || !navigator.onLine) return;
            if (Date.now() - lastInput < IDLE_MS) return;
            updateReady = false;
            window.location.reload();
        };

        const checkTimer = setInterval(check, CHECK_MS);
        const reloadTimer = setInterval(reloadIfSafe, 5000);
        document.addEventListener('visibilitychange', onVisible);
        window.addEventListener('online', check);
        window.addEventListener('pointerdown', onInput);
        window.addEventListener('keydown', onInput);
        return () => {
            clearInterval(checkTimer);
            clearInterval(reloadTimer);
            document.removeEventListener('visibilitychange', onVisible);
            window.removeEventListener('online', check);
            window.removeEventListener('pointerdown', onInput);
            window.removeEventListener('keydown', onInput);
        };
    }, []);
};
