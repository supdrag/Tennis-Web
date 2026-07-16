<template>
  <div class="model-shell">
    <div ref="mountRef" class="model-canvas"></div>
  </div>
</template>

<script setup>
import * as THREE from 'three';
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = defineProps({
  snapshot: {
    type: Object,
    default: null
  }
});

const mountRef = ref(null);
let scene;
let camera;
let renderer;
let frameId;
let joints = {};
let limbLines = {};

function setLine(line, points) {
  line.geometry.setFromPoints(points);
}

function buildScene() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color('#fbfef2');

  camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 1.2, 6.5);

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  mountRef.value.appendChild(renderer.domElement);

  const ambient = new THREE.AmbientLight(0xffffff, 1.5);
  const keyLight = new THREE.DirectionalLight(0xfff1bf, 2.4);
  keyLight.position.set(2.5, 4, 4);
  const fillLight = new THREE.DirectionalLight(0xb9f0ff, 1.2);
  fillLight.position.set(-3, 2, 2);
  scene.add(ambient, keyLight, fillLight);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(2.3, 32),
    new THREE.MeshBasicMaterial({ color: '#eef5d8' })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.3;
  scene.add(floor);

  const makeJoint = (color, position) => {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 24, 24),
      new THREE.MeshStandardMaterial({ color })
    );
    mesh.position.copy(position);
    scene.add(mesh);
    return mesh;
  };

  joints.core = makeJoint('#f4b400', new THREE.Vector3(0, 0.8, 0));
  joints.rightWrist = makeJoint('#62b96e', new THREE.Vector3(1.1, 1.1, 0));
  joints.leftWrist = makeJoint('#5ea3cf', new THREE.Vector3(-1.1, 1.1, 0));
  joints.rightAnkle = makeJoint('#ef9a3f', new THREE.Vector3(0.7, -1.05, 0));
  joints.leftAnkle = makeJoint('#84d6db', new THREE.Vector3(-0.7, -1.05, 0));

  const lineMaterial = new THREE.LineBasicMaterial({ color: '#7d8e70' });
  limbLines.arms = new THREE.Line(new THREE.BufferGeometry(), lineMaterial);
  limbLines.legs = new THREE.Line(new THREE.BufferGeometry(), lineMaterial);
  limbLines.spine = new THREE.Line(new THREE.BufferGeometry(), lineMaterial);
  scene.add(limbLines.arms, limbLines.legs, limbLines.spine);

  handleResize();
  animate();
}

function applySnapshot(snapshot) {
  if (!snapshot?.devices) {
    return;
  }
  const map = Object.fromEntries(snapshot.devices.map((item) => [item.nodeId, item]));
  const rightWrist = map[1];
  const leftWrist = map[2];
  const rightAnkle = map[3];
  const leftAnkle = map[4];

  joints.rightWrist.position.set(
    1.05 + ((rightWrist?.euler?.[0] || 0) / 80),
    1.05 + ((rightWrist?.euler?.[1] || 0) / 60),
    ((rightWrist?.euler?.[2] || 0) / 60)
  );
  joints.leftWrist.position.set(
    -1.05 + ((leftWrist?.euler?.[0] || 0) / 80),
    1.05 + ((leftWrist?.euler?.[1] || 0) / 60),
    ((leftWrist?.euler?.[2] || 0) / 60)
  );
  joints.rightAnkle.position.set(
    0.7 + ((rightAnkle?.euler?.[0] || 0) / 90),
    -1.05 + ((rightAnkle?.euler?.[1] || 0) / 80),
    ((rightAnkle?.euler?.[2] || 0) / 55)
  );
  joints.leftAnkle.position.set(
    -0.7 + ((leftAnkle?.euler?.[0] || 0) / 90),
    -1.05 + ((leftAnkle?.euler?.[1] || 0) / 80),
    ((leftAnkle?.euler?.[2] || 0) / 55)
  );

  setLine(limbLines.arms, [joints.leftWrist.position, joints.core.position, joints.rightWrist.position]);
  setLine(limbLines.legs, [joints.leftAnkle.position, joints.core.position, joints.rightAnkle.position]);
  setLine(limbLines.spine, [new THREE.Vector3(0, -1.12, 0), joints.core.position, new THREE.Vector3(0, 1.6, 0)]);
}

function handleResize() {
  if (!mountRef.value || !renderer || !camera) {
    return;
  }
  const { clientWidth, clientHeight } = mountRef.value;
  renderer.setSize(clientWidth, clientHeight);
  camera.aspect = clientWidth / clientHeight;
  camera.updateProjectionMatrix();
}

function animate() {
  frameId = requestAnimationFrame(animate);
  scene.rotation.y += 0.002;
  renderer.render(scene, camera);
}

onMounted(() => {
  buildScene();
  applySnapshot(props.snapshot);
  window.addEventListener('resize', handleResize);
});

watch(
  () => props.snapshot,
  (snapshot) => {
    applySnapshot(snapshot);
  },
  {
    deep: true
  }
);

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize);
  if (frameId) {
    cancelAnimationFrame(frameId);
  }
  renderer?.dispose();
  if (renderer?.domElement && mountRef.value?.contains(renderer.domElement)) {
    mountRef.value.removeChild(renderer.domElement);
  }
});
</script>

<style scoped>
.model-shell {
  display: block;
}

.model-canvas {
  min-height: 360px;
  border-radius: 22px;
  overflow: hidden;
  background: linear-gradient(180deg, #ffffff, #f4f9e6);
}

</style>
