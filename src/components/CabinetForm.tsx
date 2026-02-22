"use client";

import { Cabinet } from "@/data/cabinets";
import { calculateCabinet, PricingSettings, generateFixedElements } from "@/lib/calculate";
import React, { useState, useEffect } from "react";
import styles from "./CabinetForm.module.css";
import dynamic from 'next/dynamic';

// Dynamically import Szafka3D to avoid SSR issues with R3F
const Szafka3D = dynamic(() => import("./3D/Szafka3D"), { ssr: false });

interface CabinetFormProps {
    cabinet: Cabinet;
    settings: PricingSettings;
    onClose: () => void;
    onAddToCart: (cabinet: Cabinet, calculation: any) => void;
}

export default function CabinetForm({ cabinet, settings, onClose, onAddToCart }: CabinetFormProps) {
    // Determine valid options for Full Top
    const allowFullTopOption = ['dolna-standard', 'dolna-narozna'].includes(cabinet.id);
    const forceFullTop = !allowFullTopOption && cabinet.id !== 'dolna-zlew'; // Force full top for Upper/Fridge, but NOT for Sink (which has vertical rims)

    // Initialize with fixed elements based on dimensions
    // We need to manage isFullTop state. We can add it to formData or a separate state.
    // Let's add it to formData by casting or extending.
    const [formData, setFormData] = useState<Cabinet & {
        isFullTop?: boolean;
        bodyColor?: string;
        configuration?: string;
        cornerOrientation?: 'left' | 'right';
        frontWidth?: number;
        fridgeSpaceHeight?: number;
        ovenSpaceHeight?: number;
        microwaveSpaceHeight?: number;
        ovenBaseHeight?: number;
        configUnder?: string[];
        configAbove?: string[];
    }>(() => ({
        ...cabinet,
        isFullTop: forceFullTop ? true : false,
        bodyColor: '#fefdf5',
        configuration: cabinet.configurationOptions ? cabinet.configurationOptions[0] : "",
        cornerOrientation: 'right',
        frontWidth: 600,
        fridgeSpaceHeight: 1800,
        ovenSpaceHeight: cabinet.id === 'dolna-piekarnik' ? 590 : 600,
        microwaveSpaceHeight: cabinet.id === 'dolna-piekarnik' ? 380 : undefined,
        ovenBaseHeight: cabinet.id === 'dolna-piekarnik' ? 720 : undefined,
        configUnder: [],
        configAbove: [],
        elements: generateFixedElements(cabinet.width, cabinet.height, cabinet.depth, forceFullTop ? true : false, cabinet.configurationOptions ? cabinet.configurationOptions[0] : "", cabinet.id, 'right', 600, 1800, cabinet.id === 'dolna-piekarnik' ? 590 : 600, [], [], cabinet.id === 'dolna-piekarnik' ? 380 : undefined, cabinet.id === 'dolna-piekarnik' ? 720 : undefined)
    }));

    const BODY_COLORS = [
        { name: 'Biel Alpejska', value: '#fefdf5' }, // Using the warm white we established
        { name: 'Kaszmir', value: '#d1c9bf' },
        { name: 'Antracyt', value: '#383838' }
    ];

    // Limits
    const LIMITS = {
        width: { min: 150, max: 1200 },
        height: { min: (cabinet.id === 'dolna-piekarnik' || cabinet.id === 'dolna-lodowka') ? 2300 : 250, max: 2700 },
        depth: { min: 300, max: 700 }
    };

    const [calculation, setCalculation] = useState(calculateCabinet(formData, settings));

    useEffect(() => {
        setCalculation(calculateCabinet(formData, settings));
    }, [formData, settings]);

    // Helper functions for shelf calculations
    const getInternalHeight = () => {
        // Obliczamy światło szafki. Podstawa to wysokość - 2x grubość wieńca (2 * 18 = 36)
        return (formData.height || 720) - 36;
    };

    const isShelfAllowed = (count: number) => {
        // WYJĄTEK: Zezwalamy na 1 półkę w szafce górnej głębokiej przy wysokości 300mm pomimo że narusza to regułę 15cm
        if (cabinet.id === 'gorna-gleboka' && formData.height === 300 && count === 1) {
            return true;
        }

        const internal = getInternalHeight();
        const totalShelfThickness = count * 18;
        const spaces = count + 1;
        const remaining = internal - totalShelfThickness;
        return (remaining / spaces) >= 150;
    };

    // Filter available configuration options based on width
    const getFilteredOptions = (width: number) => {
        if (!cabinet.configurationOptions) return [];

        return cabinet.configurationOptions.filter(opt => {
            const lowerOpt = opt.toLowerCase();

            // Rule 1: Cargo - removed for > 600
            if (lowerOpt.includes('cargo') && width > 600) return false;
            if (opt === 'Cargo' && width > 400) return false; // Specific rule for Cargo

            // Rule 2: Drawers - removed for < 300
            if (lowerOpt.includes('szuflad') && width < 300) return false;

            // Rule 3: 3/4 shelves - only for 150 (and maybe 200/250? User said "w szafce 15", implying just 150)
            if ((lowerOpt.includes('3 półki') || lowerOpt.includes('4 półki')) && width !== 150) return false;

            // Rule 4: Doors (Sink Cabinet specific, but generally applicable based on width)
            // "Drzwi" (Single Door) - usually up to 600
            // EXCEPTION: Corner cabinet (dolna-narozna) has "Drzwi" option but width > 1000.
            if (lowerOpt === 'drzwi' && width > 600 && cabinet.id !== 'dolna-narozna') return false;

            // "Para drzwi" (Double Doors) - usually from 600 up (or > 600)
            // User requested: 50,60 -> Drzwi. 80,90,100 -> Para drzwi.
            // So > 600 for Para drzwi.
            if (lowerOpt.includes('para drzwi') && width <= 600) return false;

            return true;
        });
    };

    const filteredOptions = getFilteredOptions(formData.width);

    // Master dimension change handler
    const handleMasterDimChange = (field: 'width' | 'height' | 'depth', value: number) => {
        setFormData(prev => {
            const updated = { ...prev, [field]: value };

            // Check if configuration is still valid, if not reset
            if (field === 'width') {
                const validOptions = getFilteredOptions(value);
                if (updated.configuration && !validOptions.includes(updated.configuration)) {
                    // Reset to first valid option or empty
                    updated.configuration = validOptions.length > 0 ? validOptions[0] : "";
                }
            }

            // Regenerate all elements based on new dimensions
            updated.elements = generateFixedElements(updated.width, updated.height, updated.depth, updated.isFullTop, updated.configuration, cabinet.id, updated.cornerOrientation, updated.frontWidth, updated.fridgeSpaceHeight, updated.ovenSpaceHeight, updated.configUnder, updated.configAbove, updated.microwaveSpaceHeight, updated.ovenBaseHeight);
            return updated;
        });
    };

    // Clamp values on blur to ensure they stay within limits
    const handleBlur = (field: 'width' | 'height' | 'depth') => {
        setFormData(prev => {
            let value = prev[field];
            const { min, max } = LIMITS[field];

            // Clamp value
            if (value < min) value = min;
            if (value > max) value = max;

            if (value !== prev[field]) {
                const updated = { ...prev, [field]: value };

                // If height changed, re-evaluate shelves
                if (field === 'height' && updated.configUnder) {
                    const internal = value - 36;
                    let validConfig = [...updated.configUnder];

                    if (validConfig.includes('4 półki') && ((internal - 4 * 18) / 5) < 150) validConfig = validConfig.filter(o => o !== '4 półki');
                    if (validConfig.includes('3 półki') && ((internal - 3 * 18) / 4) < 150) validConfig = validConfig.filter(o => o !== '3 półki');
                    if (validConfig.includes('2 półki') && ((internal - 2 * 18) / 3) < 150) validConfig = validConfig.filter(o => o !== '2 półki');
                    if (validConfig.includes('1 półka') && ((internal - 1 * 18) / 2) < 150) validConfig = validConfig.filter(o => o !== '1 półka');

                    updated.configUnder = validConfig;
                }

                updated.elements = generateFixedElements(updated.width, updated.height, updated.depth, updated.isFullTop, updated.configuration, cabinet.id, updated.cornerOrientation, updated.frontWidth, updated.fridgeSpaceHeight, updated.ovenSpaceHeight, updated.configUnder, updated.configAbove, updated.microwaveSpaceHeight, updated.ovenBaseHeight);
                return updated;
            }
            return prev;
        });
    };

    const handleFullTopChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const isFullTop = e.target.checked;
        setFormData(prev => {
            const updated = { ...prev, isFullTop };
            updated.elements = generateFixedElements(updated.width, updated.height, updated.depth, isFullTop, updated.configuration, cabinet.id, updated.cornerOrientation, updated.frontWidth, updated.fridgeSpaceHeight, updated.ovenSpaceHeight, updated.configUnder, updated.configAbove, updated.microwaveSpaceHeight, updated.ovenBaseHeight);
            return updated;
        });
    };

    const handleConfigurationChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const configuration = e.target.value;
        setFormData(prev => {
            const updated = { ...prev, configuration };
            updated.elements = generateFixedElements(updated.width, updated.height, updated.depth, updated.isFullTop, configuration, cabinet.id, updated.cornerOrientation, updated.frontWidth, updated.fridgeSpaceHeight, updated.ovenSpaceHeight, updated.configUnder, updated.configAbove, updated.microwaveSpaceHeight, updated.ovenBaseHeight);
            return updated;
        });
    };

    const handleOrientationChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const cornerOrientation = e.target.value as 'left' | 'right';
        setFormData(prev => {
            const updated = { ...prev, cornerOrientation };
            updated.elements = generateFixedElements(updated.width, updated.height, updated.depth, updated.isFullTop, updated.configuration, cabinet.id, cornerOrientation, updated.frontWidth, updated.fridgeSpaceHeight, updated.ovenSpaceHeight, updated.configUnder, updated.configAbove, updated.microwaveSpaceHeight, updated.ovenBaseHeight);
            return updated;
        });
    };

    const handleFrontWidthChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const frontWidth = Number(e.target.value);
        setFormData(prev => {
            const updated = { ...prev, frontWidth };
            updated.elements = generateFixedElements(updated.width, updated.height, updated.depth, updated.isFullTop, updated.configuration, cabinet.id, updated.cornerOrientation, frontWidth, updated.fridgeSpaceHeight, updated.ovenSpaceHeight, updated.configUnder, updated.configAbove, updated.microwaveSpaceHeight, updated.ovenBaseHeight);
            return updated;
        });
    };

    const handleOvenBaseHeightChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const ovenBaseHeight = Number(e.target.value);
        setFormData(prev => {
            const updated = { ...prev, ovenBaseHeight };
            updated.elements = generateFixedElements(updated.width, updated.height, updated.depth, updated.isFullTop, updated.configuration, cabinet.id, updated.cornerOrientation, updated.frontWidth, updated.fridgeSpaceHeight, updated.ovenSpaceHeight, updated.configUnder, updated.configAbove, updated.microwaveSpaceHeight, ovenBaseHeight);
            return updated;
        });
    };

    const handleFridgeHeightChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const fridgeSpaceHeight = Number(e.target.value);
        setFormData(prev => {
            const updated = { ...prev, fridgeSpaceHeight };
            updated.elements = generateFixedElements(updated.width, updated.height, updated.depth, updated.isFullTop, updated.configuration, cabinet.id, updated.cornerOrientation, updated.frontWidth, fridgeSpaceHeight, updated.ovenSpaceHeight, updated.configUnder, updated.configAbove, updated.microwaveSpaceHeight);
            return updated;
        });
    };

    // OVEN TOWER HANDLERS
    const handleOvenHeightChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const ovenSpaceHeight = Number(e.target.value);
        setFormData(prev => {
            const updated = { ...prev, ovenSpaceHeight };
            updated.elements = generateFixedElements(updated.width, updated.height, updated.depth, updated.isFullTop, updated.configuration, cabinet.id, updated.cornerOrientation, updated.frontWidth, updated.fridgeSpaceHeight, ovenSpaceHeight, updated.configUnder, updated.configAbove, updated.microwaveSpaceHeight);
            return updated;
        });
    };

    const handleMicrowaveHeightChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const microwaveSpaceHeight = Number(e.target.value);
        setFormData(prev => {
            const updated = { ...prev, microwaveSpaceHeight };
            updated.elements = generateFixedElements(updated.width, updated.height, updated.depth, updated.isFullTop, updated.configuration, cabinet.id, updated.cornerOrientation, updated.frontWidth, updated.fridgeSpaceHeight, updated.ovenSpaceHeight, updated.configUnder, updated.configAbove, microwaveSpaceHeight);
            return updated;
        });
    };

    const handleConfigUnderChange = (option: string, checked: boolean) => {
        setFormData(prev => {
            let newConfig = [...(prev.configUnder || [])];

            const optLower = option.toLowerCase();
            const isDrawer = optLower.includes('szuflad');
            const isDoor = optLower.includes('drzwi');
            const isShelf = optLower.includes('półk');
            const customOpts = ['Cargo', 'Magic Corner', 'Le Mans'];
            const isCustom = customOpts.includes(option);
            const isStrut = option === 'Siłowniki';
            const isNawiertyLewe = option === 'Nawierty z lewej';
            const isNawiertyPrawe = option === 'Nawierty z prawej';

            if (checked) {
                if (isDrawer && option !== 'Obniżenie piekarnika o 1 szufladę (14 cm)') {
                    // Exclusive with Door, Shelf, Cargo, and other Drawers, BUT KEEP OBNIZENIE PIEKARNIKA
                    newConfig = newConfig.filter(o => !o.toLowerCase().includes('drzwi') && !o.toLowerCase().includes('półk') && (!o.toLowerCase().includes('szuflad') || o === 'Obniżenie piekarnika o 1 szufladę (14 cm)') && !customOpts.includes(o));
                    newConfig.push(option);
                } else if (isDoor) {
                    // Exclusive with drawers (except obnizenie piekarnika), cargo, struts and other doors
                    newConfig = newConfig.filter(o => (!o.toLowerCase().includes('szuflad') || o === 'Obniżenie piekarnika o 1 szufladę (14 cm)') && !o.toLowerCase().includes('drzwi') && !customOpts.includes(o) && o !== 'Siłowniki');
                    newConfig.push(option);
                } else if (isShelf) {
                    // Clear drawers (except obnizenie), cargo, etc.
                    newConfig = newConfig.filter(o => (!o.toLowerCase().includes('szuflad') || o === 'Obniżenie piekarnika o 1 szufladę (14 cm)') && !customOpts.includes(o));

                    if (!newConfig.some(o => o.toLowerCase().includes('drzwi')) && !newConfig.includes('Siłowniki') && !cabinet.id.startsWith('gorna-')) {
                        newConfig.push('Drzwi');
                    }

                    // Mutex between "1 Półka" and "2 Półki" etc
                    newConfig = newConfig.filter(o => !o.toLowerCase().includes('półk'));
                    newConfig.push(option);
                } else if (isCustom) {
                    // Cargo, Magic Corner clears everything else (except obnizenie)
                    newConfig = newConfig.filter(o => !customOpts.includes(o) && !o.toLowerCase().includes('drzwi') && !o.toLowerCase().includes('półk') && (!o.toLowerCase().includes('szuflad') || o === 'Obniżenie piekarnika o 1 szufladę (14 cm)'));
                    newConfig.push(option);
                } else if (isStrut) {
                    // Mutex: Clear Door
                    newConfig = newConfig.filter(o => !o.toLowerCase().includes('drzwi'));
                    newConfig.push(option);
                } else if (isNawiertyLewe) {
                    newConfig = newConfig.filter(o => o !== 'Nawierty z prawej');
                    newConfig.push(option);
                } else if (isNawiertyPrawe) {
                    newConfig = newConfig.filter(o => o !== 'Nawierty z lewej');
                    newConfig.push(option);
                } else {
                    newConfig.push(option);
                }
            } else {
                // Unchecking
                newConfig = newConfig.filter(o => o !== option);

                // If unchecking Door or Strut, uncheck Shelves
                if (isDoor || isStrut) {
                    newConfig = newConfig.filter(o => !o.toLowerCase().includes('półk'));
                }
            }

            const updated = { ...prev, configUnder: newConfig };
            updated.elements = generateFixedElements(updated.width, updated.height, updated.depth, updated.isFullTop, updated.configuration, cabinet.id, updated.cornerOrientation, updated.frontWidth, updated.fridgeSpaceHeight, updated.ovenSpaceHeight, newConfig, updated.configAbove, updated.microwaveSpaceHeight, updated.ovenBaseHeight);
            return updated;
        });
    };

    const handleConfigAboveChange = (option: string, checked: boolean) => {
        setFormData(prev => {
            let newConfig = [...(prev.configAbove || [])];

            const optLower = option.toLowerCase();
            const isDoor = option === 'Drzwi';
            const isShelf = optLower.includes('półk');
            const isStrut = option === 'Siłowniki';

            if (checked) {
                if (isStrut) {
                    // Mutex: Clear Door and Shelves
                    newConfig = newConfig.filter(o => o !== 'Drzwi' && !o.toLowerCase().includes('półk'));
                    newConfig.push(option);
                } else if (isDoor) {
                    // Mutex: Clear Struts
                    newConfig = newConfig.filter(o => o !== 'Siłowniki');
                    newConfig.push(option);
                } else if (isShelf) {
                    // Auto-check Door, Clear Struts
                    newConfig = newConfig.filter(o => o !== 'Siłowniki');

                    if (!newConfig.includes('Drzwi')) newConfig.push('Drzwi');

                    // Mutex Shelves
                    newConfig = newConfig.filter(o => !o.toLowerCase().includes('półk'));
                    newConfig.push(option);
                } else {
                    newConfig.push(option);
                }
            } else {
                newConfig = newConfig.filter(o => o !== option);
                // If unchecking Door, uncheck Shelves
                if (isDoor) {
                    newConfig = newConfig.filter(o => !o.toLowerCase().includes('półk'));
                }
            }

            const updated = { ...prev, configAbove: newConfig };
            updated.elements = generateFixedElements(updated.width, updated.height, updated.depth, updated.isFullTop, updated.configuration, cabinet.id, updated.cornerOrientation, updated.frontWidth, updated.fridgeSpaceHeight, updated.ovenSpaceHeight, updated.configUnder, newConfig, updated.microwaveSpaceHeight, updated.ovenBaseHeight);
            return updated;
        });
    };

    const handleColorChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        setFormData(prev => ({ ...prev, bodyColor: e.target.value }));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onAddToCart(formData, calculation);
    };

    // Obliczanie wysokości górnej wnęki (nad mikrofalą)
    const isLoweredOvenComp = formData.configUnder?.includes('Obniżenie piekarnika o 1 szufladę (14 cm)');
    const bottomSpaceHComp = isLoweredOvenComp ? ((formData.ovenBaseHeight || 720) - 140) : (formData.ovenBaseHeight || 720);
    const topSpaceHeight = formData.height - (bottomSpaceHComp + (formData.ovenSpaceHeight || 590) + 18 + (formData.microwaveSpaceHeight || 380) + 18 + 18);
    // Zakładam, że autor miał na myśli "jeśli wnęka jest MNIEJSZA niż 45 cm, zablokuj", gdyż fizycznie mała przestrzeń nie mieści dwóch półek.
    // Jeśli jednak intencją było zablokowanie, gdy jest WIĘKSZA, można zmienić operator.
    const blockTwoShelvesAbove = topSpaceHeight < 600 && cabinet.id === 'dolna-piekarnik';

    const topSpaceHeightFridge = formData.height - (formData.fridgeSpaceHeight || 1780) - 54; // np. 3 wience x 18mm
    const blockTwoShelvesFridge = cabinet.id === 'dolna-lodowka' && topSpaceHeightFridge < 600;

    useEffect(() => {
        // Jeśli 2 półki są zablokowane, ale zaznaczone, odznacz je automatycznie
        if (blockTwoShelvesAbove && formData.configAbove?.includes('2 półki')) {
            setFormData(prev => {
                const updatedConfigAbove = prev.configAbove?.filter(o => o !== '2 półki') || [];
                const updated = { ...prev, configAbove: updatedConfigAbove };
                updated.elements = generateFixedElements(updated.width, updated.height, updated.depth, updated.isFullTop, updated.configuration, cabinet.id, updated.cornerOrientation, updated.frontWidth, updated.fridgeSpaceHeight, updated.ovenSpaceHeight, updated.configUnder, updatedConfigAbove, updated.microwaveSpaceHeight, updated.ovenBaseHeight);
                return updated;
            });
        }
    }, [blockTwoShelvesAbove, formData.configAbove, cabinet.id]);

    if (!cabinet) return null;
    return (
        <div className={styles.overlay}>
            <div className={styles.modal}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h2 style={{ margin: 0 }}>Edytuj szafkę: {cabinet.name}</h2>
                    <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer' }}>×</button>
                </div>

                <div className={styles.container}>
                    {/* Left Column: 3D Preview (R3F) */}
                    <div className={styles.previewColumn}>
                        <Szafka3D
                            width={formData.width}
                            height={formData.height}
                            depth={formData.depth}
                            isFullTop={formData.isFullTop}
                            bodyColor={formData.bodyColor}
                            type={cabinet.id}
                            cornerOrientation={formData.cornerOrientation}
                            frontWidth={formData.frontWidth}
                            fridgeSpaceHeight={formData.fridgeSpaceHeight}
                            ovenSpaceHeight={formData.ovenSpaceHeight}
                            microwaveSpaceHeight={formData.microwaveSpaceHeight}
                            ovenBaseHeight={formData.ovenBaseHeight}
                            configUnder={formData.configUnder}
                            configAbove={formData.configAbove}
                        />
                    </div>

                    {/* Right Column: Form Controls */}
                    <div className={styles.formColumn}>
                        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column' }}>

                            <div style={{ background: '#f0f9ff', padding: '1rem', borderRadius: '0.5rem', marginBottom: '1.5rem', border: '1px solid #bae6fd' }}>
                                <h3 style={{ marginTop: 0, fontSize: '1rem', marginBottom: '0.5rem' }}>Wymiary Korpusu (Master)</h3>
                                <div className={styles.grid} style={{ marginBottom: 0 }}>
                                    <label>
                                        Szerokość (mm)
                                        {cabinet.standardWidths && cabinet.standardWidths.length > 0 ? (
                                            <select
                                                value={formData.width}
                                                onChange={(e) => {
                                                    const newWidth = Number(e.target.value);
                                                    handleMasterDimChange('width', newWidth);
                                                }}
                                                disabled={cabinet.id === 'dolna-piekarnik'}
                                                style={{ width: '100%', padding: '0.2rem', ...(cabinet.id === 'dolna-piekarnik' ? { backgroundColor: '#f0f0f0', cursor: 'not-allowed' } : {}) }}
                                            >
                                                {cabinet.standardWidths.map(w => (
                                                    <option key={w} value={w}>{w}</option>
                                                ))}
                                            </select>
                                        ) : (
                                            <input
                                                type="number"
                                                min={LIMITS.width.min}
                                                max={LIMITS.width.max}
                                                value={formData.width}
                                                onChange={(e) => handleMasterDimChange('width', Number(e.target.value))}
                                                onBlur={() => handleBlur('width')}
                                                disabled={cabinet.id === 'dolna-piekarnik' || cabinet.id === 'dolna-lodowka'}
                                                style={(cabinet.id === 'dolna-piekarnik' || cabinet.id === 'dolna-lodowka') ? { backgroundColor: '#f0f0f0', cursor: 'not-allowed', width: '100%', padding: '0.2rem' } : { width: '100%', padding: '0.2rem' }}
                                            />
                                        )}
                                    </label>
                                    <label>
                                        Wysokość (mm)
                                        {cabinet.standardHeights && cabinet.standardHeights.length > 0 ? (
                                            <select
                                                value={formData.height}
                                                onChange={(e) => {
                                                    const newHeight = Number(e.target.value);
                                                    handleMasterDimChange('height', newHeight);
                                                }}
                                                style={{ width: '100%', padding: '0.2rem' }}
                                            >
                                                {cabinet.standardHeights.map(h => (
                                                    <option key={h} value={h}>{h}</option>
                                                ))}
                                            </select>
                                        ) : (
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginTop: '0.2rem' }}>
                                                <input
                                                    type="range"
                                                    min={LIMITS.height.min}
                                                    max={LIMITS.height.max}
                                                    step={10}
                                                    value={formData.height}
                                                    onChange={(e) => handleMasterDimChange('height', Number(e.target.value))}
                                                    style={{ width: '100%', cursor: 'pointer', margin: 0, padding: 0, outline: 'none' }}
                                                />
                                                <input
                                                    type="number"
                                                    min={LIMITS.height.min}
                                                    max={LIMITS.height.max}
                                                    value={formData.height}
                                                    onChange={(e) => handleMasterDimChange('height', Number(e.target.value))}
                                                    onBlur={() => handleBlur('height')}
                                                    style={{ width: '100%', padding: '0.2rem' }}
                                                />
                                            </div>
                                        )}
                                    </label>
                                    <label>
                                        Głębokość (mm)
                                        {cabinet.standardDepths && cabinet.standardDepths.length > 0 ? (
                                            <select
                                                value={formData.depth}
                                                onChange={(e) => {
                                                    const newDepth = Number(e.target.value);
                                                    handleMasterDimChange('depth', newDepth);
                                                }}
                                                disabled={cabinet.lockDepth}
                                                style={{ width: '100%', padding: '0.2rem', ...(cabinet.lockDepth ? { backgroundColor: '#f0f0f0', cursor: 'not-allowed' } : {}) }}
                                            >
                                                {cabinet.standardDepths.map(d => (
                                                    <option key={d} value={d}>{d}</option>
                                                ))}
                                            </select>
                                        ) : (
                                            <input
                                                type="number"
                                                min={LIMITS.depth.min}
                                                max={LIMITS.depth.max}
                                                value={formData.depth}
                                                onChange={(e) => handleMasterDimChange('depth', Number(e.target.value))}
                                                onBlur={() => handleBlur('depth')}
                                                disabled={cabinet.lockDepth}
                                                style={cabinet.lockDepth ? { backgroundColor: '#f0f0f0', cursor: 'not-allowed' } : {}}
                                            />
                                        )}
                                    </label>
                                </div>

                                {cabinet.id === 'dolna-lodowka' && (
                                    <div style={{ marginTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                        <div style={{ background: '#f0f9ff', padding: '1rem', borderRadius: '0.5rem', border: '1px solid #bae6fd' }}>
                                            <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 'bold' }}>Wysokość korpusów twojej kuchni</label>
                                            <select
                                                value={formData.ovenBaseHeight || 720}
                                                onChange={handleOvenBaseHeightChange}
                                                style={{ width: '100%', padding: '0.4rem', border: '1px solid #ccc', borderRadius: '4px' }}
                                            >
                                                <option value={720}>720</option>
                                                <option value={760}>760</option>
                                                <option value={780}>780</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.2rem' }}>
                                                Wysokość wnęki na lodówkę (mm)
                                            </label>
                                            <select
                                                value={formData.fridgeSpaceHeight}
                                                onChange={handleFridgeHeightChange}
                                                style={{ width: '100%', padding: '0.2rem' }}
                                            >
                                                <option value={1780}>178 cm</option>
                                                <option value={1940}>194 cm</option>
                                            </select>
                                        </div>
                                    </div>
                                )}

                                {cabinet.id === 'dolna-narozna' && (
                                    <div style={{ marginTop: '0.5rem' }}>
                                        <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.2rem' }}>
                                            Szerokość Blendy (mm)
                                        </label>
                                        <input
                                            type="number"
                                            value={520}
                                            disabled
                                            style={{ width: '100%', padding: '0.2rem', backgroundColor: '#f0f0f0', cursor: 'not-allowed' }}
                                        />
                                        <label style={{ display: 'block', fontSize: '0.85rem', marginTop: '0.5rem', marginBottom: '0.2rem' }}>
                                            Szerokość Frontu (mm) - Wyliczana automatycznie
                                        </label>
                                        <input
                                            type="number"
                                            value={(formData.width || 1020) - 620} // Width - blenda (520) - pilaster (100)
                                            disabled
                                            style={{ width: '100%', padding: '0.2rem', backgroundColor: '#f0f0f0', cursor: 'not-allowed' }}
                                        />
                                    </div>
                                )}

                                {cabinet.id === 'dolna-narozna' && (
                                    <div style={{ marginTop: '1rem', padding: '0.5rem', background: '#fff', borderRadius: '4px', border: '1px solid #ddd' }}>
                                        <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', fontWeight: 'bold' }}>
                                            Strona szafki (Położenie blendy)
                                        </label>
                                        <div style={{ display: 'flex', gap: '1rem' }}>
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', cursor: 'pointer' }}>
                                                <input
                                                    type="radio"
                                                    name="cornerOrientation"
                                                    value="right"
                                                    checked={formData.cornerOrientation === 'right'}
                                                    onChange={handleOrientationChange}
                                                />
                                                Prawa (Standard)
                                            </label>
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', cursor: 'pointer' }}>
                                                <input
                                                    type="radio"
                                                    name="cornerOrientation"
                                                    value="left"
                                                    checked={formData.cornerOrientation === 'left'}
                                                    onChange={handleOrientationChange}
                                                />
                                                Lewa
                                            </label>
                                        </div>
                                    </div>
                                )}

                                {allowFullTopOption && (
                                    <div style={{ marginTop: '1rem' }}>
                                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.95rem' }}>
                                            <input
                                                type="checkbox"
                                                checked={formData.isFullTop || false}
                                                onChange={handleFullTopChange}
                                            />
                                            Pełny wieniec górny (płyta 18mm)
                                        </label>
                                    </div>
                                )}

                                <div style={{ marginTop: '1rem' }}>
                                    <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', fontWeight: 'bold' }}>
                                        Kolor Korpusu
                                    </label>
                                    <select
                                        value={formData.bodyColor}
                                        onChange={handleColorChange}
                                        style={{
                                            width: '100%',
                                            padding: '0.5rem',
                                            border: '1px solid #ddd',
                                            borderRadius: '4px',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        {BODY_COLORS.map(color => (
                                            <option key={color.value} value={color.value}>
                                                {color.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {cabinet.id === 'dolna-lodowka' && (
                                    <div style={{ marginTop: '0.5rem', padding: '0.5rem', background: '#fff', borderRadius: '4px', border: '1px solid #ddd' }}>
                                        <label style={{ display: 'block', fontSize: '0.9rem', fontWeight: 'bold', marginBottom: '0.4rem' }}>
                                            Konfiguracja (Nawierty)
                                        </label>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={formData.configUnder?.includes('Nawierty z lewej')}
                                                    onChange={(e) => handleConfigUnderChange('Nawierty z lewej', e.target.checked)}
                                                />
                                                Nawierty z lewej
                                            </label>
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={formData.configUnder?.includes('Nawierty z prawej')}
                                                    onChange={(e) => handleConfigUnderChange('Nawierty z prawej', e.target.checked)}
                                                />
                                                Nawierty z prawej
                                            </label>
                                            <hr style={{ width: '100%', border: 'none', borderTop: '1px solid #eee', margin: '0.2rem 0' }} />
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={formData.configUnder?.some(o => o.toLowerCase().includes('drzwi'))}
                                                    onChange={(e) => handleConfigUnderChange('Drzwi', e.target.checked)}
                                                />
                                                Drzwi
                                            </label>
                                            <div style={{ marginLeft: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.3rem', opacity: formData.configUnder?.some(o => o.toLowerCase().includes('drzwi')) ? 1 : 0.5 }}>
                                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.configUnder?.includes('1 półka')}
                                                        onChange={(e) => handleConfigUnderChange('1 półka', e.target.checked)}
                                                        disabled={!formData.configUnder?.some(o => o.toLowerCase().includes('drzwi'))}
                                                    />
                                                    1 Półka
                                                </label>
                                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: blockTwoShelvesFridge ? 0.4 : 1 }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.configUnder?.includes('2 półki')}
                                                        onChange={(e) => handleConfigUnderChange('2 półki', e.target.checked)}
                                                        disabled={!formData.configUnder?.some(o => o.toLowerCase().includes('drzwi')) || blockTwoShelvesFridge}
                                                    />
                                                    2 Półki
                                                    {blockTwoShelvesFridge && <span style={{ fontSize: '0.75rem', color: '#999', marginLeft: '0.3rem' }}>(wymaga wnęki nad lodówką &gt; 60 cm)</span>}
                                                </label>
                                            </div>
                                            <hr style={{ width: '100%', border: 'none', borderTop: '1px solid #eee', margin: '0.2rem 0' }} />
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={formData.configUnder?.includes('Siłowniki')}
                                                    onChange={(e) => handleConfigUnderChange('Siłowniki', e.target.checked)}
                                                />
                                                Siłowniki
                                            </label>
                                            <div style={{ marginLeft: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.3rem', opacity: formData.configUnder?.includes('Siłowniki') ? 1 : 0.5 }}>
                                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.configUnder?.includes('Siłowniki 1 półka')}
                                                        onChange={(e) => handleConfigUnderChange('Siłowniki 1 półka', e.target.checked)}
                                                        disabled={!formData.configUnder?.includes('Siłowniki')}
                                                    />
                                                    1 Półka
                                                </label>
                                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: blockTwoShelvesFridge ? 0.4 : 1 }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.configUnder?.includes('Siłowniki 2 półki')}
                                                        onChange={(e) => handleConfigUnderChange('Siłowniki 2 półki', e.target.checked)}
                                                        disabled={!formData.configUnder?.includes('Siłowniki') || blockTwoShelvesFridge}
                                                    />
                                                    2 Półki
                                                    {blockTwoShelvesFridge && <span style={{ fontSize: '0.75rem', color: '#999', marginLeft: '0.3rem' }}>(wymaga wnęki nad lodówką &gt; 60 cm)</span>}
                                                </label>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {cabinet.id === 'dolna-narozna' && (
                                    <div style={{ marginTop: '0.5rem', padding: '0.5rem', background: '#fff', borderRadius: '4px', border: '1px solid #ddd' }}>
                                        <label style={{ display: 'block', fontSize: '0.9rem', fontWeight: 'bold', marginBottom: '0.4rem' }}>
                                            Konfiguracja (Nawierty)
                                        </label>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={formData.configUnder?.some(o => o.toLowerCase().includes('drzwi'))}
                                                    onChange={(e) => handleConfigUnderChange('Drzwi', e.target.checked)}
                                                />
                                                Drzwi
                                            </label>
                                            <div style={{ marginLeft: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.3rem', opacity: formData.configUnder?.some(o => o.toLowerCase().includes('drzwi')) ? 1 : 0.5 }}>
                                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: isShelfAllowed(1) ? 1 : 0.5 }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.configUnder?.includes('1 półka')}
                                                        onChange={(e) => handleConfigUnderChange('1 półka', e.target.checked)}
                                                        disabled={!formData.configUnder?.some(o => o.toLowerCase().includes('drzwi')) || !isShelfAllowed(1)}
                                                    />
                                                    1 Półka
                                                </label>
                                            </div>
                                            <hr style={{ width: '100%', border: 'none', borderTop: '1px solid #eee', margin: '0.2rem 0' }} />
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={formData.configUnder?.includes('Magic Corner')}
                                                    onChange={(e) => handleConfigUnderChange('Magic Corner', e.target.checked)}
                                                />
                                                Magic Corner
                                            </label>
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={formData.configUnder?.includes('Le Mans')}
                                                    onChange={(e) => handleConfigUnderChange('Le Mans', e.target.checked)}
                                                />
                                                Le Mans
                                            </label>
                                        </div>
                                    </div>
                                )}

                                {cabinet.id === 'dolna-zlew' && (
                                    <div style={{ marginTop: '0.5rem', padding: '0.5rem', background: '#fff', borderRadius: '4px', border: '1px solid #ddd' }}>
                                        <label style={{ display: 'block', fontSize: '0.9rem', fontWeight: 'bold', marginBottom: '0.4rem' }}>
                                            Konfiguracja (Nawierty)
                                        </label>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={formData.configUnder?.includes('Nawierty z lewej')}
                                                    onChange={(e) => handleConfigUnderChange('Nawierty z lewej', e.target.checked)}
                                                />
                                                Nawierty z lewej
                                            </label>
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={formData.configUnder?.includes('Nawierty z prawej')}
                                                    onChange={(e) => handleConfigUnderChange('Nawierty z prawej', e.target.checked)}
                                                />
                                                Nawierty z prawej
                                            </label>
                                            <hr style={{ width: '100%', border: 'none', borderTop: '1px solid #eee', margin: '0.2rem 0' }} />
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={formData.configUnder?.some(o => o.toLowerCase().includes('drzwi'))}
                                                    onChange={(e) => handleConfigUnderChange('Drzwi', e.target.checked)}
                                                />
                                                Drzwi
                                            </label>
                                            <div style={{ marginLeft: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.3rem', opacity: formData.configUnder?.some(o => o.toLowerCase().includes('drzwi')) ? 1 : 0.5 }}>
                                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: isShelfAllowed(1) ? 1 : 0.5 }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.configUnder?.includes('1 półka')}
                                                        onChange={(e) => handleConfigUnderChange('1 półka', e.target.checked)}
                                                        disabled={!formData.configUnder?.some(o => o.toLowerCase().includes('drzwi')) || !isShelfAllowed(1)}
                                                    />
                                                    1 Półka
                                                </label>
                                            </div>
                                            <hr style={{ width: '100%', border: 'none', borderTop: '1px solid #eee', margin: '0.2rem 0' }} />
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={formData.configUnder?.includes('1 szuflada')}
                                                    onChange={(e) => handleConfigUnderChange('1 szuflada', e.target.checked)}
                                                />
                                                1 Szuflada
                                            </label>
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={formData.configUnder?.includes('2 szuflady (główna + wewnętrzna)')}
                                                    onChange={(e) => handleConfigUnderChange('2 szuflady (główna + wewnętrzna)', e.target.checked)}
                                                />
                                                2 Szuflady (główna + wewnętrzna)
                                            </label>
                                        </div>
                                    </div>
                                )}

                                {cabinet.id.startsWith('gorna-') && (
                                    <div style={{ marginTop: '0.5rem', padding: '0.5rem', background: '#fff', borderRadius: '4px', border: '1px solid #ddd' }}>
                                        <label style={{ display: 'block', fontSize: '0.9rem', fontWeight: 'bold', marginBottom: '0.4rem' }}>
                                            Konfiguracja (Nawierty)
                                        </label>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={formData.configUnder?.includes('Nawierty z lewej')}
                                                    onChange={(e) => handleConfigUnderChange('Nawierty z lewej', e.target.checked)}
                                                />
                                                Nawierty z lewej
                                            </label>
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={formData.configUnder?.includes('Nawierty z prawej')}
                                                    onChange={(e) => handleConfigUnderChange('Nawierty z prawej', e.target.checked)}
                                                />
                                                Nawierty z prawej
                                            </label>
                                            <hr style={{ width: '100%', border: 'none', borderTop: '1px solid #eee', margin: '0.2rem 0' }} />
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={formData.configUnder?.some(o => o.toLowerCase().includes('drzwi'))}
                                                    onChange={(e) => handleConfigUnderChange('Drzwi', e.target.checked)}
                                                />
                                                Drzwi
                                            </label>
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={formData.configUnder?.includes('Siłowniki')}
                                                    onChange={(e) => handleConfigUnderChange('Siłowniki', e.target.checked)}
                                                />
                                                Siłowniki
                                            </label>
                                            <hr style={{ width: '100%', border: 'none', borderTop: '1px solid #eee', margin: '0.2rem 0' }} />
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', opacity: (formData.configUnder?.some(o => o.toLowerCase().includes('drzwi')) || formData.configUnder?.includes('Siłowniki')) ? 1 : 0.5 }}>
                                                {[1, 2, 3].map(num => (
                                                    <label key={num} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: isShelfAllowed(num) ? 1 : 0.5 }}>
                                                        <input
                                                            type="checkbox"
                                                            checked={formData.configUnder?.includes(`${num} półk` + (num === 1 ? 'a' : 'i'))}
                                                            onChange={(e) => handleConfigUnderChange(`${num} półk` + (num === 1 ? 'a' : 'i'), e.target.checked)}
                                                            disabled={(!formData.configUnder?.some(o => o.toLowerCase().includes('drzwi')) && !formData.configUnder?.includes('Siłowniki')) || !isShelfAllowed(num)}
                                                        />
                                                        {num} Półk{num === 1 ? 'a' : 'i'}
                                                    </label>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {cabinet.id !== 'dolna-piekarnik' && cabinet.id !== 'dolna-lodowka' && cabinet.id !== 'dolna-narozna' && cabinet.id !== 'dolna-zlew' && !cabinet.id.startsWith('gorna-') && (
                                    <div style={{ marginTop: '0.5rem', padding: '0.5rem', background: '#fff', borderRadius: '4px', border: '1px solid #ddd' }}>
                                        <label style={{ display: 'block', fontSize: '0.9rem', fontWeight: 'bold', marginBottom: '0.4rem' }}>
                                            Konfiguracja (Nawierty)
                                        </label>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={formData.configUnder?.includes('Nawierty z lewej')}
                                                    onChange={(e) => handleConfigUnderChange('Nawierty z lewej', e.target.checked)}
                                                />
                                                Nawierty z lewej
                                            </label>
                                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={formData.configUnder?.includes('Nawierty z prawej')}
                                                    onChange={(e) => handleConfigUnderChange('Nawierty z prawej', e.target.checked)}
                                                />
                                                Nawierty z prawej
                                            </label>
                                            <hr style={{ width: '100%', border: 'none', borderTop: '1px solid #eee', margin: '0.2rem 0' }} />
                                            {/* Drzwi */}
                                            {!cabinet.id.startsWith('gorna-') && (
                                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.configUnder?.some(o => o.toLowerCase().includes('drzwi'))}
                                                        onChange={(e) => handleConfigUnderChange('Drzwi', e.target.checked)}
                                                    />
                                                    Drzwi
                                                </label>
                                            )}

                                            {/* Półki (zależne od Drzwi dla dolnych, domyślne dla górnych) */}
                                            <div style={{ marginLeft: !cabinet.id.startsWith('gorna-') ? '1.5rem' : '0', display: 'flex', flexDirection: 'column', gap: '0.3rem', opacity: (cabinet.id.startsWith('gorna-') || formData.configUnder?.some(o => o.toLowerCase().includes('drzwi'))) ? 1 : 0.5 }}>
                                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: isShelfAllowed(1) ? 1 : 0.5 }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.configUnder?.includes('1 półka')}
                                                        onChange={(e) => handleConfigUnderChange('1 półka', e.target.checked)}
                                                        disabled={(!cabinet.id.startsWith('gorna-') && !formData.configUnder?.some(o => o.toLowerCase().includes('drzwi'))) || !isShelfAllowed(1)}
                                                    />
                                                    1 Półka
                                                </label>
                                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: isShelfAllowed(2) ? 1 : 0.5 }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.configUnder?.includes('2 półki')}
                                                        onChange={(e) => handleConfigUnderChange('2 półki', e.target.checked)}
                                                        disabled={(!cabinet.id.startsWith('gorna-') && !formData.configUnder?.some(o => o.toLowerCase().includes('drzwi'))) || !isShelfAllowed(2)}
                                                    />
                                                    2 Półki
                                                </label>
                                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: isShelfAllowed(3) ? 1 : 0.5 }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.configUnder?.includes('3 półki')}
                                                        onChange={(e) => handleConfigUnderChange('3 półki', e.target.checked)}
                                                        disabled={(!cabinet.id.startsWith('gorna-') && !formData.configUnder?.some(o => o.toLowerCase().includes('drzwi'))) || !isShelfAllowed(3)}
                                                    />
                                                    3 Półki
                                                </label>
                                            </div>

                                            {/* Szuflady (Tylko dla dolnych, wykluczają się z drzwiami) */}
                                            {!cabinet.id.startsWith('gorna-') && (
                                                <>
                                                    <hr style={{ width: '100%', border: 'none', borderTop: '1px solid #eee', margin: '0.2rem 0' }} />
                                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                        <input
                                                            type="checkbox"
                                                            checked={formData.configUnder?.includes('1 szuflada')}
                                                            onChange={(e) => handleConfigUnderChange('1 szuflada', e.target.checked)}
                                                        />
                                                        1 Szuflada
                                                    </label>
                                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                        <input
                                                            type="checkbox"
                                                            checked={formData.configUnder?.includes('2 szuflady')}
                                                            onChange={(e) => handleConfigUnderChange('2 szuflady', e.target.checked)}
                                                        />
                                                        2 Szuflady
                                                    </label>
                                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                        <input
                                                            type="checkbox"
                                                            checked={formData.configUnder?.includes('3 szuflady')}
                                                            onChange={(e) => handleConfigUnderChange('3 szuflady', e.target.checked)}
                                                        />
                                                        3 Szuflady
                                                    </label>
                                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                        <input
                                                            type="checkbox"
                                                            checked={formData.configUnder?.includes('3 szuflady (2 wysokie jedna niska)')}
                                                            onChange={(e) => handleConfigUnderChange('3 szuflady (2 wysokie jedna niska)', e.target.checked)}
                                                        />
                                                        3 Szuflady (2 wysokie jedna niska)
                                                    </label>
                                                </>
                                            )}

                                            {filteredOptions.length > 0 && filteredOptions.filter(opt => !['Drzwi', 'Para drzwi', '1 półka', '2 półki', '3 półki', '4 półki', '1 szuflada', '2 szuflady', '3 szuflady', '3 szuflady (2 wysokie jedna niska)', 'Siłowniki'].includes(opt)).map(opt => (
                                                <React.Fragment key={opt}>
                                                    <hr style={{ width: '100%', border: 'none', borderTop: '1px solid #eee', margin: '0.2rem 0' }} />
                                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                        <input
                                                            type="checkbox"
                                                            checked={formData.configUnder?.includes(opt)}
                                                            onChange={(e) => handleConfigUnderChange(opt, e.target.checked)}
                                                        />
                                                        {opt}
                                                    </label>
                                                </React.Fragment>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {cabinet.id === 'dolna-piekarnik' && (
                                    <div style={{ marginTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                        {/* Oven Base Height */}
                                        <div style={{ background: '#f0f9ff', padding: '1rem', borderRadius: '0.5rem', border: '1px solid #bae6fd' }}>
                                            <h3 style={{ marginTop: 0, fontSize: '1rem', marginBottom: '0.5rem' }}>Baza Słupka Piekarnikowego</h3>
                                            <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 'bold' }}>Wysokość dolnej przestrzeni bazy (mm)</label>
                                            <select
                                                value={formData.ovenBaseHeight || 720}
                                                onChange={handleOvenBaseHeightChange}
                                                style={{ width: '100%', padding: '0.4rem', border: '1px solid #ccc', borderRadius: '4px' }}
                                            >
                                                <option value={720}>720</option>
                                                <option value={760}>760</option>
                                                <option value={780}>780</option>
                                            </select>
                                            <p style={{ fontSize: '0.8rem', color: '#666', marginTop: '0.4rem', marginBottom: 0 }}>
                                                Ta opcja definiuje gdzie zacznie się główna dolna podpora piekarnika.  Wybór opcji w formularzu "Obniżenie piekarnika" odejmie od tego wymiaru na dole 140 mm w razie potrzeby.
                                            </p>
                                        </div>

                                        {/* Oven Height */}
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.2rem' }}>
                                                Wysokość wnęki na piekarnik (mm)
                                            </label>
                                            <input
                                                type="number"
                                                value={formData.ovenSpaceHeight}
                                                onChange={handleOvenHeightChange}
                                                style={{ width: '100%', padding: '0.2rem', backgroundColor: '#f0f0f0', cursor: 'not-allowed' }}
                                                disabled={true}
                                            />
                                        </div>

                                        {/* Microwave Height */}
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.2rem' }}>
                                                Wysokość wnęki na mikrofalówkę (mm)
                                            </label>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginTop: '0.2rem' }}>
                                                <input
                                                    type="range"
                                                    min={380}
                                                    max={600}
                                                    step={10}
                                                    value={formData.microwaveSpaceHeight || 380}
                                                    onChange={handleMicrowaveHeightChange}
                                                    style={{ width: '100%', cursor: 'pointer', margin: 0, padding: 0, outline: 'none' }}
                                                />
                                                <input
                                                    type="number"
                                                    min={380}
                                                    max={600}
                                                    value={formData.microwaveSpaceHeight || 380}
                                                    onChange={handleMicrowaveHeightChange}
                                                    style={{ width: '100%', padding: '0.2rem' }}
                                                />
                                            </div>
                                        </div>

                                        {/* Config Under */}
                                        {/* Config Under - Checkboxes */}
                                        <div style={{ marginTop: '0.5rem', padding: '0.5rem', background: '#fff', borderRadius: '4px', border: '1px solid #ddd' }}>
                                            <label style={{ display: 'block', fontSize: '0.9rem', fontWeight: 'bold', marginBottom: '0.4rem' }}>
                                                Nawierty pod piekarnikiem
                                            </label>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', marginBottom: '0.8rem' }}>
                                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#c05621', fontWeight: '500' }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.configUnder?.includes('Obniżenie piekarnika o 1 szufladę (14 cm)')}
                                                        onChange={(e) => handleConfigUnderChange('Obniżenie piekarnika o 1 szufladę (14 cm)', e.target.checked)}
                                                    />
                                                    Obniżenie piekarnika o 1 szufladę (14 cm)
                                                </label>
                                            </div>
                                            <hr style={{ width: '100%', border: 'none', borderTop: '1px solid #eee', margin: '0.5rem 0' }} />
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.configUnder?.includes('Nawierty z lewej')}
                                                        onChange={(e) => handleConfigUnderChange('Nawierty z lewej', e.target.checked)}
                                                    />
                                                    Nawierty z lewej
                                                </label>
                                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.configUnder?.includes('Nawierty z prawej')}
                                                        onChange={(e) => handleConfigUnderChange('Nawierty z prawej', e.target.checked)}
                                                    />
                                                    Nawierty z prawej
                                                </label>
                                                <hr style={{ width: '100%', border: 'none', borderTop: '1px solid #eee', margin: '0.2rem 0' }} />
                                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.configUnder?.includes('Drzwi')}
                                                        onChange={(e) => handleConfigUnderChange('Drzwi', e.target.checked)}
                                                    />
                                                    Drzwi
                                                </label>

                                                <div style={{ marginLeft: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.3rem', opacity: formData.configUnder?.includes('Drzwi') ? 1 : 0.5 }}>
                                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                        <input
                                                            type="checkbox"
                                                            checked={formData.configUnder?.includes('1 półka')}
                                                            onChange={(e) => handleConfigUnderChange('1 półka', e.target.checked)}
                                                            disabled={!formData.configUnder?.includes('Drzwi')}
                                                        />
                                                        1 Półka
                                                    </label>
                                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                        <input
                                                            type="checkbox"
                                                            checked={formData.configUnder?.includes('2 półki')}
                                                            onChange={(e) => handleConfigUnderChange('2 półki', e.target.checked)}
                                                            disabled={!formData.configUnder?.includes('Drzwi')}
                                                        />
                                                        2 Półki
                                                    </label>
                                                </div>

                                                <hr style={{ width: '100%', border: 'none', borderTop: '1px solid #eee', margin: '0.2rem 0' }} />

                                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.configUnder?.includes('3 szuflady (2 wysokie jedna niska)')}
                                                        onChange={(e) => handleConfigUnderChange('3 szuflady (2 wysokie jedna niska)', e.target.checked)}
                                                    />
                                                    3 Szuflady (2 wysokie jedna niska)
                                                </label>
                                            </div>
                                        </div>

                                        {/* Config Above */}
                                        {/* Config Above - Checkboxes */}
                                        <div style={{ marginTop: '0.5rem', padding: '0.5rem', background: '#fff', borderRadius: '4px', border: '1px solid #ddd' }}>
                                            <label style={{ display: 'block', fontSize: '0.9rem', fontWeight: 'bold', marginBottom: '0.4rem' }}>
                                                Nawierty nad piekarnikiem
                                            </label>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.configAbove?.includes('Siłowniki')}
                                                        onChange={(e) => handleConfigAboveChange('Siłowniki', e.target.checked)}
                                                    />
                                                    Siłowniki
                                                </label>

                                                <hr style={{ width: '100%', border: 'none', borderTop: '1px solid #eee', margin: '0.2rem 0' }} />

                                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.configAbove?.includes('Drzwi')}
                                                        onChange={(e) => handleConfigAboveChange('Drzwi', e.target.checked)}
                                                    />
                                                    Drzwi
                                                </label>

                                                <div style={{ marginLeft: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.3rem', opacity: formData.configAbove?.includes('Drzwi') ? 1 : 0.5 }}>
                                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                        <input
                                                            type="checkbox"
                                                            checked={formData.configAbove?.includes('Półka')}
                                                            onChange={(e) => handleConfigAboveChange('Półka', e.target.checked)}
                                                            disabled={!formData.configAbove?.includes('Drzwi')}
                                                        />
                                                        1 Półka
                                                    </label>
                                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                        <input
                                                            type="checkbox"
                                                            checked={formData.configAbove?.includes('2 półki')}
                                                            onChange={(e) => handleConfigAboveChange('2 półki', e.target.checked)}
                                                            disabled={!formData.configAbove?.includes('Drzwi') || blockTwoShelvesAbove}
                                                        />
                                                        2 Półki {blockTwoShelvesAbove && <span style={{ fontSize: '0.8rem', color: '#888' }}>(wysokość wnęki &lt; 45cm)</span>}
                                                    </label>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className={styles.elementsList} style={{ marginBottom: '1rem', border: '1px solid #eee', borderRadius: '4px' }}>
                                <div style={{ padding: '0.5rem', background: '#f9f9f9', borderBottom: '1px solid #eee', fontWeight: 'bold', fontSize: '0.9rem' }}>
                                    Lista Elementów (Automatyczna)
                                </div>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                                    <tbody>
                                        {formData.elements.map((el) => {
                                            let dimensions = "";
                                            const name = el.name.toLowerCase();

                                            // Format based on element type
                                            if (name.includes('bok')) {
                                                // Sides: Height x Depth
                                                dimensions = `${el.height} x ${el.depth}`;
                                            } else if (name.includes('wieniec')) {
                                                // Rims
                                                if (name.includes('pionowy')) {
                                                    // Vertical rims (stretchers): Width x Height
                                                    dimensions = `${el.width} x ${el.height}`;
                                                } else {
                                                    // Standard rims: Width x Depth
                                                    dimensions = `${el.width} x ${el.depth}`;
                                                }
                                            } else if (name.includes('plecy')) {
                                                // Back: Height x Width
                                                dimensions = `${el.height} x ${el.width}`;
                                            } else if (name.includes('blenda')) {
                                                // Blenda: Height x Width
                                                dimensions = `${el.height} x ${el.width}`;
                                            } else if (name.includes('listwa')) {
                                                // Listwa: Width x Height
                                                dimensions = `${el.width} x ${el.height}`;
                                            } else {
                                                // Fallback
                                                dimensions = `${el.width || el.height} x ${el.depth || el.width}`;
                                            }

                                            return (
                                                <tr key={el.id} style={{ borderBottom: '1px solid #eee' }}>
                                                    <td style={{ padding: '0.5rem' }}>{el.name}</td>
                                                    <td style={{ padding: '0.5rem', textAlign: 'right', color: '#666' }}>
                                                        {dimensions} mm
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            <div className={styles.summary}>
                                <p><strong>Kosztorys:</strong></p>
                                <p>Korpus ({calculation.totalM2Body.toFixed(3)} m²): {calculation.boardCost.toFixed(2)} PLN</p>
                                <p>Plecy ({calculation.totalM2Back.toFixed(3)} m²): {calculation.backCost.toFixed(2)} PLN</p>
                                <p>Nogi ({calculation.legsCount} szt.): {calculation.legsCost.toFixed(2)} PLN</p>
                                <p className={styles.total}>Razem: {calculation.total.toFixed(2)} PLN</p>
                            </div>

                            <div className={styles.actions}>
                                <button type="button" className="btn btn-secondary" onClick={onClose}>
                                    Anuluj
                                </button>
                                <button type="submit" className="btn btn-primary">
                                    Zapisz / Dodaj do koszyka
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div >
        </div >
    );
}
