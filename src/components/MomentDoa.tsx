import React from 'react';
import type { WeatherKind } from './WeatherIcon';
import { toSeconds } from '../utils/converter';

export type DoaKey = 'berbuka' | 'hujan' | 'hilal';

interface DoaText {
    title: string;
    arabic: string;
    latin: string;
    meaning: string;
    source: string;
}

const DOA: Record<DoaKey, DoaText> = {
    berbuka: {
        title: 'Doa Berbuka Puasa',
        arabic: 'ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ وَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ',
        latin: 'Dzahabazh zhama’u wabtallatil ‘urūqu wa tsabatal ajru insyā Allāh',
        meaning: 'Telah hilang rasa haus, urat-urat telah basah, dan pahala telah ditetapkan, insya Allah.',
        source: 'HR. Abu Dawud',
    },
    hujan: {
        title: 'Doa Ketika Turun Hujan',
        arabic: 'اللَّهُمَّ صَيِّبًا نَافِعًا',
        latin: 'Allāhumma shayyiban nāfi‘ā',
        meaning: 'Ya Allah, turunkanlah hujan yang bermanfaat.',
        source: 'HR. Bukhari',
    },
    hilal: {
        title: 'Doa Melihat Hilal',
        arabic: 'اللَّهُمَّ أَهْلِلْهُ عَلَيْنَا بِالْيُمْنِ وَالْإِيمَانِ وَالسَّلَامَةِ وَالْإِسْلَامِ رَبِّي وَرَبُّكَ اللَّهُ',
        latin: 'Allāhumma ahlilhu ‘alainā bil-yumni wal-īmān, was-salāmati wal-islām, rabbī wa rabbukallāh',
        meaning: 'Ya Allah, terbitkanlah bulan ini kepada kami dengan keberkahan dan keimanan, keselamatan dan Islam. Tuhanku dan Tuhanmu adalah Allah.',
        source: 'HR. Tirmidzi',
    },
};

/** Lama doa berbuka tampil setelah masuk Maghrib (detik). */
const BERBUKA_WINDOW_SEC = 30 * 60;

// Pilih doa yang relevan saat ini. Prioritas: berbuka > hujan > hilal.
export const pickMomentDoa = (opts: {
    isRamadhan: boolean;
    maghrib?: string;
    nowSec: number;
    weatherKind?: WeatherKind;
    hijriDay: number;
}): DoaKey | null => {
    const { isRamadhan, maghrib, nowSec, weatherKind, hijriDay } = opts;
    if (isRamadhan && maghrib) {
        const start = toSeconds(maghrib);
        if (nowSec >= start && nowSec < start + BERBUKA_WINDOW_SEC) return 'berbuka';
    }
    if (weatherKind === 'drizzle' || weatherKind === 'storm') return 'hujan';
    // Hilal terlihat di awal bulan → tampilkan 3 hari pertama bulan Hijriah.
    if (hijriDay >= 1 && hijriDay <= 3) return 'hilal';
    return null;
};

// Kartu doa di deret kartu info (sidebar kiri / carousel HP).
const MomentDoa: React.FC<{ doa: DoaKey }> = ({ doa }) => {
    const d = DOA[doa];
    return (
        <div className={`zen-meta-item doa-card doa-${doa}`}>
            <span className="label">{d.title}</span>
            <div className="content doa-content">
                <p className="doa-arabic" lang="ar" dir="rtl">{d.arabic}</p>
                <p className="doa-latin">{d.latin}</p>
                <p className="doa-meaning">“{d.meaning}” <span className="doa-source">— {d.source}</span></p>
            </div>
        </div>
    );
};

export default MomentDoa;
