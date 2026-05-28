import * as THREE from "three";
import * as Tone from "tone";

/* =========================
CONFIG
========================= */

const CONFIG = {
  PLAYER_SPEED: 6,
  SPRINT_SPEED: 10,
  ZOMBIE_SPEED: 1.5,
  WORLD_RADIUS: 90,
  MAX_HEALTH: 100,
};

/* =========================
BASIC
========================= */

const canvas = document.getElementById("scene");

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true
});

renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1f2b);
scene.fog = new THREE.Fog(0x000000, 20, 140);

const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  500
);

const player = new THREE.Group();
player.position.set(0, 1.7, 0);

player.add(camera);
scene.add(player);

/* =========================
LIGHTS
========================= */

const moon = new THREE.DirectionalLight(0x8899ff, 1.5);
moon.position.set(30, 80, 20);
moon.castShadow = true;

scene.add(moon);

scene.add(new THREE.AmbientLight(0x404040, 1));

/* =========================
TEXTURES
========================= */

const loader = new THREE.TextureLoader();

const groundColor = loader.load("assets/textures/ground/ground_color.jpg");
const groundNormal = loader.load("assets/textures/ground/ground_normal.jpg");
const groundAO = loader.load("assets/textures/ground/ground_ao.jpg");
const groundRoughness = loader.load("assets/textures/ground/ground_roughness.jpg");

groundColor.wrapS = groundColor.wrapT = THREE.RepeatWrapping;
groundNormal.wrapS = groundNormal.wrapT = THREE.RepeatWrapping;
groundAO.wrapS = groundAO.wrapT = THREE.RepeatWrapping;
groundRoughness.wrapS = groundRoughness.wrapT = THREE.RepeatWrapping;

groundColor.repeat.set(50, 50);
groundNormal.repeat.set(50, 50);
groundAO.repeat.set(50, 50);
groundRoughness.repeat.set(50, 50);

/* =========================
GROUND
========================= */

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(100, 100),
  new THREE.MeshStandardMaterial({
    map: groundColor,
    normalMap: groundNormal,
    aoMap: groundAO,
    roughnessMap: groundRoughness
  })
);

ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;

scene.add(ground);

/* =========================
KEYS
========================= */

const keys = {};

window.addEventListener("keydown", e => {
  keys[e.key.toLowerCase()] = true;
});

window.addEventListener("keyup", e => {
  keys[e.key.toLowerCase()] = false;
});

/* =========================
POINTER LOCK
========================= */

let yaw = 0;
let pitch = 0;

document.body.addEventListener("click", async () => {

  document.body.requestPointerLock();

  const audio = document.getElementById("ambientAudio");

  try {
    await Tone.start();
    audio.play();
  } catch {}
});

document.addEventListener("mousemove", e => {

  if (document.pointerLockElement !== document.body) return;

  yaw -= e.movementX * 0.002;
  pitch -= e.movementY * 0.002;

  pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, pitch));

  player.rotation.y = yaw;
  camera.rotation.x = pitch;

});

/* =========================
HUD
========================= */

const healthUI = document.getElementById("health");
const killsUI = document.getElementById("kills");
const timerUI = document.getElementById("timer");

const gameOverUI = document.getElementById("gameOver");
const finalKills = document.getElementById("finalKills");
const finalTime = document.getElementById("finalTime");

/* =========================
GAME STATE
========================= */

const game = {
  health: 100,
  kills: 0,
  alive: true,
  start: Date.now()
};

/* =========================
PLAYER MOVEMENT
========================= */

function updatePlayer(dt) {

  let speed = keys["shift"]
    ? CONFIG.SPRINT_SPEED
    : CONFIG.PLAYER_SPEED;

  const dir = new THREE.Vector3();

  camera.getWorldDirection(dir);

  dir.y = 0;
  dir.normalize();

  const right = new THREE.Vector3();
  right.crossVectors(dir, new THREE.Vector3(0,1,0)).normalize();

  if (keys["w"]) player.position.addScaledVector(dir, speed * dt);
  if (keys["s"]) player.position.addScaledVector(dir, -speed * dt);

  if (keys["a"]) player.position.addScaledVector(right, -speed * dt);
  if (keys["d"]) player.position.addScaledVector(right, speed * dt);

}

/* =========================
AXE
========================= */

const axe = new THREE.Mesh(
  new THREE.BoxGeometry(.15,.7,.15),
  new THREE.MeshStandardMaterial({ color: 0x8b4513 })
);

axe.position.set(.6,-.7,-1);
axe.rotation.z = -.5;

camera.add(axe);

let swinging = false;

window.addEventListener("mousedown", () => {

  if (swinging || !game.alive) return;

  swinging = true;

  let t = 0;

  function swing() {

    t += .15;

    axe.rotation.x = -Math.sin(t * Math.PI) * 2;

    if (t < 1) {
      requestAnimationFrame(swing);
    } else {
      axe.rotation.x = 0;
      swinging = false;
    }

  }

  swing();

  attackZombies();

});

/* =========================
TREES
========================= */

function createTree(x,z){

  const tree = new THREE.Group();

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(.3,.4,4),
    new THREE.MeshStandardMaterial({ color: 0x5b3a1e })
  );

  trunk.position.y = 2;

  const leaves = new THREE.Mesh(
    new THREE.SphereGeometry(2),
    new THREE.MeshStandardMaterial({ color: 0x113311 })
  );

  leaves.position.y = 5;

  tree.add(trunk);
  tree.add(leaves);

  tree.position.set(x,0,z);

  scene.add(tree);

}

for(let i=0;i<80;i++){

  const angle = Math.random() * Math.PI * 2;
  const dist = 20 + Math.random() * 70;

  createTree(
    Math.cos(angle)*dist,
    Math.sin(angle)*dist
  );

}

/* =========================
ZOMBIES
========================= */

const zombies = [];

function createZombie(x,z){

  const zombie = new THREE.Mesh(
    new THREE.CapsuleGeometry(.5,1.2,4,8),
    new THREE.MeshStandardMaterial({
      color: 0x55aa55
    })
  );

  zombie.castShadow = true;

  zombie.position.set(x,1,z);

  scene.add(zombie);

  zombies.push({
    mesh: zombie,
    health: 100
  });

}

for(let i=0;i<15;i++){

  const angle = Math.random()*Math.PI*2;
  const dist = 20 + Math.random()*50;

  createZombie(
    Math.cos(angle)*dist,
    Math.sin(angle)*dist
  );

}

/* =========================
UPDATE ZOMBIES
========================= */

function updateZombies(dt){

  zombies.forEach(z=>{

    if(z.health <= 0) return;

    const dir = new THREE.Vector3();

    dir.subVectors(player.position, z.mesh.position);

    const dist = dir.length();

    dir.normalize();

    if(dist > 2){

      z.mesh.position.addScaledVector(
        dir,
        CONFIG.ZOMBIE_SPEED * dt
      );

    } else {

      damagePlayer(.15);

    }

    z.mesh.lookAt(player.position);

  });

}

/* =========================
ATTACK
========================= */

function attackZombies(){

  zombies.forEach(z=>{

    if(z.health <= 0) return;

    const dist = player.position.distanceTo(
      z.mesh.position
    );

    if(dist < 4){

      z.health -= 50;

      z.mesh.material.color.set(0xff0000);

      setTimeout(()=>{
        if(z.health > 0){
          z.mesh.material.color.set(0x55aa55);
        }
      },100);

      if(z.health <= 0){

        scene.remove(z.mesh);

        game.kills++;

        killsUI.textContent = game.kills;

      }

    }

  });

}

/* =========================
DAMAGE PLAYER
========================= */

function damagePlayer(dmg){

  if(!game.alive) return;

  game.health -= dmg;

  healthUI.textContent =
    Math.max(0,Math.floor(game.health));

  if(game.health <= 0){

    game.alive = false;

    const survived =
      Math.floor((Date.now()-game.start)/1000);

    const min =
      Math.floor(survived/60);

    const sec =
      survived%60;

    finalKills.textContent = game.kills;
    finalTime.textContent =
      `${min}:${sec.toString().padStart(2,"0")}`;

    gameOverUI.style.display = "flex";

  }

}

/* =========================
TIME
========================= */

function updateTimer(){

  const t =
    Math.floor((Date.now()-game.start)/1000);

  const min = Math.floor(t/60);
  const sec = t%60;

  timerUI.textContent =
    `${min}:${sec.toString().padStart(2,"0")}`;

}

/* =========================
LOOP
========================= */

const clock = new THREE.Clock();

function animate(){

  requestAnimationFrame(animate);

  const dt = clock.getDelta();

  if(game.alive){

    updatePlayer(dt);
    updateZombies(dt);
    updateTimer();

  }

  renderer.render(scene,camera);

}

animate();

/* =========================
RESIZE
========================= */

window.addEventListener("resize",()=>{

  camera.aspect =
    window.innerWidth/window.innerHeight;

  camera.updateProjectionMatrix();

  renderer.setSize(
    window.innerWidth,
    window.innerHeight
  );

});