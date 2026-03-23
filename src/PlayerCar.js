import * as THREE from 'three';

export class PlayerCar {
    constructor(trackSegments) {
        this.trackSegments = trackSegments;

        this.input = { left: 0, right: 0, up: 0, down: 0 };

        this.position = new THREE.Vector3(0, 0, 0);
        this.velocity = new THREE.Vector3(0, 0, 0);

        this.maxSpeed = 7000;
        this.accel = 700;
        this.brake = 700;
        this.drag = 60;
        this.offTrackDecel = 700;
        this.speed = 0;

        this.segmentIndex = 0;

        this.heading = 0;
        this.visualHeading = 0;
        this.maxVisualHeading = Math.PI / 16;

        this.mesh = new THREE.Mesh(
            new THREE.BoxGeometry(100, 50, 210),
            new THREE.MeshPhongMaterial({ color: 0xff3333 })
        );

        this.mesh.castShadow = true;
        this.mesh.position.copy(this.position);
        // this.mesh.visible = false;
    }

    setInput(input) {
        this.input = input;
    }

    update(dt, speed) {
        const input = this.input;

        if (!dt || !isFinite(dt) || dt < 1e-7) dt = 1 / 60;

        // ---------------------------
        // Controle de velocidade (igual conceito da câmera)
        // ---------------------------
        // if (input.up) {
        //     speed += this.accel * dt;
        //     if (speed > this.maxSpeed)
        //         speed = this.maxSpeed;
        // } else {
        //     speed -= this.drag * dt;
        //     if (speed < 0)
        //         speed = 0;
        // }

        // ---------------------------
        // Avanço contínuo por segmento (IGUAL À CÂMERA)
        // ---------------------------
        this.segmentIndex =
            (this.segmentIndex + speed * dt) % this.trackSegments.length;

        const idx = Math.floor(this.segmentIndex);
        const frac = this.segmentIndex - idx;

        const segA = this.trackSegments[idx];
        const segB = this.trackSegments[(idx + 1) % this.trackSegments.length];

        // posição base interpolada na pista
        const centerPos = segA.center.clone().lerp(segB.center, frac);

        // direção da pista
        const dir = segB.center.clone().sub(segA.center).setY(0).normalize();
        const right = new THREE.Vector3()
            .crossVectors(dir, new THREE.Vector3(0, 1, 0))
            .normalize();

        // ---------------------------
        // Input lateral
        // ---------------------------
        const inputLeft = input.left ? -1 : 0;
        const inputRight = input.right ? 1 : 0;
        const turnInput = inputLeft + inputRight;

        this.lateralOffset = this.lateralOffset ?? 0;
        this.lateralOffset += turnInput * 220 * dt;

        const width = segA.width;
        const maxOffset = width * 0.5;

        this.lateralOffset = THREE.MathUtils.clamp(
            this.lateralOffset,
            -maxOffset,
            maxOffset
        );

        // ---------------------------
        // Aplicar posição final
        // ---------------------------
        const finalPos = centerPos
            .clone()
            .add(right.multiplyScalar(this.lateralOffset));

        finalPos.y = centerPos.y + 38;

        this.mesh.position.copy(finalPos);

        // ---------------------------
        // Rotação alinhada à curvatura real
        // ---------------------------

        const prevIdx = (idx - 1 + this.trackSegments.length) % this.trackSegments.length;
        const nextIdx = (idx + 1) % this.trackSegments.length;

        const prevSeg = this.trackSegments[prevIdx];
        const nextSeg = this.trackSegments[nextIdx];

        const tangent = nextSeg.center.clone()
            .sub(prevSeg.center)
            .setY(0)
            .normalize();

        const trackYaw = Math.atan2(tangent.x, tangent.z);

        const maxVisual = Math.PI / 16;
        let visualTurn = THREE.MathUtils.clamp(
            turnInput * 0.18,
            -maxVisual,
            maxVisual
        );

        this.visualHeading = this.visualHeading ?? 0;
        this.visualHeading += (visualTurn - this.visualHeading) * 0.18;

        this.mesh.rotation.y = trackYaw - this.visualHeading;
    }


    __update__(dt) {
        const input = this.input;

        if (!dt || isNaN(dt) || !isFinite(dt) || dt < 1e-7) dt = 1 / 60;

        if (input.up) {
            this.speed += this.accel * dt;
            if (this.speed > this.maxSpeed) this.speed = this.maxSpeed;
        }
        else {
            if (this.speed > 0) {
                this.speed -= this.drag * dt;
                if (this.speed < 0) this.speed = 0;
            }
        }

        if (!input.up) {
            // const drag = 200;            
            this.speed += this.drag * dt;
            if (this.speed > 5.5) this.speed -= this.drag * dt;
            else this.speed = 0;
        }

        const segA = this.trackSegments[this.segmentIndex];
        const segB = this.trackSegments[(this.segmentIndex + 1) % this.trackSegments.length];
        const dir = segB.center.clone().sub(segA.center).setY(0).normalize();
        //const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
        //const rel = this.mesh.position.clone().sub(segA.center);

        this.speed = Math.max(0, Math.min(this.maxSpeed, this.speed));

        // let lateralOffset = rel.dot(right);
        // const pistaHalf = segA.width * 0.5;
        const offTrackThreshold = width * 0.5;
        const isOffTrack = Math.abs(this.mesh.position.x) > offTrackThreshold;
        if (isOffTrack) {
            const minOffTrackSpeed = 10;
            const percentSlow = 0.5;
            const slowdown = this.speed * percentSlow * dt;
            const maxSlow = 80 * dt;
            this.speed -= Math.min(slowdown, maxSlow);
            if (this.speed < minOffTrackSpeed)
                this.speed = minOffTrackSpeed;
        }

        const inputLeft = input.left ? 1 : 0;
        const inputRight = input.right ? -1 : 0;
        const turnInput = inputLeft + inputRight;

        if (typeof this.heading !== "number") this.heading = 0;
        let headingDelta = turnInput * 0.3 * dt;
        this.heading += headingDelta;

        let forward = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
        this.mesh.position.add(forward.multiplyScalar(this.speed * dt));

        let closestIdx = 0, minDist = Infinity;

        for (let i = 0; i < this.trackSegments.length; ++i) {
            let seg = this.trackSegments[i];
            let d = this.mesh.position.distanceTo(seg.center);
            if (d < minDist) {
                minDist = d;
                closestIdx = i;
            }
        }

        this.segmentIndex = closestIdx;

        //

        const segAA = this.trackSegments[closestIdx];
        const segBB = this.trackSegments[(closestIdx + 1) % this.trackSegments.length];
        const dir2 = segBB.center.clone().sub(segAA.center).setY(0).normalize();
        const trackYaw = Math.atan2(dir2.x, dir2.z);
        const maxYawOffset = Math.PI / 12;
        const autoReturn = (trackYaw - this.heading) * 0.5 * dt;

        this.heading += autoReturn;
        this.heading = THREE.MathUtils.clamp(this.heading, trackYaw - maxYawOffset, trackYaw + maxYawOffset);

        const right2 = new THREE.Vector3().crossVectors(dir2, new THREE.Vector3(0, 1, 0)).normalize();
        const rel2 = this.mesh.position.clone().sub(segAA.center);
        let lateralOffset2 = rel2.dot(right2);
        const width = segAA.width;

        const segC = this.trackSegments[(closestIdx + 2) % this.trackSegments.length];
        // const tangent = segB.center.x - segA.center.x;
        const curvature = segC.center.x - 2 * segB.center.x + segA.center.x;
        const curvaThreshold = 1e-2;  // 0.2; //1e-2; 
        const isCurva = Math.abs(curvature) > curvaThreshold;

        const halfWidth = inputLeft && isCurva || inputRight && isCurva ? width * 0.5 : width * 0.5 + 120;

        const maxAllowed = halfWidth;

        if (lateralOffset2 > maxAllowed) {
            const centerPos = segAA.center;
            this.mesh.position.copy(centerPos.clone().add(right2.clone().multiplyScalar(maxAllowed)));
            lateralOffset2 = maxAllowed;
        }

        if (lateralOffset2 < -maxAllowed) {
            const centerPos = segAA.center;
            this.mesh.position.copy(centerPos.clone().add(right2.clone().multiplyScalar(-maxAllowed)));
            lateralOffset2 = -maxAllowed;
        }

        this.mesh.position.y = segAA.center.y + 38;

        //

        const maxVisual = Math.PI / 16;
        let headingY = THREE.MathUtils.clamp(turnInput * 0.18, -maxVisual, maxVisual);
        this.visualHeading = this.visualHeading ?? 0;
        this.visualHeading += (headingY - this.visualHeading) * 0.18;

        this.mesh.rotation.y = this.heading + this.visualHeading;
    }
}