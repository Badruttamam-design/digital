// Jeda antar-percobaan; setelah habis, terus mencoba tiap 5 menit.
const DELAYS_MS = [10_000, 30_000, 60_000, 300_000];
const TIMEOUT_MS = 30_000;

// Jalankan `task` sampai berhasil. Kalau gagal (atau menggantung > 30 detik),
// dicoba lagi dengan jeda makin panjang, dan langsung dicoba saat internet
// tersambung kembali. Mengembalikan fungsi pembatal untuk cleanup effect.
export const runUntilSuccess = <T>(
    task: () => Promise<T>,
    onSuccess: (value: T) => void,
    onError?: (err: unknown) => void
): (() => void) => {
    let done = false;
    let running = false;
    let attempt = 0;
    let timer: number | undefined;

    const stop = () => {
        done = true;
        clearTimeout(timer);
        window.removeEventListener('online', run);
    };

    const run = async () => {
        if (done || running) return;
        running = true;
        clearTimeout(timer);
        let guard: number | undefined;
        try {
            const value = await Promise.race([
                task(),
                new Promise<never>((_, reject) => {
                    guard = window.setTimeout(() => reject(new Error('Waktu tunggu habis')), TIMEOUT_MS);
                }),
            ]);
            if (done) return;
            stop();
            onSuccess(value);
        } catch (err) {
            if (done) return;
            onError?.(err);
            timer = window.setTimeout(run, DELAYS_MS[Math.min(attempt, DELAYS_MS.length - 1)]);
            attempt++;
        } finally {
            clearTimeout(guard);
            running = false;
        }
    };

    window.addEventListener('online', run);
    run();
    return stop;
};
