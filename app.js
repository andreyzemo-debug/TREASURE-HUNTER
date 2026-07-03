/* =========================================================================
   TREASURE HUNTER — Temple of Eternity
   Complete single-file game logic. Three.js (global THREE) required.
   ========================================================================= */
(function(){
'use strict';

/* ============================== GLOBAL STATE ============================== */
const STATE = {
  MENU:'menu', LOADING:'loading', PLAYING:'playing', PAUSED:'paused',
  GAMEOVER:'gameover', VICTORY:'victory'
};
let gameState = STATE.LOADING;

const SETTINGS = { sensitivity:2.0, volume:0.6, invertY:false };

/* ============================== SAVE MANAGER ============================== */
const SaveManager = {
  KEY:'treasureHunterSave',
  save(data){
    try{ localStorage.setItem(this.KEY, JSON.stringify(data)); }catch(e){ /* ignore */ }
  },
  load(){
    try{
      const raw = localStorage.getItem(this.KEY);
      return raw ? JSON.parse(raw) : null;
    }catch(e){ return null; }
  },
  clear(){ try{ localStorage.removeItem(this.KEY); }catch(e){} },
  has(){ return !!localStorage.getItem(this.KEY); }
};

/* ============================== AUDIO MANAGER ============================== */
class AudioManager{
  constructor(){
    this.ctx = null;
    this.master = null;
    this.ambientSrc = null;
  }
  init(){
    if(this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = SETTINGS.volume;
    this.master.connect(this.ctx.destination);
  }
  setVolume(v){
    SETTINGS.volume = v;
    if(this.master) this.master.gain.value = v;
  }
  _noiseBuffer(duration){
    const ctx = this.ctx;
    const buf = ctx.createBuffer(1, ctx.sampleRate*duration, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for(let i=0;i<data.length;i++) data[i] = Math.random()*2-1;
    return buf;
  }
  playFootstep(sprint){
    if(!this.ctx) return;
    const ctx=this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.08);
    const bp = ctx.createBiquadFilter();
    bp.type='bandpass'; bp.frequency.value = sprint? 380:260; bp.Q.value=1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22*(sprint?1.1:0.8), ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime+0.09);
    src.connect(bp); bp.connect(g); g.connect(this.master);
    src.start(); src.stop(ctx.currentTime+0.1);
  }
  playCollect(){
    if(!this.ctx) return;
    const ctx=this.ctx;
    const t0 = ctx.currentTime;
    [880, 1320].forEach((freq,i)=>{
      const osc = ctx.createOscillator();
      osc.type='sine';
      osc.frequency.setValueAtTime(freq, t0+i*0.05);
      osc.frequency.exponentialRampToValueAtTime(freq*1.6, t0+i*0.05+0.15);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0+i*0.05);
      g.gain.exponentialRampToValueAtTime(0.25, t0+i*0.05+0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0+i*0.05+0.3);
      osc.connect(g); g.connect(this.master);
      osc.start(t0+i*0.05); osc.stop(t0+i*0.05+0.32);
    });
  }
  playDamage(){
    if(!this.ctx) return;
    const ctx=this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.25);
    const lp = ctx.createBiquadFilter();
    lp.type='lowpass'; lp.frequency.setValueAtTime(800, ctx.currentTime);
    lp.frequency.exponentialRampToValueAtTime(80, ctx.currentTime+0.25);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime+0.3);
    src.connect(lp); lp.connect(g); g.connect(this.master);
    src.start(); src.stop(ctx.currentTime+0.3);
  }
  playDoor(){
    if(!this.ctx) return;
    const ctx=this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer(1.1);
    const lp = ctx.createBiquadFilter();
    lp.type='lowpass'; lp.frequency.setValueAtTime(220, ctx.currentTime);
    lp.frequency.linearRampToValueAtTime(600, ctx.currentTime+1.0);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.35, ctx.currentTime+0.2);
    g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime+1.1);
    src.connect(lp); lp.connect(g); g.connect(this.master);
    src.start(); src.stop(ctx.currentTime+1.15);
  }
  playSwitch(){
    if(!this.ctx) return;
    const ctx=this.ctx;
    const osc = ctx.createOscillator();
    osc.type='square'; osc.frequency.setValueAtTime(220, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(110, ctx.currentTime+0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.15, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime+0.15);
    osc.connect(g); g.connect(this.master);
    osc.start(); osc.stop(ctx.currentTime+0.16);
  }
  playRockFall(){
    if(!this.ctx) return;
    const ctx=this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.4);
    const lp = ctx.createBiquadFilter();
    lp.type='lowpass'; lp.frequency.value = 400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.4, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime+0.4);
    src.connect(lp); lp.connect(g); g.connect(this.master);
    src.start(); src.stop(ctx.currentTime+0.4);
  }
  startAmbient(){
    if(!this.ctx || this.ambientSrc) return;
    const ctx=this.ctx;
    const buf = this._noiseBuffer(4);
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type='lowpass'; lp.frequency.value = 220;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    src.connect(lp); lp.connect(g); g.connect(this.master);
    src.start();
    this.ambientSrc = src;
  }
}
const Audio_ = new AudioManager();

/* ============================== UI MANAGER ============================== */
const UI = {
  el(id){ return document.getElementById(id); },
  showScreen(id){
    document.querySelectorAll('.screen').forEach(s=>s.classList.add('hidden'));
    if(id) this.el(id).classList.remove('hidden');
  },
  toast(msg){
    const c = this.el('toast-container');
    const t = document.createElement('div');
    t.className='toast'; t.textContent = msg;
    c.appendChild(t);
    setTimeout(()=>{ if(t.parentNode) t.parentNode.removeChild(t); }, 3100);
  },
  setHealth(pct){ this.el('health-fill').style.width = Math.max(0,Math.min(100,pct))+'%'; },
  setStamina(pct){ this.el('stamina-fill').style.width = Math.max(0,Math.min(100,pct))+'%'; },
  setPrompt(text){
    const p = this.el('interact-prompt');
    if(text){ p.textContent = text; p.classList.remove('hidden'); }
    else p.classList.add('hidden');
  },
  flashDamage(){
    const v = this.el('damage-vignette');
    v.classList.add('hit');
    setTimeout(()=>v.classList.remove('hit'), 220);
  },
  updateInventory(inv){
    const bar = this.el('inventory-bar');
    bar.innerHTML='';
    const icons = { bronze:'🗝', silver:'🗝', golden:'🗝', heart:'☀' };
    inv.keys.forEach(k=>{
      const d = document.createElement('div');
      d.className='inv-item'; d.title=k+' key';
      d.innerHTML = `<span>${icons[k]||'🗝'}</span>`;
      bar.appendChild(d);
    });
    if(inv.heartOfSun){
      const d = document.createElement('div');
      d.className='inv-item'; d.title='Heart of the Sun';
      d.innerHTML = `<span>☀</span>`;
      bar.appendChild(d);
    }
    Object.keys(inv.relics||{}).forEach(()=>{
      const d = document.createElement('div');
      d.className='inv-item'; d.innerHTML=`<span>🏺</span>`;
      bar.appendChild(d);
    });
    this.el('gold-counter').textContent = '💰 '+inv.gold;
    this.el('gem-counter').textContent = '💎 '+inv.gems;
    this.el('key-counter').textContent = '🗝 '+inv.keys.length;
  },
  renderQuests(quests, activeIndex){
    const list = this.el('quest-list');
    list.innerHTML='';
    quests.forEach((q,i)=>{
      const li = document.createElement('li');
      li.textContent = (q.done?'✔ ':'• ') + q.text;
      if(q.done) li.classList.add('done');
      else if(i===activeIndex) li.classList.add('active');
      list.appendChild(li);
    });
  },
  showCollapseTimer(show){ this.el('collapse-timer').classList.toggle('hidden', !show); },
  setCollapseTime(sec){
    const m = Math.floor(Math.max(0,sec)/60), s = Math.floor(Math.max(0,sec)%60);
    this.el('collapse-time').textContent = String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
  }
};

/* ============================== THREE.JS CORE ============================== */
let renderer, scene, camera, clock;
let dustParticles;
const collidables = []; // {box:THREE.Box3, mesh}
const interactables = []; // meshes with userData.interactable
const pressurePlates = [];
const spikeTraps = [];
const movingPlatforms = [];
const torches = [];
const fallingRocks = [];
const collectibles = [];
const doors = []; // locked doors
const secretPanels = [];
const checkpointZones = [];
let escapeZone = null;
let heartPedestal = null;
let statueGroup = [];

function createNoiseTexture(size, colorA, colorB){
  const c = document.createElement('canvas'); c.width=size; c.height=size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = colorA; ctx.fillRect(0,0,size,size);
  const imgData = ctx.getImageData(0,0,size,size);
  for(let i=0;i<imgData.data.length;i+=4){
    if(Math.random()<0.5){
      const shade = Math.random()*0.5;
      imgData.data[i] = imgData.data[i]* (1-shade);
      imgData.data[i+1] = imgData.data[i+1]*(1-shade);
      imgData.data[i+2] = imgData.data[i+2]*(1-shade);
    }
  }
  ctx.putImageData(imgData,0,0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createDustTexture(){
  const size=64;
  const c = document.createElement('canvas'); c.width=size; c.height=size;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);
  grad.addColorStop(0,'rgba(255,235,190,0.9)');
  grad.addColorStop(1,'rgba(255,235,190,0)');
  ctx.fillStyle = grad; ctx.fillRect(0,0,size,size);
  return new THREE.CanvasTexture(c);
}

/* ============================== WORLD BUILD HELPERS ============================== */
const floorTex = null;
function addBox(x,y,z,w,h,d,color,opts){
  opts = opts||{};
  const geo = new THREE.BoxGeometry(w,h,d);
  const mat = new THREE.MeshStandardMaterial({ color: color, roughness: opts.roughness!==undefined?opts.roughness:0.85, metalness: opts.metalness||0.05, map: opts.map||null });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x,y,z);
  mesh.castShadow = !!opts.castShadow;
  mesh.receiveShadow = opts.receiveShadow!==false;
  scene.add(mesh);
  if(opts.collide!==false){
    const box = new THREE.Box3().setFromObject(mesh);
    collidables.push({box:box, mesh:mesh});
  }
  return mesh;
}

function addFloor(cx,cz,w,d,color,opts){
  return addBox(cx,-0.25,cz,w,0.5,d,color, Object.assign({collide:true, receiveShadow:true},opts||{}));
}
function addCeiling(cx,cz,w,d,y,color){
  return addBox(cx,y+0.25,cz,w,0.5,d,color,{collide:false, receiveShadow:true});
}
function wallSeg(cx,cy,cz,w,h,d,color,opts){
  return addBox(cx,cy,cz,w,h,d,color, Object.assign({castShadow:true},opts||{}));
}

function addTorch(x,y,z){
  const pole = addBox(x,y,z,0.15,1.0,0.15,0x2a1a0c,{collide:false});
  const light = new THREE.PointLight(0xff8a3c, 1.6, 9, 2);
  light.position.set(x,y+0.6,z);
  scene.add(light);
  const flameGeo = new THREE.ConeGeometry(0.12,0.3,8);
  const flameMat = new THREE.MeshBasicMaterial({color:0xffb84d});
  const flame = new THREE.Mesh(flameGeo, flameMat);
  flame.position.set(x,y+0.75,z);
  scene.add(flame);
  torches.push({light:light, flame:flame, baseIntensity:1.6, phase:Math.random()*10});
}

function addTreeDecor(x,z){
  const trunk = addBox(x,1.5,z,0.5,3,0.5,0x3d2b16,{collide:true});
  const leaves = new THREE.Mesh(new THREE.ConeGeometry(1.8,3.2,8), new THREE.MeshStandardMaterial({color:0x1e5c2a, roughness:0.9}));
  leaves.position.set(x,3.6+1.2,z);
  leaves.castShadow=true;
  scene.add(leaves);
}

function addStatue(x,z,targetRotY){
  const base = new THREE.Group();
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.6,0.7,0.5,8), new THREE.MeshStandardMaterial({color:0x50493c}));
  pedestal.position.y = 0.25;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.35,0.45,1.6,8), new THREE.MeshStandardMaterial({color:0x8a7a5c}));
  body.position.y = 1.3;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.35,0.6,4), new THREE.MeshStandardMaterial({color:0x8a7a5c}));
  head.position.y = 2.25;
  const marker = new THREE.Mesh(new THREE.BoxGeometry(0.1,0.1,0.4), new THREE.MeshStandardMaterial({color:0xf0c766, emissive:0x553311}));
  marker.position.set(0,1.6,0.4);
  base.add(pedestal, body, head, marker);
  base.position.set(x,0,z);
  base.rotation.y = 0;
  base.castShadow = true;
  base.userData.interactable = true;
  base.userData.prompt = '[E] Rotate Statue';
  base.userData.targetRotY = targetRotY;
  base.userData.currentStep = 0;
  base.userData.onInteract = ()=>{
    base.userData.currentStep = (base.userData.currentStep+1)%4;
    base.rotation.y = base.userData.currentStep * (Math.PI/2);
    Audio_.playSwitch();
    checkStatuePuzzle();
  };
  base.traverse(o=>{ if(o.isMesh) o.userData.parentInteractable = base; });
  scene.add(base);
  interactables.push(base);
  statueGroup.push(base);
  const box = new THREE.Box3().setFromObject(pedestal).expandByVector(new THREE.Vector3(0,0,0));
  return base;
}

function checkStatuePuzzle(){
  if(game.statuesSolved) return;
  const solved = statueGroup.every(s=> s.userData.currentStep === s.userData.targetRotY );
  if(solved){
    game.statuesSolved = true;
    UI.toast('The statues align... a passage opens!');
    openSecretPanel('secretA');
    game.updateQuestByTag('statues');
  }
}

function addSwitch(x,y,z, onActivate, prompt){
  const grp = new THREE.Group();
  const mount = new THREE.Mesh(new THREE.BoxGeometry(0.3,0.5,0.15), new THREE.MeshStandardMaterial({color:0x3a2a16}));
  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.08,0.4,0.08), new THREE.MeshStandardMaterial({color:0xc9a45c, metalness:0.6, roughness:0.3}));
  lever.position.set(0,0.2,0.15);
  lever.rotation.x = -0.5;
  grp.add(mount, lever);
  grp.position.set(x,y,z);
  grp.userData.interactable = true;
  grp.userData.prompt = prompt || '[E] Pull Lever';
  grp.userData.activated = false;
  grp.userData.onInteract = ()=>{
    if(grp.userData.activated) return;
    grp.userData.activated = true;
    lever.rotation.x = 0.5;
    Audio_.playSwitch();
    onActivate();
  };
  grp.traverse(o=>{ if(o.isMesh) o.userData.parentInteractable = grp; });
  scene.add(grp);
  interactables.push(grp);
  return grp;
}

function addPressurePlate(x,z,w,d,onTrigger, repeatable){
  const plate = new THREE.Mesh(new THREE.BoxGeometry(w,0.08,d), new THREE.MeshStandardMaterial({color:0x6a5a3a, roughness:0.7}));
  plate.position.set(x,0.02,z);
  plate.receiveShadow = true;
  scene.add(plate);
  pressurePlates.push({mesh:plate, x:x, z:z, w:w, d:d, triggered:false, repeatable:!!repeatable, onTrigger:onTrigger, cooldown:0});
}

function addLockedDoor(x,y,z,w,h,d, keyId, onUnlock){
  const mat = new THREE.MeshStandardMaterial({color:0x5a4020, roughness:0.6, metalness:0.2});
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat);
  mesh.position.set(x,y,z);
  mesh.castShadow = true; mesh.receiveShadow = true;
  scene.add(mesh);
  const box = new THREE.Box3().setFromObject(mesh);
  const entry = {box:box, mesh:mesh};
  collidables.push(entry);
  mesh.userData.interactable = true;
  mesh.userData.prompt = `[E] Locked — Requires ${keyId} key`;
  mesh.userData.locked = true;
  mesh.userData.onInteract = ()=>{
    if(!mesh.userData.locked) return;
    if(game.inventory.keys.includes(keyId)){
      mesh.userData.locked = false;
      Audio_.playDoor();
      UI.toast('Door unlocked!');
      const idx = collidables.indexOf(entry);
      if(idx>=0) collidables.splice(idx,1);
      const startY = mesh.position.y;
      const targetY = startY - h - 0.5;
      const dur = 1000; const t0 = performance.now();
      function anim(){
        const t = Math.min(1, (performance.now()-t0)/dur);
        mesh.position.y = startY + (targetY-startY)*t;
        if(t<1) requestAnimationFrame(anim); else scene.remove(mesh);
      }
      anim();
      const iidx = interactables.indexOf(mesh);
      if(iidx>=0) interactables.splice(iidx,1);
      if(onUnlock) onUnlock();
    } else {
      UI.toast(`You need the ${keyId} key.`);
      Audio_.playDamage();
    }
  };
  scene.add(mesh);
  interactables.push(mesh);
  doors.push(mesh);
  return mesh;
}

function openSecretPanel(id){
  const panel = secretPanels.find(p=>p.id===id);
  if(!panel || panel.opened) return;
  panel.opened = true;
  Audio_.playDoor();
  const idx = collidables.indexOf(panel.entry);
  if(idx>=0) collidables.splice(idx,1);
  const startY = panel.mesh.position.y;
  const targetY = startY - panel.h - 0.5;
  const t0 = performance.now(); const dur=1200;
  function anim(){
    const t = Math.min(1,(performance.now()-t0)/dur);
    panel.mesh.position.y = startY + (targetY-startY)*t;
    if(t<1) requestAnimationFrame(anim);
  }
  anim();
}

function addSecretPanel(id,x,y,z,w,h,d,color){
  const mesh = addBox(x,y,z,w,h,d,color||0x4a3a24,{collide:true, castShadow:true});
  const box = new THREE.Box3().setFromObject(mesh);
  const entry = collidables.find(c=>c.mesh===mesh);
  secretPanels.push({id:id, mesh:mesh, entry:entry, opened:false, h:h});
}

function addSpikeTrap(x,z){
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.4,0.1,1.4), new THREE.MeshStandardMaterial({color:0x3a3a3a}));
  base.position.set(x,0.05,z);
  scene.add(base);
  const spikeGroup = new THREE.Group();
  for(let i=-1;i<=1;i++){
    for(let j=-1;j<=1;j++){
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.12,0.6,6), new THREE.MeshStandardMaterial({color:0x9a9a9a, metalness:0.6, roughness:0.3}));
      spike.position.set(i*0.4, -0.3, j*0.4);
      spikeGroup.add(spike);
    }
  }
  spikeGroup.position.set(x,-0.5,z);
  scene.add(spikeGroup);
  spikeTraps.push({group:spikeGroup, x:x, z:z, phase:Math.random()*Math.PI*2, damaged:false});
}

function addMovingPlatform(x,y,z,w,d,axis,range,speed){
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,0.4,d), new THREE.MeshStandardMaterial({color:0x6a5a3a, roughness:0.6}));
  mesh.position.set(x,y,z);
  mesh.castShadow=true; mesh.receiveShadow=true;
  scene.add(mesh);
  const plat = {mesh:mesh, base:{x:x,y:y,z:z}, axis:axis, range:range, speed:speed, w:w, d:d, lastPos:new THREE.Vector3(x,y,z)};
  movingPlatforms.push(plat);
  return plat;
}

function addFallingRockSpawner(x,y,z){
  return {x:x, y:y, z:z};
}

function spawnFallingRock(x,y,z){
  const geo = new THREE.DodecahedronGeometry(0.5+Math.random()*0.3, 0);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color:0x555045, roughness:0.9}));
  mesh.position.set(x,y,z);
  mesh.castShadow = true;
  scene.add(mesh);
  fallingRocks.push({mesh:mesh, vy:0, landed:false, hitPlayer:false, groundY:0});
}

function addTreasure(type,x,y,z,value,id){
  let mesh;
  const colorMap = { coin:0xffd23c, emerald:0x2ecc71, ruby:0xe74c3c, diamond:0x8fdcff, artifact:0xb08d57, statueGold:0xf0c766, relic:0x9b59b6, heart:0xff5a2c };
  if(type==='coin'){
    mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.25,0.25,0.06,16), new THREE.MeshStandardMaterial({color:colorMap.coin, metalness:0.8, roughness:0.25, emissive:0x332200, emissiveIntensity:0.2}));
    mesh.rotation.x = Math.PI/2;
  } else if(type==='emerald'||type==='ruby'||type==='diamond'){
    mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.28,0), new THREE.MeshStandardMaterial({color:colorMap[type], metalness:0.3, roughness:0.1, emissive:colorMap[type], emissiveIntensity:0.25}));
  } else if(type==='artifact'){
    mesh = new THREE.Mesh(new THREE.TorusKnotGeometry(0.25,0.08,64,8), new THREE.MeshStandardMaterial({color:colorMap.artifact, metalness:0.6, roughness:0.3}));
  } else if(type==='statueGold'){
    mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.15,0.25,0.7,8), new THREE.MeshStandardMaterial({color:colorMap.statueGold, metalness:0.9, roughness:0.2}));
  } else if(type==='relic'){
    mesh = new THREE.Mesh(new THREE.SphereGeometry(0.28,12,12), new THREE.MeshStandardMaterial({color:colorMap.relic, metalness:0.4, roughness:0.3, emissive:0x2a0a3a, emissiveIntensity:0.3}));
  } else if(type==='heart'){
    mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4,0), new THREE.MeshStandardMaterial({color:colorMap.heart, emissive:0xff5a2c, emissiveIntensity:0.9, metalness:0.3, roughness:0.2}));
  } else if(type==='key'){
    mesh = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15,0.04,8,16), new THREE.MeshStandardMaterial({color: value==='bronze'?0xb06a2a: value==='silver'?0xc9c9d0:0xf0c766, metalness:0.8, roughness:0.2}));
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.06,0.4,0.06), ring.material);
    shaft.position.y=-0.25;
    mesh.add(ring, shaft);
  }
  mesh.position.set(x,y,z);
  mesh.userData.baseY = y;
  mesh.userData.phase = Math.random()*Math.PI*2;
  mesh.userData.treasureType = type;
  mesh.userData.treasureValue = value;
  mesh.userData.treasureId = id;
  mesh.userData.collected = false;
  scene.add(mesh);
  collectibles.push(mesh);
  return mesh;
}

function addChest(x,z,keyReward,goldReward){
  const grp = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.1,0.6,0.7), new THREE.MeshStandardMaterial({color:0x4a3018, roughness:0.7}));
  base.position.y=0.3;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.1,0.35,0.7), new THREE.MeshStandardMaterial({color:0x5a3a1c, roughness:0.7}));
  lid.position.set(0,0.75,-0.3);
  lid.geometry.translate(0,0,0.35);
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.15,0.08,0.75), new THREE.MeshStandardMaterial({color:0xd4af37, metalness:0.8, roughness:0.3}));
  band.position.y=0.3;
  grp.add(base, lid, band);
  grp.position.set(x,0,z);
  grp.castShadow = true;
  grp.userData.interactable = true;
  grp.userData.prompt = '[E] Open Chest';
  grp.userData.opened = false;
  grp.userData.onInteract = ()=>{
    if(grp.userData.opened) return;
    grp.userData.opened = true;
    lid.rotation.x = -1.7;
    Audio_.playDoor();
    game.addGold(goldReward);
    if(keyReward) game.addKey(keyReward);
    UI.toast('You found treasure' + (keyReward? ' and the '+keyReward+' key!':'!'));
    game.updateQuestByTag('chest');
    grp.userData.prompt=null;
  };
  grp.traverse(o=>{ if(o.isMesh) o.userData.parentInteractable = grp; });
  scene.add(grp);
  interactables.push(grp);
  return grp;
}

function addCheckpoint(id,x,y,z,radius){
  checkpointZones.push({id:id, x:x, y:y, z:z, r:radius||2.2, used:false});
}

/* ============================== WORLD BUILD ============================== */
function buildWorld(){
  // ---------- Jungle Entrance ----------
  addFloor(0,15,26,26,0x2d4a24);
  wallSeg(-9,3,3,18,6,0.6,0x38301f);
  wallSeg(9,3,3,18,6,0.6,0x38301f);
  wallSeg(-13,3,15,0.6,6,26,0x38301f);
  wallSeg(13,3,15,0.6,6,26,0x38301f);
  for(let i=0;i<10;i++){
    const ang = Math.random()*Math.PI*2;
    const rad = 6+Math.random()*9;
    let tx = Math.cos(ang)*rad, tz = 15+Math.sin(ang)*rad;
    if(Math.abs(tx)<3.5 && tz<6) continue;
    addTreeDecor(tx, tz);
  }
  addTorch(-11.5,2,6); addTorch(11.5,2,6);
  addCheckpoint('start',0,1.7,20,3);
  escapeZone = {x:0, y:1.7, z:23, r:3.5};

  // ---------- Corridor to Main Hall ----------
  addFloor(0,-9,6,26,0x453521);
  wallSeg(-3,3,-9,0.6,6,26,0x38301f);
  wallSeg(3,3,-9,0.6,6,26,0x38301f);
  addCeiling(0,-9,6,26,6,0x2a2015);
  addTorch(-2.7,2,-3); addTorch(2.7,2,-13);
  addTreasure('coin',1,0.6,-6,10,'c1');
  addTreasure('coin',-1,0.6,-16,10,'c2');

  // ---------- Main Hall ----------
  addFloor(0,-40,30,30,0x4a3d28);
  addCeiling(0,-40,30,30,9,0x241c10);
  wallSeg(-9,4.5,-25,12,9,0.6,0x3a2f1e);
  wallSeg(9,4.5,-25,12,9,0.6,0x3a2f1e);
  wallSeg(-9,4.5,-55,12,9,0.6,0x3a2f1e);
  // north wall gap at -3..3 filled by secret panel
  addSecretPanel('secretA', 0, 4.5, -55, 6, 9, 0.6, 0x3a2f1e);
  wallSeg(-15,4.5,-33,0.6,9,16,0x3a2f1e); // west wall (with gap for locked door handled separately, split segments)
  wallSeg(-15,4.5,-47,0.6,9,10,0x3a2f1e);
  wallSeg(15,4.5,-33,0.6,9,10,0x3a2f1e); // east wall segments, gap -43..-37 to library
  wallSeg(15,4.5,-47,0.6,9,10,0x3a2f1e);
  addTorch(-8.5,2.2,-27); addTorch(8.5,2.2,-27);
  addTorch(-8.5,2.2,-53); addTorch(8.5,2.2,-53);
  addTorch(-14.5,2.2,-40); addTorch(14.5,2.2,-40);

  addStatue(-6,-35, 1);
  addStatue(6,-35, 3);
  addStatue(-6,-45, 2);
  addStatue(6,-45, 0);

  const pedestalCenter = new THREE.Mesh(new THREE.CylinderGeometry(1.2,1.4,1,8), new THREE.MeshStandardMaterial({color:0x5a4a34}));
  pedestalCenter.position.set(0,0.5,-40);
  pedestalCenter.receiveShadow = true; pedestalCenter.castShadow = true;
  scene.add(pedestalCenter);

  addLockedDoor(-15,4.5,-40,0.6,9,10,'bronze', ()=>{ game.updateQuestByTag('west-door'); });
  addTreasure('coin',3,0.6,-30,10,'c3');
  addTreasure('coin',-3,0.6,-50,10,'c4');
  addPressurePlate(0,-38,3,3, ()=>{
    spawnFallingRock(2,8.5,-42);
    spawnFallingRock(-2,8.5,-36);
    UI.toast('The ground trembles...');
  }, true);

  // ---------- Secret Room A (behind statue puzzle) ----------
  addFloor(0,-62,10,10,0x3a2c1c);
  addCeiling(0,-62,10,10,5,0x1e1610);
  wallSeg(-5,2.5,-62,0.6,5,10,0x2e2415);
  wallSeg(5,2.5,-62,0.6,5,10,0x2e2415);
  wallSeg(0,2.5,-67,10,5,0.6,0x2e2415);
  addTorch(-4.5,1.8,-64); addTorch(4.5,1.8,-64);
  addTreasure('relic',0,1.0,-65,0,'relicA');
  addTreasure('key',-2.5,0.8,-59,'bronze','keyBronze');

  // ---------- Treasure Chamber 1 (west, requires bronze key) ----------
  addFloor(-24,-40,14,14,0x453522);
  addCeiling(-24,-40,14,14,6,0x241c10);
  wallSeg(-31,3,-40,0.6,6,14,0x3a2f1e);
  wallSeg(-24,3,-33,14,6,0.6,0x3a2f1e);
  wallSeg(-24,3,-47,14,6,0.6,0x3a2f1e);
  addTorch(-30,2.2,-36); addTorch(-30,2.2,-44);
  addTreasure('coin',-20,0.6,-36,10,'c5');
  addTreasure('coin',-20,0.6,-44,10,'c6');
  addTreasure('coin',-27,0.6,-40,10,'c7');
  addTreasure('emerald',-22,0.8,-40,0,'emerald1');
  addTreasure('emerald',-26,0.8,-36,0,'emerald2');

  // ---------- Library (east of Main Hall) ----------
  addFloor(25,-40,16,16,0x40331f);
  addCeiling(25,-40,16,16,7,0x201810);
  wallSeg(33,3.5,-40,0.6,7,16,0x33291a);
  wallSeg(25,3.5,-33,16,7,0.6,0x33291a); // has gap for secretB door - handled via lockedDoor segment override below
  wallSeg(19,3.5,-47,0.6,7,10,0x33291a); wallSeg(31,3.5,-47,0.6,7,10,0x33291a); // south wall segments w/ gap for cave passage panel
  addTorch(32.5,2.5,-36); addTorch(32.5,2.5,-44);
  addTorch(19,2.5,-36); addTorch(19,2.5,-44);

  for(let i=0;i<4;i++){
    addBox(29-i*3, 1.5, -46.5, 0.4, 3, 1.4, 0x3a2c1a, {collide:true});
  }
  addTreasure('ruby',25,0.8,-40,0,'ruby1');
  addTreasure('statueGold',30,0.5,-38,0,'gstatue1');

  addSecretPanel('secretCave', 25, 3.5, -47, 6, 7, 0.6, 0x33291a);
  addSwitch(32.6,1.4,-40, ()=>{
    openSecretPanel('secretCave');
    UI.toast('You hear stone grinding beneath the library...');
    game.updateQuestByTag('library-switch');
  }, '[E] Pull Hidden Lever');

  addLockedDoor(25,3.5,-33,6,7,0.6,'silver', ()=>{ game.updateQuestByTag('secretB'); });

  // ---------- Secret Room B ----------
  addFloor(25,-27,8,8,0x362a1a);
  addCeiling(25,-27,8,8,5,0x1c1610);
  wallSeg(21,2.5,-27,0.6,5,8,0x2e2415);
  wallSeg(29,2.5,-27,0.6,5,8,0x2e2415);
  wallSeg(25,2.5,-23,8,5,0.6,0x2e2415);
  addTorch(21.5,1.8,-25); addTorch(28.5,1.8,-25);
  addTreasure('relic',25,1.0,-25,0,'relicB');
  addTreasure('statueGold',23,0.5,-29,0,'gstatue2');

  // ---------- Underground Caves ----------
  addFloor(25,-65,20,20,0x2a241e);
  addCeiling(25,-65,20,20,6,0x141210);
  wallSeg(15,3,-65,0.6,6,20,0x201c16);
  wallSeg(35,3,-65,0.6,6,20,0x201c16);
  wallSeg(19,3,-55,10,6,0.6,0x201c16); wallSeg(31,3,-55,10,6,0.6,0x201c16);
  wallSeg(19,3,-75,10,6,0.6,0x201c16); wallSeg(31,3,-75,10,6,0.6,0x201c16);
  addTorch(15.5,1.8,-60); addTorch(15.5,1.8,-70); addTorch(34.5,1.8,-65);
  for(let i=0;i<6;i++){
    addBox(17+Math.random()*16, 1+Math.random(), -58+Math.random()*14, 1+Math.random(), 1+Math.random()*1.5, 1+Math.random(), 0x35302a, {collide:true, castShadow:true});
  }
  addSpikeTrap(25,-60);
  addSpikeTrap(29,-68);
  addTreasure('key',18,0.8,-70,'silver','keySilver');
  addTreasure('diamond',31,0.8,-62,0,'diamond1');
  addTreasure('coin',25,0.6,-65,10,'c8');
  addPressurePlate(22,-55,3,3, ()=>{
    spawnFallingRock(22,6.5,-58);
    UI.toast('Rocks tumble from above!');
  }, true);
  addCheckpoint('caves',25,1.7,-65,3);

  // ---------- Bridge Room ----------
  addFloor(25,-80,20,10,0x2a241e); // entry ledge
  addFloor(25,-108,20,10,0x2a241e); // exit ledge
  addCeiling(25,-95,20,40,7,0x141210);
  wallSeg(15,3.5,-95,0.6,7,40,0x201c16);
  wallSeg(35,3.5,-95,0.6,7,40,0x201c16);
  addTorch(15.5,2,-85); addTorch(34.5,2,-85);
  addTorch(15.5,2,-105); addTorch(34.5,2,-105);
  addMovingPlatform(19,0,-95,3.4,3.4,'z',13,0.5);
  addMovingPlatform(25,0,-88,3.4,3.4,'z',13,0.65);
  addMovingPlatform(31,0,-95,3.4,3.4,'z',13,0.55);
  addCheckpoint('bridge',25,1.7,-82,3);

  // ---------- Treasure Chamber 2 ----------
  addFloor(25,-118,18,18,0x40331f);
  addCeiling(25,-118,18,18,7,0x201810);
  wallSeg(16,3.5,-118,0.6,7,18,0x33291a);
  wallSeg(34,3.5,-118,0.6,7,18,0x33291a);
  wallSeg(25,3.5,-113,10,7,0.6,0x33291a); wallSeg(25,3.5,-113,10,7,0.6,0x33291a);
  wallSeg(21,3.5,-127,6,7,0.6,0x33291a); wallSeg(29,3.5,-127,6,7,0.6,0x33291a);
  addTorch(17,2.5,-113); addTorch(33,2.5,-113);
  addTorch(17,2.5,-123); addTorch(33,2.5,-123);
  addChest(25,-120,'golden',40);
  addTreasure('artifact',20,0.8,-115,0,'artifact1');
  addTreasure('diamond',30,0.8,-115,0,'diamond2');
  addTreasure('coin',22,0.6,-124,10,'c9');
  addTreasure('coin',28,0.6,-124,10,'c10');
  addCheckpoint('chamber2',25,1.7,-118,3);

  addLockedDoor(25,3.5,-127,6,7,0.6,'golden', ()=>{ game.updateQuestByTag('golden-door'); });

  // ---------- Final Treasure Room ----------
  addFloor(25,-140,16,16,0x352818);
  addCeiling(25,-140,16,16,8,0x1a130c);
  wallSeg(17,4,-140,0.6,8,16,0x2c2114);
  wallSeg(33,4,-140,0.6,8,16,0x2c2114);
  wallSeg(25,4,-132,16,8,0.6,0x2c2114);
  wallSeg(25,4,-148,16,8,0.6,0x2c2114);
  addTorch(18,2.5,-135); addTorch(32,2.5,-135);
  addTorch(18,2.5,-145); addTorch(32,2.5,-145);
  heartPedestal = addBox(25,0.6,-140,1.4,1.2,1.4,0x5a4a34,{collide:true});
  const heartLight = new THREE.PointLight(0xff5a2c, 2.2, 10, 2);
  heartLight.position.set(25,2.2,-140);
  scene.add(heartLight);
  const heartMesh = addTreasure('heart',25,1.6,-140,0,'heartOfSun');
  heartMesh.userData.isMainArtifact = true;
  addCheckpoint('final',25,1.7,-137,3);

  // ---------- Dust particles ----------
  const dustGeo = new THREE.BufferGeometry();
  const count = 400;
  const positions = new Float32Array(count*3);
  for(let i=0;i<count;i++){
    positions[i*3] = (Math.random()-0.5)*60;
    positions[i*3+1] = Math.random()*8;
    positions[i*3+2] = -Math.random()*150+10;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(positions,3));
  const dustMat = new THREE.PointsMaterial({ size:0.05, map:createDustTexture(), transparent:true, opacity:0.5, depthWrite:false });
  dustParticles = new THREE.Points(dustGeo, dustMat);
  scene.add(dustParticles);
}

/* ============================== PLAYER ============================== */
class Player{
  constructor(){
    this.height = 1.7;
    this.radius = 0.4;
    this.position = new THREE.Vector3(0,this.height,20);
    this.velocity = new THREE.Vector3();
    this.yaw = Math.PI;
    this.pitch = 0;
    this.onGround = true;
    this.canJump = true;
    this.walkSpeed = 5.2;
    this.sprintSpeed = 8.6;
    this.stamina = 100;
    this.health = 100;
    this.footstepTimer = 0;
    this.fallStartY = null;
  }
  reset(pos){
    this.position.copy(pos);
    this.velocity.set(0,0,0);
  }
  getEyePosition(){ return new THREE.Vector3(this.position.x, this.position.y, this.position.z); }
}

/* ============================== MAIN GAME ============================== */
const game = {
  player: null,
  statuesSolved:false,
  inventory: { keys:[], gold:0, gems:0, relics:{}, heartOfSun:false, treasuresCollected:{} },
  quests: [
    {tag:'hall', text:'Reach the Main Hall', done:false},
    {tag:'library-switch', text:'Find a way deeper from the Library', done:false},
    {tag:'bridge', text:'Cross the Bridge Room', done:false},
    {tag:'chest', text:'Find the Golden Key', done:false},
    {tag:'golden-door', text:'Unlock the way to the final chamber', done:false},
    {tag:'artifact', text:'Retrieve the Heart of the Sun', done:false},
    {tag:'escape', text:'Escape the collapsing temple!', done:false}
  ],
  activeQuestIndex:0,
  lastCheckpoint:null,
  collapseActive:false,
  collapseTimeLeft:90,
  collapseRockTimer:0,
  keysDown:{},
  mouseLocked:false,
  moveInputEnabled:true,
  startTime:0,

  init(){
    this.player = new Player();
    this.lastCheckpoint = {id:'start', x:0, y:1.7, z:20};
  },
  addGold(amount){
    this.inventory.gold += amount;
    UI.updateInventory(this.inventory);
  },
  addKey(id){
    if(!this.inventory.keys.includes(id)){
      this.inventory.keys.push(id);
      UI.updateInventory(this.inventory);
    }
  },
  addGem(){
    this.inventory.gems += 1;
    UI.updateInventory(this.inventory);
  },
  updateQuestByTag(tag){
    const map = {
      'statues':null, 'west-door':null, 'chest':'chest', 'secretB':null,
      'library-switch':'library-switch', 'golden-door':'golden-door'
    };
    const qtag = map[tag]!==undefined? map[tag] : tag;
    if(!qtag) return;
    const q = this.quests.find(q=>q.tag===qtag);
    if(q && !q.done){
      q.done = true;
      this.advanceQuest();
    }
  },
  advanceQuest(){
    const idx = this.quests.findIndex(q=>!q.done);
    this.activeQuestIndex = idx<0? this.quests.length-1 : idx;
    UI.renderQuests(this.quests, this.activeQuestIndex);
  },
  completeQuest(tag){
    const q = this.quests.find(q=>q.tag===tag);
    if(q && !q.done){ q.done=true; this.advanceQuest(); }
  },
  takeDamage(amount){
    if(gameState!==STATE.PLAYING) return;
    this.player.health = Math.max(0, this.player.health - amount);
    UI.setHealth(this.player.health);
    UI.flashDamage();
    Audio_.playDamage();
    if(this.player.health<=0){
      triggerGameOver('The temple claims another soul...');
    }
  },
  reachCheckpoint(cp){
    this.lastCheckpoint = {id:cp.id, x:cp.x, y:cp.y, z:cp.z};
    this.autoSave();
  },
  respawnAtCheckpoint(){
    const cp = this.lastCheckpoint;
    this.player.reset(new THREE.Vector3(cp.x, cp.y, cp.z));
    this.player.health = Math.max(50, this.player.health);
    UI.setHealth(this.player.health);
  },
  autoSave(){
    SaveManager.save({
      checkpoint:this.lastCheckpoint,
      health:this.player.health,
      inventory:this.inventory,
      quests:this.quests.map(q=>({tag:q.tag,done:q.done})),
      statuesSolved:this.statuesSolved,
      settings:SETTINGS
    });
  },
  loadSave(){
    const data = SaveManager.load();
    if(!data) return false;
    this.lastCheckpoint = data.checkpoint || this.lastCheckpoint;
    this.player.reset(new THREE.Vector3(this.lastCheckpoint.x, this.lastCheckpoint.y, this.lastCheckpoint.z));
    this.player.health = data.health!==undefined? data.health:100;
    this.inventory = data.inventory || this.inventory;
    this.statuesSolved = !!data.statuesSolved;
    if(data.quests){
      data.quests.forEach(sq=>{
        const q = this.quests.find(q=>q.tag===sq.tag);
        if(q) q.done = sq.done;
      });
    }
    if(data.settings){ Object.assign(SETTINGS, data.settings); }
    this.advanceQuest();
    UI.setHealth(this.player.health);
    UI.updateInventory(this.inventory);
    return true;
  },
  startCollapse(){
    if(this.collapseActive) return;
    this.collapseActive = true;
    this.collapseTimeLeft = 90;
    UI.showCollapseTimer(true);
    UI.toast('THE TEMPLE IS COLLAPSING! ESCAPE NOW!');
    this.completeQuest('artifact');
  }
};

/* ============================== CONTROLS / INPUT ============================== */
const input = { forward:false, back:false, left:false, right:false, jump:false, sprint:false };

function bindInput(){
  window.addEventListener('keydown', (e)=>{
    if(gameState===STATE.PLAYING){
      switch(e.code){
        case 'KeyW': input.forward=true; break;
        case 'KeyS': input.back=true; break;
        case 'KeyA': input.left=true; break;
        case 'KeyD': input.right=true; break;
        case 'Space': input.jump=true; e.preventDefault(); break;
        case 'ShiftLeft': case 'ShiftRight': input.sprint=true; break;
        case 'KeyE': tryInteract(); break;
        case 'Escape': pauseGame(); break;
      }
    } else if(gameState===STATE.PAUSED){
      if(e.code==='Escape') resumeGame();
    }
  });
  window.addEventListener('keyup', (e)=>{
    switch(e.code){
      case 'KeyW': input.forward=false; break;
      case 'KeyS': input.back=false; break;
      case 'KeyA': input.left=false; break;
      case 'KeyD': input.right=false; break;
      case 'Space': input.jump=false; break;
      case 'ShiftLeft': case 'ShiftRight': input.sprint=false; break;
    }
  });

  document.addEventListener('mousemove', (e)=>{
    if(!game.mouseLocked || gameState!==STATE.PLAYING) return;
    const sens = SETTINGS.sensitivity * 0.001;
    game.player.yaw -= e.movementX * sens;
    let dy = e.movementY * sens * (SETTINGS.invertY? -1:1);
    game.player.pitch -= dy;
    game.player.pitch = Math.max(-Math.PI/2+0.05, Math.min(Math.PI/2-0.05, game.player.pitch));
  });

  const canvas = document.getElementById('game-canvas');
  canvas.addEventListener('click', ()=>{
    if(gameState===STATE.PLAYING && !game.mouseLocked){
      canvas.requestPointerLock();
    }
  });
  document.addEventListener('pointerlockchange', ()=>{
    game.mouseLocked = document.pointerLockElement===canvas;
    if(!game.mouseLocked && gameState===STATE.PLAYING){
      pauseGame();
    }
  });
}

let currentInteractTarget = null;
function tryInteract(){
  if(currentInteractTarget && currentInteractTarget.userData.onInteract){
    currentInteractTarget.userData.onInteract();
  }
}

/* ============================== COLLISION ============================== */
function resolveCollisionAxis(pos, axis, delta, radius, height){
  const testPos = pos.clone();
  testPos[axis] += delta;
  const min = new THREE.Vector3(testPos.x-radius, testPos.y-height, testPos.z-radius);
  const max = new THREE.Vector3(testPos.x+radius, testPos.y+0.2, testPos.z+radius);
  for(let i=0;i<collidables.length;i++){
    const b = collidables[i].box;
    if(min.x<b.max.x && max.x>b.min.x && min.y<b.max.y && max.y>b.min.y && min.z<b.max.z && max.z>b.min.z){
      return 0;
    }
  }
  return delta;
}

function checkGrounded(pos, height){
  const min = new THREE.Vector3(pos.x-0.35, pos.y-height-0.15, pos.z-0.35);
  const max = new THREE.Vector3(pos.x+0.35, pos.y-height+0.05, pos.z+0.35);
  for(let i=0;i<collidables.length;i++){
    const b = collidables[i].box;
    if(min.x<b.max.x && max.x>b.min.x && min.y<b.max.y && max.y>b.min.y && min.z<b.max.z && max.z>b.min.z){
      return b.max.y;
    }
  }
  return null;
}

/* ============================== UPDATE LOOP ============================== */
function updatePlayer(dt){
  const p = game.player;
  const speed = input.sprint && p.stamina>0 ? p.sprintSpeed : p.walkSpeed;
  const sprinting = input.sprint && p.stamina>0 && (input.forward||input.back||input.left||input.right);

  if(sprinting){ p.stamina = Math.max(0, p.stamina-25*dt); }
  else { p.stamina = Math.min(100, p.stamina+15*dt); }
  UI.setStamina(p.stamina);

  const forward = new THREE.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw)).multiplyScalar(-1);
  const right = new THREE.Vector3(Math.sin(p.yaw+Math.PI/2), 0, Math.cos(p.yaw+Math.PI/2)).multiplyScalar(-1);
  let moveX=0, moveZ=0;
  if(input.forward){ moveX+=forward.x; moveZ+=forward.z; }
  if(input.back){ moveX-=forward.x; moveZ-=forward.z; }
  if(input.left){ moveX-=right.x; moveZ-=right.z; }
  if(input.right){ moveX+=right.x; moveZ+=right.z; }
  const len = Math.hypot(moveX,moveZ);
  if(len>0){ moveX/=len; moveZ/=len; }

  const dx = moveX*speed*dt;
  const dz = moveZ*speed*dt;

  const groundY = checkGrounded(p.position, p.height);
  p.onGround = groundY!==null && p.position.y - p.height <= groundY + 0.12;

  if(p.onGround){
    p.velocity.y = 0;
    if(input.jump && p.canJump){
      p.velocity.y = 5.4;
      p.onGround = false;
      p.canJump = false;
    }
  } else {
    p.velocity.y -= 16*dt;
  }
  if(!input.jump) p.canJump = true;

  const dxr = resolveCollisionAxis(p.position, 'x', dx, p.radius, p.height);
  p.position.x += dxr;
  const dzr = resolveCollisionAxis(p.position, 'z', dz, p.radius, p.height);
  p.position.z += dzr;

  p.position.y += p.velocity.y*dt;
  const gY = checkGrounded(p.position, p.height);
  if(gY!==null && p.position.y - p.height < gY){
    if(p.velocity.y < -12){
      // hard fall damage
      game.takeDamage(10);
    }
    p.position.y = gY + p.height;
    p.velocity.y = 0;
  }

  // Moving platform carry
  for(const plat of movingPlatforms){
    const top = plat.mesh.position.y + 0.2;
    const halfW = plat.w/2, halfD = plat.d/2;
    const withinX = Math.abs(p.position.x - plat.mesh.position.x) < halfW;
    const withinZ = Math.abs(p.position.z - plat.mesh.position.z) < halfD;
    const onTop = Math.abs((p.position.y - p.height) - top) < 0.25;
    if(withinX && withinZ && onTop){
      const delta = plat.mesh.position.clone().sub(plat.lastPos);
      p.position.add(delta);
    }
  }

  // fall into void (bridge chasm)
  if(p.position.y < -8){
    game.takeDamage(25);
    game.respawnAtCheckpoint();
  }

  // footsteps
  if((Math.abs(dx)>0.001||Math.abs(dz)>0.001) && p.onGround){
    p.footstepTimer -= dt;
    if(p.footstepTimer<=0){
      Audio_.playFootstep(sprinting);
      p.footstepTimer = sprinting? 0.28:0.42;
    }
  }

  camera.position.set(p.position.x, p.position.y, p.position.z);
  camera.rotation.order='YXZ';
  camera.rotation.y = p.yaw;
  camera.rotation.x = p.pitch;
}

function updateCollectibles(dt, t){
  for(let i=collectibles.length-1;i>=0;i--){
    const m = collectibles[i];
    if(m.userData.collected) continue;
    m.position.y = m.userData.baseY + Math.sin(t*2+m.userData.phase)*0.12;
    m.rotation.y += dt*1.2;
    const dist = camera.position.distanceTo(m.position);
    if(m.userData.isMainArtifact){
      if(dist<2.2){
        UI.setPrompt('[E] Take the Heart of the Sun');
        if(input._interactPressedThisFrame){
          collectTreasure(m);
          game.startCollapse();
        }
      }
    } else if(dist<1.4){
      collectTreasure(m);
    }
  }
}

function collectTreasure(m){
  if(m.userData.collected) return;
  m.userData.collected = true;
  scene.remove(m);
  const idx = collectibles.indexOf(m); if(idx>=0) collectibles.splice(idx,1);
  const type = m.userData.treasureType;
  Audio_.playCollect();
  if(type==='coin'){ game.addGold(10); UI.toast('+10 Gold'); }
  else if(type==='emerald'||type==='ruby'||type==='diamond'){ game.addGem(); UI.toast('Gem collected!'); }
  else if(type==='key'){ game.addKey(m.userData.treasureValue); UI.toast(m.userData.treasureValue+' key found!'); }
  else if(type==='relic'){ game.inventory.relics[m.userData.treasureId]=true; UI.updateInventory(game.inventory); UI.toast('Mystic Relic acquired!'); }
  else if(type==='artifact'){ game.addGold(0); UI.toast('Ancient Artifact acquired!'); game.inventory.relics['artifact']=true; UI.updateInventory(game.inventory); }
  else if(type==='statueGold'){ game.addGold(25); UI.toast('Golden Statue acquired! +25 Gold'); }
  else if(type==='heart'){
    game.inventory.heartOfSun = true;
    UI.updateInventory(game.inventory);
    UI.toast('You have claimed the HEART OF THE SUN!');
  }
  UI.updateInventory(game.inventory);
}

function updateInteractionRay(){
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera({x:0,y:0}, camera);
  raycaster.far = 3.2;
  const hits = raycaster.intersectObjects(interactables, true);
  let target = null;
  if(hits.length>0){
    let obj = hits[0].object;
    while(obj && !obj.userData.interactable){
      if(obj.userData.parentInteractable){ obj = obj.userData.parentInteractable; break; }
      obj = obj.parent;
    }
    if(obj && obj.userData.interactable) target = obj;
  }
  currentInteractTarget = target;
  if(target && target.userData.prompt){
    UI.setPrompt(target.userData.prompt);
  } else {
    UI.setPrompt(null);
  }
}

function updatePressurePlates(){
  const p = game.player.position;
  for(const plate of pressurePlates){
    if(plate.cooldown>0) plate.cooldown -= 1/60;
    const within = Math.abs(p.x-plate.x)<plate.w/2+0.4 && Math.abs(p.z-plate.z)<plate.d/2+0.4 && p.y-game.player.height < 0.6;
    if(within && plate.cooldown<=0 && (!plate.triggered || plate.repeatable)){
      plate.triggered = true;
      plate.cooldown = 4;
      plate.mesh.position.y = 0.0;
      plate.onTrigger();
      setTimeout(()=>{ plate.mesh.position.y = 0.02; }, 300);
    }
  }
}

function updateSpikeTraps(dt, t){
  for(const s of spikeTraps){
    const cycle = (Math.sin(t*1.4+s.phase)+1)/2;
    s.group.position.y = -0.55 + cycle*0.55;
    const extended = cycle>0.75;
    const dist = Math.hypot(game.player.position.x-s.x, game.player.position.z-s.z);
    if(extended && dist<0.9){
      if(!s.damaged){
        s.damaged = true;
        game.takeDamage(15);
      }
    } else {
      s.damaged = false;
    }
  }
}

function updateFallingRocks(dt){
  for(let i=fallingRocks.length-1;i>=0;i--){
    const r = fallingRocks[i];
    if(r.landed){ continue; }
    r.vy -= 20*dt;
    r.mesh.position.y += r.vy*dt;
    r.mesh.rotation.x += dt*2; r.mesh.rotation.z += dt*1.4;
    const dist = camera.position.distanceTo(r.mesh.position);
    if(!r.hitPlayer && dist<1.1 && r.mesh.position.y < camera.position.y+1 && r.mesh.position.y>camera.position.y-2.2){
      r.hitPlayer = true;
      game.takeDamage(25);
    }
    if(r.mesh.position.y<=0.4){
      r.mesh.position.y = 0.4;
      r.landed = true;
      Audio_.playRockFall();
      setTimeout(()=>{ scene.remove(r.mesh); const idx=fallingRocks.indexOf(r); if(idx>=0) fallingRocks.splice(idx,1); }, 6000);
    }
  }
}

function updateMovingPlatforms(t){
  for(const plat of movingPlatforms){
    plat.lastPos.copy(plat.mesh.position);
    const offset = Math.sin(t*plat.speed)*(plat.range/2);
    if(plat.axis==='x') plat.mesh.position.x = plat.base.x+offset;
    else plat.mesh.position.z = plat.base.z+offset;
  }
}

function updateTorches(t){
  for(const torch of torches){
    const flick = 1 + Math.sin(t*8+torch.phase)*0.15 + Math.sin(t*23+torch.phase)*0.08;
    torch.light.intensity = torch.baseIntensity*flick;
    torch.flame.scale.setScalar(0.9+Math.sin(t*15+torch.phase)*0.15);
  }
}

function updateCheckpoints(){
  const p = game.player.position;
  for(const cp of checkpointZones){
    if(cp.used) continue;
    const dist = Math.hypot(p.x-cp.x, p.z-cp.z);
    if(dist<cp.r){
      cp.used = true;
      game.reachCheckpoint(cp);
      UI.toast('Checkpoint reached');
    }
  }
}

function updateEscape(dt){
  if(!game.collapseActive) return;
  game.collapseTimeLeft -= dt;
  UI.setCollapseTime(game.collapseTimeLeft);
  if(game.collapseTimeLeft<=0){
    triggerGameOver('The temple collapsed before you could escape...');
    return;
  }
  game.collapseRockTimer -= dt;
  if(game.collapseRockTimer<=0){
    game.collapseRockTimer = 3.5+Math.random()*2.5;
    const p = game.player.position;
    const ang = Math.random()*Math.PI*2;
    const rad = 3+Math.random()*4;
    spawnFallingRock(p.x+Math.cos(ang)*rad, 7+Math.random()*2, p.z+Math.sin(ang)*rad);
  }
  // camera shake
  camera.position.x += (Math.random()-0.5)*0.03;
  camera.position.y += (Math.random()-0.5)*0.03;

  const p = game.player.position;
  const dist = Math.hypot(p.x-escapeZone.x, p.z-escapeZone.z);
  if(dist<escapeZone.r){
    triggerVictory();
  }
}

function updateDust(dt){
  if(!dustParticles) return;
  dustParticles.rotation.y += dt*0.01;
  const pos = dustParticles.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
    let y = pos.getY(i) + dt*0.05;
    if(y>8) y=0;
    pos.setY(i,y);
  }
  pos.needsUpdate = true;
}

/* ============================== GAME FLOW ============================== */
function triggerGameOver(msg){
  gameState = STATE.GAMEOVER;
  document.exitPointerLock && document.exitPointerLock();
  document.getElementById('gameover-message').textContent = msg;
  document.getElementById('gameover-title').textContent = game.collapseActive? 'The Temple Fell':'You Perished';
  UI.showScreen('gameover-screen');
}

function triggerVictory(){
  gameState = STATE.VICTORY;
  document.exitPointerLock && document.exitPointerLock();
  const elapsed = Math.floor((performance.now()-game.startTime)/1000);
  const m = Math.floor(elapsed/60), s = elapsed%60;
  const stats = document.getElementById('victory-stats');
  stats.innerHTML = `
    <div>⏱ Time: ${m}m ${s}s</div>
    <div>💰 Gold Collected: ${game.inventory.gold}</div>
    <div>💎 Gems Collected: ${game.inventory.gems}</div>
    <div>🗝 Keys Found: ${game.inventory.keys.length}/3</div>
    <div>🏺 Relics/Artifacts: ${Object.keys(game.inventory.relics).length}</div>
    <div>☀ Heart of the Sun: Secured</div>
  `;
  SaveManager.clear();
  UI.showScreen('victory-screen');
}

function pauseGame(){
  if(gameState!==STATE.PLAYING) return;
  gameState = STATE.PAUSED;
  document.exitPointerLock && document.exitPointerLock();
  UI.showScreen('pause-menu');
}
function resumeGame(){
  if(gameState!==STATE.PAUSED) return;
  gameState = STATE.PLAYING;
  UI.showScreen(null);
  document.getElementById('game-canvas').requestPointerLock();
}

function startNewGame(){
  SaveManager.clear();
  resetWorldRuntimeState();
  game.player.reset(new THREE.Vector3(0,1.7,20));
  game.player.health = 100; game.player.stamina=100;
  game.inventory = { keys:[], gold:0, gems:0, relics:{}, heartOfSun:false, treasuresCollected:{} };
  game.quests.forEach(q=>q.done=false);
  game.activeQuestIndex = 0;
  game.statuesSolved = false;
  game.collapseActive = false;
  game.collapseTimeLeft = 90;
  game.lastCheckpoint = {id:'start', x:0, y:1.7, z:20};
  UI.setHealth(100); UI.setStamina(100);
  UI.updateInventory(game.inventory);
  UI.renderQuests(game.quests, 0);
  UI.showCollapseTimer(false);
  beginPlaying();
}

function continueGame(){
  const ok = game.loadSave();
  resetWorldRuntimeState();
  if(!ok){ startNewGame(); return; }
  beginPlaying();
}

function resetWorldRuntimeState(){
  // Re-lock doors/panels/statues/chests/plates visually is skipped for simplicity;
  // a fresh page reload rebuilds geometry only once (buildWorld runs once at init).
}

function beginPlaying(){
  document.getElementById('game-container').classList.remove('hidden');
  UI.showScreen(null);
  gameState = STATE.PLAYING;
  game.startTime = performance.now();
  Audio_.init();
  Audio_.startAmbient();
  const canvas = document.getElementById('game-canvas');
  canvas.requestPointerLock();
}

/* ============================== INPUT EDGE DETECTION FOR E ============================== */
window.addEventListener('keydown', (e)=>{
  if(e.code==='KeyE') input._interactPressedThisFrame = true;
});

/* ============================== INIT / RENDER LOOP ============================== */
function initThree(){
  const canvas = document.getElementById('game-canvas');
  renderer = new THREE.WebGLRenderer({canvas:canvas, antialias:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d0a06);
  scene.fog = new THREE.FogExp2(0x14100a, 0.028);

  camera = new THREE.PerspectiveCamera(70, window.innerWidth/window.innerHeight, 0.1, 200);
  camera.position.set(0,1.7,20);

  const ambient = new THREE.AmbientLight(0x554530, 0.55);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(0xffe0a8, 1.1);
  sun.position.set(10,25,20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.camera.left=-30; sun.shadow.camera.right=30;
  sun.shadow.camera.top=30; sun.shadow.camera.bottom=-30;
  sun.shadow.camera.far=80;
  scene.add(sun);
  const hemi = new THREE.HemisphereLight(0x8fae5c, 0x1a140c, 0.4);
  scene.add(hemi);

  clock = new THREE.Clock();

  window.addEventListener('resize', ()=>{
    camera.aspect = window.innerWidth/window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

function animate(){
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if(gameState===STATE.PLAYING){
    updatePlayer(dt);
    updateCollectibles(dt,t);
    updateInteractionRay();
    updatePressurePlates();
    updateSpikeTraps(dt,t);
    updateFallingRocks(dt);
    updateMovingPlatforms(t);
    updateTorches(t);
    updateCheckpoints();
    updateEscape(dt);
    updateDust(dt);
    input._interactPressedThisFrame = false;
  }

  renderer.render(scene, camera);
}

/* ============================== MENU WIRING ============================== */
function wireMenus(){
  document.getElementById('btn-new-game').addEventListener('click', startNewGame);
  document.getElementById('btn-continue').addEventListener('click', ()=>{
    if(SaveManager.has()) continueGame();
    else { UI.toast('No saved game found.'); }
  });
  document.getElementById('btn-controls').addEventListener('click', ()=> UI.showScreen('controls-panel'));
  document.getElementById('btn-settings').addEventListener('click', ()=> UI.showScreen('settings-panel'));
  document.querySelectorAll('[data-back]').forEach(btn=>{
    btn.addEventListener('click', ()=> UI.showScreen(btn.getAttribute('data-back')));
  });
  document.getElementById('settings-back-btn').addEventListener('click', ()=>{
    UI.showScreen(gameState===STATE.PAUSED? 'pause-menu':'main-menu');
  });

  document.getElementById('opt-sensitivity').addEventListener('input', (e)=>{ SETTINGS.sensitivity = parseFloat(e.target.value); });
  document.getElementById('opt-volume').addEventListener('input', (e)=>{ Audio_.setVolume(parseFloat(e.target.value)); });
  document.getElementById('opt-invert').addEventListener('change', (e)=>{ SETTINGS.invertY = e.target.checked; });

  document.getElementById('btn-resume').addEventListener('click', resumeGame);
  document.getElementById('btn-pause-settings').addEventListener('click', ()=> UI.showScreen('settings-panel'));
  document.getElementById('btn-save').addEventListener('click', ()=>{ game.autoSave(); UI.toast('Game saved.'); });
  document.getElementById('btn-quit').addEventListener('click', ()=>{
    gameState = STATE.MENU;
    document.getElementById('game-container').classList.add('hidden');
    UI.showScreen('main-menu');
  });

  document.getElementById('btn-respawn').addEventListener('click', ()=>{
    game.respawnAtCheckpoint();
    gameState = STATE.PLAYING;
    UI.showScreen(null);
    document.getElementById('game-canvas').requestPointerLock();
  });
  document.getElementById('btn-gameover-menu').addEventListener('click', ()=>{
    gameState = STATE.MENU;
    document.getElementById('game-container').classList.add('hidden');
    UI.showScreen('main-menu');
  });

  document.getElementById('btn-play-again').addEventListener('click', startNewGame);
  document.getElementById('btn-victory-menu').addEventListener('click', ()=>{
    gameState = STATE.MENU;
    document.getElementById('game-container').classList.add('hidden');
    UI.showScreen('main-menu');
  });
}

/* ============================== BOOTSTRAP ============================== */
function boot(){
  const fill = document.getElementById('loading-bar-fill');
  const text = document.getElementById('loading-text');
  let progress = 0;
  const steps = ['Carving stone corridors...','Placing ancient traps...','Polishing treasures...','Lighting torches...','Summoning fog...','Ready.'];
  const iv = setInterval(()=>{
    progress += 14+Math.random()*10;
    if(progress>=100){
      progress=100;
      clearInterval(iv);
      fill.style.width='100%';
      text.textContent = steps[steps.length-1];
      setTimeout(()=>{
        document.getElementById('loading-screen').classList.add('hidden');
        UI.showScreen('main-menu');
        gameState = STATE.MENU;
      }, 400);
      return;
    }
    fill.style.width = progress+'%';
    text.textContent = steps[Math.min(steps.length-1, Math.floor(progress/100*steps.length))];
  }, 180);

  initThree();
  buildWorld();
  game.init();
  bindInput();
  wireMenus();
  UI.renderQuests(game.quests, 0);
  UI.updateInventory(game.inventory);
  UI.setHealth(100); UI.setStamina(100);
  animate();

  document.getElementById('btn-continue').style.opacity = SaveManager.has()? '1':'0.5';
}

document.addEventListener('DOMContentLoaded', boot);

})();