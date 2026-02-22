import { Cabinet } from "@/data/cabinets";

export interface PricingSettings {
    pricePerM2Body: number;
    pricePerM2Back: number;
    pricePerLeg: number;
}

export interface CalculationResult {
    totalM2Body: number;
    totalM2Back: number;
    boardCost: number;
    backCost: number;
    legsCount: number;
    legsCost: number;
    total: number;
}

export const defaultPricingSettings: PricingSettings = {
    pricePerM2Body: 200,
    pricePerM2Back: 30,
    pricePerLeg: 4,
};

export function calculateCabinet(cabinet: Cabinet, settings: PricingSettings = defaultPricingSettings): CalculationResult {
    let totalM2Body = 0;
    let totalM2Back = 0;

    // STRICT RULE: Cabinet consists ONLY of fixed elements.
    // We ignore cabinet.elements and calculate based on master dimensions.
    // Check for isFullTop in cabinet object (casted to any to avoid type error if interface not updated)
    const isFullTop = (cabinet as any).isFullTop || false;
    const config = (cabinet as any).configuration || "";
    const orientation = (cabinet as any).cornerOrientation || "right"; // Default to right
    const frontWidth = (cabinet as any).frontWidth || 600; // Default to 600mm
    const fridgeSpaceHeight = (cabinet as any).fridgeSpaceHeight || 1780; // Default to 1780mm

    const elementsToCalculate = generateFixedElements(cabinet.width, cabinet.height, cabinet.depth, isFullTop, config, cabinet.id, orientation, frontWidth, fridgeSpaceHeight);

    elementsToCalculate.forEach((el) => {
        // Convert mm to m (divide by 1000)
        // Area in m2 = (w_mm * d_mm) / 1,000,000
        const w = el.width || 0;
        const h = el.height || 0;
        const d = el.depth || 0;

        let areaMM2 = 0;

        // Calculate area based on which dimensions are present
        if (el.width && el.depth) {
            areaMM2 = w * d;
        } else if (el.height && el.depth) {
            areaMM2 = h * d;
        } else if (el.width && el.height) {
            areaMM2 = w * h;
        }

        const areaM2 = areaMM2 / 1000000;

        // Check if element is "Plecy" (Back)
        // We check both ID and Name to be safe, case-insensitive
        // EXCEPTION: "Plecy 18mm" is structural board, so it should count as Body, not Back (HDF).
        const isStructureBack = el.name.includes("18mm") || el.id.includes("18mm");
        const isBack = !isStructureBack && (el.id.toLowerCase().includes("plecy") || el.name.toLowerCase().includes("plecy"));

        if (isBack) {
            totalM2Back += areaM2;
        } else {
            totalM2Body += areaM2;
        }
    });

    const boardCost = totalM2Body * settings.pricePerM2Body;
    const backCost = totalM2Back * settings.pricePerM2Back;

    // Legs calculation based on cabinet width
    let legsCount = 0;
    const width = cabinet.width; // master width in mm

    if (cabinet.id.includes('gorna')) {
        legsCount = 0;
    } else if (width < 240) {
        legsCount = 2;
    } else if (width >= 240 && width <= 850) {
        legsCount = 4;
    } else if (width >= 851 && width <= 1200) {
        legsCount = 6;
    } else if (width > 1200) {
        legsCount = 6;
    }

    const legsCost = legsCount * settings.pricePerLeg;
    const total = boardCost + backCost + legsCost;

    return {
        totalM2Body: parseFloat(totalM2Body.toFixed(6)),
        totalM2Back: parseFloat(totalM2Back.toFixed(6)),
        boardCost: parseFloat(boardCost.toFixed(2)),
        backCost: parseFloat(backCost.toFixed(2)),
        legsCount,
        legsCost: parseFloat(legsCost.toFixed(2)),
        total: parseFloat(total.toFixed(2)),
    };
}

export function generateFixedElements(
    width: number,
    height: number,
    depth: number,
    isFullTop: boolean = false,
    configuration: string = "",
    cabinetId: string = "",
    cornerOrientation: 'left' | 'right' = 'right',
    frontWidth: number = 600,
    fridgeSpaceHeight: number = 1800,
    ovenSpaceHeight: number = 590,
    configUnder: string[] = [],
    configAbove: string[] = [],
    microwaveSpaceHeight: number = 380,
    ovenBaseHeight: number = 720
): any[] {
    const elements = [];

    // 1. Bok lewy
    elements.push({
        id: 'bok-lewy',
        name: 'Bok lewy',
        height: height,
        depth: depth
    });

    // 2. Bok prawy
    elements.push({
        id: 'bok-prawy',
        name: 'Bok prawy',
        height: height,
        depth: depth
    });

    // 3. Wieniec dolny
    elements.push({
        id: 'wieniec-dolny',
        name: 'Wieniec dolny',
        width: width - 36,
        depth: depth - 20
    });

    if (cabinetId === 'dolna-lodowka') {
        if (ovenBaseHeight === 760 || ovenBaseHeight === 780) {
            elements.push({
                id: 'wieniec-dolny-dodatkowy',
                name: 'Wieniec dolny dodatkowy',
                width: width - 36,
                depth: depth - 20
            });
            elements.push({
                id: 'plecy-dol-dodatkowe',
                name: 'Plecy (szpara dolna)',
                width: width - 4,
                height: ovenBaseHeight === 760 ? 56 : 76 // 60/80 mm full distance, minus 4mm
            });
        }

        // ... (Logic for dolna-lodowka remains same)
        const fridgeHeight = fridgeSpaceHeight;
        elements.push({
            id: 'wieniec-srodkowy',
            name: 'Wieniec środkowy',
            width: width - 36,
            depth: depth - 20
        });

        elements.push({
            id: 'listwa-wzmoc-1',
            name: 'Listwa wzmacniająca (dół)',
            width: width - 36,
            height: 100,
            depth: 18
        });

        elements.push({
            id: 'listwa-wzmoc-2',
            name: 'Listwa wzmacniająca (góra)',
            width: width - 36,
            height: 100,
            depth: 18
        });

        const topSpaceHeight = height - fridgeSpaceHeight - 18 - 18;
        if (topSpaceHeight > 0) {
            elements.push({
                id: 'plecy-gora',
                name: 'Plecy (góra)',
                width: width - 4,
                height: topSpaceHeight + 32
            });
        }
    } else if (cabinetId === 'dolna-piekarnik') {
        // OVEN TOWER LOGIC

        // 1. Rims
        // Bottom was added.
        // Under Oven Rim: At 720mm (standard base logic) or fixed?
        // Let's assume 720mm bottom space (standard base).
        // If bottom rim (18) + space (X) + rim (18) = 720?? Usually 720 is body height.
        // For tall cabinets, the oven is usually at a comfortable height. 
        // 720mm is typical for "szafka dolna" height. So oven sits on top of a 720 base.
        // So Under Rim should be at height 720 (top of rim) or something.
        // Let's stick to 720mm space.

        const isLoweredOven = configUnder.includes('Obniżenie piekarnika o 1 szufladę (14 cm)');
        const bottomSpaceH = isLoweredOven ? (ovenBaseHeight - 140) : ovenBaseHeight;

        elements.push({
            id: 'wieniec-srodkowy-dol',
            name: 'Wieniec środkowy (pod piekarnikiem)',
            width: width - 36,
            depth: depth - 20
        });

        elements.push({
            id: 'wieniec-srodkowy-gora',
            name: 'Wieniec środkowy (nad piekarnikiem)',
            width: width - 36,
            depth: depth - 20
        });

        elements.push({
            id: 'wieniec-srodkowy-mikrofala',
            name: 'Wieniec środkowy (nad mikrofalką)',
            width: width - 36,
            depth: depth - 20
        });

        // Configs Under - Add shelves/drawers to element list? 
        // Technically "Cabinet consists ONLY of fixed elements".
        // Drawers are hardware/fronts, usually not body parts.
        // But Shelves ARE body parts.

        if (configUnder) {
            configUnder.forEach(opt => {
                if (opt.includes('Półka') || opt.includes('półki')) {
                    const count = opt.includes('2') ? 2 : 1;
                    for (let i = 0; i < count; i++) {
                        elements.push({
                            id: `polka-dol-${i}`,
                            name: `Półka (dół) ${i + 1}`,
                            width: width - 36,
                            depth: depth - 20
                        });
                    }
                }
            });
        }

        if (configAbove) {
            configAbove.forEach(opt => {
                if (opt.includes('Półka') || opt.includes('półki')) {
                    const count = opt.includes('2') ? 2 : 1;
                    for (let i = 0; i < count; i++) {
                        elements.push({
                            id: `polka-gora-${i}`,
                            name: `Półka (góra) ${i + 1}`,
                            width: width - 36,
                            depth: depth - 20
                        });
                    }
                }
            });
        }

        // Back Panel - Split (No back behind oven)
        // Bottom Portion (up to 720mm)
        // Assuming back starts from bottom 0 to 720. 
        // Standard back is usually h-4. For split, we might want full coverage of the cabinet body parts.
        // Let's assume Bottom Back covers the bottom section fully.
        elements.push({
            id: 'plecy-dol',
            name: 'Plecy (dół)',
            width: width - 4,
            height: bottomSpaceH - 2 // Minus slight margin? Or full? Let's say -2 for bottom gap.
        });

        // Top Portion (Above Microwave)
        // Starts at bottomSpaceH + ovenSpaceHeight (590) + 18 (rim) + microwaveSpaceHeight + 18 (rim)? No, let's just consider the spaces.
        // Actually, the space from the very bottom the the top of the microwave is:
        // bottomSpaceH + ovenSpaceHeight + THICKNESS + microwaveSpaceHeight.
        const topBackHeight = height - (bottomSpaceH + ovenSpaceHeight + 18 + microwaveSpaceHeight) - 2; // Minus 2 for top gap

        if (topBackHeight > 0) {
            elements.push({
                id: 'plecy-gora-nad-mikrofala',
                name: 'Plecy (góra nad mikrofalką)',
                width: width - 4,
                height: topBackHeight
            });
        }

    }

    // 4. WIENIEC GÓRNY / WIEŃCE GÓRNE
    // ... (rest logic)
    if (cabinetId === 'dolna-zlew') {
        elements.push({
            id: 'wieniec-gorny-przod-pion',
            name: 'Wieniec górny pionowy (przód)',
            width: width - 36,
            height: 100,
            depth: 18
        });
        elements.push({
            id: 'wieniec-gorny-tyl-pion',
            name: 'Wieniec górny pionowy (tył)',
            width: width - 36,
            height: 100,
            depth: 18
        });
    } else if (isFullTop) {
        elements.push({
            id: 'wieniec-gorny-pelny',
            name: 'Wieniec górny (pełny)',
            width: width - 36,
            depth: depth - 20
        });
    } else {
        // Standard Top Rims
        elements.push({
            id: 'wieniec-gorny-przod',
            name: 'Wieniec górny (przód)',
            width: width - 36,
            depth: 100
        });

        elements.push({
            id: 'wieniec-gorny-tyl',
            name: 'Wieniec górny (tył)',
            width: width - 36,
            depth: 100
        });
    }

    // 5. Plecy
    if (cabinetId === 'dolna-zlew') {
        elements.push({
            id: 'plecy-18mm',
            name: 'Plecy 18mm',
            width: width - 36,
            height: 250,
            depth: 18
        });
    } else if (cabinetId === 'dolna-lodowka' || cabinetId === 'dolna-piekarnik') {
        // Handled inside specific blocks
    } else {
        // Standard Back
        elements.push({
            id: 'plecy',
            name: 'Plecy',
            width: width - 4,
            height: height - 4
        });
    }

    if (cabinetId === 'dolna-narozna') {
        elements.push({
            id: 'blenda-slepa',
            name: 'Blenda (ślepy front)',
            width: 520,
            height: height,
            depth: 18
        });
    }

    if (cabinetId !== 'dolna-piekarnik') {
        if (configUnder) {
            configUnder.forEach(opt => {
                const lowerOpt = opt.toLowerCase();
                if (lowerOpt.includes('półka') || lowerOpt.includes('półki')) {
                    let count = 1;
                    if (lowerOpt.includes('2')) count = 2;
                    else if (lowerOpt.includes('3')) count = 3;
                    else if (lowerOpt.includes('4')) count = 4;

                    for (let i = 0; i < count; i++) {
                        // Wymiary półki: standardowo szerokość - 36, głębokość - 20
                        let shelfWidth = width - 36;
                        let shelfDepth = depth - 20;

                        if (cabinetId === 'dolna-narozna') {
                            // W szafce narożnej np. 1020x530, po odliczeniu grubości wieńców, półka jest szersza 
                            // ale musimy też odliczyć blendę. Uproszczony wymiar półki dla narożnej:
                            shelfWidth = width - 36 - 520 + 20; // Przykładowo (width - blend + zakładka)
                            shelfDepth = depth - 20;
                        }

                        elements.push({
                            id: `polka-${i}`,
                            name: `Półka ${i + 1}`,
                            width: shelfWidth,
                            depth: shelfDepth
                        });
                    }
                }
            });
        }
    }

    return elements;
}
