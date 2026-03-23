import * as THREE from 'three';
import { TrackSegment } from './TrackSegment';
import { createTunnelWallShaderMaterial, createTunnelCeilingShaderMaterial } from './shaders';

export function generateTrackSegmentsFromLayout(layoutArray, segmentLength = 100, baseWidth = 1000) {
    let segments = [];
    let x = 0, y = 0, z = 0;
    let angle = 0;

    let prevHill = 0;
    let currentY = 0;

    layoutArray.forEach(section => {
        let curvePerSegment = (section.curve || prevHill) * Math.PI / 180;
        let segLen = section.length;
        let startY = currentY;
        let endY = currentY + (section.hill || prevHill);

        for (let i = 0; i < segLen; i++) {
            let percent = segLen > 1 ? i / (segLen - 1) : 0;

            let t = percent;

            t = 0.5 - 0.5 * Math.cos(Math.PI * t);
            let hillY = startY + (endY - startY) * t;

            angle += curvePerSegment;
            x += Math.sin(angle) * segmentLength;
            z += Math.cos(angle) * segmentLength;

            const segment = new TrackSegment(x, hillY, z, baseWidth);
            
            segment.isTunnel = section.isTunnel || false;

            segments.push(segment);
        }
        currentY = endY;
    });

    const yStart = segments[0].center.y;
    const yEnd = segments[segments.length - 1].center.y;
    const yError = yStart - yEnd;

    for (let i = 0; i < segments.length; i++) {
        const t = i / (segments.length - 1);
        segments[i].center.y += yError * t;
    }

    return segments;
}

export function buildTrackGeometry(segments, segmentIndexGlobal, totalSegments) {
    const geometry = new THREE.BufferGeometry();
    const vertices = [];
    const indices = [];
    const uvs = [];
    const n = segments.length;
    
    for (let i = 0; i < n - 1; i++) {
        const sA = segments[i];
        const sB = segments[i + 1];

        const dirA = sB.center.clone().sub(sA.center).normalize();
        const rightA = new THREE.Vector3().crossVectors(dirA, new THREE.Vector3(0, 1, 0)).normalize();
        const halfWidthA = sA.width * 0.5;

        const dirB = (i < n - 2)
            ? segments[i + 2].center.clone().sub(sB.center).normalize()
            : dirA; 
        const rightB = new THREE.Vector3().crossVectors(dirB, new THREE.Vector3(0, 1, 0)).normalize();
        const halfWidthB = sB.width * 0.5;

        const leftA = sA.center.clone().add(rightA.clone().multiplyScalar(-halfWidthA));
        const rightApt = sA.center.clone().add(rightA.clone().multiplyScalar(halfWidthA));
        const leftB = sB.center.clone().add(rightB.clone().multiplyScalar(-halfWidthB));
        const rightBpt = sB.center.clone().add(rightB.clone().multiplyScalar(halfWidthB));
        
        const base = vertices.length / 3;
        vertices.push(leftA.x, leftA.y, leftA.z);
        vertices.push(rightApt.x, rightApt.y, rightApt.z);
        vertices.push(leftB.x, leftB.y, leftB.z);
        vertices.push(rightBpt.x, rightBpt.y, rightBpt.z);
        
        const uvY_A = (segmentIndexGlobal + i) / totalSegments;
        const uvY_B = (segmentIndexGlobal + i + 1) / totalSegments;
        uvs.push(0, uvY_A);    
        uvs.push(1, uvY_A);    
        uvs.push(0, uvY_B);    
        uvs.push(1, uvY_B);
        
        indices.push(base, base + 1, base + 2);
        indices.push(base + 1, base + 3, base + 2);
    }

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    
    return geometry;
}

export function addSceneryToSegments(segments, layout) {
    const groundWidthFactor = 0.85;
    let segIndex = 0;

    for (let l = 0; l < layout.length; l++) {
        const section = layout[l];
        const segmentsOfSection = [];
        for (let s = 0; s < section.length; s++, segIndex++) {
            if (segIndex >= segments.length) break;
            segmentsOfSection.push(segments[segIndex]);
        }
        
        if (section.objects && Array.isArray(section.objects)) {
            for (const obj of section.objects) {
                const count = obj.count ?? 1;
                if (count > 0) {
                    for (let c = 0; c < count; c++) {
                        const frac = (c + 0.5) / count;
                        const segIdx = Math.floor(frac * segmentsOfSection.length);
                        const segment = segmentsOfSection[segIdx];

                        const globalIdx = segments.indexOf(segment);
                        const iNext = (globalIdx + 1) % segments.length;
                        const lateralTrack = (segment.width && segment.width > 0) ? segment.width * 0.5 : 500;
                        const dir = segments[iNext].center.clone().sub(segment.center).normalize();
                        const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();

                        const sides = [];
                        if (obj.side === "both")      sides.push(1, -1);
                        else if (obj.side === "right") sides.push(1);
                        else if (obj.side === "left")  sides.push(-1);

                        for (const _side_ of sides) {
                            let lateral = lateralTrack + 60;
                            if (obj.type === "pole") lateral += 30;
                            if (obj.type === "sign") lateral += 60;
                            if (obj.type === "tree") lateral += 140;

                            let desvioZ = 0;
                            if (count > 1) {
                                desvioZ = (Math.random() - 0.5) * 10;
                            }
                            const pos = segment.center.clone()
                                .add(right.clone().multiplyScalar(_side_ * lateral))
                                .add(dir.clone().multiplyScalar(desvioZ));
                            segment.objects.push({ type: obj.type, position: pos });
                        }
                    }
                }
            }
        }
        
        for (const segment of segmentsOfSection) {
            if (Math.random() < 0.07) {
                const numTrees = Math.random() < 0.5 ? 1 : 2;
                const globalIdx = segments.indexOf(segment);
                const lateralTrack = (segment.width && segment.width > 0) ? segment.width * 0.5 : 500;
                const iNext = (globalIdx + 1) % segments.length;
                const dir = segments[iNext].center.clone().sub(segment.center).normalize();
                const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
                
                for (let k = 0; k < numTrees; k++) {
                    const groundWidth = lateralTrack * groundWidthFactor + 1600; 
                    const _side_ = Math.random() < 0.5 ? 1 : -1;
                    const dist = THREE.MathUtils.lerp(lateralTrack + 180, groundWidth, Math.random());
                    const offset = right.clone().multiplyScalar(_side_ * dist);
                    const detourZ = (Math.random() - 0.5) * 90;
                    const pos = segment.center.clone().add(offset).add(dir.clone().multiplyScalar(detourZ));
                    segment.objects.push({ type: "tree", position: pos });
                }
            }
        }
    }
}

export function addTunnelsToScene(segments, scene, tunnelShaderRegistry = []) {
    const wallThickness = 30;
    const wallHeight = 320;
    const wallLength = 120;
    const tetoHeight = 320;
    const stripesEvery = 120;

    for (let i = 0; i < segments.length; i++) {
        const segment = segments[i];

        if (!segment.isTunnel) continue;

        const iNext = (i + 1) % segments.length;
        const dir = segments[iNext].center.clone().sub(segment.center).normalize();
        const tunnelAngle = Math.atan2(dir.x, dir.z);

        const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
        const lateralTrack = (segment.width && segment.width > 0) ? segment.width * 0.5 : 500;
        const trackWidth = lateralTrack * 2;

        const wallDist = lateralTrack + 90;
        const basePos = segment.center;
        
        const wallMaterial = createTunnelWallShaderMaterial(trackWidth, wallHeight, stripesEvery);
        const wallGeometry = new THREE.PlaneGeometry(wallLength, wallHeight, 1, 1);
        wallGeometry.rotateY(Math.PI / 2);

        const wallLeft = new THREE.Mesh(wallGeometry, wallMaterial);
        wallLeft.position.copy(basePos)
            .add(right.clone().multiplyScalar(-wallDist))
            .add(new THREE.Vector3(0, wallHeight / 2, 0));
        wallLeft.rotation.y = tunnelAngle;
        scene.add(wallLeft);
        
        const wallRight = new THREE.Mesh(wallGeometry, wallMaterial);
        wallRight.position.copy(basePos)
            .add(right.clone().multiplyScalar(wallDist))
            .add(new THREE.Vector3(0, wallHeight / 2, 0));
        wallRight.rotation.y = tunnelAngle;
        scene.add(wallRight);
        
        const ceilingMaterial = createTunnelCeilingShaderMaterial(wallLength, wallThickness, stripesEvery);
        const ceilingGeometry = new THREE.BoxGeometry(wallDist * 2 + wallThickness * 2, wallThickness, wallLength);
        const teto = new THREE.Mesh(ceilingGeometry, ceilingMaterial);
        teto.name = "teto";
        teto.position.copy(basePos)
            .add(new THREE.Vector3(0, tetoHeight, 0));
        teto.rotation.y = tunnelAngle;
        scene.add(teto);
        
        tunnelShaderRegistry.push(wallMaterial, ceilingMaterial);
    }
}

export function addPortalsToSegments(segments, scene) {
    const pillarHeight = 300;
    const pillarWidth  = 40;
    const pillarDepth  = 40;
    const beamHeight   = 32;
    const beamDepth    = 60;
    const beamYOffset  = 16;

    const pillarMaterial = new THREE.MeshLambertMaterial({ color: 0xcccccc });
    const beamMaterial   = new THREE.MeshLambertMaterial({ color: 0x888888 });
    const sides = [];

    for (const segment of segments) {
        if (!segment.objects) continue;
        const portals = segment.objects.filter(obj => obj.type === "portal");
        if (!portals.length) continue;

        portals.forEach(obj => {
            const pistaLateral = (segment.width && segment.width > 0) ? segment.width * 0.5 : 500;
            const iNext = (segments.indexOf(segment) + 1) % segments.length;
            const dir = segments[iNext].center.clone().sub(segment.center).normalize();
            const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    
            sides.push(1, -1);

            for (const lado of sides) {
                const posPilar = segment.center.clone().add(right.clone().multiplyScalar(lado * (pistaLateral + 70)));
                posPilar.y += pillarHeight / 2;

                const pillar = new THREE.Mesh(
                    new THREE.BoxGeometry(pillarWidth, pillarHeight, pillarDepth),
                    pillarMaterial
                );
                pillar.position.copy(posPilar);
                scene.add(pillar);

                if (!segment._portalPillars) segment._portalPillars = {};
                segment._portalPillars[lado > 0 ? "right" : "left"] = posPilar.clone();
            }

            if (segment._portalPillars && segment._portalPillars.left && segment._portalPillars.right) {
                const leftPos  = segment._portalPillars.left;
                const rightPos = segment._portalPillars.right;
                const centerBeam = leftPos.clone().lerp(rightPos, 0.5);
                centerBeam.y += (pillarHeight / 2) + beamYOffset;

                const dist = leftPos.distanceTo(rightPos);                
                const beam = new THREE.Mesh(
                    new THREE.BoxGeometry(beamDepth, beamHeight, dist + pillarWidth), 
                    beamMaterial
                );
                beam.position.copy(centerBeam);
                
                const beamDir = rightPos.clone().sub(leftPos);
                const beamAngle = Math.atan2(beamDir.x, beamDir.z);
                beam.rotation.y = beamAngle;

                scene.add(beam);
            }
        });
    }
}

export function createHorizonCap(
    width = 80000,
    height = 80000,
    skyColor = 0x87ceeb,
    groundColor = 0x208020,
    renderOrder = 9999
) {
    
    skyColor = new THREE.Color(skyColor);
    groundColor = new THREE.Color(groundColor);

    const geometry = new THREE.PlaneGeometry(width, height, 1, 1);

    const material = new THREE.ShaderMaterial({
        uniforms: {
            skyColor: { value: skyColor },
            groundColor: { value: groundColor },
            horizon: { value: 0.51 } 
        },
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform vec3 skyColor;
            uniform vec3 groundColor;
            uniform float horizon;
            varying vec2 vUv;

            
            vec3 toSRGB(vec3 color) {
                return pow(color, vec3(1.0 / 2.2));
            }

            void main() {
                float isSky = step(1.0 - horizon, vUv.y);
                vec3 color = mix(groundColor, skyColor, isSky);
                gl_FragColor = vec4(toSRGB(color), 1.0);
            }
        `,
        side: THREE.DoubleSide,
        depthWrite: false
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = renderOrder;
    return mesh;
}
