
class GameUI {
  constructor(engine) {
    this.engine = engine;
    this.slots = new Array(36).fill(null); // 0..8 Hotbar, 9..35 Sumka
    this.craftSlots = new Array(4).fill(null);
    this.selectedHotbar = 0;

    this.initDefaultItems();
    this.renderRecipes();
  }

  initDefaultItems() {
    this.slots.fill(null);
    this.slots[0] = { id: BLOCKS.GRASS, count: 32 };
    this.slots[1] = { id: BLOCKS.WOOD, count: 16 };
    this.slots[2] = { id: BLOCKS.COBBLESTONE, count: 32 };
    this.slots[3] = { id: BLOCKS.GLASS, count: 16 };
    this.slots[4] = { id: BLOCKS.BRICK, count: 16 };
    this.slots[5] = { id: 102, count: 1 }; // Tosh kirka
    this.slots[6] = { id: 103, count: 4 }; // Go'sht
  }

  getSelectedItem() {
    return this.slots[this.selectedHotbar];
  }

  addItem(id, count = 1) {
    if (!id || !ITEM_META[id]) return;
    for (let i = 0; i < 36; i++) {
      if (this.slots[i] && this.slots[i].id === id && this.slots[i].count < 64) {
        const space = 64 - this.slots[i].count;
        const add = Math.min(space, count);
        this.slots[i].count += add;
        count -= add;
        if (count <= 0) { this.refresh(); return; }
      }
    }
    for (let i = 0; i < 36; i++) {
      if (!this.slots[i]) {
        const add = Math.min(64, count);
        this.slots[i] = { id, count: add };
        count -= add;
        if (count <= 0) { this.refresh(); return; }
      }
    }
    this.refresh();
  }

  consumeSelected() {
    if (this.engine.mode === 'creative') return;
    const item = this.slots[this.selectedHotbar];
    if (!item) return;
    item.count--;
    if (item.count <= 0) this.slots[this.selectedHotbar] = null;
    this.refresh();
  }

  countTotal(id) {
    return this.slots.reduce((sum, s) => sum + (s && s.id === id ? s.count : 0), 0);
  }

  removeItems(id, needed) {
    for (let i = 0; i < 36 && needed > 0; i++) {
      if (this.slots[i] && this.slots[i].id === id) {
        const take = Math.min(this.slots[i].count, needed);
        this.slots[i].count -= take;
        needed -= take;
        if (this.slots[i].count <= 0) this.slots[i] = null;
      }
    }
  }

  craftRecipe(recipe) {
    for (const [reqId, reqCount] of Object.entries(recipe.inputs)) {
      if (this.countTotal(Number(reqId)) < reqCount) return false;
    }
    for (const [reqId, reqCount] of Object.entries(recipe.inputs)) {
      this.removeItems(Number(reqId), reqCount);
    }
    this.addItem(recipe.output.id, recipe.output.count);
    SFX.craft();
    return true;
  }

  evaluateCraftGrid() {
    const counts = {};
    this.craftSlots.forEach(s => {
      if (s) counts[s.id] = (counts[s.id] || 0) + s.count;
    });
    for (const r of RECIPES) {
      const keys = Object.keys(r.inputs);
      if (keys.length === Object.keys(counts).length && keys.every(k => counts[k] >= r.inputs[k])) {
        return r;
      }
    }
    return null;
  }

  renderRecipes() {
    const list = document.getElementById('recipe-list');
    list.innerHTML = '';
    RECIPES.forEach(r => {
      const div = document.createElement('div');
      div.className = 'recipe-item';
      const outMeta = ITEM_META[r.output.id];
      const reqText = Object.entries(r.inputs)
        .map(([id, cnt]) => `${cnt}x ${ITEM_META[id].icon}`)
        .join(' + ');
      div.innerHTML = `<span>${outMeta.icon} <b>${r.name}</b></span><span style="color:#94a3b8">${reqText}</span>`;
      div.onclick = () => this.craftRecipe(r);
      list.appendChild(div);
    });
  }

  createSlotEl(item, indexLabel = '', isSelected = false, onClick = null) {
    const el = document.createElement('div');
    el.className = 'slot' + (isSelected ? ' selected' : '');
    if (indexLabel) {
      const k = document.createElement('span');
      k.className = 'slot-key';
      k.textContent = indexLabel;
      el.appendChild(k);
    }
    if (item && ITEM_META[item.id]) {
      const meta = ITEM_META[item.id];
      const icon = document.createElement('div');
      icon.className = 'slot-icon';
      icon.style.background = meta.color;
      icon.textContent = meta.icon;
      el.appendChild(icon);

      if (item.count > 1) {
        const cnt = document.createElement('span');
        cnt.className = 'slot-count';
        cnt.textContent = item.count;
        el.appendChild(cnt);
      }
      el.title = meta.name;
    }
    if (onClick) el.onclick = onClick;
    return el;
  }

  refresh() {
    const hotbar = document.getElementById('hotbar');
    hotbar.innerHTML = '';
    for (let i = 0; i < 9; i++) {
      hotbar.appendChild(this.createSlotEl(this.slots[i], String(i + 1), i === this.selectedHotbar));
    }

    const sel = this.getSelectedItem();
    document.getElementById('selected-item-name').textContent = sel ? ITEM_META[sel.id].name : "Bo'sh qo'l";

    const mainGrid = document.getElementById('main-inv-grid');
    mainGrid.innerHTML = '';
    for (let i = 9; i < 36; i++) {
      mainGrid.appendChild(this.createSlotEl(this.slots[i], '', false, () => {
        if (this.slots[i]) {
          const emptyCraft = this.craftSlots.findIndex(c => !c);
          if (emptyCraft !== -1) {
            this.craftSlots[emptyCraft] = { id: this.slots[i].id, count: 1 };
            this.slots[i].count--;
            if (this.slots[i].count <= 0) this.slots[i] = null;
            this.refresh();
          }
        }
      }));
    }

    const invHotbar = document.getElementById('inv-hotbar-grid');
    invHotbar.innerHTML = '';
    for (let i = 0; i < 9; i++) {
      invHotbar.appendChild(this.createSlotEl(this.slots[i], String(i + 1), i === this.selectedHotbar, () => {
        if (this.slots[i]) {
          const emptyCraft = this.craftSlots.findIndex(c => !c);
          if (emptyCraft !== -1) {
            this.craftSlots[emptyCraft] = { id: this.slots[i].id, count: 1 };
            this.slots[i].count--;
            if (this.slots[i].count <= 0) this.slots[i] = null;
            this.refresh();
          }
        }
      }));
    }

    const craftGrid = document.getElementById('craft-grid');
    craftGrid.innerHTML = '';
    for (let i = 0; i < 4; i++) {
      craftGrid.appendChild(this.createSlotEl(this.craftSlots[i], '', false, () => {
        if (this.craftSlots[i]) {
          this.addItem(this.craftSlots[i].id, this.craftSlots[i].count);
          this.craftSlots[i] = null;
          this.refresh();
        }
      }));
    }

    const resSlot = document.getElementById('craft-result');
    resSlot.innerHTML = '';
    const matchedRecipe = this.evaluateCraftGrid();
    if (matchedRecipe) {
      const meta = ITEM_META[matchedRecipe.output.id];
      const icon = document.createElement('div');
      icon.className = 'slot-icon';
      icon.style.background = meta.color;
      icon.textContent = meta.icon;
      resSlot.appendChild(icon);

      const cnt = document.createElement('span');
      cnt.className = 'slot-count';
      cnt.textContent = matchedRecipe.output.count;
      resSlot.appendChild(cnt);

      resSlot.onclick = () => {
        this.craftSlots.forEach((s, idx) => {
          if (s) {
            s.count--;
            if (s.count <= 0) this.craftSlots[idx] = null;
          }
        });
        this.addItem(matchedRecipe.output.id, matchedRecipe.output.count);
        SFX.craft();
        this.refresh();
      };
    } else {
      resSlot.onclick = null;
    }

    this.updateStatusBars();
  }

  updateStatusBars() {
    const bars = document.getElementById('survival-bars');
    if (this.engine.mode === 'creative') {
      bars.style.visibility = 'hidden';
      return;
    }
    bars.style.visibility = 'visible';

    const hpEl = document.getElementById('health-bar');
    const hunEl = document.getElementById('hunger-bar');
    hpEl.innerHTML = '';
    hunEl.innerHTML = '';

    for (let i = 0; i < 10; i++) {
      const heart = document.createElement('span');
      heart.textContent = (i + 1) * 2 <= this.engine.health ? '❤️' : '🖤';
      hpEl.appendChild(heart);

      const food = document.createElement('span');
      food.textContent = (i + 1) * 2 <= this.engine.hunger ? '🍗' : '🦴';
      hunEl.appendChild(food);
    }
  }
}