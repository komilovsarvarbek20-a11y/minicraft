class GameEngine {
  constructor() {
    this.mode = 'survival';
    this.state = 'menu'; // menu | playing | paused | inventory | dead
    this.health = 20;
    this.hunger = 20;
    this.hungerTimer = 0;
    this.dayTime = 0.25; // 0..1 (0.25 = tong/kun)

    this.settings = { fov: 75, sensitivity: 1.0, renderDist: 24, sound: true };

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x7dd3fc);
    this.scene.fog = new THREE.Fog(0x7dd3fc, 10, this.settings.renderDist);

    this.camera = new THREE.PerspectiveCamera(this.settings.fov, window.innerWidth / window.innerHeight, 0.1, 150);
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.BasicShadowMap;
    document.body.appendChild(this.renderer.domElement);

    this.setupLightingAndSky();

    this.world = new VoxelWorld(this.scene);
    this.mobs = new MobManager(this.scene, this.world);
    this.ui = new GameUI(this);

    this.player = {
      pos: new THREE.Vector3(36, 22, 36),
      vel: new THREE.Vector3(),
      yaw: 0,
      pitch: 0,
      onGround: false,
      height: 1.7,
      radius: 0.32
    };

    this.keys = {};
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = 5.5;

    const hlGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.01, 1.01, 1.01));
    this.highlightBox = new THREE.LineSegments(hlGeo, new THREE.LineBasicMaterial({ color: 0xffffff }));
    this.highlightBox.visible = false;
    this.scene.add(this.highlightBox);

    this.bindEvents();
    this.checkSavedGame();

    this.lastTime = performance.now();
    this.frames = 0;
    this.fpsTimer = 0;
    this.loop();
  }

  setupLightingAndSky() {
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.55);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(0xfffbeb, 0.95);
    this.sunLight.position.set(50, 80, 40);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.scene.add(this.sunLight);

    this.sunMesh = new THREE.Mesh(
      new THREE.BoxGeometry(4, 4, 4),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    this.scene.add(this.sunMesh);

    this.moonMesh = new THREE.Mesh(
      new THREE.BoxGeometry(3, 3, 3),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
    );
    this.scene.add(this.moonMesh);

    const starGeo = new THREE.BufferGeometry();
    const starVerts = [];
    for (let i = 0; i < 400; i++) {
      starVerts.push((Math.random() - 0.5) * 200, 30 + Math.random() * 80, (Math.random() - 0.5) * 200);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starVerts, 3));
    this.stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.6, transparent: true, opacity: 0 }));
    this.scene.add(this.stars);
  }

  startNewGame() {
    this.world.seed = Math.floor(Math.random() * 100000);
    this.world.generate();
    this.mobs.spawnInitialMobs();
    this.ui.initDefaultItems();
    this.health = 20;
    this.hunger = 20;
    this.dayTime = 0.25;
    this.spawnPlayer();
    this.enterPlayState();
  }

  spawnPlayer() {
    const sx = Math.floor(this.world.sizeX / 2);
    const sz = Math.floor(this.world.sizeZ / 2);
    const sy = this.world.getSurfaceY(sx, sz) + 1.5;
    this.player.pos.set(sx + 0.5, sy, sz + 0.5);
    this.player.vel.set(0, 0, 0);
  }

  enterPlayState() {
    this.state = 'playing';
    document.querySelectorAll('.overlay-screen').forEach(el => el.classList.add('hidden'));
    document.getElementById('game-hud').classList.remove('hidden');
    document.getElementById('hud-mode').textContent = this.mode === 'survival' ? '⚔️ Survival' : '✨ Creative';
    this.ui.refresh();
    this.renderer.domElement.requestPointerLock?.();
  }

  pauseGame() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    document.exitPointerLock?.();
    document.getElementById('pause-mode-label').textContent = `Rejim: ${this.mode === 'survival' ? 'Survival' : 'Creative'}`;
    document.getElementById('pause-menu').classList.remove('hidden');
  }

  toggleInventory() {
    if (this.state === 'playing') {
      this.state = 'inventory';
      document.exitPointerLock?.();
      this.ui.refresh();
      document.getElementById('inventory-screen').classList.remove('hidden');
    } else if (this.state === 'inventory') {
      this.enterPlayState();
    }
  }

  saveGame() {
    const payload = {
      mode: this.mode,
      health: this.health,
      hunger: this.hunger,
      dayTime: this.dayTime,
      playerPos: [this.player.pos.x, this.player.pos.y, this.player.pos.z],
      slots: this.ui.slots,
      worldData: Array.from(this.world.data)
    };
    localStorage.setItem('aethercraft_save_v1', JSON.stringify(payload));
    const toast = document.getElementById('save-toast');
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 2500);
    this.checkSavedGame();
  }

  loadGame() {
    const raw = localStorage.getItem('aethercraft_save_v1');
    if (!raw) return;
    const data = JSON.parse(raw);
    this.mode = data.mode || 'survival';
    this.health = data.health ?? 20;
    this.hunger = data.hunger ?? 20;
    this.dayTime = data.dayTime ?? 0.25;
    this.world.generate(data.worldData);
    this.mobs.spawnInitialMobs();
    this.ui.slots = data.slots || this.ui.slots;
    this.player.pos.set(...data.playerPos);
    this.player.vel.set(0, 0, 0);
    this.enterPlayState();
  }

  checkSavedGame() {
    const btn = document.getElementById('btn-continue');
    btn.style.display = localStorage.getItem('aethercraft_save_v1') ? 'block' : 'none';
  }

  damagePlayer(amount) {
    if (this.mode === 'creative' || this.state !== 'playing') return;
    this.health = Math.max(0, this.health - amount);
    SFX.hurt();
    this.ui.updateStatusBars();
    if (this.health <= 0) {
      this.state = 'dead';
      document.exitPointerLock?.();
      document.getElementById('death-screen').classList.remove('hidden');
    }
  }

  bindEvents() {
    document.querySelectorAll('.mode-btn').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.mode = btn.dataset.mode;
      };
    });

    document.getElementById('btn-play').onclick = () => this.startNewGame();
    document.getElementById('btn-continue').onclick = () => this.loadGame();
    document.getElementById('btn-settings').onclick = () => document.getElementById('settings-modal').classList.remove('hidden');
    document.getElementById('btn-pause-settings').onclick = () => document.getElementById('settings-modal').classList.remove('hidden');
    document.getElementById('btn-close-settings').onclick = () => document.getElementById('settings-modal').classList.add('hidden');
    document.getElementById('btn-exit').onclick = () => alert("AetherCraft 3D o'yinidan chiqish uchun brauzer oynasini yoping.");

    document.getElementById('btn-resume').onclick = () => this.enterPlayState();
    document.getElementById('btn-save-game').onclick = () => this.saveGame();
    document.getElementById('btn-toggle-mode').onclick = () => {
      this.mode = this.mode === 'survival' ? 'creative' : 'survival';
      document.getElementById('pause-mode-label').textContent = `Rejim: ${this.mode === 'survival' ? 'Survival' : 'Creative'}`;
      this.ui.updateStatusBars();
    };
    document.getElementById('btn-quit-menu').onclick = () => {
      this.state = 'menu';
      document.querySelectorAll('.overlay-screen').forEach(el => el.classList.add('hidden'));
      document.getElementById('game-hud').classList.add('hidden');
      document.getElementById('main-menu').classList.remove('hidden');
    };

    document.getElementById('btn-respawn').onclick = () => {
      this.health = 20;
      this.hunger = 20;
      this.spawnPlayer();
      this.enterPlayState();
    };
    document.getElementById('btn-death-menu').onclick = () => document.getElementById('btn-quit-menu').click();

    document.getElementById('opt-fov').oninput = e => {
      this.settings.fov = Number(e.target.value);
      document.getElementById('val-fov').textContent = this.settings.fov;
      this.camera.fov = this.settings.fov;
      this.camera.updateProjectionMatrix();
    };
    document.getElementById('opt-sens').oninput = e => {
      this.settings.sensitivity = Number(e.target.value);
      document.getElementById('val-sens').textContent = this.settings.sensitivity.toFixed(1);
    };
    document.getElementById('opt-render').oninput = e => {
      this.settings.renderDist = Number(e.target.value);
      document.getElementById('val-render').textContent = this.settings.renderDist;
      this.scene.fog.far = this.settings.renderDist;
    };
    document.getElementById('opt-sound').onchange = e => {
      SFX.enabled = e.target.checked;
    };

    window.addEventListener('keydown', e => {
      this.keys[e.code] = true;

      if (e.code === 'KeyE' && (this.state === 'playing' || this.state === 'inventory')) {
        e.preventDefault();
        this.toggleInventory();
      } else if (e.code === 'Escape') {
        if (this.state === 'inventory') this.enterPlayState();
        else if (this.state === 'playing') this.pauseGame();
      }

      if (e.code.startsWith('Digit') && this.state === 'playing') {
        const num = Number(e.code.replace('Digit', ''));
        if (num >= 1 && num <= 9) {
          this.ui.selectedHotbar = num - 1;
          this.ui.refresh();
        }
      }
    });

    window.addEventListener('keyup', e => { this.keys[e.code] = false; });

    window.addEventListener('wheel', e => {
      if (this.state !== 'playing') return;
      this.ui.selectedHotbar = (this.ui.selectedHotbar + (e.deltaY > 0 ? 1 : -1) + 9) % 9;
      this.ui.refresh();
    });

    document.addEventListener('mousemove', e => {
      if (this.state !== 'playing' || document.pointerLockElement !== this.renderer.domElement) return;
      const sens = 0.0022 * this.settings.sensitivity;
      this.player.yaw -= e.movementX * sens;
      this.player.pitch = Math.max(-Math.PI / 2 + 0.02, Math.min(Math.PI / 2 - 0.02, this.player.pitch - e.movementY * sens));
    });

    this.renderer.domElement.addEventListener('mousedown', e => {
      if (this.state !== 'playing') return;
      if (document.pointerLockElement !== this.renderer.domElement) {
        this.renderer.domElement.requestPointerLock?.();
        return;
      }

      this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);

      if (e.button === 0) {
        const sel = this.ui.getSelectedItem();
        const dmg = sel && ITEM_META[sel.id]?.toolPower ? 7 : 4;
        const mobHit = this.mobs.hitMob(this.raycaster, dmg);
        if (mobHit) {
          if (typeof mobHit === 'number') this.ui.addItem(mobHit, 1);
          return;
        }

        const hit = this.raycastVoxel();
        if (hit && hit.block !== BLOCKS.WATER && hit.y > 0) {
          const dropId = ITEM_META[hit.block]?.drop || hit.block;
          this.world.setBlock(hit.x, hit.y, hit.z, BLOCKS.AIR);
          SFX.breakBlock();
          if (this.mode === 'survival') this.ui.addItem(dropId, 1);
        }
      }

      if (e.button === 2) {
        const sel = this.ui.getSelectedItem();
        if (!sel) return;
        const meta = ITEM_META[sel.id];

        if (meta?.food && this.mode === 'survival' && this.hunger < 20) {
          this.hunger = Math.min(20, this.hunger + meta.food);
          this.health = Math.min(20, this.health + 2);
          SFX.eat();
          this.ui.consumeSelected();
          return;
        }

        const hit = this.raycastVoxel();
        if (hit && meta?.solid) {
          const px = hit.x + hit.nx;
          const py = hit.y + hit.ny;
          const pz = hit.z + hit.nz;
          const inPlayerX = Math.abs(px + 0.5 - this.player.pos.x) < 0.75;
          const inPlayerZ = Math.abs(pz + 0.5 - this.player.pos.z) < 0.75;
          const inPlayerY = py >= Math.floor(this.player.pos.y) && py <= Math.floor(this.player.pos.y + 1.5);
          if (!(inPlayerX && inPlayerY && inPlayerZ)) {
            if (this.world.setBlock(px, py, pz, sel.id)) {
              SFX.placeBlock();
              this.ui.consumeSelected();
            }
          }
        }
      }
    });

    window.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  raycastVoxel() {
    const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.player.pitch, this.player.yaw, 0, 'YXZ'));
    const origin = this.camera.position.clone();
    const step = 0.05;
    let prev = { x: Math.floor(origin.x), y: Math.floor(origin.y), z: Math.floor(origin.z) };

    for (let d = 0; d < 5.5; d += step) {
      const p = origin.clone().addScaledVector(dir, d);
      const bx = Math.floor(p.x), by = Math.floor(p.y), bz = Math.floor(p.z);
      const block = this.world.getBlock(bx, by, bz);
      if (block !== BLOCKS.AIR && block !== BLOCKS.WATER) {
        return {
          x: bx, y: by, z: bz, block,
          nx: prev.x - bx, ny: prev.y - by, nz: prev.z - bz
        };
      }
      prev = { x: bx, y: by, z: bz };
    }
    return null;
  }

  collidesAt(x, y, z) {
    const r = this.player.radius;
    const minX = Math.floor(x - r), maxX = Math.floor(x + r);
    const minY = Math.floor(y),     maxY = Math.floor(y + this.player.height - 0.05);
    const minZ = Math.floor(z - r), maxZ = Math.floor(z + r);

    for (let bx = minX; bx <= maxX; bx++) {
      for (let by = minY; by <= maxY; by++) {
        for (let bz = minZ; bz <= maxZ; bz++) {
          const b = this.world.getBlock(bx, by, bz);
          if (b !== BLOCKS.AIR && b !== BLOCKS.WATER) return true;
        }
      }
    }
    return false;
  }

  updatePlayer(dt) {
    const forward = new THREE.Vector3(-Math.sin(this.player.yaw), 0, -Math.cos(this.player.yaw));
    const right = new THREE.Vector3(Math.cos(this.player.yaw), 0, -Math.sin(this.player.yaw));
    const move = new THREE.Vector3();

    if (this.keys['KeyW']) move.add(forward);
    if (this.keys['KeyS']) move.sub(forward);
    if (this.keys['KeyD']) move.add(right);
    if (this.keys['KeyA']) move.sub(right);
    if (move.lengthSq() > 0) move.normalize();

    const isSprinting = this.keys['ShiftLeft'] && (this.mode === 'creative' || this.hunger > 4);
    const speed = isSprinting ? 7.6 : 4.8;

    this.player.vel.x = move.x * speed;
    this.player.vel.z = move.z * speed;

    if (this.mode === 'creative') {
      this.player.vel.y = 0;
      if (this.keys['Space']) this.player.vel.y = 6.5;
      if (this.keys['KeyC']) this.player.vel.y = -6.5;
    } else {
      this.player.vel.y -= 22 * dt;
      if (this.keys['Space'] && this.player.onGround) {
        this.player.vel.y = 8.2;
        this.player.onGround = false;
        SFX.jump();
      }
    }

    const nx = this.player.pos.x + this.player.vel.x * dt;
    if (!this.collidesAt(nx, this.player.pos.y, this.player.pos.z)) this.player.pos.x = nx;

    const nz = this.player.pos.z + this.player.vel.z * dt;
    if (!this.collidesAt(this.player.pos.x, this.player.pos.y, nz)) this.player.pos.z = nz;

    const ny = this.player.pos.y + this.player.vel.y * dt;
    if (!this.collidesAt(this.player.pos.x, ny, this.player.pos.z)) {
      this.player.pos.y = ny;
      this.player.onGround = false;
    } else {
      if (this.player.vel.y < -14 && this.mode === 'survival') {
        this.damagePlayer(Math.floor((-this.player.vel.y - 12) * 1.5));
      }
      if (this.player.vel.y < 0) this.player.onGround = true;
      this.player.vel.y = 0;
    }

    if (this.player.pos.y < -10) this.spawnPlayer();

    this.camera.position.set(this.player.pos.x, this.player.pos.y + 1.52, this.player.pos.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.player.yaw;
    this.camera.rotation.x = this.player.pitch;

    const hit = this.raycastVoxel();
    if (hit) {
      this.highlightBox.visible = true;
      this.highlightBox.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    } else {
      this.highlightBox.visible = false;
    }

    if (this.mode === 'survival') {
      this.hungerTimer += dt * (isSprinting ? 2.2 : 1.0);
      if (this.hungerTimer >= 14) {
        this.hungerTimer = 0;
        if (this.hunger > 0) {
          this.hunger--;
          if (this.hunger >= 18 && this.health < 20) this.health++;
        } else {
          this.damagePlayer(1);
        }
        this.ui.updateStatusBars();
      }
    }
  }

  updateDayNight(dt) {
    this.dayTime = (this.dayTime + dt * 0.008) % 1;
    const angle = this.dayTime * Math.PI * 2;
    const sunY = Math.sin(angle);
    const sunX = Math.cos(angle);

    this.sunLight.position.set(36 + sunX * 65, 16 + sunY * 65, 36);
    this.sunMesh.position.copy(this.sunLight.position);
    this.moonMesh.position.set(36 - sunX * 65, 16 - sunY * 65, 36);

    const dayFactor = Math.max(0, Math.min(1, (sunY + 0.25) / 1.1));
    const skyColor = new THREE.Color().lerpColors(new THREE.Color(0x060b19), new THREE.Color(0x7dd3fc), dayFactor);
    this.scene.background = skyColor;
    this.scene.fog.color = skyColor;

    this.sunLight.intensity = 0.1 + dayFactor * 0.9;
    this.ambientLight.intensity = 0.22 + dayFactor * 0.42;
    this.stars.material.opacity = Math.max(0, 1 - dayFactor * 1.8);

    const hours = Math.floor(this.dayTime * 24);
    const mins = Math.floor((this.dayTime * 24 - hours) * 60);
    const timeStr = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
    const isNight = dayFactor < 0.35;
    document.getElementById('hud-time').textContent = `${isNight ? '🌙 Tun' : '☀️ Kun'} (${timeStr})`;
    return isNight;
  }

  loop() {
    requestAnimationFrame(() => this.loop());
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this.frames++;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.5) {
      document.getElementById('hud-fps').textContent = `FPS: ${Math.round(this.frames / this.fpsTimer)}`;
      this.frames = 0;
      this.fpsTimer = 0;
    }

    if (this.state === 'playing') {
      const isNight = this.updateDayNight(dt);
      this.updatePlayer(dt);
      this.mobs.update(dt, this.player.pos, isNight, this.mode === 'survival', dmg => this.damagePlayer(dmg));

      document.getElementById('hud-coords').textContent =
        `XYZ: ${Math.floor(this.player.pos.x)}, ${Math.floor(this.player.pos.y)}, ${Math.floor(this.player.pos.z)}`;
    }

    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.game = new GameEngine();
});