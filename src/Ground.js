import * as THREE from 'three';

export function buildGroundGeometry(
    segments,
    segmentIndexGlobal,
    totalSegments,
    groundWidth = 50000
) {
    if (!segments || segments.length < 2) {
        console.log('buildGroundGeometry: segmentos inválidos', segments);
    }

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
        const halfWidthA = groundWidth * 0.5;
        const groundYA = sA.center.y - 5;
        const leftA = sA.center.clone().add(rightA.clone().multiplyScalar(-halfWidthA));
        leftA.y = groundYA;
        const rightApt = sA.center.clone().add(rightA.clone().multiplyScalar(halfWidthA));
        rightApt.y = groundYA;
        
        const dirB = (i < n - 2)
            ? segments[i + 2].center.clone().sub(sB.center).normalize()
            : dirA; 
        const rightB = new THREE.Vector3().crossVectors(dirB, new THREE.Vector3(0, 1, 0)).normalize();
        const halfWidthB = groundWidth * 0.5;
        const groundYB = sB.center.y - 5;
        const leftB = sB.center.clone().add(rightB.clone().multiplyScalar(-halfWidthB));
        leftB.y = groundYB;
        const rightBpt = sB.center.clone().add(rightB.clone().multiplyScalar(halfWidthB));
        rightBpt.y = groundYB;
        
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

export function createGroundObjectMesh(type, renderOrder = 20) {
	switch(type) {
		case 'tree': {
			const trunk = new THREE.Mesh(
				new THREE.BoxGeometry(32, 96, 32),
				new THREE.MeshLambertMaterial({ color: 0x6d4b23 })
			);
            trunk.name = 'trunk';
			trunk.position.y = 0; 

			const leaves = new THREE.Mesh(
				new THREE.BoxGeometry(100, 140 + Math.random() * 60, 100),
				new THREE.MeshLambertMaterial({ color: 0x218a21 })
			);
            leaves.name = "leaves";
			leaves.position.y = 100;
            
			const group = new THREE.Group();
			group.add(trunk);
			group.add(leaves);
            group.name = 'tree';
            group.renderOrder = renderOrder;

			return group;
		}
		case 'sign':
            const sign = new THREE.Mesh(
				new THREE.BoxGeometry(180 + Math.random()*20, 240, 24),
				new THREE.MeshLambertMaterial({ color: 0xffffff })
			);
            sign.name = 'sign';
            sign.renderOrder = renderOrder;
            sign.userData.isSign = true;
            return sign;
		case 'pole':
			const pole = new THREE.Mesh(
				new THREE.BoxGeometry(40, 800, 40),
				new THREE.MeshLambertMaterial({ color: 0xb0b0b0 })
			);
            pole.name = "pole";
            pole.renderOrder = renderOrder;
            return pole;
		default:
			return null;
	}
}
