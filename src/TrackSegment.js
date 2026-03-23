import * as THREE from 'three';

export class TrackSegment {
	constructor(x, y, z, width) {
		this.center = new THREE.Vector3(x, y, z);
		this.width = width;
        this.objects = []; // lista de objetos de cenário
	}
}