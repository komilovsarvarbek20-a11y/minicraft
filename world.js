class VoxelWorld {
  constructor(scene) {
    this.scene = scene;
    this.sizeX = 72;
    this.sizeY = 32;
    this.sizeZ = 72;
    this.waterLevel = 9;
    this.seed = Math.floor(Math.random() * 100000);
    this.data = new Uint8Array(this.sizeX * this.sizeY * this.sizeZ);

    this.materials = {};
    this.meshes = {};
    this.geometry = new THREE.BoxGeometry(1, 1, 1);

    this.initMaterials();
  }

  initMaterials() {
    Object.keys(BLOCKS).forEach(key => {
      const id = BLOCKS[key];
      if (id === BLOCKS.AIR) return;
      const meta = ITEM_META[id];
      const tex = TextureAtlas.createBlockTexture(id);
      this.materials[id] = new THREE.MeshLambertMaterial({
        map: tex,
        transparent: Boolean(meta?.transparent),
        opacity: id === BLOCKS.WATER ? 0.72 : (id === BLOCKS.GLASS ? 0.65 : 1.0)
      });
    });
  }

  index(x, y, z) {
    return x + z * this.sizeX + y * this.sizeX * this.sizeZ;
  }

  inBounds(x, y, z) {
    return x >= 0 && x < this.sizeX && y >= 0 && y < this.sizeY && z >= 0 && z < this.sizeZ;
  }

  getBlock(x, y, z) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (!this.inBounds(x, y, z)) return BLOCKS.AIR;
    return this.data[this.index(x, y, z)];
  }

  setBlock(x, y, z, type, rebuild = true) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (!this.inBounds(x, y, z)) return false;
    this.data[this.index(x, y, z)] = type;
    if (rebuild) this.rebuildMeshes();
    return true;
  }

  noise2D(x, z) {
    const s = this.seed * 0.001;
    const n1 = Math.sin(x * 0.07 + s) * Math.cos(z * 0.07 + s);
    const n2 = Math.sin(x * 0.16 - s * 1.3) * Math.sin(z * 0.16 + s * 0.7) * 0.45;
    const n3 = Math.cos((x + z) * 0.04 + s) * 0.8;
    return (n1 + n2 + n3) / 2.25;
  }

  noise3D(x, y, z) {
    const s = this.seed * 0.002;
    return Math.sin(x * 0.18 + s) * Math.cos(y * 0.22 - s) * Math.sin(z * 0.18 + s);
  }

  generate(savedData = null) {
    if (savedData && savedData.length === this.data.length) {
      this.data.set(savedData);
      this.rebuildMeshes();
      return;
    }

    this.data.fill(BLOCKS.AIR);

    for (let x = 0; x < this.sizeX; x++) {
      for (let z = 0; z < this.sizeZ; z++) {
        const n = this.noise2D(x, z);
        const riverFactor = Math.abs(Math.sin(x * 0.045 + Math.cos(z * 0.04) * 1.4));
        let height = Math.floor(13 + n * 8);
        if (riverFactor < 0.12) height = Math.min(height, this.waterLevel - 2);

        height = Math.max(4, Math.min(this.sizeY - 7, height));

        for (let y = 0; y <= height; y++) {
          if (y === 0) {
            this.data[this.index(x, y, z)] = BLOCKS.STONE;
            continue;
          }

          if (y < height - 2 && y > 2 && this.noise3D(x, y, z) > 0.56) {
            this.data[this.index(x, y, z)] = BLOCKS.AIR;
            continue;
          }

          if (y === height) {
            this.data[this.index(x, y, z)] = height <= this.waterLevel + 1 ? BLOCKS.SAND : BLOCKS.GRASS;
          } else if (y >= height - 3) {
            this.data[this.index(x, y, z)] = height <= this.waterLevel ? BLOCKS.SAND : BLOCKS.DIRT;
          } else {
            const r = Math.random();
            if (y < 7 && r < 0.03) this.data[this.index(x, y, z)] = BLOCKS.GOLD_ORE;
            else if (y < 12 && r < 0.06) this.data[this.index(x, y, z)] = BLOCKS.IRON_ORE;
            else if (r < 0.09) this.data[this.index(x, y, z)] = BLOCKS.COAL_ORE;
            else this.data[this.index(x, y, z)] = BLOCKS.STONE;
          }
        }

        for (let y = height + 1; y <= this.waterLevel; y++) {
          this.data[this.index(x, y, z)] = BLOCKS.WATER;
        }

        if (height > this.waterLevel + 1 && x > 4 && x < this.sizeX - 5 && z > 4 && z < this.sizeZ - 5) {
          if (Math.random() < 0.018) {
            this.plantTree(x, height + 1, z);
          }
        }
      }
    }

    this.rebuildMeshes();
  }

  plantTree(x, y, z) {
    const trunkHeight = 4 + Math.floor(Math.random() * 2);
    for (let dy = 0; dy < trunkHeight; dy++) {
      if (this.inBounds(x, y + dy, z)) {
        this.data[this.index(x, y + dy, z)] = BLOCKS.WOOD;
      }
    }
    for (let lx = -2; lx <= 2; lx++) {
      for (let lz = -2; lz <= 2; lz++) {
        for (let ly = trunkHeight - 1; ly <= trunkHeight + 1; ly++) {
          if (Math.abs(lx) + Math.abs(lz) + Math.max(0, ly - trunkHeight) > 3) continue;
          const bx = x + lx, by = y + ly, bz = z + lz;
          if (this.inBounds(bx, by, bz) && this.data[this.index(bx, by, bz)] === BLOCKS.AIR) {
            this.data[this.index(bx, by, bz)] = BLOCKS.LEAVES;
          }
        }
      }
    }
  }

  isBlockExposed(x, y, z, type) {
    const dirs = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
    for (const [dx, dy, dz] of dirs) {
      const nx = x + dx, ny = y + dy, nz = z + dz;
      if (!this.inBounds(nx, ny, nz)) return true;
      const neighbor = this.data[this.index(nx, ny, nz)];
      if (neighbor === BLOCKS.AIR) return true;
      if (type !== BLOCKS.WATER && neighbor === BLOCKS.WATER) return true;
      if (neighbor === BLOCKS.GLASS) return true;
    }
    return false;
  }

  rebuildMeshes() {
    Object.values(this.meshes).forEach(mesh => {
      this.scene.remove(mesh);
      mesh.dispose();
    });
    this.meshes = {};

    const buckets = {};
    Object.values(BLOCKS).forEach(id => {
      if (id !== BLOCKS.AIR) buckets[id] = [];
    });

    for (let x = 0; x < this.sizeX; x++) {
      for (let y = 0; y < this.sizeY; y++) {
        for (let z = 0; z < this.sizeZ; z++) {
          const type = this.data[this.index(x, y, z)];
          if (type === BLOCKS.AIR) continue;
          if (this.isBlockExposed(x, y, z, type)) {
            buckets[type].push(x, y, z);
          }
        }
      }
    }

    const dummy = new THREE.Object3D();
    Object.keys(buckets).forEach(key => {
      const id = Number(key);
      const coords = buckets[id];
      const count = coords.length / 3;
      if (count === 0) return;

      const inst = new THREE.InstancedMesh(this.geometry, this.materials[id], count);
      inst.castShadow = id !== BLOCKS.WATER && id !== BLOCKS.LEAVES;
      inst.receiveShadow = true;

      for (let i = 0; i < count; i++) {
        dummy.position.set(coords[i * 3] + 0.5, coords[i * 3 + 1] + 0.5, coords[i * 3 + 2] + 0.5);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      this.scene.add(inst);
      this.meshes[id] = inst;
    });
  }

  getSurfaceY(x, z) {
    x = Math.floor(x); z = Math.floor(z);
    for (let y = this.sizeY - 1; y >= 0; y--) {
      const b = this.getBlock(x, y, z);
      if (b !== BLOCKS.AIR && b !== BLOCKS.WATER) return y + 1;
    }
    return 15;
  }
}