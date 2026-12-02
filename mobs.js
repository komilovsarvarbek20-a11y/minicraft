class MobManager {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.mobs = [];
  }

  clear() {
    this.mobs.forEach(m => this.scene.remove(m.group));
    this.mobs = [];
  }

  spawnInitialMobs() {
    this.clear();
    const types = ['cow', 'sheep', 'chicken', 'pig'];
    for (let i = 0; i < 16; i++) {
      const type = types[i % types.length];
      const x = 10 + Math.random() * (this.world.sizeX - 20);
      const z = 10 + Math.random() * (this.world.sizeZ - 20);
      const y = this.world.getSurfaceY(x, z);
      if (y > this.world.waterLevel) {
        this.createMob(type, x, y, z);
      }
    }
    for (let i = 0; i < 5; i++) {
      const x = 12 + Math.random() * (this.world.sizeX - 24);
      const z = 12 + Math.random() * (this.world.sizeZ - 24);
      const y = this.world.getSurfaceY(x, z);
      if (y > this.world.waterLevel) {
        this.createMob('zombie', x, y, z);
      }
    }
  }

  createMob(type, x, y, z) {
    const group = new THREE.Group();
    const configs = {
      cow:     { body: 0x5c4033, head: 0x3e2723, scale: [0.9, 0.8, 1.3], hp: 10, hostile: false, speed: 1.6 },
      sheep:   { body: 0xf8fafc, head: 0xe2e8f0, scale: [0.85, 0.75, 1.1], hp: 8,  hostile: false, speed: 1.7 },
      chicken: { body: 0xffffff, head: 0xfef08a, scale: [0.45, 0.45, 0.55], hp: 4, hostile: false, speed: 2.2 },
      pig:     { body: 0xf472b6, head: 0xf9a8d4, scale: [0.8, 0.65, 1.05], hp: 8,  hostile: false, speed: 1.8 },
      zombie:  { body: 0x15803d, head: 0x4ade80, scale: [0.65, 1.35, 0.45], hp: 16, hostile: true,  speed: 2.4 }
    };
    const cfg = configs[type];

    const bodyMat = new THREE.MeshLambertMaterial({ color: cfg.body });
    const headMat = new THREE.MeshLambertMaterial({ color: cfg.head });

    const body = new THREE.Mesh(new THREE.BoxGeometry(...cfg.scale), bodyMat);
    body.position.y = cfg.scale[1] * 0.5 + 0.3;
    body.castShadow = true;
    group.add(body);

    const headSize = type === 'zombie' ? 0.5 : cfg.scale[0] * 0.65;
    const head = new THREE.Mesh(new THREE.BoxGeometry(headSize, headSize, headSize), headMat);
    head.position.set(0, body.position.y + cfg.scale[1] * 0.4, type === 'zombie' ? 0 : cfg.scale[2] * 0.55);
    group.add(head);

    group.position.set(x, y, z);
    this.scene.add(group);

    this.mobs.push({
      type,
      group,
      hp: cfg.hp,
      hostile: cfg.hostile,
      speed: cfg.speed,
      dir: Math.random() * Math.PI * 2,
      timer: Math.random() * 3,
      attackCooldown: 0
    });
  }

  update(dt, playerPos, isNight, isSurvival, onPlayerDamage) {
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];
      m.timer -= dt;
      if (m.attackCooldown > 0) m.attackCooldown -= dt;

      const dx = playerPos.x - m.group.position.x;
      const dz = playerPos.z - m.group.position.z;
      const dist = Math.hypot(dx, dz);

      if (m.hostile && isSurvival && dist < 16 && (isNight || dist < 7)) {
        m.dir = Math.atan2(dx, dz);
        if (dist < 1.5 && m.attackCooldown <= 0) {
          onPlayerDamage(2);
          m.attackCooldown = 1.3;
        }
      } else if (m.timer <= 0) {
        m.dir += (Math.random() - 0.5) * 2.5;
        m.timer = 1.5 + Math.random() * 3;
      }

      const moveSpeed = (m.hostile && dist < 16 ? m.speed * 1.2 : m.speed * 0.5) * dt;
      const nx = m.group.position.x + Math.sin(m.dir) * moveSpeed;
      const nz = m.group.position.z + Math.cos(m.dir) * moveSpeed;

      if (nx > 3 && nx < this.world.sizeX - 3 && nz > 3 && nz < this.world.sizeZ - 3) {
        const groundY = this.world.getSurfaceY(nx, nz);
        if (Math.abs(groundY - m.group.position.y) <= 1.2 && groundY > this.world.waterLevel - 1) {
          m.group.position.x = nx;
          m.group.position.z = nz;
          m.group.position.y = groundY;
        } else {
          m.dir += Math.PI * 0.7;
        }
      } else {
        m.dir += Math.PI;
      }

      m.group.rotation.y = m.dir;
    }
  }

  hitMob(raycaster, damage = 4) {
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];
      const intersects = raycaster.intersectObjects(m.group.children, true);
      if (intersects.length > 0 && intersects[0].distance < 4.5) {
        m.hp -= damage;
        SFX.hurt();
        m.group.position.y += 0.35;
        if (m.hp <= 0) {
          this.scene.remove(m.group);
          this.mobs.splice(i, 1);
          return 103;
        }
        return true;
      }
    }
    return false;
  }
}