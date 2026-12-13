import { CONFIG } from '../constants';

export interface PrayerTimings {
    Imsak: string;
    Fajr: string;
    Dhuhr: string;
    Asr: string;
    Maghrib: string;
    Isha: string;
    [key: string]: string;
}

// Tanggal selalu ikut di URL. Tanpa tanggal, cache PWA bisa menyodorkan jadwal
// kemarin seolah-olah berhasil saat internet putus di tengah malam.
export const fetchPrayerTimesForDate = async (date: Date, latitude: number, longitude: number): Promise<PrayerTimings> => {
    const dayStr = String(date.getDate()).padStart(2, '0');
    const monthStr = String(date.getMonth() + 1).padStart(2, '0');
    const yearStr = date.getFullYear();
    const dateStr = `${dayStr}-${monthStr}-${yearStr}`;

    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const prayerUrl = `https://api.aladhan.com/v1/timings/${dateStr}?latitude=${latitude}&longitude=${longitude}&method=${CONFIG.API.METHOD}&timezone=${timezone}`;

    const response = await fetch(prayerUrl);
    const data = await response.json();

    if (data.code === 200) {
        return data.data.timings;
    }
    throw new Error('Failed to fetch prayer times for date');
};

export const fetchLocationName = async (latitude: number, longitude: number): Promise<string> => {
    const geocodingUrl = `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json&addressdetails=1`;

    const response = await fetch(geocodingUrl);
    if (!response.ok) throw new Error(`Failed to fetch location name: ${response.status}`);
    const data = await response.json();
    // Titik tanpa alamat (mis. di laut) bukan kegagalan jaringan.
    if (!data.address) return `Lat: ${latitude.toFixed(2)}, Lon: ${longitude.toFixed(2)}`;
    const address = data.address;

    const village = address.village || address.hamlet || '';
    const city = address.city || address.town || address.locality || '';
    const state = address.state || '';

    let locationText = '';
    if (village) locationText += village;
    if (city) locationText += (locationText ? ', ' : '') + city;
    if (state) locationText += (locationText ? ', ' : '') + state;

    return locationText || "Lokasi Terdeteksi";
};

export interface DayTimings {
    day: number;
    timings: PrayerTimings;
}

// Jadwal sebulan penuh (dipakai grafik pergeseran Subuh/Maghrib).
export const fetchPrayerCalendar = async (year: number, month: number, latitude: number, longitude: number): Promise<DayTimings[]> => {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const url = `https://api.aladhan.com/v1/calendar/${year}/${month}?latitude=${latitude}&longitude=${longitude}&method=${CONFIG.API.METHOD}&timezone=${timezone}`;

    const response = await fetch(url);
    const data = await response.json();

    if (data.code === 200 && Array.isArray(data.data)) {
        return data.data.map((d: { timings: PrayerTimings; date: { gregorian: { day: string } } }) => ({
            day: Number(d.date.gregorian.day),
            timings: d.timings,
        }));
    }
    throw new Error('Failed to fetch prayer calendar');
};
