// world.js — the Blue Coral Isles: procedural island terrain, sea, sky, runway.
//
// One job: build the recognisable place the game flies over, and answer
// heightAt(x, z) so the flight model, the rings and the landing check all
// agree on where the ground is. Everything here is deterministic: the same
// seed always grows the same islands, so a screenshot pose can be replayed.

export const SEA_LEVEL = 0;
export const RUNWAY_Y = 6;
export const RUNWAY = { x: 0, zMin: 190, zMax: 590, halfWidth: 17 };

// --- deterministic value noise (no Math.random in the world) ----------------
function hash2(ix, iz) {
  const s = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}
function smooth(t) { return t * t * (3 - 2 * t); }
function valueNoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  const u = smooth(fx), v = smooth(fz);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z) {
  let sum = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < 4; i++) {
    sum += amp * valueNoise(x * freq, z * freq);
    amp *= 0.5; freq *= 2.03;
  }
  return sum; // 0..~0.94
}

// Island falloff: 1 deep inside, 0 outside the shore. Three islands share it.
function islandMask(x, z, cx, cz, radius) {
  const d = Math.hypot(x - cx, z - cz) / radius;
  if (d >= 1) return 0;
  const t = 1 - d * d;
  return t * t * (3 - 2 * t);
}

function rawHeight(x, z) {
  const main = islandMask(x, z, 0, 0, 980);
  const west = islandMask(x, z, -760, -520, 320);
  const east = islandMask(x, z, 680, 560, 280);
  const mask = Math.max(main, west, east);
  if (mask <= 0) return -14; // sea floor
  const hills = fbm(x * 0.004 + 7.3, z * 0.004 + 2.9);
  const ridge = Math.pow(fbm(x * 0.0016 + 1.7, z * 0.0016 + 8.4), 2.2);
  return 2 + hills * 42 * mask + ridge * 175 * mask;
}

// The single source of truth for ground height, runway flattening included.
export function heightAt(x, z) {
  let h = rawHeight(x, z);
  // Gentle approach corridor south of the runway: a real approach flies over
  // flat ground, not the hills, so the shelf ramps down to the threshold.
  if (Math.abs(x) < 36 && z > 84 && z < RUNWAY.zMin) {
    const target = RUNWAY_Y + (RUNWAY.zMin - z) * 0.12;
    const edge = Math.max(0, (Math.abs(x) - 26) / 10);
    const blend = smooth(Math.min(1, Math.max(0, edge)));
    h = target * (1 - blend) + h * blend;
  }
  // Flatten a shelf for Karang Airfield's runway, blended at the edges.
  const inX = Math.abs(x - RUNWAY.x) < RUNWAY.halfWidth + 26;
  const inZ = z > RUNWAY.zMin - 26 && z < RUNWAY.zMax + 26;
  if (inX && inZ) {
    const ex = Math.max(0, (Math.abs(x - RUNWAY.x) - RUNWAY.halfWidth) / 26);
    const ez = Math.max(0, (RUNWAY.zMin - z) / 26, (z - RUNWAY.zMax) / 26);
    const edge = Math.max(ex, ez);
    const blend = smooth(Math.min(1, Math.max(0, edge)));
    h = RUNWAY_Y * (1 - blend) + h * blend;
  }
  return h;
}

function groundColor(h, slope) {
  // Sand at the shore, grass on the flats, rock on the steep, pale peaks.
  if (h < 3.5) return [0.86, 0.78, 0.55];
  if (h < 9) return [0.55, 0.72, 0.32];
  if (slope > 0.55) return [0.48, 0.44, 0.40];
  if (h > 120) return [0.88, 0.88, 0.90];
  if (h > 55) return [0.36, 0.52, 0.30];
  return [0.42, 0.62, 0.30];
}

export function buildWorld(scene) {
  const group = new THREE.Group();
  group.name = 'coralIsles';

  // --- sky dome: a gradient shell so terrain and sky read as one style ----
  const skyGeo = new THREE.SphereGeometry(4200, 24, 16);
  const skyPos = skyGeo.attributes.position;
  const skyColors = new Float32Array(skyPos.count * 3);
  const horizon = new THREE.Color(0xcfe8f7);
  const zenith = new THREE.Color(0x3f8fd2);
  for (let i = 0; i < skyPos.count; i++) {
    const t = Math.max(0, Math.min(1, skyPos.getY(i) / 4200 + 0.12));
    const c = horizon.clone().lerp(zenith, Math.pow(t, 0.8));
    skyColors[i * 3] = c.r; skyColors[i * 3 + 1] = c.g; skyColors[i * 3 + 2] = c.b;
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(skyColors, 3));
  const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.BackSide, fog: false,
  }));
  group.add(sky);

  // --- sun disc + soft glow -------------------------------------------------
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(150, 32),
    new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false }),
  );
  sun.position.set(-1600, 1500, -2600);
  sun.lookAt(0, 0, 0);
  group.add(sun);

  // --- terrain: displaced plane with painted vertex colours -----------------
  const size = 2600, seg = 190;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    const slope = Math.abs(heightAt(x + 6, z) - h) / 6 + Math.abs(heightAt(x, z + 6) - h) / 6;
    const [r, g, b] = groundColor(h, slope);
    // Gentle patchiness so the grass does not read as flat paint.
    const patch = 0.92 + 0.16 * valueNoise(x * 0.05, z * 0.05);
    colors[i * 3] = r * patch; colors[i * 3 + 1] = g * patch; colors[i * 3 + 2] = b * patch;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.95, metalness: 0,
  }));
  terrain.name = 'islandTerrain';
  group.add(terrain);

  // --- sea: one big translucent plane ---------------------------------------
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(9000, 9000),
    new THREE.MeshPhongMaterial({
      color: 0x1e7fa8, transparent: true, opacity: 0.86,
      shininess: 120, specular: 0x99ddff,
    }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = SEA_LEVEL + 0.4;
  sea.name = 'lagoonSea';
  group.add(sea);

  // --- runway: dark strip, centre dashes, threshold bars, edge lights ------
  const runway = new THREE.Group();
  runway.name = 'karangRunway';
  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(RUNWAY.halfWidth * 2, RUNWAY.zMax - RUNWAY.zMin),
    new THREE.MeshStandardMaterial({ color: 0x2c2f36, roughness: 0.9 }),
  );
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(RUNWAY.x, RUNWAY_Y + 0.15, (RUNWAY.zMin + RUNWAY.zMax) / 2);
  runway.add(strip);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xf5f5f0 });
  for (let z = RUNWAY.zMin + 30; z < RUNWAY.zMax - 20; z += 40) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 18), dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(RUNWAY.x, RUNWAY_Y + 0.3, z);
    runway.add(dash);
  }
  for (const zEdge of [RUNWAY.zMin + 8, RUNWAY.zMax - 8]) {
    for (let x = -12; x <= 12; x += 6) {
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 10), dashMat);
      bar.rotation.x = -Math.PI / 2;
      bar.position.set(x, RUNWAY_Y + 0.3, zEdge);
      runway.add(bar);
    }
  }
  // "09" painted on the threshold, from two thin boxes per digit (kept simple).
  const numMat = new THREE.MeshBasicMaterial({ color: 0xffe14d });
  for (const dx of [-7, 7]) {
    const digit = new THREE.Mesh(new THREE.PlaneGeometry(5, 12), numMat);
    digit.rotation.x = -Math.PI / 2;
    digit.position.set(RUNWAY.x + dx, RUNWAY_Y + 0.3, RUNWAY.zMin + 34);
    runway.add(digit);
  }
  // Edge lights: small glowing posts along both sides.
  const lightGeo = new THREE.SphereGeometry(0.9, 8, 8);
  const lightMat = new THREE.MeshBasicMaterial({ color: 0x7dffb0 });
  for (let z = RUNWAY.zMin; z <= RUNWAY.zMax; z += 40) {
    for (const sx of [-1, 1]) {
      const lamp = new THREE.Mesh(lightGeo, lightMat);
      lamp.position.set(RUNWAY.x + sx * (RUNWAY.halfWidth + 2), RUNWAY_Y + 1.2, z);
      runway.add(lamp);
    }
  }
  group.add(runway);

  // --- palm trees: trunk + crossed fronds, planted where the grass is ------
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 1 });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x2e8b3a, roughness: 0.9 });
  const trees = new THREE.Group();
  trees.name = 'palmGrove';
  let planted = 0, tries = 0;
  while (planted < 90 && tries < 900) {
    tries++;
    const x = (hash2(tries, 11) - 0.5) * 1900;
    const z = (hash2(23, tries) - 0.5) * 1900;
    const h = heightAt(x, z);
    if (h < 4 || h > 40) continue;
    if (Math.abs(x - RUNWAY.x) < 45 && z > RUNWAY.zMin - 40 && z < RUNWAY.zMax + 40) continue;
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.1, 11, 6), trunkMat);
    trunk.position.y = 5.5;
    trunk.rotation.z = (hash2(tries, 5) - 0.5) * 0.25;
    tree.add(trunk);
    for (let f = 0; f < 5; f++) {
      const frond = new THREE.Mesh(new THREE.ConeGeometry(1.6, 8, 4), frondMat);
      frond.position.y = 11.5;
      frond.rotation.z = Math.PI / 2.4;
      frond.rotation.y = (f / 5) * Math.PI * 2;
      frond.translateY(2.5);
      tree.add(frond);
    }
    tree.position.set(x, h, z);
    const s = 0.8 + hash2(tries, 77) * 0.7;
    tree.scale.setScalar(s);
    trees.add(tree);
    planted++;
  }
  group.add(trees);

  // --- clouds: soft white puffs drifting over the lagoon --------------------
  const clouds = new THREE.Group();
  clouds.name = 'tradeClouds';
  // Unlit white: lit clouds took the green ground tint of the hemisphere
  // light on their undersides and read as grey blobs from below.
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.94,
  });
  for (let i = 0; i < 16; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(hash2(i, 3) * 3);
    for (let p = 0; p < puffs; p++) {
      const r = 14 + hash2(i, p * 7 + 1) * 18;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cloudMat);
      puff.position.set((hash2(p, i) - 0.5) * 55, (hash2(i, p) - 0.5) * 6, (hash2(p * 3, i) - 0.5) * 26);
      puff.scale.y = 0.45;
      cloud.add(puff);
    }
    cloud.position.set(
      (hash2(i, 91) - 0.5) * 2400,
      240 + hash2(i, 41) * 110,
      (hash2(57, i) - 0.5) * 2400,
    );
    cloud.userData.speed = 2 + hash2(i, 13) * 3;
    clouds.add(cloud);
  }
  group.add(clouds);

  // --- light: warm sun + soft sky fill --------------------------------------
  const sunLight = new THREE.DirectionalLight(0xfff2d0, 2.4);
  sunLight.position.set(-1200, 1400, -800);
  group.add(sunLight);
  group.add(new THREE.HemisphereLight(0xbfe3ff, 0x3d7a4a, 1.1));

  scene.add(group);
  scene.fog = new THREE.Fog(0xa8cdea, 900, 3600);

  return {
    group,
    clouds,
    updateClouds(dt) {
      for (const cloud of clouds.children) {
        cloud.position.x += cloud.userData.speed * dt;
        if (cloud.position.x > 1400) cloud.position.x = -1400;
      }
    },
  };
}
