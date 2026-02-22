"use client";

import React, { useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Grid } from "@react-three/drei";
import * as THREE from "three";

interface Szafka3DProps {
    width: number;
    height: number;
    depth: number;
    isFullTop?: boolean;
    bodyColor?: string;
    type?: string;
    cornerOrientation?: 'left' | 'right';
    frontWidth?: number;
    fridgeSpaceHeight?: number;
    ovenSpaceHeight?: number;
    microwaveSpaceHeight?: number;
    ovenBaseHeight?: number;
    configUnder?: string[];
    configAbove?: string[];
}

// Reusable Leg Component matching the reference image
// Structure: Top Plate + Cylinder Shaft + Bottom Foot
function CabinetLeg({ position, material }: { position: [number, number, number]; material: THREE.Material }) {
    const HEIGHT = 60;
    const SHAFT_RADIUS = 12; // 24mm diameter shaft
    const CAP_RADIUS = 22;   // 44mm diameter caps
    const CAP_HEIGHT = 5;    // 5mm thick caps

    // Shaft height is total minus caps
    const SHAFT_HEIGHT = HEIGHT - (CAP_HEIGHT * 2);

    return (
        <group position={position}>
            {/* Top Plate */}
            <mesh position={[0, HEIGHT / 2 - CAP_HEIGHT / 2, 0]} castShadow receiveShadow material={material}>
                <cylinderGeometry args={[CAP_RADIUS, CAP_RADIUS, CAP_HEIGHT, 32]} />
            </mesh>

            {/* Central Shaft */}
            <mesh position={[0, 0, 0]} castShadow receiveShadow material={material}>
                <cylinderGeometry args={[SHAFT_RADIUS, SHAFT_RADIUS, SHAFT_HEIGHT, 32]} />
            </mesh>

            {/* Bottom Foot */}
            <mesh position={[0, -HEIGHT / 2 + CAP_HEIGHT / 2, 0]} castShadow receiveShadow material={material}>
                <cylinderGeometry args={[CAP_RADIUS, CAP_RADIUS, CAP_HEIGHT, 32]} />
            </mesh>
        </group>
    );
}

export default function Szafka3D({ width, height, depth, isFullTop = false, bodyColor = "#fefdf5", type, cornerOrientation = 'right', frontWidth = 600, fridgeSpaceHeight = 1800, ovenSpaceHeight = 590, microwaveSpaceHeight = 380, ovenBaseHeight = 720, configUnder = [], configAbove = [] }: Szafka3DProps) {
    // ... (Constants and materials remain same)

    const THICKNESS = 18;
    const GAP = 0.1; // 0.1mm gap
    const LEG_HEIGHT = 60; // 60mm legs

    // --- Materials ---

    // 1. Body: Warm White (User requested)
    const bodyMaterial = useMemo(
        () =>
            new THREE.MeshStandardMaterial({
                color: bodyColor,
                roughness: 0.5,
                metalness: 0.1,
            }),
        [bodyColor]
    );

    // 2. Wood: Natural Oak (For visible gaps and outer back)
    const woodMaterial = useMemo(
        () =>
            new THREE.MeshStandardMaterial({
                color: "#d4a373",
                roughness: 0.6,
                metalness: 0.1,
            }),
        []
    );

    // 3. Inner Back: Slightly lighter gray than body (or distinct)
    const innerBackMaterial = useMemo(
        () =>
            new THREE.MeshStandardMaterial({
                color: "#f3f4f6", // Lighter gray
                roughness: 0.5,
                metalness: 0.1,
            }),
        []
    );

    // 4. Edge Veneer:
    // - For White: Distinct Gray (#c0c0c0)
    // - For Cashmere/Anthracite: Match Body Color
    const edgeColor = useMemo(() => {
        if (bodyColor === '#d1c9bf' || bodyColor === '#383838') return bodyColor;
        return "#dcdcdc";
    }, [bodyColor]);

    const edgeMaterial = useMemo(
        () =>
            new THREE.MeshStandardMaterial({
                color: edgeColor,
                roughness: 0.8,
                metalness: 0.0,
            }),
        [edgeColor]
    );

    // 5. Legs: Matte Black (as per image)
    const legMaterial = useMemo(
        () =>
            new THREE.MeshStandardMaterial({
                color: "#202020", // Matte Black
                roughness: 0.7,   // Less shiny, more matte plastic/metal
                metalness: 0.2,
            }),
        []
    );

    // --- Material Assignments (Multi-Material Meshes) ---
    const sideMaterials = useMemo(
        () => [
            bodyMaterial, // Right
            bodyMaterial, // Left
            bodyMaterial, // Top
            bodyMaterial, // Bottom
            edgeMaterial, // Front (Veneer)
            bodyMaterial, // Back
        ],
        [bodyMaterial, edgeMaterial]
    );

    const rimMaterials = useMemo(
        () => [
            edgeMaterial, // Right
            edgeMaterial, // Left
            bodyMaterial, // Top
            bodyMaterial, // Bottom
            edgeMaterial, // Front
            bodyMaterial, // Back
        ],
        [bodyMaterial, woodMaterial, edgeMaterial]
    );

    const backPanelMaterials = useMemo(
        () => [
            woodMaterial, // Right
            woodMaterial, // Left
            woodMaterial, // Top
            woodMaterial, // Bottom
            innerBackMaterial, // Front
            woodMaterial, // Back
        ],
        [woodMaterial, innerBackMaterial, edgeMaterial]
    );

    const blendaMaterials = useMemo(
        () => [
            edgeMaterial, // Right (x+) - Narrow edge
            edgeMaterial, // Left (x-) - Narrow edge
            edgeMaterial, // Top (y+) - Narrow edge
            edgeMaterial, // Bottom (y-) - Narrow edge
            bodyMaterial, // Front (z+) - Large Face
            bodyMaterial, // Back (z-) - Large Face
        ],
        [bodyMaterial, edgeMaterial]
    );



    // --- Geometry & Positioning ---


    const sideGeoArgs: [number, number, number] = [THICKNESS, height, depth];
    const leftSidePos: [number, number, number] = [-width / 2 + THICKNESS / 2, 0, 0];
    const rightSidePos: [number, number, number] = [width / 2 - THICKNESS / 2, 0, 0];

    const rimWidth = width - 2 * THICKNESS - 2 * GAP;

    const bottomRimDepth = Math.max(10, depth - 20);
    const bottomRimGeoArgs: [number, number, number] = [rimWidth, THICKNESS, bottomRimDepth];
    const bottomRimPos: [number, number, number] = [0, -height / 2 + THICKNESS / 2, -depth / 2 + 20 + bottomRimDepth / 2];

    // Full Top Rim
    const topRimFullGeoArgs: [number, number, number] = [rimWidth, THICKNESS, bottomRimDepth]; // Same depth as bottom (recessed for back)
    const topRimFullPos: [number, number, number] = [0, height / 2 - THICKNESS / 2, -depth / 2 + 20 + bottomRimDepth / 2];

    const topRimDepth = 100;
    const topRimGeoArgs: [number, number, number] = [rimWidth, THICKNESS, topRimDepth];
    const topRimFrontPos: [number, number, number] = [0, height / 2 - THICKNESS / 2, depth / 2 - 50];
    const topRimBackPos: [number, number, number] = [0, height / 2 - THICKNESS / 2, -depth / 2 + 70];

    const BACK_THICKNESS = 3;
    const backPanelWidth = width - 2 * THICKNESS - 2 * GAP;
    const backPanelGeoArgs: [number, number, number] = [backPanelWidth, height - 2 * GAP, BACK_THICKNESS];
    const backPanelPos: [number, number, number] = [0, 0, -depth / 2 + 20 - BACK_THICKNESS / 2];

    // Leg Positioning Logic
    // User Request:
    // - < 240mm: 2 Legs (Center)
    // - >= 240mm && < 851mm: 4 Legs (Corners)
    // - >= 851mm: 6 Legs (Corners + Center)
    // Offsets: Side 30mm, Front/Back 50mm.

    const LEG_RADIUS = 22;
    const DIST_SIDE = 30;
    const DIST_FRONT_BACK = 50;

    const legY = -height / 2 - LEG_HEIGHT / 2;

    // Z Positions (Common for all)
    const legZ_Front = depth / 2 - DIST_FRONT_BACK - LEG_RADIUS;
    const legZ_Back = -depth / 2 + DIST_FRONT_BACK + LEG_RADIUS;

    // Leg Array
    const legs = [];

    if (width < 240) {
        // 2 Legs (Centered X)
        legs.push(
            [0, legY, legZ_Front], // Front Center
            [0, legY, legZ_Back]   // Back Center
        );
    } else {
        // Corner Legs positions
        const legX = width / 2 - DIST_SIDE - LEG_RADIUS;

        // Add 4 Corners
        legs.push(
            [-legX, legY, legZ_Front], // Front Left
            [legX, legY, legZ_Front],  // Front Right
            [-legX, legY, legZ_Back],  // Back Left
            [legX, legY, legZ_Back]    // Back Right
        );

        // Add Middle Legs if Width >= 851mm
        if (width >= 851) {
            legs.push(
                [0, legY, legZ_Front], // Front Center
                [0, legY, legZ_Back]   // Back Center
            );
        }
    }

    return (
        <div
            style={{
                width: "100%",
                height: "100%",
                minHeight: "400px",
                background: "#f5f5f5",
                borderRadius: "8px",
                overflow: "hidden",
            }}
        >
            <Canvas
                shadows
                camera={{
                    fov: 50,
                    near: 1,
                    far: 20000,
                    position: [width * 2.5, height * 2 + LEG_HEIGHT, depth * 2.5],
                }}
            >
                <OrbitControls makeDefault minPolarAngle={0} maxPolarAngle={Math.PI / 1.5} />

                <ambientLight intensity={1.0} />
                <directionalLight
                    position={[500, 3000, 1000]}
                    intensity={2.8}
                    castShadow
                    shadow-mapSize={[4096, 4096]}
                    shadow-bias={-0.00005}
                />
                <directionalLight position={[-500, 1000, -500]} intensity={1.2} />

                {/* Cabinet + Legs Group */}
                <group position={[0, LEG_HEIGHT / 2, 0]}>
                    {/* Sides */}
                    <mesh position={leftSidePos} castShadow receiveShadow material={sideMaterials}>
                        <boxGeometry args={sideGeoArgs} />
                    </mesh>
                    <mesh position={rightSidePos} castShadow receiveShadow material={sideMaterials}>
                        <boxGeometry args={sideGeoArgs} />
                    </mesh>

                    {/* Bottom Rim */}
                    <mesh position={bottomRimPos} castShadow receiveShadow material={rimMaterials}>
                        <boxGeometry args={bottomRimGeoArgs} />
                    </mesh>

                    {type === 'dolna-zlew' ? (
                        <>
                            {/* SINK CABINET SPECIFIC */}
                            {/* 1. Front Vertical Rim (Flush with front) */}
                            <mesh
                                position={[0, height / 2 - 100 / 2, depth / 2 - THICKNESS / 2]}
                                castShadow
                                receiveShadow
                                material={rimMaterials}
                            >
                                <boxGeometry args={[rimWidth, 100, THICKNESS]} />
                            </mesh>

                            {/* 2. Rear Vertical Rim (At 500mm from bottom) */}
                            {/* Positioned at Y = -height/2 + 500. Z = indented. */}
                            <mesh
                                position={[0, -height / 2 + 500, -depth / 2 + 50]}
                                castShadow
                                receiveShadow
                                material={rimMaterials}
                            >
                                <boxGeometry args={[rimWidth, 100, THICKNESS]} />
                            </mesh>

                            {/* 3. Low Back (18mm, H=250) */}
                            {/* Starts on top of bottom rim? Let's check bottom rim pos. Bottom rim is at Y = -height/2 + THICKNESS/2. */}
                            {/* So top of bottom rim is -height/2 + THICKNESS. */}
                            {/* Back center Y = -height/2 + THICKNESS + 250/2. */}
                            <mesh
                                position={[0, -height / 2 + THICKNESS + 250 / 2, -depth / 2 + 20 + THICKNESS / 2]}
                                castShadow
                                receiveShadow
                                material={sideMaterials} // Using side/body material for 18mm back
                            >
                                <boxGeometry args={[backPanelWidth, 250, THICKNESS]} />
                            </mesh>
                        </>
                    ) : type === 'dolna-lodowka' ? (
                        <>
                            {/* FRIDGE CABINET SPECIFIC */}

                            {/* Middle Rim Y Calculation */}
                            {(() => {
                                const fHeight = fridgeSpaceHeight || 1780;
                                const middleRimY = -height / 2 + THICKNESS + fHeight + THICKNESS / 2;

                                // Strip calculations:
                                // "Space between bottom rim and middle rim"
                                // "Divide height of this space into three equal parts"
                                // "Equal distance between bottom rim, first strip, second strip, and middle rim"

                                // Space Boundaries
                                const bottomRimTopY = -height / 2 + THICKNESS;
                                const middleRimBottomY = middleRimY - THICKNESS / 2;

                                // Total Space Height
                                const spaceHeight = middleRimBottomY - bottomRimTopY;

                                // Strip Dimensions
                                const stripHeight = 100;
                                const stripDepth = 18;
                                const stripZ = -depth / 2 + 20 + stripDepth / 2;

                                // Equal Gaps Logic
                                // We have 2 strips, so 3 gaps.
                                // Total Space = 3 * Gap + 2 * StripHeight
                                // 3 * Gap = Total Space - 2 * StripHeight
                                // Gap = (Total Space - 2 * StripHeight) / 3

                                const gap = (spaceHeight - 2 * stripHeight) / 3;

                                // Strip 1 (Lower): Top of Bottom Rim + Gap + Half Strip Height (for center)
                                const strip1Y = bottomRimTopY + gap + stripHeight / 2;

                                // Strip 2 (Upper): Top of Strip 1 + Gap + Half Strip Height (for center)
                                // Top of Strip 1 = strip1Y + stripHeight / 2
                                // Center Y = (strip1Y + stripHeight / 2) + gap + stripHeight / 2
                                const strip2Y = (strip1Y + stripHeight / 2) + gap + stripHeight / 2;

                                // Back Panel Logic
                                // Height = Clear Space + 32mm
                                const rawSpaceH = (height / 2 - THICKNESS) - (middleRimY + THICKNESS / 2);
                                const backPanelH = rawSpaceH + 32;
                                // Center Y remains center of the clear space to ensure symmetrical overlap
                                const backPanelTopY = (height / 2 - THICKNESS) - rawSpaceH / 2;

                                return (
                                    <>
                                        {/* 1. Middle Rim */}
                                        <mesh position={[0, middleRimY, -depth / 2 + 20 + bottomRimDepth / 2]} castShadow receiveShadow material={rimMaterials}>
                                            <boxGeometry args={[rimWidth, THICKNESS, bottomRimDepth]} />
                                        </mesh>

                                        {/* 1.5 Extra Bottom Rim (if 760 or 780) */}
                                        {(ovenBaseHeight === 760 || ovenBaseHeight === 780) && (
                                            <>
                                                <mesh
                                                    position={[0, -height / 2 + (ovenBaseHeight === 760 ? 60 : 80) - THICKNESS / 2, bottomRimPos[2]]}
                                                    castShadow
                                                    receiveShadow
                                                    material={rimMaterials}
                                                >
                                                    <boxGeometry args={[rimWidth, THICKNESS, bottomRimDepth]} />
                                                </mesh>

                                                {/* Back panel in the gap */}
                                                <mesh
                                                    position={[
                                                        0,
                                                        -height / 2 + (ovenBaseHeight === 760 ? 30 : 40), // Center Y
                                                        backPanelPos[2] // Same Z as the main back panel
                                                    ]}
                                                    castShadow
                                                    receiveShadow
                                                    material={backPanelMaterials}
                                                >
                                                    <boxGeometry args={[backPanelWidth, ovenBaseHeight === 760 ? 56 : 76, 3]} />
                                                </mesh>
                                            </>
                                        )}

                                        {/* 2. Top Rims (Standard or Full) */}
                                        {isFullTop ? (
                                            <mesh position={topRimFullPos} castShadow receiveShadow material={rimMaterials}>
                                                <boxGeometry args={topRimFullGeoArgs} />
                                            </mesh>
                                        ) : (
                                            <>
                                                <mesh position={topRimFrontPos} castShadow receiveShadow material={rimMaterials}>
                                                    <boxGeometry args={topRimGeoArgs} />
                                                </mesh>
                                                <mesh position={topRimBackPos} castShadow receiveShadow material={rimMaterials}>
                                                    <boxGeometry args={topRimGeoArgs} />
                                                </mesh>
                                            </>
                                        )}

                                        {/* 3. Reinforcement Strips */}
                                        <mesh position={[0, strip1Y, stripZ]} castShadow receiveShadow material={sideMaterials}>
                                            <boxGeometry args={[rimWidth, stripHeight, stripDepth]} />
                                        </mesh>
                                        <mesh position={[0, strip2Y, stripZ]} castShadow receiveShadow material={sideMaterials}>
                                            <boxGeometry args={[rimWidth, stripHeight, stripDepth]} />
                                        </mesh>

                                        {/* 4. Partial Back Panel (Top) */}
                                        {/* Note: In 3D we might want to check overlap visually or just render it. 
                                            If we use standard backPanelMaterials, it might z-fight if perfectly flush with rims. 
                                            But rims are 510/540 deep, back is at -depth/2 + 20. 
                                            Rims in fridge cabinet are depth 510. Back at 20.
                                            Back Z = -265 + 20 - 1.5 = -246.5
                                            Rim Z = -265 + 20 + 255 = 10.
                                            Wait, rims are full depth minus 20.
                                            So Rim Back Edge is at -depth/2 + 20.
                                            Back Panel is at -depth/2 + 20 (front face).
                                            So Back Panel IS flush with the back of the rims.
                                            It should look fine.
                                         */}
                                        {rawSpaceH > 0 && (
                                            <mesh position={[0, backPanelTopY, backPanelPos[2]]} castShadow receiveShadow material={backPanelMaterials}>
                                                <boxGeometry args={[backPanelWidth, backPanelH, 3]} />
                                            </mesh>
                                        )}
                                    </>
                                );
                            })()}
                        </>
                    ) : type === 'dolna-piekarnik' ? (
                        <>
                            {(() => {
                                // Specs:
                                const isLoweredOven = configUnder.includes('Obniżenie piekarnika o 1 szufladę (14 cm)');
                                const bottomSpaceHeight = isLoweredOven ? ((ovenBaseHeight || 720) - 140) : (ovenBaseHeight || 720);
                                const ovenH = ovenSpaceHeight || 590;
                                const microwaveH = microwaveSpaceHeight || 380;

                                // Local Definitions
                                const frontZ = depth / 2 + 9;
                                const frontMaterials = bodyMaterial;
                                const bottomRimY = bottomRimPos[1];

                                // Rim Under Oven
                                // 720mm from bottom
                                const rimUnderY = -height / 2 + bottomSpaceHeight - THICKNESS / 2;

                                // Rim Above Oven (Under Microwave)
                                const rimAboveOvenY = (rimUnderY + THICKNESS / 2) + ovenH + THICKNESS / 2;

                                // Rim Above Microwave
                                const rimAboveMicrowaveY = (rimAboveOvenY + THICKNESS / 2) + microwaveH + THICKNESS / 2;

                                // CONFIGURATION VISUALIZATION - DISABLED AS PER USER REQUEST
                                const renderConfigUnder = () => {
                                    return null;
                                };

                                const renderConfigAbove = () => {
                                    return null;
                                };

                                return (
                                    <>
                                        {/* Rims */}
                                        <mesh position={[0, rimUnderY, -depth / 2 + 20 + bottomRimDepth / 2]} castShadow receiveShadow material={rimMaterials}>
                                            <boxGeometry args={[rimWidth, THICKNESS, bottomRimDepth]} />
                                        </mesh>
                                        <mesh position={[0, rimAboveOvenY, -depth / 2 + 20 + bottomRimDepth / 2]} castShadow receiveShadow material={rimMaterials}>
                                            <boxGeometry args={[rimWidth, THICKNESS, bottomRimDepth]} />
                                        </mesh>
                                        <mesh position={[0, rimAboveMicrowaveY, -depth / 2 + 20 + bottomRimDepth / 2]} castShadow receiveShadow material={rimMaterials}>
                                            <boxGeometry args={[rimWidth, THICKNESS, bottomRimDepth]} />
                                        </mesh>

                                        {/* Standard Top/Bottom Rims and Back must be rendered manually or use standard else? 
                                            We are inside ternary "dolna-piekarnik" ? ( ... )
                                            So we must render everything.
                                        */}

                                        {/* Bottom Rim (Standard) */}
                                        <mesh position={[0, bottomRimY, -depth / 2 + 20 + bottomRimDepth / 2]} castShadow receiveShadow material={rimMaterials}>
                                            <boxGeometry args={[rimWidth, THICKNESS, bottomRimDepth]} />
                                        </mesh>

                                        {/* Top Rims (Standard or Full) */}
                                        {isFullTop ? (
                                            <mesh position={topRimFullPos} castShadow receiveShadow material={rimMaterials}>
                                                <boxGeometry args={topRimFullGeoArgs} />
                                            </mesh>
                                        ) : (
                                            <>
                                                <mesh position={topRimFrontPos} castShadow receiveShadow material={rimMaterials}>
                                                    <boxGeometry args={topRimGeoArgs} />
                                                </mesh>
                                                <mesh position={topRimBackPos} castShadow receiveShadow material={rimMaterials}>
                                                    <boxGeometry args={topRimGeoArgs} />
                                                </mesh>
                                            </>
                                        )}

                                        {/* Back Panels - Split */}
                                        {/* Bottom Back Panel */}
                                        {/* Niche Height: 720. Panel Height: 720 - 4. Center: Middle of 720. */}
                                        <mesh
                                            position={[0, -height / 2 + bottomSpaceHeight / 2, -depth / 2 + 17 + 1.5]}
                                            castShadow
                                            receiveShadow
                                            material={backPanelMaterials}
                                        >
                                            <boxGeometry args={[width - 4, bottomSpaceHeight - 4, 3]} />
                                        </mesh>

                                        {/* Top Back Panel */}
                                        {(() => {
                                            const topStart = bottomSpaceHeight + ovenH + THICKNESS + microwaveH;
                                            const topH = height - topStart;
                                            const topCenterY = -height / 2 + topStart + topH / 2;

                                            if (topH > 0) {
                                                return (
                                                    <mesh
                                                        position={[0, topCenterY, -depth / 2 + 17 + 1.5]}
                                                        castShadow
                                                        receiveShadow
                                                        material={backPanelMaterials}
                                                    >
                                                        <boxGeometry args={[width - 4, topH - 4, 3]} />
                                                    </mesh>
                                                );
                                            }
                                            return null;
                                        })()}

                                        {/* Configurations */}
                                        {renderConfigUnder()}
                                        {renderConfigAbove()}
                                    </>
                                );
                            })()}
                        </>
                    ) : (
                        <>
                            {/* Top Rim(s) Standard */}
                            {isFullTop ? (
                                <mesh position={topRimFullPos} castShadow receiveShadow material={rimMaterials}>
                                    <boxGeometry args={topRimFullGeoArgs} />
                                </mesh>
                            ) : (
                                <>
                                    <mesh position={topRimFrontPos} castShadow receiveShadow material={rimMaterials}>
                                        <boxGeometry args={topRimGeoArgs} />
                                    </mesh>
                                    <mesh position={topRimBackPos} castShadow receiveShadow material={rimMaterials}>
                                        <boxGeometry args={topRimGeoArgs} />
                                    </mesh>
                                </>
                            )}

                            {/* Standard Back Panel */}
                            <mesh position={backPanelPos} castShadow receiveShadow material={backPanelMaterials}>
                                <boxGeometry args={backPanelGeoArgs} />
                            </mesh>
                        </>
                    )}

                    {type === 'dolna-narozna' && (
                        /* BLIND CORNER PANEL (Blenda) */
                        /* Right Blind: Blenda on Right. Left Blind: Blenda on Left. */
                        /* Door Opening usually 600 or frontWidth. BlendaWidth = 520. */
                        <mesh
                            position={[
                                cornerOrientation === 'left'
                                    ? (-width / 2) + (520 / 2) // Left aligned
                                    : (width / 2) - (520 / 2), // Right aligned
                                0, // Centered vertically
                                depth / 2 - THICKNESS / 2 + THICKNESS // Overlay
                            ]}
                            castShadow
                            receiveShadow
                            material={blendaMaterials}
                        >
                            {/* Width: 520. Height: CabinetHeight. Depth: 18. */}
                            <boxGeometry args={[520, height, THICKNESS]} />
                        </mesh>
                    )}

                    {/* Legs */}
                    {(!type || !type.includes('gorna')) && legs.map((pos, index) => (
                        <CabinetLeg key={index} position={pos as [number, number, number]} material={legMaterial} />
                    ))}
                </group>
            </Canvas>
        </div>
    );
}
