// Posisi matahari & bulan untuk latar langit. Rumus ringkas dari SunCalc
// (Vladimir Agafonkin, BSD) — akurasi ±1°, lebih dari cukup untuk visual.

const RAD = Math.PI / 180;
const DAY_MS = 86_400_000;
const J2000 = 2451545;
const OBLIQUITY = 23.4397 * RAD;

// Hari sejak epoch J2000.
const toDays = (date: Date) => date.getTime() / DAY_MS + 2440587.5 - J2000;

const rightAscension = (l: number, b: number) =>
    Math.atan2(Math.sin(l) * Math.cos(OBLIQUITY) - Math.tan(b) * Math.sin(OBLIQUITY), Math.cos(l));
const declination = (l: number, b: number) =>
    Math.asin(Math.sin(b) * Math.cos(OBLIQUITY) + Math.cos(b) * Math.sin(OBLIQUITY) * Math.sin(l));

const siderealTime = (d: number, lw: number) => RAD * (280.16 + 360.9856235 * d) - lw;

// Azimut diukur dari SELATAN, positif ke barat (konvensi SunCalc).
const azimuth = (H: number, phi: number, dec: number) =>
    Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi));
const altitude = (H: number, phi: number, dec: number) =>
    Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));

const sunCoords = (d: number) => {
    const M = RAD * (357.5291 + 0.98560028 * d);
    const C = RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
    const L = M + C + RAD * 102.9372 + Math.PI;
    return { dec: declination(L, 0), ra: rightAscension(L, 0) };
};

const moonCoords = (d: number) => {
    const L = RAD * (218.316 + 13.176396 * d);
    const M = RAD * (134.963 + 13.064993 * d);
    const F = RAD * (93.272 + 13.22935 * d);
    const l = L + RAD * 6.289 * Math.sin(M);
    const b = RAD * 5.128 * Math.sin(F);
    return { ra: rightAscension(l, b), dec: declination(l, b), dist: 385001 - 20905 * Math.cos(M) };
};

export interface BodyPosition {
    /** Ketinggian di atas ufuk, derajat (negatif = di bawah ufuk). */
    altitude: number;
    /** Azimut dari selatan, positif ke barat, derajat. */
    azimuth: number;
}

export const sunPosition = (date: Date, lat: number, lon: number): BodyPosition => {
    const lw = RAD * -lon;
    const phi = RAD * lat;
    const d = toDays(date);
    const c = sunCoords(d);
    const H = siderealTime(d, lw) - c.ra;
    return { altitude: altitude(H, phi, c.dec) / RAD, azimuth: azimuth(H, phi, c.dec) / RAD };
};

export interface MoonState extends BodyPosition {
    /** 0 = bulan baru, 0.5 = purnama (cocok dengan moonLitPath). */
    phase: number;
    /** Fraksi piringan yang tersinari, 0..1. */
    fraction: number;
    /** Arah sisi terang dari zenit, derajat berlawanan jarum jam. */
    limbFromZenith: number;
}

export const moonState = (date: Date, lat: number, lon: number): MoonState => {
    const lw = RAD * -lon;
    const phi = RAD * lat;
    const d = toDays(date);
    const m = moonCoords(d);
    const H = siderealTime(d, lw) - m.ra;
    const alt = altitude(H, phi, m.dec);
    // Sudut paralaktik: kemiringan piringan bulan terhadap ufuk pengamat.
    const pa = Math.atan2(Math.sin(H), Math.tan(phi) * Math.cos(m.dec) - Math.sin(m.dec) * Math.cos(H));

    const s = sunCoords(d);
    const sdist = 149598000;
    const elong = Math.acos(
        Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra)
    );
    const inc = Math.atan2(sdist * Math.sin(elong), m.dist - sdist * Math.cos(elong));
    const angle = Math.atan2(
        Math.cos(s.dec) * Math.sin(s.ra - m.ra),
        Math.sin(s.dec) * Math.cos(m.dec) - Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(s.ra - m.ra)
    );

    return {
        altitude: alt / RAD,
        azimuth: azimuth(H, phi, m.dec) / RAD,
        fraction: (1 + Math.cos(inc)) / 2,
        phase: 0.5 + (0.5 * inc * (angle < 0 ? -1 : 1)) / Math.PI,
        limbFromZenith: (angle - pa) / RAD,
    };
};
