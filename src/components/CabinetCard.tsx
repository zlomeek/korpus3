"use client";

import { Cabinet } from "@/data/cabinets";
import styles from "./CabinetCard.module.css";
import { calculateCabinet, PricingSettings } from "@/lib/calculate";

interface CabinetCardProps {
    cabinet: Cabinet;
    settings: PricingSettings;
    onEdit: (cabinet: Cabinet) => void;
}

export default function CabinetCard({ cabinet, settings, onEdit }: CabinetCardProps) {
    const result = calculateCabinet(cabinet, settings);

    return (
        <div className={styles.card}>
            <h3>{cabinet.name}</h3>
            <div className={styles.details}>
                <p>Wymiary: {cabinet.width}x{cabinet.height}x{cabinet.depth}</p>
                <p>Korpus: {result.totalM2Body.toFixed(3)} m²</p>
                <p>Plecy: {result.totalM2Back.toFixed(3)} m²</p>
                <p>Nogi: {result.legsCount} szt.</p>
                <p>Cena: {result.total.toFixed(2)} PLN</p>
            </div>
            <button
                className="btn btn-primary"
                onClick={() => onEdit(cabinet)}
            >
                Edytuj / Szczegóły
            </button>
        </div>
    );
}
