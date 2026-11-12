import React, { useState } from 'react';
import { hijriParts } from '../utils/converter';
import { CONFIG } from '../constants';

// Tanggal hari ini format "DD-MM-YYYY" (untuk cocokkan baris tanggal aktif).
const todayDDMMYYYY = () => {
    const d = new Date();
    return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
};

interface RamadhanModeProps {
    isActive: boolean;
    coords: { lat: number; lon: number } | null;
}

const RamadhanMode: React.FC<RamadhanModeProps> = ({ isActive, coords }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [imsakiyahData, setImsakiyahData] = useState<any[]>([]);


    const fetchImsakiyah = async () => {
        if (!coords) return;
        const year = hijriParts(new Date()).year;
        const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const apiUrl = "https://api.aladhan.com/v1/hijriCalendar/" + year + "/9?latitude=" + coords.lat + "&longitude=" + coords.lon + "&method=" + CONFIG.API.METHOD + "&timezone=" + timezone + "&adjustment=-1";

        try {
            console.log("Fetching Imsakiyah from:", apiUrl);
            const response = await fetch(apiUrl);
            const data = await response.json();
            console.log("Imsakiyah API response:", data);
            if (data.code === 200) {
                setImsakiyahData(data.data);
            }
        } catch (error) {
            console.error('Imsakiyah Error:', error);
        }
    };

    const handleToggleModal = () => {
        if (!isModalOpen) {
            console.log("Opening Imsakiyah Modal, coords:", coords);
            if (imsakiyahData.length === 0 && coords) {
                fetchImsakiyah();
            }
        }
        setIsModalOpen(!isModalOpen);
    };

    if (!isActive) return null;


    return (
        <>
            <button id="imsakiyah-toggle" style={{ display: 'none' }} onClick={handleToggleModal} />


            <div id="imsakiyah-modal" className={`imsakiyah-modal ${!isModalOpen ? 'hidden' : ''}`}>
                <div className="modal-content">
                    <button className="modal-close" onClick={() => setIsModalOpen(false)}>X</button>
                    <h2>Imsakiyah Ramadhan</h2>
                    <div className="imsakiyah-table-container">
                        <table id="imsakiyah-table">
                            <thead>
                                <tr>
                                    <th>Hari</th>
                                    <th>Tanggal</th>
                                    <th>Imsak</th>
                                    <th>Berbuka</th>
                                </tr>
                            </thead>
                            <tbody>
                                {imsakiyahData.map((dayData, i) => (
                                    <tr key={i} className={dayData.date.gregorian.date === todayDDMMYYYY() ? 'current-day' : ''}>
                                        <td>{dayData.date.hijri.day}</td>
                                        <td>{dayData.date.gregorian.date}</td>
                                        <td>{dayData.timings.Imsak.split(' ')[0]}</td>
                                        <td>{dayData.timings.Maghrib.split(' ')[0]}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </>
    );
};

export default RamadhanMode;
