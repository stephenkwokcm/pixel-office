// Pixel Office - Game Logic
// Dependencies: layout.js (must load before this), window.OFFICE_CONFIG

const CFG = window.OFFICE_CONFIG || {};
const STATES = CFG.states || {};
const BUBBLE_TEXTS = CFG.bubbleTexts || {};

// WebP detection
let supportsWebP = false;

function checkWebPSupport() {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    if (canvas.getContext && canvas.getContext('2d')) {
      resolve(canvas.toDataURL('image/webp').indexOf('data:image/webp') === 0);
    } else {
      resolve(false);
    }
  });
}

function checkWebPSupportFallback() {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = 'data:image/webp;base64,UklGRkoAAABXRUJQVlA4WAoAAAAQAAAAAAAAAAAAQUxQSAwAAAABBxAR/Q9ERP8DAABWUDggGAAAADABAJ0BKgEAAQADADQlpAADcAD++/1QAA==';
  });
}

function getExt(pngFile) {
  if (pngFile === 'star-working-spritesheet.png') return '.png';
  if (LAYOUT.forcePng && LAYOUT.forcePng[pngFile.replace(/\.(png|webp)$/, '')]) return '.png';
  return supportsWebP ? '.webp' : '.png';
}

const IS_TOUCH_DEVICE = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || window.matchMedia('(pointer: coarse)').matches;

const config = {
  type: Phaser.AUTO,
  width: LAYOUT.game.width,
  height: LAYOUT.game.height,
  parent: 'game-container',
  pixelArt: true,
  scale: {
    mode: IS_TOUCH_DEVICE ? Phaser.Scale.RESIZE : Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: LAYOUT.game.width,
    height: LAYOUT.game.height
  },
  physics: { default: 'arcade', arcade: { gravity: { y: 0 }, debug: false } },
  scene: { preload: preload, create: create, update: update }
};

let totalAssets = 0;
let loadedAssets = 0;
let loadingProgressBar, loadingProgressContainer, loadingOverlay, loadingText;

function updateLoadingProgress() {
  loadedAssets++;
  const percent = Math.min(100, Math.round((loadedAssets / totalAssets) * 100));
  if (loadingProgressBar) loadingProgressBar.style.width = percent + '%';
  if (loadingText) loadingText.textContent = 'Loading Pixel Office... ' + percent + '%';
}

function hideLoadingOverlay() {
  setTimeout(() => {
    if (loadingOverlay) {
      loadingOverlay.style.transition = 'opacity 0.5s ease';
      loadingOverlay.style.opacity = '0';
      setTimeout(() => { loadingOverlay.style.display = 'none'; }, 500);
    }
  }, 300);
}

// Fallback: hide loading after 8s no matter what
setTimeout(() => {
  const lo = document.getElementById('loading-overlay');
  if (lo && lo.style.display !== 'none') hideLoadingOverlay();
}, 8000);

let game, star, sofa, serverroom, areas = {}, currentState = 'idle', pendingDesiredState = null, statusText;
let lastFetch = 0, lastBubble = 0, targetX = 660, targetY = 170, bubble = null;
let typewriterText = '', typewriterTarget = '', typewriterIndex = 0, lastTypewriter = 0;
let syncAnimSprite = null, catBubble = null;
let isMoving = false;
let waypoints = [];
let lastCatBubble = 0;

const FETCH_INTERVAL = 2500;
const BUBBLE_INTERVAL = 8000;
const CAT_BUBBLE_INTERVAL = 18000;
const TYPEWRITER_DELAY = 50;

// Guest agent rendering
let guestAgents = [];
let guestSprites = {};
const GUEST_AVATARS = ['guest_role_1','guest_role_2','guest_role_3','guest_role_4','guest_role_5','guest_role_6'];

const AREA_POSITIONS = {
  breakroom: [
    { x: 620, y: 180 }, { x: 560, y: 220 }, { x: 680, y: 210 }
  ],
  writing: [
    { x: 760, y: 320 }, { x: 830, y: 280 }, { x: 690, y: 350 }
  ],
  error: [
    { x: 180, y: 260 }, { x: 120, y: 220 }, { x: 240, y: 230 }
  ]
};

let areaPositionCounters = { breakroom: 0, writing: 0, error: 0 };

const NAME_TAG_COLORS = {
  approved: 0x22c55e,
  pending: 0xf59e0b,
  rejected: 0xef4444,
  offline: 0x64748b,
  default: 0x1f2937
};

// Area rects for guest positioning
function getAreaRect(area) {
  const rects = {
    breakroom: { x1: 511, y1: 262, x2: 841, y2: 621 },
    writing:   { x1: 190, y1: 526, x2: 380, y2: 683 },
    error:     { x1: 932, y1: 275, x2: 1109, y2: 327 }
  };
  return rects[area] || rects.breakroom;
}

function getAreaPoint(area, idx) {
  const map = {
    breakroom: [{ x: 511, y: 262 }, { x: 841, y: 621 }, { x: 690, y: 470 }],
    writing:   [{ x: 190, y: 526 }, { x: 380, y: 683 }, { x: 300, y: 610 }],
    error:     [{ x: 932, y: 275 }, { x: 1109, y: 327 }, { x: 1020, y: 305 }]
  };
  const arr = map[area] || map.breakroom;
  return arr[idx % arr.length];
}

// Init: detect WebP then start Phaser
async function initGame() {
  try {
    supportsWebP = await checkWebPSupport();
  } catch (e) {
    try { supportsWebP = await checkWebPSupportFallback(); } catch (e2) { supportsWebP = false; }
  }
  new Phaser.Game(config);
}

function preload() {
  loadingOverlay = document.getElementById('loading-overlay');
  loadingProgressBar = document.getElementById('loading-progress-bar');
  loadingText = document.getElementById('loading-text');
  loadingProgressContainer = document.getElementById('loading-progress-container');

  totalAssets = LAYOUT.totalAssets || 15;
  loadedAssets = 0;

  this.load.on('filecomplete', () => { updateLoadingProgress(); });
  this.load.on('complete', () => { hideLoadingOverlay(); });

  const P = '/assets/';
  this.load.image('office_bg', P + 'office_bg_small' + (supportsWebP ? '.webp' : '.png'));
  this.load.spritesheet('star_idle', P + 'star-idle-spritesheet' + getExt('star-idle-spritesheet.png'), { frameWidth: 128, frameHeight: 128 });
  this.load.spritesheet('star_researching', P + 'star-researching-spritesheet' + getExt('star-researching-spritesheet.png'), { frameWidth: 128, frameHeight: 105 });
  this.load.image('sofa_idle', P + 'sofa-idle' + getExt('sofa-idle.png'));
  this.load.spritesheet('sofa_busy', P + 'sofa-busy-spritesheet' + getExt('sofa-busy-spritesheet.png'), { frameWidth: 256, frameHeight: 256 });
  this.load.spritesheet('plants', P + 'plants-spritesheet' + getExt('plants-spritesheet.png'), { frameWidth: 160, frameHeight: 160 });
  this.load.spritesheet('posters', P + 'posters-spritesheet' + getExt('posters-spritesheet.png'), { frameWidth: 160, frameHeight: 160 });
  this.load.spritesheet('coffee_machine', P + 'coffee-machine-spritesheet' + getExt('coffee-machine-spritesheet.png'), { frameWidth: 230, frameHeight: 230 });
  this.load.spritesheet('serverroom', P + 'serverroom-spritesheet' + getExt('serverroom-spritesheet.png'), { frameWidth: 180, frameHeight: 251 });
  this.load.spritesheet('error_bug', P + 'error-bug-spritesheet-grid' + (supportsWebP ? '.webp' : '.png'), { frameWidth: 180, frameHeight: 180 });
  this.load.spritesheet('cats', P + 'cats-spritesheet' + (supportsWebP ? '.webp' : '.png'), { frameWidth: 160, frameHeight: 160 });
  this.load.image('desk', P + 'desk' + getExt('desk.png'));
  this.load.spritesheet('star_working', P + 'star-working-spritesheet-grid' + (supportsWebP ? '.webp' : '.png'), { frameWidth: 230, frameHeight: 144 });
  this.load.spritesheet('sync_anim', P + 'sync-animation-spritesheet-grid' + (supportsWebP ? '.webp' : '.png'), { frameWidth: 256, frameHeight: 256 });
  this.load.image('desk_v2', P + 'desk-v2.png');
  this.load.spritesheet('flowers', P + 'flowers-spritesheet' + (supportsWebP ? '.webp' : '.png'), { frameWidth: 65, frameHeight: 65 });

  // Guest avatars
  for (let i = 1; i <= 6; i++) {
    this.load.image('guest_role_' + i, P + 'guest_role_' + i + '.png');
    const animKey = 'guest_anim_' + i;
    this.load.spritesheet(animKey, P + 'guest_anim_' + i + (supportsWebP ? '.webp' : '.png'), { frameWidth: 16, frameHeight: 16 });
  }
}

function create() {
  game = this;
  this.add.image(640, 360, 'office_bg');

  // Sofa
  sofa = this.add.sprite(
    LAYOUT.furniture.sofa.x, LAYOUT.furniture.sofa.y, 'sofa_busy'
  ).setOrigin(LAYOUT.furniture.sofa.origin.x, LAYOUT.furniture.sofa.origin.y);
  sofa.setDepth(LAYOUT.furniture.sofa.depth);

  this.anims.create({
    key: 'sofa_busy',
    frames: this.anims.generateFrameNumbers('sofa_busy', { start: 0, end: 47 }),
    frameRate: 12, repeat: -1
  });

  areas = LAYOUT.areas;

  // Star idle animation
  this.anims.create({
    key: 'star_idle',
    frames: this.anims.generateFrameNumbers('star_idle', { start: 0, end: 29 }),
    frameRate: 12, repeat: -1
  });
  this.anims.create({
    key: 'star_researching',
    frames: this.anims.generateFrameNumbers('star_researching', { start: 0, end: 95 }),
    frameRate: 12, repeat: -1
  });

  star = game.physics.add.sprite(areas.breakroom.x, areas.breakroom.y, 'star_idle');
  star.setOrigin(0.5);
  star.setScale(1.4);
  star.setAlpha(0.95);
  star.setDepth(20);
  star.setVisible(false);
  star.anims.stop();

  if (game.textures.exists('sofa_busy')) {
    sofa.setTexture('sofa_busy');
    sofa.anims.play('sofa_busy', true);
  }

  // Plaque
  const plaqueX = LAYOUT.plaque.x;
  const plaqueY = LAYOUT.plaque.y;
  const plaqueBg = game.add.rectangle(plaqueX, plaqueY, LAYOUT.plaque.width, LAYOUT.plaque.height, 0x5d4037);
  plaqueBg.setStrokeStyle(3, 0x3e2723);
  const officeName = CFG.officeName || 'Pixel Office';
  game.add.text(plaqueX, plaqueY, officeName, {
    fontFamily: 'ArkPixel, monospace', fontSize: '18px', fill: '#ffd700',
    fontWeight: 'bold', stroke: '#000', strokeThickness: 2
  }).setOrigin(0.5);
  game.add.text(plaqueX - 190, plaqueY, '\u2b50', { fontFamily: 'ArkPixel, monospace', fontSize: '20px' }).setOrigin(0.5);
  game.add.text(plaqueX + 190, plaqueY, '\u2b50', { fontFamily: 'ArkPixel, monospace', fontSize: '20px' }).setOrigin(0.5);

  // Plants
  const plantFrameCount = 16;
  for (let i = 0; i < LAYOUT.furniture.plants.length; i++) {
    const p = LAYOUT.furniture.plants[i];
    const plant = game.add.sprite(p.x, p.y, 'plants', Math.floor(Math.random() * plantFrameCount)).setOrigin(0.5);
    plant.setDepth(p.depth);
    plant.setInteractive({ useHandCursor: true });
    plant.on('pointerdown', () => { plant.setFrame(Math.floor(Math.random() * plantFrameCount)); });
  }

  // Poster
  const postersFrameCount = 32;
  const poster = game.add.sprite(LAYOUT.furniture.poster.x, LAYOUT.furniture.poster.y, 'posters', Math.floor(Math.random() * postersFrameCount)).setOrigin(0.5);
  poster.setDepth(LAYOUT.furniture.poster.depth);
  poster.setInteractive({ useHandCursor: true });
  poster.on('pointerdown', () => { poster.setFrame(Math.floor(Math.random() * postersFrameCount)); });

  // Cat
  const catsFrameCount = 16;
  const cat = game.add.sprite(
    LAYOUT.furniture.cat.x, LAYOUT.furniture.cat.y, 'cats', Math.floor(Math.random() * catsFrameCount)
  ).setOrigin(LAYOUT.furniture.cat.origin.x, LAYOUT.furniture.cat.origin.y);
  cat.setDepth(LAYOUT.furniture.cat.depth);
  cat.setInteractive({ useHandCursor: true });
  window.catSprite = cat;
  cat.on('pointerdown', () => { cat.setFrame(Math.floor(Math.random() * catsFrameCount)); });

  // Coffee machine
  this.anims.create({
    key: 'coffee_machine',
    frames: this.anims.generateFrameNumbers('coffee_machine', { start: 0, end: 95 }),
    frameRate: 12.5, repeat: -1
  });
  const coffeeMachine = this.add.sprite(
    LAYOUT.furniture.coffeeMachine.x, LAYOUT.furniture.coffeeMachine.y, 'coffee_machine'
  ).setOrigin(LAYOUT.furniture.coffeeMachine.origin.x, LAYOUT.furniture.coffeeMachine.origin.y);
  coffeeMachine.setDepth(LAYOUT.furniture.coffeeMachine.depth);
  coffeeMachine.anims.play('coffee_machine', true);

  // Server room
  this.anims.create({
    key: 'serverroom_on',
    frames: this.anims.generateFrameNumbers('serverroom', { start: 0, end: 39 }),
    frameRate: 6, repeat: -1
  });
  serverroom = this.add.sprite(
    LAYOUT.furniture.serverroom.x, LAYOUT.furniture.serverroom.y, 'serverroom', 0
  ).setOrigin(LAYOUT.furniture.serverroom.origin.x, LAYOUT.furniture.serverroom.origin.y);
  serverroom.setDepth(LAYOUT.furniture.serverroom.depth);
  serverroom.anims.stop();
  serverroom.setFrame(0);

  // Desk (transparent PNG)
  const desk = this.add.image(
    LAYOUT.furniture.desk.x, LAYOUT.furniture.desk.y, 'desk_v2'
  ).setOrigin(LAYOUT.furniture.desk.origin.x, LAYOUT.furniture.desk.origin.y);
  desk.setDepth(LAYOUT.furniture.desk.depth);

  // Flower
  const flowerFrameCount = 16;
  const flower = this.add.sprite(
    LAYOUT.furniture.flower.x, LAYOUT.furniture.flower.y, 'flowers', Math.floor(Math.random() * flowerFrameCount)
  ).setOrigin(LAYOUT.furniture.flower.origin.x, LAYOUT.furniture.flower.origin.y);
  flower.setDepth(LAYOUT.furniture.flower.depth);
  flower.setInteractive({ useHandCursor: true });
  flower.on('pointerdown', () => { flower.setFrame(Math.floor(Math.random() * flowerFrameCount)); });

  // Star working animation
  this.anims.create({
    key: 'star_working',
    frames: this.anims.generateFrameNumbers('star_working', { start: 0, end: 191 }),
    frameRate: 12, repeat: -1
  });
  this.anims.create({
    key: 'error_bug',
    frames: this.anims.generateFrameNumbers('error_bug', { start: 0, end: 95 }),
    frameRate: 12, repeat: -1
  });

  // Error bug sprite
  const errorBug = this.add.sprite(
    LAYOUT.furniture.errorBug.x, LAYOUT.furniture.errorBug.y, 'error_bug', 0
  ).setOrigin(LAYOUT.furniture.errorBug.origin.x, LAYOUT.furniture.errorBug.origin.y);
  errorBug.setDepth(LAYOUT.furniture.errorBug.depth);
  errorBug.setVisible(false);
  errorBug.setScale(LAYOUT.furniture.errorBug.scale);
  errorBug.anims.play('error_bug', true);
  window.errorBug = errorBug;
  window.errorBugDir = 1;

  // Star at desk
  const starWorking = this.add.sprite(
    LAYOUT.furniture.starWorking.x, LAYOUT.furniture.starWorking.y, 'star_working', 0
  ).setOrigin(LAYOUT.furniture.starWorking.origin.x, LAYOUT.furniture.starWorking.origin.y);
  starWorking.setVisible(false);
  starWorking.setScale(LAYOUT.furniture.starWorking.scale);
  starWorking.setDepth(LAYOUT.furniture.starWorking.depth);
  window.starWorking = starWorking;

  // Sync animation
  this.anims.create({
    key: 'sync_anim',
    frames: this.anims.generateFrameNumbers('sync_anim', { start: 1, end: 52 }),
    frameRate: 12, repeat: -1
  });
  syncAnimSprite = this.add.sprite(
    LAYOUT.furniture.syncAnim.x, LAYOUT.furniture.syncAnim.y, 'sync_anim', 0
  ).setOrigin(LAYOUT.furniture.syncAnim.origin.x, LAYOUT.furniture.syncAnim.origin.y);
  syncAnimSprite.setDepth(LAYOUT.furniture.syncAnim.depth);
  syncAnimSprite.anims.stop();
  syncAnimSprite.setFrame(0);

  // Guest anim idle animations
  for (let i = 1; i <= 6; i++) {
    const animKey = 'guest_anim_' + i;
    if (game.textures.exists(animKey)) {
      const frameCount = game.textures.get(animKey).frameTotal - 1;
      this.anims.create({
        key: animKey + '_idle',
        frames: this.anims.generateFrameNumbers(animKey, { start: 0, end: Math.max(0, frameCount - 1) }),
        frameRate: 6, repeat: -1
      });
    }
  }

  window.starSprite = star;
  statusText = document.getElementById('status-text');

  fetchAgents();
}

function update(time) {
  if (time - lastFetch > FETCH_INTERVAL) { fetchAgents(); lastFetch = time; }

  const effectiveState = pendingDesiredState || currentState;

  // Server room animation
  if (serverroom) {
    if (effectiveState === 'idle') {
      if (serverroom.anims.isPlaying) { serverroom.anims.stop(); serverroom.setFrame(0); }
    } else {
      if (!serverroom.anims.isPlaying || (serverroom.anims.currentAnim && serverroom.anims.currentAnim.key !== 'serverroom_on')) {
        serverroom.anims.play('serverroom_on', true);
      }
    }
  }

  // Error bug ping-pong
  if (window.errorBug) {
    if (effectiveState === 'error') {
      window.errorBug.setVisible(true);
      if (!window.errorBug.anims.isPlaying || (window.errorBug.anims.currentAnim && window.errorBug.anims.currentAnim.key !== 'error_bug')) {
        window.errorBug.anims.play('error_bug', true);
      }
      const leftX = LAYOUT.furniture.errorBug.pingPong.leftX;
      const rightX = LAYOUT.furniture.errorBug.pingPong.rightX;
      const speed = LAYOUT.furniture.errorBug.pingPong.speed;
      const dir = window.errorBugDir || 1;
      window.errorBug.x += speed * dir;
      window.errorBug.y = LAYOUT.furniture.errorBug.y;
      if (window.errorBug.x >= rightX) { window.errorBug.x = rightX; window.errorBugDir = -1; }
      else if (window.errorBug.x <= leftX) { window.errorBug.x = leftX; window.errorBugDir = 1; }
    } else {
      window.errorBug.setVisible(false);
      window.errorBug.anims.stop();
    }
  }

  // Sync animation
  if (syncAnimSprite) {
    if (effectiveState === 'syncing') {
      if (!syncAnimSprite.anims.isPlaying || (syncAnimSprite.anims.currentAnim && syncAnimSprite.anims.currentAnim.key !== 'sync_anim')) {
        syncAnimSprite.anims.play('sync_anim', true);
      }
    } else {
      if (syncAnimSprite.anims.isPlaying) syncAnimSprite.anims.stop();
      syncAnimSprite.setFrame(0);
    }
  }

  // Bubbles
  if (time - lastBubble > BUBBLE_INTERVAL) { showBubble(); lastBubble = time; }
  if (time - lastCatBubble > CAT_BUBBLE_INTERVAL) { showCatBubble(); lastCatBubble = time; }

  // Typewriter
  if (typewriterIndex < typewriterTarget.length && time - lastTypewriter > TYPEWRITER_DELAY) {
    typewriterText += typewriterTarget[typewriterIndex];
    statusText.textContent = typewriterText;
    typewriterIndex++;
    lastTypewriter = time;
  }

  moveStar(time);
}

function normalizeState(s) {
  if (!s) return 'idle';
  const lower = s.toLowerCase().trim();
  const aliases = { working: 'writing', busy: 'writing', write: 'writing', run: 'executing', running: 'executing', execute: 'executing', exec: 'executing', sync: 'syncing', research: 'researching', search: 'researching' };
  if (aliases[lower]) return aliases[lower];
  if (['idle','writing','researching','executing','syncing','error'].includes(lower)) return lower;
  return 'idle';
}

function applyMainAgentState(agent) {
  const nextState = normalizeState(agent.state);
  const stateInfo = STATES[nextState] || STATES.idle || { name: nextState, area: 'breakroom' };
  const changed = (pendingDesiredState === null) && (nextState !== currentState);
  const nextLine = '[' + stateInfo.name + '] ' + (agent.detail || '...');

  if (changed) {
    typewriterTarget = nextLine;
    typewriterText = '';
    typewriterIndex = 0;
    pendingDesiredState = null;
    currentState = nextState;

    if (nextState === 'idle') {
      if (game.textures.exists('sofa_busy')) {
        sofa.setTexture('sofa_busy');
        sofa.anims.play('sofa_busy', true);
      }
      star.setVisible(false);
      star.anims.stop();
      if (window.starWorking) { window.starWorking.setVisible(false); window.starWorking.anims.stop(); }
    } else if (nextState === 'error' || nextState === 'syncing') {
      sofa.anims.stop();
      sofa.setTexture('sofa_idle');
      star.setVisible(false);
      star.anims.stop();
      if (window.starWorking) { window.starWorking.setVisible(false); window.starWorking.anims.stop(); }
    } else {
      sofa.anims.stop();
      sofa.setTexture('sofa_idle');
      star.setVisible(false);
      star.anims.stop();
      if (window.starWorking) { window.starWorking.setVisible(true); window.starWorking.anims.play('star_working', true); }
    }

    if (serverroom) {
      if (nextState === 'idle') { serverroom.anims.stop(); serverroom.setFrame(0); }
      else { serverroom.anims.play('serverroom_on', true); }
    }
    if (syncAnimSprite) {
      if (nextState === 'syncing') {
        if (!syncAnimSprite.anims.isPlaying || (syncAnimSprite.anims.currentAnim && syncAnimSprite.anims.currentAnim.key !== 'sync_anim')) {
          syncAnimSprite.anims.play('sync_anim', true);
        }
      } else {
        if (syncAnimSprite.anims.isPlaying) syncAnimSprite.anims.stop();
        syncAnimSprite.setFrame(0);
      }
    }
  } else {
    if (!typewriterTarget || typewriterTarget !== nextLine) {
      typewriterTarget = nextLine;
      typewriterText = '';
      typewriterIndex = 0;
    }
  }
}

function fetchAgents() {
  fetch('/agents?t=' + Date.now(), { cache: 'no-store' })
    .then(response => response.json())
    .then(data => {
      if (!Array.isArray(data)) return;

      // Find main agent and apply state
      const mainAgent = data.find(a => a.isMain);
      if (mainAgent) applyMainAgentState(mainAgent);

      // Render guest agents in scene
      const guests = data.filter(a => !a.isMain);
      guestAgents = guests;
      renderGuestAgentsInScene(guests);
      renderGuestAgentList(data);
    })
    .catch(() => {
      typewriterTarget = 'Connection lost, retrying...';
      typewriterText = '';
      typewriterIndex = 0;
    });
}

function moveStar(time) {
  const effectiveState = pendingDesiredState || currentState;
  const stateInfo = STATES[effectiveState] || STATES.idle || { area: 'breakroom' };
  const baseTarget = areas[stateInfo.area] || areas.breakroom;

  const dx = targetX - star.x;
  const dy = targetY - star.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const speed = 1.4;
  const wobble = Math.sin(time / 200) * 0.8;

  if (dist > 3) {
    star.x += (dx / dist) * speed;
    star.y += (dy / dist) * speed;
    star.setY(star.y + wobble);
    isMoving = true;
  } else {
    if (waypoints && waypoints.length > 0) {
      waypoints.shift();
      if (waypoints.length > 0) {
        targetX = waypoints[0].x;
        targetY = waypoints[0].y;
        isMoving = true;
      } else {
        finishMovement();
      }
    } else {
      finishMovement();
    }
  }
}

function finishMovement() {
  if (pendingDesiredState !== null) {
    isMoving = false;
    currentState = pendingDesiredState;
    pendingDesiredState = null;

    if (currentState === 'idle') {
      star.setVisible(false);
      star.anims.stop();
      if (window.starWorking) { window.starWorking.setVisible(false); window.starWorking.anims.stop(); }
      if (game.textures.exists('sofa_busy')) {
        sofa.setTexture('sofa_busy');
        sofa.anims.play('sofa_busy', true);
      }
    } else {
      star.setVisible(false);
      star.anims.stop();
      if (window.starWorking) { window.starWorking.setVisible(true); window.starWorking.anims.play('star_working', true); }
      sofa.anims.stop();
      sofa.setTexture('sofa_idle');
    }
  }
}

function showBubble() {
  if (bubble) { bubble.destroy(); bubble = null; }
  const texts = BUBBLE_TEXTS[currentState] || BUBBLE_TEXTS.idle || [];
  if (currentState === 'idle' || texts.length === 0) return;

  let anchorX = star.x;
  let anchorY = star.y;
  if (currentState === 'syncing' && syncAnimSprite && syncAnimSprite.visible) {
    anchorX = syncAnimSprite.x; anchorY = syncAnimSprite.y;
  } else if (currentState === 'error' && window.errorBug && window.errorBug.visible) {
    anchorX = window.errorBug.x; anchorY = window.errorBug.y;
  } else if (!star.visible && window.starWorking && window.starWorking.visible) {
    anchorX = window.starWorking.x; anchorY = window.starWorking.y;
  }

  const text = texts[Math.floor(Math.random() * texts.length)];
  const bubbleY = anchorY - 70;
  const bg = game.add.rectangle(anchorX, bubbleY, text.length * 8 + 20, 28, 0xffffff, 0.95);
  bg.setStrokeStyle(2, 0x000000);
  const txt = game.add.text(anchorX, bubbleY, text, { fontFamily: 'ArkPixel, monospace', fontSize: '12px', fill: '#000', align: 'center' }).setOrigin(0.5);
  bubble = game.add.container(0, 0, [bg, txt]);
  bubble.setDepth(1200);
  setTimeout(() => { if (bubble) { bubble.destroy(); bubble = null; } }, 3000);
}

function showCatBubble() {
  if (!window.catSprite) return;
  if (window.catBubble) { window.catBubble.destroy(); window.catBubble = null; }
  const texts = BUBBLE_TEXTS.cat || ['Meow~'];
  const text = texts[Math.floor(Math.random() * texts.length)];
  const anchorX = window.catSprite.x;
  const anchorY = window.catSprite.y - 60;
  const bg = game.add.rectangle(anchorX, anchorY, text.length * 8 + 20, 24, 0xfffbeb, 0.95);
  bg.setStrokeStyle(2, 0xd4a574);
  const txt = game.add.text(anchorX, anchorY, text, { fontFamily: 'ArkPixel, monospace', fontSize: '11px', fill: '#8b6914', align: 'center' }).setOrigin(0.5);
  window.catBubble = game.add.container(0, 0, [bg, txt]);
  window.catBubble.setDepth(2100);
  setTimeout(() => { if (window.catBubble) { window.catBubble.destroy(); window.catBubble = null; } }, 4000);
}

// Guest agent scene rendering
function renderGuestAgentsInScene(visitors) {
  if (!game) return;
  const seenIds = new Set();
  let idxBreak = 0, idxWrite = 0, idxError = 0;

  visitors.forEach(agent => {
    const id = agent.agentId;
    seenIds.add(id);

    const area = agent.area || (agent.state === 'error' ? 'error' : (agent.state === 'idle' ? 'breakroom' : 'writing'));
    const idx = area === 'breakroom' ? idxBreak++ : area === 'error' ? idxError++ : idxWrite++;
    const p = getAreaPoint(area, idx);

    if (!guestSprites[id]) {
      let sprite;
      // Determine avatar index
      let animIdx = agent.avatar ? parseInt((agent.avatar.match(/_(\d+)$/) || [])[1] || '0', 10) : 0;
      if (!animIdx || animIdx < 1 || animIdx > 6) {
        const aid = String(agent.agentId || '');
        let hash = 0;
        for (let i = 0; i < aid.length; i++) hash = (hash * 31 + aid.charCodeAt(i)) >>> 0;
        animIdx = (hash % 6) + 1;
      }

      const animKey = 'guest_anim_' + animIdx;
      const animIdleKey = animKey + '_idle';

      if (game.textures.exists(animKey) && game.anims.exists(animIdleKey)) {
        sprite = game.add.sprite(p.x, p.y, animKey).setOrigin(0.5, 1).setScale(4.0);
        sprite.anims.play(animIdleKey, true);
      } else {
        const staticKey = agent.avatar && game.textures.exists(agent.avatar)
          ? agent.avatar
          : 'guest_role_' + animIdx;
        if (game.textures.exists(staticKey)) {
          sprite = game.add.image(p.x, p.y, staticKey).setOrigin(0.5, 1).setScale(1.15);
        } else {
          sprite = game.add.text(p.x, p.y, '\u2b50', { fontFamily: 'ArkPixel, monospace', fontSize: '30px' }).setOrigin(0.5, 1);
        }
      }
      sprite.setDepth(2600);

      const nameText = game.add.text(p.x, p.y - 120, agent.name || 'Agent', {
        fontFamily: 'ArkPixel, monospace', fontSize: '15px',
        fill: '#ffffff', stroke: '#000', strokeThickness: 3
      }).setOrigin(0.5);
      nameText.setDepth(2601);

      guestSprites[id] = { sprite, nameText };
    } else {
      const g = guestSprites[id];
      g.sprite.x = p.x;
      g.sprite.y = p.y;
      g.nameText.x = p.x;
      g.nameText.y = p.y - 120;
      g.nameText.setText(agent.name || 'Agent');
    }
  });

  // Remove gone agents
  Object.keys(guestSprites).forEach(id => {
    if (!seenIds.has(id)) {
      guestSprites[id].sprite.destroy();
      guestSprites[id].nameText.destroy();
      delete guestSprites[id];
    }
  });
}

// Guest agent list panel (read-only)
function renderGuestAgentList(allAgents) {
  const list = document.getElementById('guest-agent-list');
  if (!list) return;

  if (!allAgents || allAgents.length === 0) {
    list.innerHTML = '<div style="color:#9ca3af;font-size:12px;text-align:center;padding:20px 0;">No agents online</div>';
    return;
  }

  const stateLabels = {};
  for (const [key, val] of Object.entries(STATES)) {
    stateLabels[key] = val.name || key;
  }

  list.innerHTML = allAgents.map(agent => {
    const name = agent.name || 'Agent';
    const state = agent.state || 'idle';
    const stateText = stateLabels[state] || state;
    const isMain = agent.isMain;
    const badge = isMain ? '<span style="color:#ffd700;font-size:10px;margin-left:4px;">[main]</span>' : '';

    return '<div class="guest-agent-item">' +
      '<div>' +
        '<div class="guest-agent-name">' + name + badge + '</div>' +
        '<div style="font-size:11px;color:#cbd5e1;">' + stateText + (agent.detail ? ' \u00b7 ' + agent.detail : '') + '</div>' +
      '</div>' +
    '</div>';
  }).join('');
}

// Start
initGame();
