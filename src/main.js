import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { boxRoundedLayout } from './TrackList';
import { generateTrackSegmentsFromLayout, buildTrackGeometry, addSceneryToSegments, addPortalsToSegments, createHorizonCap } from './Track';
import { buildGroundGeometry, createGroundObjectMesh } from './Ground';
import { createGroundSegmentColorShaderMaterial, createTrackSegmentColorShaderMaterial } from './shaders';
import { PlayerCar } from './PlayerCar.js';

export class Game {

	constructor() {
		this.container;
		this.camera;
		this.scene;
		this.renderer;
		this.debug = false;

		this.clock = new THREE.Clock();

		this.groundRenderOrder = 10;
		this.trackRenderOrder = 15;
		this.horizonCapRenderOrder = 50;
		this.objectGroundRenderOrder = 30;

		this.player = null;
		this.horizonCap = null;
		this.horizonCapFar = 30000;
		this.groundMaterial = null;
		this.trackMaterial = null;
		this.trackMesh = null;
		this.groundMesh = null;

		this.currentGroundWidth = 30000;
		this.cameraSegmentIndex = 0;

		this.cameraSpeed = 0;
		this.cameraMaxSpeed = 80;
		this.cameraAcceleration = 50;
		this.cameraDeceleration = 25;
		this.cameraMoving = false;
		this.controlCamera = true;

		this.activeTrackMeshes = {};
		this.activeGroundMeshes = {};
		this.activeSceneryObjects = {};

		this.VISIBLE_SEGMENTS_BEHIND = 5;
		this.VISIBLE_SEGMENTS_AHEAD = 140;

		this.container = document.createElement('div');
		this.container.style.height = '100%';
		document.body.appendChild(this.container);
	}

	startGame() {
		this.init();
		this.animate();
	}

	init() {
		this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 1, 42000);
		// this.camera.position.set(0, 400, -700);
		// this.camera.lookAt(new THREE.Vector3(0, 120, 10000));

		const camDistance = this.camera.position.y;
		const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
		const frustumHeight = 2 * camDistance * Math.tan(fovRad / 2);
		const frustumWidth = frustumHeight * this.camera.aspect;
		this.groundWidth = frustumWidth * 1.2;

		this.scene = new THREE.Scene();
		this.scene.background = new THREE.Color(0x87ceeb);
		this.scene.fog = new THREE.Fog(0x87ceeb, 3500, 29000);

		const ambient = new THREE.AmbientLight(0x87ceeb, 1.0);
		this.scene.add(ambient);

		const light = new THREE.DirectionalLight(0xffffff, 1.2);
		light.position.set(0, 300, 0);
		this.scene.add(light);

		this.renderer = new THREE.WebGLRenderer({ antialias: true });
		this.renderer.setPixelRatio(window.devicePixelRatio);
		this.renderer.setSize(window.innerWidth, window.innerHeight);

		this.renderer.toneMapping = THREE.NoToneMapping;
		this.renderer.outputColorSpace = THREE.SRGBColorSpace;
		this.renderer.setClearColor(0x222222, 1);

		this.controls = new OrbitControls(this.camera, this.renderer.domElement);
		this.camera.position.set(0, 10000, 0);
		this.camera.lookAt(0, 0, 0);

		this.controls.target.set(0, 0, 0);
		this.controls.enableDamping = true;
		this.controls.dampingFactor = 0.15;

		window.addEventListener('resize', () => this.onWindowResize());

		this.container.appendChild(this.renderer.domElement);

		this.segments = generateTrackSegmentsFromLayout(boxRoundedLayout, 100, 1000);

		if (this.debug) {
			const dbtrackPoints = this.segments.map(seg => seg.center.clone());
			const trackGeometry = new THREE.BufferGeometry().setFromPoints(dbtrackPoints);
			const dbtrackMaterial = new THREE.LineBasicMaterial({ color: 0x00ffff });
			this.trackDebugLine = new THREE.Line(trackGeometry, dbtrackMaterial);
			this.trackDebugLine.position.y += 1;
			this.trackDebugLine.frustumCulled = false;
			this.scene.add(this.trackDebugLine);
		}

		addSceneryToSegments(this.segments, boxRoundedLayout);
		addPortalsToSegments(this.segments, this.scene);

		this.groundMaterial = createGroundSegmentColorShaderMaterial();
		this.trackMaterial = createTrackSegmentColorShaderMaterial();

		this.horizonCap = createHorizonCap(80000, 10000, 0x87ceeb, 0x208020, this.horizonCapRenderOrder);
		this.scene.add(this.horizonCap);

		this.player = new PlayerCar(this.segments);
		this.scene.add(this.player.mesh);

		this.input = { left: 0, right: 0, up: 0, down: 0 };

		window.addEventListener('keydown', (e) => {
			if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.input.left = 1;
			if (e.code === 'ArrowRight' || e.code === 'KeyD') this.input.right = 1;
			if (e.code === 'ArrowUp' || e.code === 'KeyW') {
				this.cameraMoving = true;
				this.input.up = 1;
			}
		});
		window.addEventListener('keyup', (e) => {
			if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.input.left = 0;
			if (e.code === 'ArrowRight' || e.code === 'KeyD') this.input.right = 0;
			if (e.code === 'ArrowUp' || e.code === 'KeyW') {
				this.cameraMoving = false;
				this.input.up = 0;
			}
		});
	}

	updateColors() {
		function safeColor(val, fallback = 0xffffff) {
			if (val instanceof THREE.Color) return val;
			if (typeof val === "number" || typeof val === "string") return new THREE.Color(val);
			return new THREE.Color(fallback);
		}

		const layout = boxRoundedLayout;
		// const currentIndex = this.getLayoutIndexForSegment(this.cameraSegmentIndex, layout);
		const currentIndex = this.getLayoutIndexForSegment(this.player.segmentIndex, layout);
		const nextIndex = (currentIndex + 1) % layout.length;
		const startSegment = layout.slice(0, currentIndex).reduce((a, b) => a + b.length, 0);
		const t = (this.player.segmentIndex - startSegment) / layout[currentIndex].length;
		const progress = Math.max(0, Math.min(1, t));

		const colorA = safeColor(layout[currentIndex]?.groundColor?.[0]);
		const colorB = safeColor(layout[nextIndex]?.groundColor?.[0]);
		const groundColorInterpolatedA = colorA.clone().lerp(colorB, progress);

		const colorC = safeColor(layout[currentIndex]?.groundColor?.[1]);
		const colorD = safeColor(layout[nextIndex]?.groundColor?.[1]);
		const groundColorInterpolatedB = colorC.clone().lerp(colorD, progress);

		const color1 = safeColor(layout[currentIndex]?.trackColor?.[0]);
		const color2 = safeColor(layout[nextIndex]?.trackColor?.[0]);
		const trackColorInterpolated1 = color1.clone().lerp(color2, progress);

		const color3 = safeColor(layout[currentIndex]?.trackColor?.[1]);
		const color4 = safeColor(layout[nextIndex]?.trackColor?.[1]);
		const trackColorInterpolated2 = color3.clone().lerp(color4, progress);

		const kerbColorA1 = safeColor(layout[currentIndex]?.kerbColor?.[0]);
		const kerbColorB1 = safeColor(layout[nextIndex]?.kerbColor?.[0]);
		const kerbColorInterp1 = kerbColorA1.clone().lerp(kerbColorB1, progress);

		const kerbColorA2 = safeColor(layout[currentIndex]?.kerbColor?.[1]);
		const kerbColorB2 = safeColor(layout[nextIndex]?.kerbColor?.[1]);
		const kerbColorInterp2 = kerbColorA2.clone().lerp(kerbColorB2, progress);

		const detailColorA1 = safeColor(layout[currentIndex]?.detailColor?.[0]);
		const detailColorB1 = safeColor(layout[nextIndex]?.detailColor?.[0]);
		const detailColorInterp1 = detailColorA1.clone().lerp(detailColorB1, progress);

		const detailColorA2 = safeColor(layout[currentIndex]?.detailColor?.[1]);
		const detailColorB2 = safeColor(layout[nextIndex]?.detailColor?.[1]);
		const detailColorInterp2 = detailColorA2.clone().lerp(detailColorB2, progress);

		if (this.groundMaterial && this.groundMaterial.uniforms) {
			this.groundMaterial.uniforms.colorA.value.copy(groundColorInterpolatedA);
			this.groundMaterial.uniforms.colorB.value.copy(groundColorInterpolatedB);
		}

		if (this.trackMaterial && this.trackMaterial.uniforms) {
			this.trackMaterial.uniforms.color1.value.copy(trackColorInterpolated1);
			this.trackMaterial.uniforms.color2.value.copy(trackColorInterpolated2);
			this.trackMaterial.uniforms.kerbColor1.value.copy(kerbColorInterp1);
			this.trackMaterial.uniforms.kerbColor2.value.copy(kerbColorInterp2);
			this.trackMaterial.uniforms.detailColor1.value.copy(detailColorInterp1);
			this.trackMaterial.uniforms.detailColor2.value.copy(detailColorInterp2);

			let laneCount = typeof layout[currentIndex]?.laneCount === "number"
				? layout[currentIndex].laneCount : 0;
			this.trackMaterial.uniforms.laneCount.value = laneCount;

			const detailA = typeof layout[currentIndex]?.detail === "number" ? layout[currentIndex].detail : 0;
			const detailB = typeof layout[nextIndex]?.detail === "number" ? layout[nextIndex].detail : 0;
			const kerbA = typeof layout[currentIndex]?.kerb === "number" ? layout[currentIndex].kerb : 0;
			const kerbB = typeof layout[nextIndex]?.kerb === "number" ? layout[nextIndex].kerb : 0;

			const targetDetail = this.lerp(detailA, detailB, progress);
			const targetKerb = this.lerp(kerbA, kerbB, progress);

			this.trackMaterial.uniforms.detail.value = targetDetail;
			this.trackMaterial.uniforms.kerb.value = targetKerb;

			const fadeSpeed = 5;
			this.trackMaterial.uniforms.detail.value += (targetDetail - this.trackMaterial.uniforms.detail.value) * fadeSpeed * progress;
			this.trackMaterial.uniforms.kerb.value += (targetKerb - this.trackMaterial.uniforms.kerb.value) * fadeSpeed * progress;

			this.trackMaterial.uniforms.detail.value = Math.max(0, Math.min(1, this.trackMaterial.uniforms.detail.value));
			this.trackMaterial.uniforms.kerb.value = Math.max(0, Math.min(1, this.trackMaterial.uniforms.kerb.value));
		}
	}

	lerp(a, b, t) {
		return a + (b - a) * t;
	}

	getLayoutIndexForSegment(segmentIndex, layout) {
		let acc = 0;
		for (let i = 0; i < layout.length; i++) {
			acc += layout[i].length;
			if (segmentIndex < acc)
				return i;
		}
		return layout.length - 1;
	}

	signOrientation() {
		for (let obj of this.scene.children) {
			if (obj.name === 'sign') {
				let camPos = this.camera.position.clone();
				camPos.y = obj.position.y;
				obj.lookAt(camPos);
			}
		}
	}

	updateCamera(delta) {
		if (this.controlCamera) {
			if (this.cameraMoving) {
				this.cameraSpeed += this.cameraAcceleration * delta;
				if (this.cameraSpeed > this.cameraMaxSpeed)
					this.cameraSpeed = this.cameraMaxSpeed;
			} else {
				this.cameraSpeed -= this.cameraDeceleration * delta;
				if (this.cameraSpeed < 0)
					this.cameraSpeed = 0;
			}
		}

		this.cameraSegmentIndex = (this.cameraSegmentIndex + this.cameraSpeed * delta) % this.segments.length;
		//this.cameraSegmentIndex = (this.cameraSegmentIndex + 1) % this.segments.length;
		const idx = Math.floor(this.cameraSegmentIndex);
		const frac = this.cameraSegmentIndex - idx;

		const lookAheadOffset = 6;
		const behindOffset = 3;

		const lookIdx = (idx + lookAheadOffset) % this.segments.length;
		const lookSegA = this.segments[lookIdx];
		const lookSegB = this.segments[(lookIdx + 1) % this.segments.length];
		const lookFrac = frac;
		const lookTarget = lookSegA.center.clone().lerp(lookSegB.center, lookFrac);

		const dirLook = lookSegB.center.clone()
			.sub(lookSegA.center)
			.setY(0)
			.normalize();

		const rightLook = new THREE.Vector3()
			.crossVectors(dirLook, new THREE.Vector3(0, 1, 0))
			.normalize();

		const behindIdx = (idx - behindOffset + this.segments.length) % this.segments.length;
		const behindSegA = this.segments[behindIdx];
		const behindSegB = this.segments[(behindIdx + 1) % this.segments.length];
		const behindFrac = frac;

		const dirBehind = behindSegB.center.clone()
			.sub(behindSegA.center)
			.setY(0)
			.normalize();

		const rightBehind = new THREE.Vector3()
			.crossVectors(dirBehind, new THREE.Vector3(0, 1, 0))
			.normalize();

		const dir = behindSegB.center.clone()
			.sub(behindSegA.center)
			.setY(0)
			.normalize();

		const right = new THREE.Vector3()
			.crossVectors(dir, new THREE.Vector3(0, 1, 0))
			.normalize();		

		// let camPos = behindSegA.center.clone().lerp(behindSegB.center, behindFrac);

		//let camCenter = behindSegA.center.clone().lerp(behindSegB.center, behindFrac);		

		// follow suave do lateral do player
		this.cameraLateralOffset = this.cameraLateralOffset ?? 0;
		this.cameraLateralOffset += 
			(this.player.lateralOffset - this.cameraLateralOffset) * 0.08;

		// let camPos = camCenter.clone()
		// 	.add(right.clone().multiplyScalar(this.cameraLateralOffset));

		// camPos.y += 140;
		// lookTarget.y += 140;

		// lookTarget.add(right.clone().multiplyScalar(this.cameraLateralOffset));

		let camCenter = behindSegA.center.clone().lerp(behindSegB.center, behindFrac);

		let camPos = camCenter.clone()
			.add(rightBehind.clone().multiplyScalar(this.cameraLateralOffset));

		 camPos.y += 140;
		lookTarget.y += 140;

		lookTarget.add(
			rightLook.clone().multiplyScalar(this.cameraLateralOffset)
		);

		// camPos.z -= 180;

		if (!this.cameraLookAt) this.cameraLookAt = lookTarget.clone();
		this.cameraLookAt.lerp(lookTarget, 0.2);

		this.camera.position.copy(camPos);
		this.camera.lookAt(this.cameraLookAt);
	}

	updateCameraFollowPlayer() {
		const offsetBack = 400;
		const offsetUp = 140;

		const idx = Math.floor(this.player.segmentIndex);
		const frac = this.player.segmentIndex - idx;
		const segA = this.segments[idx];
		const segB = this.segments[(idx + 1) % this.segments.length];

		const center = segA.center.clone().lerp(segB.center, frac);
		const dir = segB.center.clone().sub(segA.center).setY(0).normalize();

		const playerPos = this.player.mesh.position.clone();

		const camPos = playerPos.clone()
			.add(dir.clone().multiplyScalar(-offsetBack))
			.add(new THREE.Vector3(0, offsetUp, 0));

		this.camera.position.lerp(camPos, 0.7);

		const lookTarget = playerPos.clone().add(dir.clone().multiplyScalar(400));
		this.camera.lookAt(lookTarget);
	}

	horizonCapUpdate() {
		const dir = new THREE.Vector3();
		this.camera.getWorldDirection(dir);
		this.horizonCap.position.copy(this.camera.position).add(dir.multiplyScalar(this.horizonCapFar));
		this.horizonCap.lookAt(this.camera.position);
		this.horizonCap.position.y = this.camera.position.y;
	}

	updateGroundWidth() {
		const camY = this.camera.position.y;
		const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
		const frustumHeight = 2 * camY * Math.tan(fovRad / 2);
		const frustumWidth = frustumHeight * this.camera.aspect;
		const minGroundWidth = this.trackWidth * 2.5;
		const newGroundWidth = Math.max(frustumWidth * 1.2, minGroundWidth);

		if (Math.abs(newGroundWidth - this.currentGroundWidth) > 1e-1) {
			this.currentGroundWidth = newGroundWidth;
		}
	}

	updateVisibleSegments() {
		//const playerIdx = Math.floor(this.player.segmentIndex);
		const playerIdx = Math.floor(this.cameraSegmentIndex);
		const totalSegments = this.segments.length;
		const activeIndices = [];

		for (let i = -this.VISIBLE_SEGMENTS_BEHIND; i < this.VISIBLE_SEGMENTS_AHEAD; i++) {
			let idx = (playerIdx + i + totalSegments) % totalSegments;
			activeIndices.push(idx);
		}

		const groundMaterial = this.groundMaterial;
		const trackMaterial = this.trackMaterial;

		for (let idx of activeIndices) {
			if (!this.activeTrackMeshes[idx]) {
				const segs = [
					this.segments[(idx - 1 + totalSegments) % totalSegments],
					this.segments[idx],
					this.segments[(idx + 1) % totalSegments]
				];
				const geometry = buildTrackGeometry(segs, idx, totalSegments);
				this.trackMesh = new THREE.Mesh(geometry, trackMaterial);
				this.trackMesh.frustumCulled = false;
				this.trackMesh.renderOrder = this.trackRenderOrder;
				this.scene.add(this.trackMesh);
				this.activeTrackMeshes[idx] = this.trackMesh;
			}

			if (!this.activeGroundMeshes[idx]) {
				const segs = [
					this.segments[(idx - 1 + totalSegments) % totalSegments],
					this.segments[idx],
					this.segments[(idx + 1) % totalSegments]
				];
				const geometry = buildGroundGeometry(segs, idx, totalSegments, this.currentGroundWidth);
				this.groundMesh = new THREE.Mesh(geometry, groundMaterial);
				this.groundMesh.frustumCulled = false;
				this.groundMesh.renderOrder = this.groundRenderOrder;
				this.scene.add(this.groundMesh);
				this.activeGroundMeshes[idx] = this.groundMesh;
			}
		}

		for (let idx in this.activeTrackMeshes) {
			if (!activeIndices.includes(Number(idx))) {
				this.scene.remove(this.activeTrackMeshes[idx]);
				this.activeTrackMeshes[idx].geometry.dispose();
				delete this.activeTrackMeshes[idx];
			}
		}
		for (let idx in this.activeGroundMeshes) {
			if (!activeIndices.includes(Number(idx))) {
				this.scene.remove(this.activeGroundMeshes[idx]);
				this.activeGroundMeshes[idx].geometry.dispose();
				delete this.activeGroundMeshes[idx];
			}
		}

		for (let idx of activeIndices) {
			const seg = this.segments[idx];
			if (!this.activeSceneryObjects[idx]) this.activeSceneryObjects[idx] = [];

			if (this.activeSceneryObjects[idx].length === 0 && seg.objects.length > 0) {
				for (let obj of seg.objects) {
					const mesh = createGroundObjectMesh(obj.type, this.objectGroundRenderOrder);
					if (!mesh) continue;
					mesh.name = obj.type;
					mesh.renderOrder = this.objectGroundRenderOrder;
					const altura = mesh.userData.altura || 60;
					mesh.position.set(obj.position.x, obj.position.y - 5 + altura / 2, obj.position.z);
					this.scene.add(mesh);
					this.activeSceneryObjects[idx].push(mesh);
				}
			}
		}

		for (let idx in this.activeSceneryObjects) {
			if (!activeIndices.includes(Number(idx))) {
				for (let mesh of this.activeSceneryObjects[idx]) {
					this.scene.remove(mesh);
				}
				delete this.activeSceneryObjects[idx];
			}
		}
	}

	animate() {

		let deltaClock = this.clock.getDelta();

		const delta = Math.min(deltaClock, 0.05);

		const game = this;

		requestAnimationFrame(function () { game.animate(); });

		if (this.debugView === true) {

			this.controls.update();

		} else {			

			this.player.setInput(this.input);
			this.player.update(delta, this.cameraSpeed);

			this.updateCamera(delta);

			// this.updateCameraFollowPlayer();

			this.horizonCapUpdate();

			this.updateColors();

			this.updateVisibleSegments();

			// this.signOrientation();
		}

		this.renderer.render(this.scene, this.camera);
	}

	onWindowResize() {
		this.camera.aspect = window.innerWidth / window.innerHeight;
		this.camera.updateProjectionMatrix();
		this.renderer.setSize(window.innerWidth, window.innerHeight);
	}
}

const game = new Game();
game.startGame();