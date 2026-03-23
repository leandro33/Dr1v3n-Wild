import * as THREE from 'three';

export function createGroundSegmentColorShaderMaterial() {
    return new THREE.ShaderMaterial({
        uniforms: {
            colorA: { value: new THREE.Color(0x329632) },
            colorB: { value: new THREE.Color(0x208020) },
            stripeColor1: { value: new THREE.Color(0xffffff) },
            stripeColor2: { value: new THREE.Color(0xcccccc) },
            segmentRepeat: { value: 80.0 },
            stripeRepeat: { value: 160.0 },
            time: { value: 0.0 },
            speed: { value: 0.0015 }
        },
        vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
        fragmentShader: `
        uniform vec3 colorA;
        uniform vec3 colorB;
        uniform vec3 stripeColor1;
        uniform vec3 stripeColor2;
        uniform float segmentRepeat;
        uniform float stripeRepeat;
        uniform float time;
        uniform float speed;
        varying vec2 vUv;
        void main() {
          // Cálculo do segmento “virtual” (usando vUv.y)
          // float segIdx = floor(vUv.y * segmentRepeat);
          float segIdx = mod(floor(vUv.y * segmentRepeat), segmentRepeat);
          // Variação periódica como no projeto original
          float variation = cos(segIdx * 2.0 * 3.14159 / segmentRepeat) * 0.08;
          // Cor base do segmento
          vec3 baseCol = mix(colorA, colorB, 0.5 + variation);
          
          // Animação das listras
          float offset = mod(time * speed, 1.0 / stripeRepeat);
          float y = fract(vUv.y * stripeRepeat + offset * stripeRepeat);
          float stripe = step(0.5, y); // alterna entre 0 e 1
  
          // Cor final das stripes (pode misturar com baseCol ou usar cor própria)
          vec3 stripeCol = mix(stripeColor1, stripeColor2, stripe);
          // Mistura stripes com a cor do segmento (pode trocar para overlay, multiply etc)
          vec3 finalCol = mix(baseCol, stripeCol, 0.18); // 0.18 = força da listra sobre a base
  
          gl_FragColor = vec4(finalCol, 1.0);
        }
      `,
        side: THREE.FrontSide,
        depthWrite: true
    });
}

export function createTrackSegmentColorShaderMaterial() {
    return new THREE.ShaderMaterial({
        uniforms: {
            color1: { value: new THREE.Color(0xcccccc) },
            color2: { value: new THREE.Color(0xbbbbbb) },
            segmentRepeat: { value: 48.0 },
            stripeRepeat: { value: 160.0 },
            time: { value: 0.0 },
            speed: { value: 0.0015 },
            laneCount: { value: 4 },
            detail: { value: 1 },
            kerb: { value: 1 },
            kerbColor1: { value: new THREE.Color(0xff3131) },
            kerbColor2: { value: new THREE.Color(0xffffff) },
            detailColor1: { value: new THREE.Color(0xffffff) },
            detailColor2: { value: new THREE.Color(0xffeb3b) },
        },
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform vec3 color1;
            uniform vec3 color2;
            uniform float segmentRepeat;
            uniform float stripeRepeat;
            uniform float time;
            uniform float speed;

            uniform float laneCount;
            uniform float detail;
            uniform float kerb;

            uniform vec3 kerbColor1;
            uniform vec3 kerbColor2;
            uniform vec3 detailColor1;
            uniform vec3 detailColor2;

            varying vec2 vUv;
            
            void main() {
                float segIdx = mod(floor(vUv.y * segmentRepeat), segmentRepeat);
                float variation = cos(segIdx * 6.283185 / segmentRepeat) * 0.08;
                vec3 baseCol = mix(color1, color2, 0.5 + variation);

                float offset = mod(time * speed, 1.0 / stripeRepeat);
                float y = fract(vUv.y * stripeRepeat + offset * stripeRepeat);
                float stripe = step(0.5, y);
                vec3 col = mix(baseCol, baseCol * 0.88, stripe); 

                vec3 finalColor = col;

                // Detalhes de lane lines (detail)
                if (detail > 0.5 && laneCount > 1.0) {
                    float n = laneCount;
                    float dashLength = 0.002; // lane height
                    for (float i = 1.0; i < 10.0; i += 1.0) {
                        if (i >= n) break;
                        float marker = abs(vUv.x - i/n); // lane weight
                        float dash = step(0.0, mod(vUv.y, dashLength * 2.0) - dashLength);

                        // Alternância de cor da linha (ex: branca/amarela)
                        vec3 detailCol = mod(i,2.0) < 1.0 ? detailColor1 : detailColor2;

                        if (marker < 0.006 && dash < 0.5) {
                            float laneAlpha = smoothstep(0.0, 1.0, detail); // fade
                            finalColor = mix(finalColor, detailCol, laneAlpha);
                        }
                    }
                }

                // Kerbs
                if (detail > 0.5 && kerb > 0.5) {
                    float kerbWidth = 0.04; // 4% kerb height
                    float stripeLen = 0.002; // 0.5% kerb width
                    float isKerb = (vUv.x < kerbWidth || vUv.x > 1.0 - kerbWidth) ? 1.0 : 0.0;
                    if (isKerb > 0.5) {
                        float stripes = floor(vUv.y / stripeLen);
                        vec3 kerbCol = mod(stripes, 2.0) < 1.0 ? kerbColor1 : kerbColor2;
                        float kerbAlpha = smoothstep(0.0, 1.0, kerb); // fade
                        finalColor = mix(finalColor, kerbCol, kerbAlpha);
                    }
                }

                gl_FragColor = vec4(finalColor, 1.0);
            }
        `,
        side: THREE.FrontSide,
        depthWrite: true
    });
}

export function createTunnelSegmentColorShaderMaterial() {
    return new THREE.ShaderMaterial({
        uniforms: {
            color1: { value: new THREE.Color(0xcccccc) },
            color2: { value: new THREE.Color(0xbbbbbb) },
            stripeColor: { value: new THREE.Color(0xffffff) },
            segmentRepeat: { value: 1.0 },
            stripeRepeat: { value: 14.0 },
            stripeWidth: { value: 0.08 },
            time: { value: 0.0 },
            speed: { value: 0.0 }
        },
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform vec3 color1;
            uniform vec3 color2;
            uniform vec3 stripeColor;
            uniform float segmentRepeat;
            uniform float stripeRepeat;
            uniform float stripeWidth;
            uniform float time;
            uniform float speed;
            varying vec2 vUv;

            void main() {
                // cor base, alternância sutil para dar textura
                float segIdx = mod(floor(vUv.y * segmentRepeat), segmentRepeat);
                float variation = cos(segIdx * 6.283185 / segmentRepeat) * 0.05;
                vec3 baseCol = mix(color1, color2, 0.5 + variation);

                // Listras longitudinais (Y = comprimento do túnel)
                float offset = mod(time * speed, 1.0 / stripeRepeat);
                float y = fract(vUv.y * stripeRepeat + offset * stripeRepeat);
                float isStripe = step(1.0 - stripeWidth, y); // cria a listra fina

                // Cor final: mistura listra branca com base
                vec3 finalColor = mix(baseCol, stripeColor, isStripe);

                gl_FragColor = vec4(finalColor, 1.0);
            }
        `,
        side: THREE.DoubleSide,
        depthWrite: true
    });
}

export function createTunnelWallShaderMaterial(trackWidth, wallHeight, stripesEvery = 120) {
    return new THREE.ShaderMaterial({
        uniforms: {
            color1: { value: new THREE.Color(0xcccccc) },
            color2: { value: new THREE.Color(0xbbbbbb) },
            stripeColor: { value: new THREE.Color(0xffffff) },
            trackWidth: { value: trackWidth },
            wallHeight: { value: wallHeight },
            stripesEvery: { value: stripesEvery },
            stripeWidth: { value: 0.10 }
        },
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform vec3 color1;
            uniform vec3 color2;
            uniform vec3 stripeColor;
            uniform float trackWidth;
            uniform float wallHeight;
            uniform float stripesEvery;
            uniform float stripeWidth;
            varying vec2 vUv;

            void main() {
                // Calcula posição real em X em world units (lateral da parede do túnel)
                float posX = vUv.x * trackWidth;
                float f = mod(posX, stripesEvery) / stripesEvery;
                float isStripe = step(1.0 - stripeWidth, f);
                vec3 baseCol = mix(color1, color2, 0.5);
                vec3 finalColor = mix(baseCol, stripeColor, isStripe);
                gl_FragColor = vec4(finalColor, 1.0);
            }
        `,
        side: THREE.DoubleSide,
        depthWrite: true
    });
}

export function createTunnelCeilingShaderMaterial(tunnelLength, tetoThickness, stripesEvery = 120) {
    return new THREE.ShaderMaterial({
        uniforms: {
            color1: { value: new THREE.Color(0xcccccc) },
            color2: { value: new THREE.Color(0xbbbbbb) },
            stripeColor: { value: new THREE.Color(0xffffff) },
            tunnelLength: { value: tunnelLength },
            stripesEvery: { value: stripesEvery },
            stripeWidth: { value: 0.10 }
        },
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform vec3 color1;
            uniform vec3 color2;
            uniform vec3 stripeColor;
            uniform float tunnelLength;
            uniform float stripesEvery;
            uniform float stripeWidth;
            varying vec2 vUv;

            void main() {
                // Calcula a posição em Z (profundidade do teto) em world units
                float posZ = vUv.y * tunnelLength;
                float f = mod(posZ, stripesEvery) / stripesEvery;
                float isStripe = step(1.0 - stripeWidth, f);
                vec3 baseCol = mix(color1, color2, 0.5);
                vec3 finalColor = mix(baseCol, stripeColor, isStripe);
                gl_FragColor = vec4(finalColor, 1.0);
            }
        `,
        side: THREE.DoubleSide,
        depthWrite: true
    });
}
