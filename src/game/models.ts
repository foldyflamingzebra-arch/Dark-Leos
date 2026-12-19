import * as THREE from 'three';
import { ArenaZoneId, BossConfig } from './types';
import { ProceduralTextureSet } from './textures';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  cloak: THREE.Mesh;
  weaponPivot: THREE.Group;
  weaponBase: THREE.Object3D;
  weaponTip: THREE.Object3D;
  weaponEdgeMat: THREE.MeshStandardMaterial;
  shieldPivot?: THREE.Group;
  eyeGlowMat: THREE.MeshStandardMaterial;
  contactShadow: THREE.Mesh;
  steelMat?: THREE.MeshPhysicalMaterial;
  darkIronMat?: THREE.MeshStandardMaterial;
  brassMat?: THREE.MeshStandardMaterial;
  cloakMat?: THREE.MeshStandardMaterial;
  leatherMat?: THREE.MeshStandardMaterial;
  weaponSlotGroup?: THREE.Group;
  shieldSlotGroup?: THREE.Group;
  bowSlotGroup?: THREE.Group;
  helmCrest?: THREE.Mesh;
  armorHeadSlotGroup?: THREE.Group;
  armorTorsoSlotGroup?: THREE.Group;
  armorLeftArmSlotGroup?: THREE.Group;
  armorRightArmSlotGroup?: THREE.Group;
  minigunBarrelsGroup?: THREE.Group;
  isDragonRider?: boolean;
  dragonWingL?: THREE.Group;
  dragonWingR?: THREE.Group;
  dragonNeck?: THREE.Group;
  dragonJaw?: THREE.Group;
  dragonTail?: THREE.Group;
  riderGroup?: THREE.Group;
}

export interface BrazierLight {
  light: THREE.PointLight;
  flame: THREE.Mesh;
  baseIntensity: number;
  phase: number;
}

export interface ArenaEnvironment {
  group: THREE.Group;
  braziers: BrazierLight[];
  mistPoints: THREE.Points;
  fogGateMesh: THREE.Mesh;
  fogGateMat: THREE.ShaderMaterial;
  bonfirePos: THREE.Vector3;
  arenaRadius: number;
  corridorHalfWidth: number;
  corridorZMax: number;
  dispose: () => void;
}

export function buildNocturnalEnvTexture(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x060a14);

  // Deep midnight sky dome
  const skyGeo = new THREE.SphereGeometry(20, 24, 16);
  const skyMat = new THREE.MeshBasicMaterial({ color: 0x101c33, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  // Cool silver moonlight reflection panel (upper-left)
  const moonPanelGeo = new THREE.PlaneGeometry(14, 14);
  const moonPanelMat = new THREE.MeshBasicMaterial({ color: 0xcbe0ff, side: THREE.DoubleSide });
  const moonPanel = new THREE.Mesh(moonPanelGeo, moonPanelMat);
  moonPanel.position.set(-10, 12, -10);
  moonPanel.lookAt(0, 0, 0);
  envScene.add(moonPanel);

  // Subtle cool horizon rim band
  const rimBandGeo = new THREE.PlaneGeometry(24, 5);
  const rimBandMat = new THREE.MeshBasicMaterial({ color: 0x3b598a, side: THREE.DoubleSide });
  const rimBand = new THREE.Mesh(rimBandGeo, rimBandMat);
  rimBand.position.set(12, 5, 10);
  rimBand.lookAt(0, 0, 0);
  envScene.add(rimBand);

  // Warm amber brazier bounce reflectors around lower perimeter
  const fireMat = new THREE.MeshBasicMaterial({ color: 0xff8028, side: THREE.DoubleSide });
  const fireGeo = new THREE.PlaneGeometry(6, 4);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const fp = new THREE.Mesh(fireGeo, fireMat);
    fp.position.set(Math.cos(ang) * 14, -2, Math.sin(ang) * 14);
    fp.lookAt(0, 0, 0);
    envScene.add(fp);
  }

  const tex = pmrem.fromScene(envScene, 0.035).texture;
  skyGeo.dispose();
  skyMat.dispose();
  moonPanelGeo.dispose();
  moonPanelMat.dispose();
  rimBandGeo.dispose();
  rimBandMat.dispose();
  fireGeo.dispose();
  fireMat.dispose();
  pmrem.dispose();
  return tex;
}

function makeContactShadow(textures: ProceduralTextureSet, radius: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius * 2.3, radius * 2.3);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.02;
  return mesh;
}

function createLatheArmorLimb(rTop: number, rMid: number, rBot: number, height: number): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(rTop, 0.02),
    new THREE.Vector2(rMid, height * 0.45),
    new THREE.Vector2(rBot, height - 0.02),
    new THREE.Vector2(0.001, height),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.translate(0, -height, 0);
  geo.computeVertexNormals();
  return geo;
}

function createBeveledSwordBlade(length: number, baseWidth: number, tipWidth: number, thickness: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-baseWidth * 0.5, 0);
  shape.lineTo(baseWidth * 0.5, 0);
  shape.lineTo(tipWidth * 0.5, length * 0.84);
  shape.lineTo(0, length);
  shape.lineTo(-tipWidth * 0.5, length * 0.84);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.65,
    bevelSize: baseWidth * 0.16,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -thickness * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function makeArticulatedLeg(
  xOffset: number,
  plateMat: THREE.Material,
  darkMat: THREE.Material,
  trimMat: THREE.Material,
  scale = 1
): { hip: THREE.Group; knee: THREE.Group } {
  const hip = new THREE.Group();
  hip.position.set(xOffset, 0.94, 0);

  // Thigh cuisse
  const thighGeo = createLatheArmorLimb(0.11 * scale, 0.125 * scale, 0.092 * scale, 0.45);
  const thigh = new THREE.Mesh(thighGeo, darkMat);
  thigh.castShadow = true;
  hip.add(thigh);

  // Knee joint & sculpted poleyn
  const knee = new THREE.Group();
  knee.position.set(0, -0.45, 0);
  hip.add(knee);

  const poleyn = new THREE.Mesh(new THREE.SphereGeometry(0.105 * scale, 12, 10), plateMat);
  poleyn.position.set(0, 0, 0.035);
  poleyn.scale.set(0.92, 1.05, 1.2);
  poleyn.castShadow = true;
  knee.add(poleyn);

  const poleynWing = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * scale, 0.05 * scale, 0.22 * scale, 8), trimMat);
  poleynWing.rotation.z = Math.PI / 2;
  knee.add(poleynWing);

  // Sculpted shin greave
  const greaveGeo = createLatheArmorLimb(0.098 * scale, 0.106 * scale, 0.072 * scale, 0.43);
  const greave = new THREE.Mesh(greaveGeo, plateMat);
  greave.castShadow = true;
  knee.add(greave);

  // Articulated sabaton armored boot
  const sabaton = new THREE.Mesh(new THREE.BoxGeometry(0.135 * scale, 0.095 * scale, 0.27 * scale), darkMat);
  sabaton.position.set(0, -0.45, 0.055);
  sabaton.castShadow = true;
  knee.add(sabaton);

  const toeCap = new THREE.Mesh(new THREE.ConeGeometry(0.068 * scale, 0.12 * scale, 6), plateMat);
  toeCap.rotation.x = Math.PI / 2;
  toeCap.position.set(0, -0.455, 0.21);
  toeCap.scale.set(1, 1, 0.72);
  knee.add(toeCap);

  return { hip, knee };
}

export function buildKnightModel(textures: ProceduralTextureSet): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const steelMat = new THREE.MeshPhysicalMaterial({
    color: 0x8792a3,
    map: textures.steelAlbedo,
    normalMap: textures.steelNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: textures.steelRoughness,
    metalness: 0.92,
    roughness: 0.26,
    clearcoat: 0.18,
    clearcoatRoughness: 0.35,
  });

  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x2a2f3a,
    normalMap: textures.steelNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    metalness: 0.82,
    roughness: 0.42,
  });

  const chainmailMat = new THREE.MeshStandardMaterial({
    map: textures.chainmailAlbedo,
    normalMap: textures.chainmailNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    metalness: 0.78,
    roughness: 0.48,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc9a04e,
    metalness: 0.94,
    roughness: 0.22,
  });

  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x241914,
    metalness: 0.06,
    roughness: 0.88,
  });

  const cloakMat = new THREE.MeshStandardMaterial({
    color: 0x5c1820,
    map: textures.clothAlbedo,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.6, 0.6),
    metalness: 0.02,
    roughness: 0.92,
    side: THREE.DoubleSide,
  });

  const eyeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    emissive: 0x60a5fa,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });

  const leftLegRig = makeArticulatedLeg(-0.155, steelMat, darkIronMat, brassMat, 1);
  const rightLegRig = makeArticulatedLeg(0.155, steelMat, darkIronMat, brassMat, 1);
  bodyPivot.add(leftLegRig.hip, rightLegRig.hip);

  // Torso & Layered Plate Cuirass
  const torso = new THREE.Group();
  torso.position.set(0, 0.95, 0);
  bodyPivot.add(torso);

  // Chainmail hauberk skirt
  const mailSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.29, 0.34, 14), chainmailMat);
  mailSkirt.position.y = -0.02;
  mailSkirt.castShadow = true;
  torso.add(mailSkirt);

  // Armored hip tassets
  for (const side of [-1, 1]) {
    const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.22), darkIronMat);
    tasset.position.set(side * 0.21, 0.03, 0.02);
    tasset.rotation.z = side * 0.22;
    tasset.castShadow = true;
    torso.add(tasset);
  }

  // Leather sword belt + brass buckle
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.032, 8, 20), leatherMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.14;
  torso.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.04), brassMat);
  buckle.position.set(0, 0.14, 0.24);
  torso.add(buckle);

  // Sculpted Breastplate (Lathe profile for realistic chest curve)
  const chestPts = [
    new THREE.Vector2(0.19, 0.12),
    new THREE.Vector2(0.24, 0.25),
    new THREE.Vector2(0.285, 0.42),
    new THREE.Vector2(0.25, 0.57),
    new THREE.Vector2(0.15, 0.63),
  ];
  const chestGeo = new THREE.LatheGeometry(chestPts, 16);
  const breastplate = new THREE.Mesh(chestGeo, steelMat);
  breastplate.scale.set(1.08, 1, 0.84);
  breastplate.castShadow = true;
  torso.add(breastplate);

  // Gorget neck guard
  const gorget = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.205, 0.11, 14), brassMat);
  gorget.position.y = 0.64;
  torso.add(gorget);

  // Heavy Draped Cloak
  const cloakGeo = new THREE.PlaneGeometry(0.6, 1.12, 8, 10);
  const posAttr = cloakGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    const x = posAttr.getX(i);
    const taper = 1 + (0.56 - y) * 0.36;
    posAttr.setX(i, x * taper);
    posAttr.setZ(i, Math.sin(x * 7) * 0.035 + (0.56 - y) * 0.04);
  }
  cloakGeo.computeVertexNormals();
  cloakGeo.translate(0, -0.56, 0);
  const cloak = new THREE.Mesh(cloakGeo, cloakMat);
  cloak.position.set(0, 0.58, -0.21);
  cloak.rotation.x = 0.14;
  cloak.castShadow = true;
  torso.add(cloak);

  // Armet / Sallet Knight Helmet
  const head = new THREE.Group();
  head.position.set(0, 0.72, 0);
  torso.add(head);

  const helmSkull = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), steelMat);
  helmSkull.scale.set(0.9, 1.1, 1.08);
  helmSkull.position.y = 0.11;
  helmSkull.castShadow = true;
  head.add(helmSkull);

  // Sculpted Pointed Visor
  const visorShape = new THREE.Shape();
  visorShape.moveTo(-0.12, -0.05);
  visorShape.lineTo(0.12, -0.05);
  visorShape.lineTo(0.13, 0.07);
  visorShape.lineTo(0, 0.13);
  visorShape.lineTo(-0.13, 0.07);
  visorShape.closePath();
  const visorGeo = new THREE.ExtrudeGeometry(visorShape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  visorGeo.center();
  const visorMesh = new THREE.Mesh(visorGeo, darkIronMat);
  visorMesh.position.set(0, 0.09, 0.12);
  visorMesh.rotation.x = 0.22;
  visorMesh.castShadow = true;
  head.add(visorMesh);

  const helmCrest = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.09, 0.28), brassMat);
  helmCrest.position.set(0, 0.25, -0.02);
  head.add(helmCrest);

  const eyeSlit = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.018, 0.04), eyeGlowMat);
  eyeSlit.position.set(0, 0.12, 0.17);
  head.add(eyeSlit);

  const armorHeadSlotGroup = new THREE.Group();
  head.add(armorHeadSlotGroup);

  const armorTorsoSlotGroup = new THREE.Group();
  torso.add(armorTorsoSlotGroup);

  // Articulated Arms + Layered Pauldrons + Rondels
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.34, 0.56, 0);

    const pauldron = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
      steelMat
    );
    pauldron.rotation.z = -side * 0.38;
    pauldron.castShadow = true;
    arm.add(pauldron);

    const paulRim = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.016, 6, 14), brassMat);
    paulRim.rotation.x = Math.PI / 2;
    paulRim.rotation.y = side * 0.38;
    arm.add(paulRim);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.068, 0.28, 10), chainmailMat);
    upperArm.position.y = -0.16;
    upperArm.castShadow = true;
    arm.add(upperArm);

    const couter = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 8), steelMat);
    couter.position.y = -0.3;
    arm.add(couter);

    const vambrace = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.24, 10), steelMat);
    vambrace.position.y = -0.43;
    vambrace.castShadow = true;
    arm.add(vambrace);

    return arm;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  const armorLeftArmSlotGroup = new THREE.Group();
  const armorRightArmSlotGroup = new THREE.Group();
  leftArm.add(armorLeftArmSlotGroup);
  rightArm.add(armorRightArmSlotGroup);
  torso.add(leftArm, rightArm);

  // Heater Shield with Steel Rim & Brass Cross (swappable slot)
  const shieldPivot = new THREE.Group();
  shieldPivot.position.set(-0.11, -0.36, 0.13);
  leftArm.add(shieldPivot);

  const shieldSlotGroup = new THREE.Group();
  shieldPivot.add(shieldSlotGroup);

  // Forged Longsword (swappable slot)
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.52, 0.06);
  weaponPivot.rotation.x = Math.PI * 0.42;
  rightArm.add(weaponPivot);

  const weaponSlotGroup = new THREE.Group();
  weaponPivot.add(weaponSlotGroup);

  const weaponEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    map: textures.steelAlbedo,
    normalMap: textures.steelNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    metalness: 0.97,
    roughness: 0.14,
    emissive: 0x1e293b,
    emissiveIntensity: 0.15,
  });

  const weaponBase = new THREE.Object3D();
  weaponBase.position.set(0, 0.2, 0);
  const weaponTip = new THREE.Object3D();
  weaponTip.position.set(0, 1.38, 0);
  weaponPivot.add(weaponBase, weaponTip);

  const bowSlotGroup = new THREE.Group();
  bowSlotGroup.position.set(0.06, 0.36, -0.25);
  bowSlotGroup.rotation.set(0.08, 0.05, -0.52);
  torso.add(bowSlotGroup);

  const contactShadow = makeContactShadow(textures, 0.68);
  root.add(contactShadow);

  const rig: CharacterRig = {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg: leftLegRig.hip,
    rightLeg: rightLegRig.hip,
    leftKnee: leftLegRig.knee,
    rightKnee: rightLegRig.knee,
    cloak,
    weaponPivot,
    weaponBase,
    weaponTip,
    weaponEdgeMat,
    shieldPivot,
    eyeGlowMat,
    contactShadow,
    steelMat,
    darkIronMat,
    brassMat,
    cloakMat,
    leatherMat,
    weaponSlotGroup,
    shieldSlotGroup,
    bowSlotGroup,
    helmCrest,
    armorHeadSlotGroup,
    armorTorsoSlotGroup,
    armorLeftArmSlotGroup,
    armorRightArmSlotGroup,
  };

  applyKnightLoadout(rig, 'longsword', 'heater', 'night_steel', 'yew_bow');
  return rig;
}

function clearGroupGeometries(group: THREE.Group): void {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    child.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
  }
}

export function applyKnightLoadout(
  rig: CharacterRig,
  weaponKey: string,
  shieldKey: string,
  armorKey: string,
  bowKey = 'yew_bow'
): void {
  // 1. Update Armor & Cloak Finish
  if (rig.steelMat && rig.darkIronMat && rig.brassMat && rig.cloakMat) {
    if (armorKey === 'brigandine') {
      rig.steelMat.color.setHex(0x303744);
      rig.steelMat.roughness = 0.42;
      rig.darkIronMat.color.setHex(0x1b1817);
      rig.brassMat.color.setHex(0x7c8596);
      rig.cloakMat.color.setHex(0x191d26);
      rig.eyeGlowMat.emissive.setHex(0x38bdf8);
    } else if (armorKey === 'gilded') {
      rig.steelMat.color.setHex(0xb8c2d1);
      rig.steelMat.roughness = 0.18;
      rig.darkIronMat.color.setHex(0x404754);
      rig.brassMat.color.setHex(0xe5b857);
      rig.cloakMat.color.setHex(0x9f8b70);
      rig.eyeGlowMat.emissive.setHex(0xfbbf24);
    } else if (armorKey === 'abyssal') {
      rig.steelMat.color.setHex(0x201d22);
      rig.steelMat.roughness = 0.3;
      rig.darkIronMat.color.setHex(0x141112);
      rig.brassMat.color.setHex(0xd97706);
      rig.cloakMat.color.setHex(0x2a140d);
      rig.eyeGlowMat.emissive.setHex(0xf59e0b);
    } else if (armorKey === 'vaelen_armor') {
      rig.steelMat.color.setHex(0x252834);
      rig.steelMat.roughness = 0.28;
      rig.darkIronMat.color.setHex(0x15171e);
      rig.brassMat.color.setHex(0xb91c1c);
      rig.cloakMat.color.setHex(0x4c0d18);
      rig.eyeGlowMat.emissive.setHex(0xff3b30);
    } else if (armorKey === 'seraphina_armor') {
      rig.steelMat.color.setHex(0xcbd5e1);
      rig.steelMat.roughness = 0.18;
      rig.darkIronMat.color.setHex(0x334155);
      rig.brassMat.color.setHex(0x93c5fd);
      rig.cloakMat.color.setHex(0x1e3a5f);
      rig.eyeGlowMat.emissive.setHex(0x60a5fa);
    } else if (armorKey === 'nyxara_armor') {
      rig.steelMat.color.setHex(0x2c2448);
      rig.steelMat.roughness = 0.32;
      rig.darkIronMat.color.setHex(0x171326);
      rig.brassMat.color.setHex(0xa78bfa);
      rig.cloakMat.color.setHex(0x341c52);
      rig.eyeGlowMat.emissive.setHex(0xc084fc);
    } else if (armorKey === 'ignis_armor') {
      rig.steelMat.color.setHex(0x291c18);
      rig.steelMat.roughness = 0.36;
      rig.darkIronMat.color.setHex(0x17100e);
      rig.brassMat.color.setHex(0xf97316);
      rig.cloakMat.color.setHex(0x4a160c);
      rig.eyeGlowMat.emissive.setHex(0xfb923c);
    } else if (armorKey === 'drakath_armor') {
      rig.steelMat.color.setHex(0x28191e);
      rig.steelMat.roughness = 0.28;
      rig.darkIronMat.color.setHex(0x160d11);
      rig.brassMat.color.setHex(0xe5b857);
      rig.cloakMat.color.setHex(0x7f1d1d);
      rig.eyeGlowMat.emissive.setHex(0xf43f5e);
    } else if (armorKey === 'aurelius_armor') {
      rig.steelMat.color.setHex(0xdce0e8);
      rig.steelMat.roughness = 0.16;
      rig.darkIronMat.color.setHex(0x525866);
      rig.brassMat.color.setHex(0xd4af5a);
      rig.cloakMat.color.setHex(0x6b111a);
      rig.eyeGlowMat.emissive.setHex(0xfbbf24);
    } else if (armorKey === 'santa_armor') {
      rig.steelMat.color.setHex(0xb91c1c);
      rig.steelMat.roughness = 0.34;
      rig.darkIronMat.color.setHex(0xf8fafc);
      rig.brassMat.color.setHex(0xfbbf24);
      rig.cloakMat.color.setHex(0x991b1b);
      rig.eyeGlowMat.emissive.setHex(0x38bdf8);
    } else if (armorKey === 'rotmaw_armor') {
      rig.steelMat.color.setHex(0x4d5c38);
      rig.steelMat.roughness = 0.68;
      rig.darkIronMat.color.setHex(0x272e1e);
      rig.brassMat.color.setHex(0xc8c3a8);
      rig.cloakMat.color.setHex(0x363d28);
      rig.eyeGlowMat.emissive.setHex(0x84cc16);
    } else if (armorKey === 'morvath_armor') {
      rig.steelMat.color.setHex(0x334155);
      rig.steelMat.roughness = 0.38;
      rig.darkIronMat.color.setHex(0x0f172a);
      rig.brassMat.color.setHex(0xe2e8f0);
      rig.cloakMat.color.setHex(0x0f766e);
      rig.eyeGlowMat.emissive.setHex(0x2dd4bf);
    } else if (armorKey === 'tharok_armor') {
      rig.steelMat.color.setHex(0x29384a);
      rig.steelMat.roughness = 0.28;
      rig.darkIronMat.color.setHex(0x161f2c);
      rig.brassMat.color.setHex(0xcd7f32);
      rig.cloakMat.color.setHex(0x1d4ed8);
      rig.eyeGlowMat.emissive.setHex(0x38bdf8);
    } else if (armorKey === 'sylvara_armor') {
      rig.steelMat.color.setHex(0x1f4d36);
      rig.steelMat.roughness = 0.52;
      rig.darkIronMat.color.setHex(0x3d2e1e);
      rig.brassMat.color.setHex(0xa16207);
      rig.cloakMat.color.setHex(0x065f46);
      rig.eyeGlowMat.emissive.setHex(0x34d399);
    } else if (armorKey === 'solaris_armor') {
      rig.steelMat.color.setHex(0x111827);
      rig.steelMat.roughness = 0.16;
      rig.darkIronMat.color.setHex(0x090d16);
      rig.brassMat.color.setHex(0xfbbf24);
      rig.cloakMat.color.setHex(0x1e1b4b);
      rig.eyeGlowMat.emissive.setHex(0xfde047);
    } else {
      // night_steel default
      rig.steelMat.color.setHex(0x8792a3);
      rig.steelMat.roughness = 0.26;
      rig.darkIronMat.color.setHex(0x2a2f3a);
      rig.brassMat.color.setHex(0xc9a04e);
      rig.cloakMat.color.setHex(0x5c1820);
      rig.eyeGlowMat.emissive.setHex(0x60a5fa);
    }
  }

  // 1b. Rebuild Physical 3D Armor Pieces (Helmet, Shoulders, Chest & Back Silhouette)
  if (
    rig.armorHeadSlotGroup &&
    rig.armorTorsoSlotGroup &&
    rig.armorLeftArmSlotGroup &&
    rig.armorRightArmSlotGroup &&
    rig.steelMat &&
    rig.darkIronMat &&
    rig.brassMat &&
    rig.cloakMat &&
    rig.leatherMat
  ) {
    clearGroupGeometries(rig.armorHeadSlotGroup);
    clearGroupGeometries(rig.armorTorsoSlotGroup);
    clearGroupGeometries(rig.armorLeftArmSlotGroup);
    clearGroupGeometries(rig.armorRightArmSlotGroup);

    const headSlot = rig.armorHeadSlotGroup;
    const torsoSlot = rig.armorTorsoSlotGroup;
    const leftArmSlot = rig.armorLeftArmSlotGroup;
    const rightArmSlot = rig.armorRightArmSlotGroup;

    // Show base Knight crest only on classic night_steel
    if (rig.helmCrest) {
      rig.helmCrest.visible = armorKey === 'night_steel';
    }

    const glowAccentMat = rig.eyeGlowMat;

    const addShoulderPair = (builder: (side: -1 | 1, slot: THREE.Group) => void) => {
      builder(-1, leftArmSlot);
      builder(1, rightArmSlot);
    };

    if (armorKey === 'brigandine') {
      // Feathered Midnight Plume & Spiked Ranger Mantle
      const plume = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.34, 8), rig.cloakMat);
      plume.position.set(0, 0.32, -0.1);
      plume.rotation.x = -0.82;
      headSlot.add(plume);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.048, 8, 16), rig.leatherMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.63, -0.02);
      torsoSlot.add(collar);
      addShoulderPair((side, slot) => {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.22), rig.darkIronMat!);
        cap.position.set(side * 0.08, 0.08, 0);
        cap.rotation.z = -side * 0.32;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.14, 5), rig.brassMat!);
        spike.position.set(side * 0.14, 0.14, 0);
        spike.rotation.z = -side * 0.62;
        slot.add(cap, spike);
      });
    } else if (armorKey === 'gilded') {
      // Sunburst Royal Crown & Layered Winged Pauldrons
      const crownBand = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.02, 7, 18), rig.brassMat);
      crownBand.rotation.x = Math.PI / 2;
      crownBand.position.y = 0.23;
      headSlot.add(crownBand);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const ray = new THREE.Mesh(new THREE.ConeGeometry(0.024, i % 2 === 0 ? 0.16 : 0.1, 4), rig.brassMat);
        ray.position.set(Math.cos(a) * 0.15, 0.3, Math.sin(a) * 0.15);
        headSlot.add(ray);
      }
      const gorgetRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.036, 8, 18), rig.brassMat);
      gorgetRing.rotation.x = Math.PI / 2;
      gorgetRing.position.set(0, 0.64, 0);
      const chestSun = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), rig.brassMat);
      chestSun.position.set(0, 0.45, 0.23);
      torsoSlot.add(gorgetRing, chestSun);
      addShoulderPair((side, slot) => {
        const fin = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 5), rig.brassMat!);
        fin.position.set(side * 0.12, 0.18, -0.02);
        fin.rotation.z = -side * 0.65;
        slot.add(fin);
      });
    } else if (armorKey === 'abyssal') {
      // Dread Horned Iron Crown & Glowing Ember Core
      [-1, 1].forEach((side) => {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.3, 6), rig.brassMat!);
        horn.position.set(side * 0.15, 0.29, 0.02);
        horn.rotation.z = -side * 0.52;
        headSlot.add(horn);
      });
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), glowAccentMat);
      core.position.set(0, 0.43, 0.22);
      torsoSlot.add(core);
      addShoulderPair((side, slot) => {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.26), rig.darkIronMat!);
        slab.position.set(side * 0.08, 0.08, 0);
        slab.rotation.z = -side * 0.25;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.22, 5), rig.brassMat!);
        spike.position.set(side * 0.14, 0.2, 0);
        spike.rotation.z = -side * 0.5;
        slot.add(slab, spike);
      });
    } else if (armorKey === 'vaelen_armor') {
      // Tall Curved Crimson Vanguard Horns & Flared Blood Pauldrons
      [-1, 1].forEach((side) => {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.38, 7), rig.brassMat!);
        horn.position.set(side * 0.15, 0.3, 0);
        horn.rotation.z = -side * 0.48;
        headSlot.add(horn);
      });
      const runeV = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.34, 0.03), glowAccentMat);
      runeV.position.set(0, 0.44, 0.23);
      torsoSlot.add(runeV);
      addShoulderPair((side, slot) => {
        const bladeFin = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 4), rig.brassMat!);
        bladeFin.position.set(side * 0.11, 0.16, 0);
        bladeFin.rotation.z = -side * 0.72;
        slot.add(bladeFin);
      });
    } else if (armorKey === 'seraphina_armor') {
      // Silver Valkyrie Helm Wings & Feathered Shoulder Wings
      [-1, 1].forEach((side) => {
        const wingShape = new THREE.Shape();
        wingShape.moveTo(0, 0);
        wingShape.lineTo(side * 0.18, 0.34);
        wingShape.lineTo(side * 0.04, 0.22);
        wingShape.closePath();
        const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
          depth: 0.018,
          bevelEnabled: true,
          bevelThickness: 0.006,
          bevelSize: 0.006,
        });
        const wing = new THREE.Mesh(wingGeo, rig.brassMat!);
        wing.position.set(side * 0.13, 0.14, -0.02);
        wing.rotation.set(-0.22, -side * 0.35, -side * 0.12);
        headSlot.add(wing);

        // Back Valkyrie mini-wings
        const backWing = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.62, 4), rig.steelMat!);
        backWing.position.set(side * 0.28, 0.54, -0.25);
        backWing.rotation.z = -side * 0.95;
        backWing.rotation.x = 0.22;
        backWing.scale.set(0.45, 1, 1.3);
        torsoSlot.add(backWing);
      });
    } else if (armorKey === 'nyxara_armor') {
      // Glowing Violet Crescent Lunar Crown & Amethyst Mantle
      const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.024, 6, 16, Math.PI * 1.2), glowAccentMat);
      crescent.position.set(0, 0.34, 0.02);
      crescent.rotation.z = -Math.PI * 0.1;
      headSlot.add(crescent);
      addShoulderPair((side, slot) => {
        const arc = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.026, 6, 12, Math.PI), rig.brassMat!);
        arc.position.set(side * 0.1, 0.12, 0);
        arc.rotation.z = -side * 0.65;
        slot.add(arc);
      });
    } else if (armorKey === 'ignis_armor') {
      // Furnace-Grate Executioner Crown & Twin Glowing Shoulder Kilns
      const crownRim = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.11, 8), rig.brassMat);
      crownRim.position.y = 0.28;
      headSlot.add(crownRim);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.14, 4), glowAccentMat);
        spike.position.set(Math.cos(a) * 0.15, 0.38, Math.sin(a) * 0.15);
        headSlot.add(spike);
      }
      addShoulderPair((side, slot) => {
        const kiln = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.22, 8), rig.darkIronMat!);
        kiln.position.set(side * 0.12, 0.18, -0.02);
        kiln.rotation.z = -side * 0.25;
        const ember = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), glowAccentMat);
        ember.position.set(side * 0.15, 0.3, -0.02);
        slot.add(kiln, ember);
      });
    } else if (armorKey === 'drakath_armor') {
      // Twin Curved Dragon Horns, Dorsal Spine Fins & Crimson Dragon Wings
      [-1, 1].forEach((side) => {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.42, 7), rig.brassMat!);
        horn.position.set(side * 0.16, 0.28, -0.06);
        horn.rotation.set(-0.65, 0, -side * 0.58);
        headSlot.add(horn);

        const wing = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.72, 4), rig.cloakMat!);
        wing.position.set(side * 0.34, 0.58, -0.26);
        wing.rotation.set(0.25, side * 0.2, -side * 1.05);
        wing.scale.set(0.35, 1, 1.45);
        torsoSlot.add(wing);
      });
      for (let i = 0; i < 3; i++) {
        const spine = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.18, 4), rig.brassMat);
        spine.position.set(0, 0.55 - i * 0.18, -0.24);
        spine.rotation.x = -1.2;
        torsoSlot.add(spine);
      }
    } else if (armorKey === 'aurelius_armor') {
      // Regal Golden Lion Mane Collar, Crown Crest & Chest Lion Relief
      const crestRing = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.026, 7, 16, Math.PI), rig.brassMat);
      crestRing.position.set(0, 0.25, -0.02);
      crestRing.rotation.y = Math.PI / 2;
      headSlot.add(crestRing);
      const lionHead = new THREE.Mesh(new THREE.DodecahedronGeometry(0.095, 0), rig.brassMat);
      lionHead.position.set(0, 0.44, 0.23);
      torsoSlot.add(lionHead);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.16, 4), rig.brassMat);
        spike.position.set(Math.cos(a) * 0.11, 0.44 + Math.sin(a) * 0.11, 0.22);
        spike.rotation.z = a - Math.PI / 2;
        torsoSlot.add(spike);
      }
      addShoulderPair((side, slot) => {
        const lionPauld = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), rig.brassMat!);
        lionPauld.position.set(side * 0.04, 0.05, 0);
        lionPauld.scale.set(1.05, 0.72, 1.05);
        slot.add(lionPauld);
      });
    } else if (armorKey === 'santa_armor') {
      // Full Santa Hat with White Fur Brim & Pom-Pom + Fluffy Fur Mantle & Gold Buckle!
      const furMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.92, metalness: 0.03 });
      const hatRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.72, metalness: 0.08 });
      const brim = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.052, 8, 18), furMat);
      brim.rotation.x = Math.PI / 2;
      brim.position.y = 0.2;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.36, 14), hatRedMat);
      cone.position.set(0, 0.36, -0.02);
      cone.rotation.x = -0.22;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 10), hatRedMat);
      tip.position.set(0.08, 0.4, -0.18);
      tip.rotation.set(-1.35, 0.2, -0.45);
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), furMat);
      pom.position.set(0.14, 0.34, -0.3);
      headSlot.add(brim, cone, tip, pom);

      // Fluffy snowy fur collar & vertical coat trim + giant gold buckle
      const furCollar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.064, 9, 18), furMat);
      furCollar.rotation.x = Math.PI / 2;
      furCollar.position.set(0, 0.63, 0);
      const furStrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.055), furMat);
      furStrip.position.set(0, 0.34, 0.22);
      const bigBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.05), rig.brassMat);
      bigBuckle.position.set(0, 0.18, 0.235);
      torsoSlot.add(furCollar, furStrip, bigBuckle);
      addShoulderPair((side, slot) => {
        const trim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.042, 8, 14), furMat);
        trim.rotation.x = Math.PI / 2;
        trim.rotation.y = side * 0.38;
        slot.add(trim);
      });
    } else if (armorKey === 'rotmaw_armor') {
      // Colossal Zombie Armor: Exposed Pale Ribcage Bones, Spikes & Blight Spores!
      const boneMat = new THREE.MeshStandardMaterial({ color: 0xd6d3be, roughness: 0.6, metalness: 0.08 });
      for (let i = 0; i < 3; i++) {
        const ribL = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 5, 10, Math.PI * 0.55), boneMat);
        ribL.position.set(-0.02, 0.28 + i * 0.095, 0.21);
        ribL.rotation.set(Math.PI / 2, 0.18, -0.25);
        const ribR = ribL.clone();
        ribR.position.x = 0.02;
        ribR.rotation.y = -0.18;
        torsoSlot.add(ribL, ribR);
      }
      // Jagged zombie jaw-crown on helm
      for (let i = -2; i <= 2; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.11, 4), boneMat);
        spike.position.set(i * 0.055, 0.27, 0.02);
        headSlot.add(spike);
      }
      const spore = new THREE.Mesh(new THREE.DodecahedronGeometry(0.075, 0), glowAccentMat);
      spore.position.set(-0.18, 0.58, -0.16);
      torsoSlot.add(spore);
      addShoulderPair((side, slot) => {
        for (let i = 0; i < (side === 1 ? 3 : 2); i++) {
          const boneSpike = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.24 + i * 0.05, 5), boneMat);
          boneSpike.position.set(side * (0.08 + i * 0.04), 0.16, -0.05 + i * 0.05);
          boneSpike.rotation.z = -side * (0.35 + i * 0.16);
          slot.add(boneSpike);
        }
      });
    } else if (armorKey === 'morvath_armor') {
      // Lich-King Armor: Floating Jagged Crown, Cyan Soul-Core & Bone Mantle
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.22, 4), rig.brassMat);
        spike.position.set(Math.cos(a) * 0.16, 0.36, Math.sin(a) * 0.16);
        headSlot.add(spike);
      }
      const boneMantle = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.046, 8, 16), rig.brassMat);
      boneMantle.rotation.x = Math.PI / 2;
      boneMantle.position.y = 0.62;
      const soulCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 1), glowAccentMat);
      soulCore.position.set(0, 0.44, 0.25);
      torsoSlot.add(boneMantle, soulCore);
    } else if (armorKey === 'tharok_armor') {
      // Tempest Colossus: Copper Storm Horns & Back-Mounted Lightning Coils!
      [-1, 1].forEach((side) => {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.28, 5), rig.brassMat!);
        horn.position.set(side * 0.16, 0.25, 0);
        horn.rotation.z = -side * 0.7;
        headSlot.add(horn);

        const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.62, 8), rig.brassMat!);
        pylon.position.set(side * 0.28, 0.68, -0.22);
        pylon.rotation.z = -side * 0.28;
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), glowAccentMat);
        orb.position.set(side * 0.38, 1.0, -0.22);
        torsoSlot.add(pylon, orb);
      });
      addShoulderPair((side, slot) => {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.24), rig.steelMat!);
        box.position.set(side * 0.07, 0.06, 0);
        slot.add(box);
      });
    } else if (armorKey === 'sylvara_armor') {
      // Dryad-Knight: Towering Branching Stag Antlers with Emerald Blossoms!
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.85, metalness: 0.05 });
      [-1, 1].forEach((side) => {
        const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.032, 0.56, 6), woodMat);
        branch.position.set(side * 0.19, 0.42, -0.02);
        branch.rotation.z = -side * 0.48;
        const tine = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.28, 5), woodMat);
        tine.position.set(side * 0.33, 0.5, 0.04);
        tine.rotation.z = -side * 0.22;
        const bloom = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), glowAccentMat);
        bloom.position.set(side * 0.31, 0.68, -0.02);
        headSlot.add(branch, tine, bloom);
      });
      addShoulderPair((side, slot) => {
        const leafCap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.22, 7), rig.cloakMat!);
        leafCap.position.set(side * 0.05, 0.12, 0);
        leafCap.rotation.z = -side * 0.35;
        slot.add(leafCap);
      });
    } else if (armorKey === 'solaris_armor') {
      // Star-Forged Warden: Orbiting Golden Eclipse Halo & Radiant Sun Crest!
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.3), rig.brassMat);
      crest.position.set(0, 0.3, -0.02);
      headSlot.add(crest);

      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.032, 8, 28), rig.brassMat);
      halo.position.set(0, 0.68, -0.28);
      torsoSlot.add(halo);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const star = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.18, 4), glowAccentMat);
        star.position.set(Math.cos(a) * 0.65, 0.68 + Math.sin(a) * 0.65, -0.28);
        star.rotation.z = a - Math.PI / 2;
        torsoSlot.add(star);
      }
      addShoulderPair((side, slot) => {
        const goldCap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), rig.brassMat!);
        goldCap.position.set(side * 0.05, 0.04, 0);
        goldCap.scale.set(1.08, 0.72, 1.08);
        slot.add(goldCap);
      });
    }
  }

  // 2. Rebuild Weapon Mesh
  if (rig.weaponSlotGroup && rig.brassMat && rig.leatherMat) {
    clearGroupGeometries(rig.weaponSlotGroup);
    rig.minigunBarrelsGroup = undefined;

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.26, 8), rig.leatherMat);
    rig.weaponSlotGroup.add(grip);

    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), rig.brassMat);
    pommel.position.y = -0.15;
    rig.weaponSlotGroup.add(pommel);

    if (weaponKey === 'estoc') {
      const guard = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.015, 6, 12, Math.PI), rig.brassMat);
      guard.position.y = 0.14;
      rig.weaponSlotGroup.add(guard);
      const blade = new THREE.Mesh(createBeveledSwordBlade(1.32, 0.046, 0.02, 0.012), rig.weaponEdgeMat);
      blade.position.y = 0.15;
      blade.castShadow = true;
      rig.weaponSlotGroup.add(blade);
      rig.weaponEdgeMat.color.setHex(0xf1f5f9);
      rig.weaponEdgeMat.emissive.setHex(0x38bdf8);
      rig.weaponEdgeMat.emissiveIntensity = 0.22;
      rig.weaponTip.position.set(0, 1.48, 0);
    } else if (weaponKey === 'bastard') {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.042, 0.055), rig.brassMat);
      cross.position.y = 0.15;
      rig.weaponSlotGroup.add(cross);
      const blade = new THREE.Mesh(createBeveledSwordBlade(1.42, 0.1, 0.06, 0.018), rig.weaponEdgeMat);
      blade.position.y = 0.17;
      blade.castShadow = true;
      rig.weaponSlotGroup.add(blade);
      rig.weaponEdgeMat.color.setHex(0x94a3b8);
      rig.weaponEdgeMat.emissive.setHex(0x1e293b);
      rig.weaponEdgeMat.emissiveIntensity = 0.15;
      rig.weaponTip.position.set(0, 1.6, 0);
    } else if (weaponKey === 'obsidian') {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.06), rig.brassMat);
      cross.position.y = 0.16;
      rig.weaponSlotGroup.add(cross);
      const blade = new THREE.Mesh(createBeveledSwordBlade(1.52, 0.125, 0.068, 0.022), rig.weaponEdgeMat);
      blade.position.y = 0.18;
      blade.castShadow = true;
      rig.weaponSlotGroup.add(blade);
      rig.weaponEdgeMat.color.setHex(0x334155);
      rig.weaponEdgeMat.emissive.setHex(0xe11d48);
      rig.weaponEdgeMat.emissiveIntensity = 0.85;
      rig.weaponTip.position.set(0, 1.72, 0);
    } else if (weaponKey === 'seraphina_blade') {
      const guard = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 12, Math.PI), rig.brassMat);
      guard.position.y = 0.14;
      rig.weaponSlotGroup.add(guard);
      const blade = new THREE.Mesh(createBeveledSwordBlade(1.44, 0.068, 0.032, 0.014), rig.weaponEdgeMat);
      blade.position.y = 0.16;
      blade.castShadow = true;
      rig.weaponSlotGroup.add(blade);
      rig.weaponEdgeMat.color.setHex(0xe0f2fe);
      rig.weaponEdgeMat.emissive.setHex(0x60a5fa);
      rig.weaponEdgeMat.emissiveIntensity = 0.6;
      rig.weaponTip.position.set(0, 1.62, 0);
    } else if (weaponKey === 'nyxara_blade') {
      const guard = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.018, 6, 12, Math.PI), rig.brassMat);
      guard.position.y = 0.14;
      rig.weaponSlotGroup.add(guard);
      const blade = new THREE.Mesh(createBeveledSwordBlade(1.48, 0.082, 0.036, 0.016), rig.weaponEdgeMat);
      blade.position.y = 0.16;
      blade.castShadow = true;
      rig.weaponSlotGroup.add(blade);
      rig.weaponEdgeMat.color.setHex(0x4c1d95);
      rig.weaponEdgeMat.emissive.setHex(0xa855f7);
      rig.weaponEdgeMat.emissiveIntensity = 0.8;
      rig.weaponTip.position.set(0, 1.66, 0);
    } else if (weaponKey === 'malakor_blade') {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.056, 0.065), rig.brassMat);
      cross.position.y = 0.16;
      rig.weaponSlotGroup.add(cross);
      const blade = new THREE.Mesh(createBeveledSwordBlade(1.56, 0.14, 0.08, 0.024), rig.weaponEdgeMat);
      blade.position.y = 0.18;
      blade.castShadow = true;
      rig.weaponSlotGroup.add(blade);
      rig.weaponEdgeMat.color.setHex(0x44403c);
      rig.weaponEdgeMat.emissive.setHex(0xf59e0b);
      rig.weaponEdgeMat.emissiveIntensity = 0.72;
      rig.weaponTip.position.set(0, 1.76, 0);
    } else if (weaponKey === 'ignis_blade') {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.052, 0.062), rig.brassMat);
      cross.position.y = 0.16;
      rig.weaponSlotGroup.add(cross);
      const blade = new THREE.Mesh(createBeveledSwordBlade(1.54, 0.13, 0.072, 0.022), rig.weaponEdgeMat);
      blade.position.y = 0.18;
      blade.castShadow = true;
      rig.weaponSlotGroup.add(blade);
      rig.weaponEdgeMat.color.setHex(0x431407);
      rig.weaponEdgeMat.emissive.setHex(0xf97316);
      rig.weaponEdgeMat.emissiveIntensity = 1.1;
      rig.weaponTip.position.set(0, 1.74, 0);
    } else if (weaponKey === 'drakath_blade') {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.052, 0.062), rig.brassMat);
      cross.position.y = 0.16;
      rig.weaponSlotGroup.add(cross);
      const blade = new THREE.Mesh(createBeveledSwordBlade(1.56, 0.135, 0.072, 0.022), rig.weaponEdgeMat);
      blade.position.y = 0.18;
      blade.castShadow = true;
      rig.weaponSlotGroup.add(blade);
      rig.weaponEdgeMat.color.setHex(0x3f1d24);
      rig.weaponEdgeMat.emissive.setHex(0xef4444);
      rig.weaponEdgeMat.emissiveIntensity = 0.95;
      rig.weaponTip.position.set(0, 1.76, 0);
    } else if (weaponKey === 'aurelius_blade') {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.06), rig.brassMat);
      cross.position.y = 0.16;
      rig.weaponSlotGroup.add(cross);
      const cleaver = new THREE.Shape();
      cleaver.moveTo(-0.075, 0);
      cleaver.lineTo(0.075, 0);
      cleaver.lineTo(0.095, 1.18);
      cleaver.lineTo(0.15, 1.38);
      cleaver.lineTo(0.01, 1.56);
      cleaver.lineTo(-0.09, 1.34);
      cleaver.closePath();
      const geo = new THREE.ExtrudeGeometry(cleaver, {
        depth: 0.022,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.012,
        bevelSegments: 2,
      });
      geo.translate(0, 0, -0.011);
      const blade = new THREE.Mesh(geo, rig.weaponEdgeMat);
      blade.position.y = 0.18;
      blade.castShadow = true;
      rig.weaponSlotGroup.add(blade);
      rig.weaponEdgeMat.color.setHex(0xf1f5f9);
      rig.weaponEdgeMat.emissive.setHex(0xdc2626);
      rig.weaponEdgeMat.emissiveIntensity = 0.55;
      rig.weaponTip.position.set(0, 1.76, 0);
    } else if (weaponKey === 'santa_blade') {
      const furMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9, metalness: 0.04 });
      const candyRedMat = new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.25,
        roughness: 0.25,
        metalness: 0.35,
      });
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.055, 0.07), rig.brassMat);
      cross.position.y = 0.15;
      rig.weaponSlotGroup.add(cross);
      const furCollar = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.028, 7, 14), furMat);
      furCollar.rotation.x = Math.PI / 2;
      furCollar.position.y = 0.19;
      rig.weaponSlotGroup.add(furCollar);
      const blade = new THREE.Mesh(createBeveledSwordBlade(1.5, 0.13, 0.068, 0.022), rig.weaponEdgeMat);
      blade.position.y = 0.2;
      blade.castShadow = true;
      rig.weaponSlotGroup.add(blade);
      for (let i = 0; i < 4; i++) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.065, 0.045), candyRedMat);
        stripe.position.y = 0.4 + i * 0.28;
        stripe.rotation.z = 0.42;
        rig.weaponSlotGroup.add(stripe);
      }
      const bellPommel = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), rig.brassMat);
      bellPommel.position.y = -0.16;
      rig.weaponSlotGroup.add(bellPommel);
      rig.weaponEdgeMat.color.setHex(0xf8fafc);
      rig.weaponEdgeMat.emissive.setHex(0x38bdf8);
      rig.weaponEdgeMat.emissiveIntensity = 0.55;
      rig.weaponTip.position.set(0, 1.72, 0);
    } else if (weaponKey === 'rotmaw_blade') {
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x575b50, roughness: 0.9, metalness: 0.12 });
      const club = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.24, 0.12), stoneMat);
      club.position.y = 0.78;
      club.castShadow = true;
      const cross = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 12), rig.darkIronMat ?? rig.brassMat);
      cross.rotation.x = Math.PI / 2;
      cross.position.y = 0.22;
      rig.weaponSlotGroup.add(cross, club);
      rig.weaponEdgeMat.color.setHex(0x6b7a4a);
      rig.weaponEdgeMat.emissive.setHex(0x84cc16);
      rig.weaponEdgeMat.emissiveIntensity = 0.65;
      rig.weaponTip.position.set(0, 1.48, 0);
    } else if (weaponKey === 'morvath_blade') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.68, 8), rig.darkIronMat ?? rig.leatherMat);
      shaft.position.y = 0.74;
      const scytheShape = new THREE.Shape();
      scytheShape.moveTo(0, 0);
      scytheShape.quadraticCurveTo(0.42, 0.12, 0.72, -0.22);
      scytheShape.quadraticCurveTo(0.36, -0.02, 0, -0.14);
      scytheShape.closePath();
      const sGeo = new THREE.ExtrudeGeometry(scytheShape, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006 });
      const blade = new THREE.Mesh(sGeo, rig.weaponEdgeMat);
      blade.position.set(0, 1.48, -0.009);
      blade.castShadow = true;
      rig.weaponSlotGroup.add(shaft, blade);
      rig.weaponEdgeMat.color.setHex(0xccfbf1);
      rig.weaponEdgeMat.emissive.setHex(0x14b8a6);
      rig.weaponEdgeMat.emissiveIntensity = 0.95;
      rig.weaponTip.position.set(0.6, 1.38, 0);
    } else if (weaponKey === 'tharok_blade') {
      const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 1.32, 8), rig.brassMat);
      haft.position.y = 0.6;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.24), rig.weaponEdgeMat);
      head.position.y = 1.24;
      head.castShadow = true;
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 6, 14), rig.brassMat);
      coil.rotation.x = Math.PI / 2;
      coil.position.y = 1.24;
      rig.weaponSlotGroup.add(haft, head, coil);
      rig.weaponEdgeMat.color.setHex(0x475569);
      rig.weaponEdgeMat.emissive.setHex(0x38bdf8);
      rig.weaponEdgeMat.emissiveIntensity = 1.1;
      rig.weaponTip.position.set(0, 1.44, 0);
    } else if (weaponKey === 'sylvara_blade') {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.06), rig.brassMat);
      cross.position.y = 0.14;
      const blade = new THREE.Mesh(createBeveledSwordBlade(1.5, 0.075, 0.034, 0.014), rig.weaponEdgeMat);
      blade.position.y = 0.16;
      blade.castShadow = true;
      rig.weaponSlotGroup.add(cross, blade);
      rig.weaponEdgeMat.color.setHex(0x34d399);
      rig.weaponEdgeMat.emissive.setHex(0x10b981);
      rig.weaponEdgeMat.emissiveIntensity = 0.85;
      rig.weaponTip.position.set(0, 1.68, 0);
    } else if (weaponKey === 'solaris_blade') {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.056, 0.07), rig.brassMat);
      cross.position.y = 0.16;
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.016, 6, 18), rig.brassMat);
      halo.position.y = 0.24;
      const blade = new THREE.Mesh(createBeveledSwordBlade(1.64, 0.145, 0.072, 0.022), rig.weaponEdgeMat);
      blade.position.y = 0.18;
      blade.castShadow = true;
      rig.weaponSlotGroup.add(cross, halo, blade);
      rig.weaponEdgeMat.color.setHex(0xfef9c3);
      rig.weaponEdgeMat.emissive.setHex(0xfbbf24);
      rig.weaponEdgeMat.emissiveIntensity = 1.25;
      rig.weaponTip.position.set(0, 1.84, 0);
    } else if (weaponKey === 'minigun') {
      const gunIron = rig.darkIronMat ?? rig.leatherMat;
      // Breech & receiver housing
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.36, 0.22), gunIron);
      receiver.position.set(0, 0.26, 0.04);
      receiver.castShadow = true;
      rig.weaponSlotGroup.add(receiver);

      // Top carry handle
      const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.04), rig.brassMat);
      handleBar.position.set(0, 0.32, 0.21);
      rig.weaponSlotGroup.add(handleBar);
      const handleStrut = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.14), rig.brassMat);
      handleStrut.position.set(0, 0.41, 0.15);
      rig.weaponSlotGroup.add(handleStrut);

      // Underslung brass ammo drum
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.18, 16), rig.brassMat);
      drum.rotation.z = Math.PI / 2;
      drum.position.set(0, 0.28, -0.15);
      drum.castShadow = true;
      rig.weaponSlotGroup.add(drum);

      // Rotary 6-barrel cluster
      const barrelsGroup = new THREE.Group();
      barrelsGroup.position.set(0, 0.44, 0.04);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const barrel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.017, 0.017, 0.88, 8),
          rig.weaponEdgeMat
        );
        barrel.position.set(Math.cos(ang) * 0.052, 0.44, Math.sin(ang) * 0.052);
        barrel.castShadow = true;
        barrelsGroup.add(barrel);
      }
      const clampMid = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.055, 14), rig.brassMat);
      clampMid.position.y = 0.36;
      const clampMuzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 14), rig.brassMat);
      clampMuzzle.position.y = 0.78;
      barrelsGroup.add(clampMid, clampMuzzle);

      rig.weaponSlotGroup.add(barrelsGroup);
      rig.minigunBarrelsGroup = barrelsGroup;

      rig.weaponEdgeMat.color.setHex(0x64748b);
      rig.weaponEdgeMat.emissive.setHex(0xf59e0b);
      rig.weaponEdgeMat.emissiveIntensity = 0.55;
      rig.weaponTip.position.set(0, 1.36, 0.04);
    } else {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.036, 0.05), rig.brassMat);
      cross.position.y = 0.13;
      rig.weaponSlotGroup.add(cross);
      const blade = new THREE.Mesh(createBeveledSwordBlade(1.22, 0.072, 0.042, 0.014), rig.weaponEdgeMat);
      blade.position.y = 0.15;
      blade.castShadow = true;
      rig.weaponSlotGroup.add(blade);
      rig.weaponEdgeMat.color.setHex(0xe2e8f0);
      rig.weaponEdgeMat.emissive.setHex(0x1e293b);
      rig.weaponEdgeMat.emissiveIntensity = 0.15;
      rig.weaponTip.position.set(0, 1.38, 0);
    }
  }

  // 3. Rebuild Shield Mesh
  if (rig.shieldSlotGroup && rig.darkIronMat && rig.brassMat && rig.steelMat) {
    clearGroupGeometries(rig.shieldSlotGroup);

    if (shieldKey === 'buckler' || shieldKey === 'nyxara_shield') {
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.23, 0.23, 0.03, 18),
        shieldKey === 'nyxara_shield' ? rig.darkIronMat : rig.steelMat
      );
      disc.rotation.z = Math.PI / 2;
      disc.castShadow = true;
      const boss = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), rig.brassMat);
      boss.position.x = -0.025;
      boss.scale.set(0.65, 1, 1);
      rig.shieldSlotGroup.add(disc, boss);
    } else if (
      shieldKey === 'kite' ||
      shieldKey === 'seraphina_shield' ||
      shieldKey === 'malakor_shield' ||
      shieldKey === 'drakath_shield' ||
      shieldKey === 'aurelius_shield' ||
      shieldKey === 'santa_shield' ||
      shieldKey === 'rotmaw_shield' ||
      shieldKey === 'morvath_shield' ||
      shieldKey === 'tharok_shield' ||
      shieldKey === 'sylvara_shield' ||
      shieldKey === 'solaris_shield'
    ) {
      const shape = new THREE.Shape();
      const isLarge =
        shieldKey === 'aurelius_shield' ||
        shieldKey === 'malakor_shield' ||
        shieldKey === 'santa_shield' ||
        shieldKey === 'rotmaw_shield' ||
        shieldKey === 'tharok_shield' ||
        shieldKey === 'solaris_shield';
      const w = isLarge ? 0.31 : 0.27;
      const topY = isLarge ? 0.48 : 0.42;
      const botY = isLarge ? -0.58 : -0.52;
      shape.moveTo(-w, topY);
      shape.lineTo(w, topY);
      shape.lineTo(w * 0.88, -0.02);
      shape.lineTo(0, botY);
      shape.lineTo(-w * 0.88, -0.02);
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.04,
        bevelEnabled: true,
        bevelThickness: 0.018,
        bevelSize: 0.018,
        bevelSegments: 2,
      });
      geo.center();
      const bodyMat =
        shieldKey === 'malakor_shield'
          ? rig.darkIronMat
          : shieldKey === 'santa_shield'
          ? new THREE.MeshStandardMaterial({ color: 0xb91c1c, metalness: 0.35, roughness: 0.42 })
          : shieldKey === 'rotmaw_shield'
          ? new THREE.MeshStandardMaterial({ color: 0x4b5544, metalness: 0.14, roughness: 0.88 })
          : shieldKey === 'morvath_shield'
          ? new THREE.MeshStandardMaterial({ color: 0x0f766e, metalness: 0.45, roughness: 0.38 })
          : shieldKey === 'tharok_shield'
          ? new THREE.MeshStandardMaterial({ color: 0x1e3a5f, metalness: 0.72, roughness: 0.28 })
          : shieldKey === 'sylvara_shield'
          ? new THREE.MeshStandardMaterial({ color: 0x14532d, metalness: 0.18, roughness: 0.72 })
          : shieldKey === 'solaris_shield'
          ? new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.88, roughness: 0.18 })
          : rig.steelMat;
      const kiteMesh = new THREE.Mesh(geo, bodyMat);
      kiteMesh.rotation.y = -Math.PI / 2;
      kiteMesh.castShadow = true;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.84, 0.042), rig.brassMat);
      trim.position.set(-0.032, -0.02, 0);
      const boss = new THREE.Mesh(new THREE.DodecahedronGeometry(0.075, 0), rig.brassMat);
      boss.position.set(-0.04, 0.08, 0);
      boss.scale.set(0.55, 1, 1);
      rig.shieldSlotGroup.add(kiteMesh, trim, boss);
      if (shieldKey === 'santa_shield') {
        const furMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9, metalness: 0.04 });
        const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.055, 0.56), furMat);
        crossH.position.set(-0.034, 0.08, 0);
        const topRim = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.07, 0.64), furMat);
        topRim.position.set(-0.024, 0.45, 0);
        rig.shieldSlotGroup.add(crossH, topRim);
      }
    } else {
      const shieldShape = new THREE.Shape();
      shieldShape.moveTo(-0.24, 0.34);
      shieldShape.lineTo(0.24, 0.34);
      shieldShape.lineTo(0.22, -0.04);
      shieldShape.lineTo(0, -0.4);
      shieldShape.lineTo(-0.22, -0.04);
      shieldShape.closePath();
      const shieldGeo = new THREE.ExtrudeGeometry(shieldShape, {
        depth: 0.036,
        bevelEnabled: true,
        bevelThickness: 0.016,
        bevelSize: 0.016,
        bevelSegments: 2,
      });
      shieldGeo.center();
      const shieldMesh = new THREE.Mesh(
        shieldGeo,
        shieldKey === 'ignis_shield' ? rig.darkIronMat : rig.darkIronMat
      );
      shieldMesh.rotation.y = -Math.PI / 2;
      shieldMesh.castShadow = true;
      const shieldBoss = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 10), rig.brassMat);
      shieldBoss.position.x = -0.035;
      shieldBoss.scale.set(0.55, 1, 1);
      const stripeV = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.56, 0.035), rig.brassMat);
      stripeV.position.set(-0.028, -0.02, 0);
      const stripeH = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.035, 0.38), rig.brassMat);
      stripeH.position.set(-0.028, 0.08, 0);
      rig.shieldSlotGroup.add(shieldMesh, shieldBoss, stripeV, stripeH);
    }
  }

  // 4. Rebuild Slung Bow Mesh on Knight's Back
  if (rig.bowSlotGroup && rig.brassMat && rig.leatherMat && rig.steelMat) {
    clearGroupGeometries(rig.bowSlotGroup);
    const bowMat =
      bowKey === 'aurelius_bow' ||
      bowKey === 'seraphina_bow' ||
      bowKey === 'santa_bow' ||
      bowKey === 'morvath_bow' ||
      bowKey === 'rotmaw_bow'
        ? rig.steelMat
        : bowKey === 'malakor_bow' ||
          bowKey === 'ignis_bow' ||
          bowKey === 'nyxara_bow' ||
          bowKey === 'drakath_bow' ||
          bowKey === 'tharok_bow' ||
          bowKey === 'solaris_bow'
        ? rig.brassMat
        : rig.leatherMat;

    const stave = new THREE.Mesh(
      new THREE.TorusGeometry(0.52, 0.024, 6, 16, Math.PI * 0.86),
      bowMat
    );
    stave.rotation.z = -Math.PI * 0.43;
    stave.position.x = -0.24;
    stave.castShadow = true;
    rig.bowSlotGroup.add(stave);

    const stringBar = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.98, 4), rig.brassMat);
    stringBar.position.x = 0.08;
    rig.bowSlotGroup.add(stringBar);

    const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.038, 0.42, 8), rig.leatherMat);
    quiver.position.set(-0.08, -0.04, -0.05);
    quiver.rotation.z = 0.3;
    rig.bowSlotGroup.add(quiver);
  }
}

export function buildArrowMesh(colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const shaftMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: colorHex,
    emissiveIntensity: 1.4,
    roughness: 0.25,
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.9, 6), shaftMat);
  shaft.rotation.x = Math.PI / 2;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 5), shaftMat);
  tip.rotation.x = Math.PI / 2;
  tip.position.z = 0.5;
  g.add(shaft, tip);
  return g;
}

export function buildBulletTracerMesh(colorHex = 0xfbbf24): THREE.Group {
  const g = new THREE.Group();
  const tracerMat = new THREE.MeshBasicMaterial({ color: colorHex });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.018, 0.72, 6), tracerMat);
  core.rotation.x = Math.PI / 2;
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), tracerMat);
  tip.position.z = 0.36;
  g.add(core, tip);
  return g;
}

export function buildBossModel(config: BossConfig, textures: ProceduralTextureSet): CharacterRig {
  if (config.id === 'drakath') {
    return buildDragonRiderBossModel(config, textures);
  }
  if (config.id === 'santa') {
    return buildSantaBossModel(config, textures);
  }
  if (config.id === 'rotmaw') {
    return buildRotmawZombieBossModel(config, textures);
  }
  if (config.id === 'morvath') {
    return buildMorvathLichBossModel(config, textures);
  }
  if (config.id === 'tharok') {
    return buildTharokStormBossModel(config, textures);
  }
  if (config.id === 'sylvara') {
    return buildSylvaraDryadBossModel(config, textures);
  }
  if (config.id === 'solaris') {
    return buildSolarisAstralBossModel(config, textures);
  }
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const primaryMat = new THREE.MeshPhysicalMaterial({
    color: config.primaryColor,
    map: textures.steelAlbedo,
    normalMap: textures.steelNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: textures.steelRoughness,
    metalness: 0.9,
    roughness: 0.28,
    clearcoat: 0.22,
    clearcoatRoughness: 0.35,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: config.trimColor,
    metalness: 0.95,
    roughness: 0.2,
  });

  const chainmailMat = new THREE.MeshStandardMaterial({
    map: textures.chainmailAlbedo,
    normalMap: textures.chainmailNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    metalness: 0.78,
    roughness: 0.5,
  });

  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x1a1413,
    metalness: 0.06,
    roughness: 0.9,
  });

  const cloakMat = new THREE.MeshStandardMaterial({
    color:
      config.id === 'vaelen'
        ? 0x3b0b16
        : config.id === 'seraphina'
        ? 0x1a2847
        : config.id === 'nyxara'
        ? 0x26153d
        : config.id === 'ignis'
        ? 0x3b1208
        : config.id === 'aurelius'
        ? 0x6b111a
        : 0x2b1b10,
    map: textures.clothAlbedo,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    metalness: 0.04,
    roughness: 0.92,
    side: THREE.DoubleSide,
  });

  const eyeGlowMat = new THREE.MeshStandardMaterial({
    color: config.emissiveColor,
    emissive: config.emissiveColor,
    emissiveIntensity: 2.3,
    roughness: 0.2,
  });

  const weaponEdgeMat = new THREE.MeshStandardMaterial({
    color: config.id === 'seraphina' ? 0xedf2f7 : 0xa3b1c6,
    map: textures.steelAlbedo,
    normalMap: textures.steelNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    metalness: 0.96,
    roughness: 0.16,
    emissive: config.emissiveColor,
    emissiveIntensity: 0.28,
  });

  const leftLegRig = makeArticulatedLeg(-0.19, primaryMat, leatherMat, trimMat, 1.15);
  const rightLegRig = makeArticulatedLeg(0.19, primaryMat, leatherMat, trimMat, 1.15);
  bodyPivot.add(leftLegRig.hip, rightLegRig.hip);

  // Sculpted Torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.98, 0);
  bodyPivot.add(torso);

  const mailSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.4, 14), chainmailMat);
  mailSkirt.position.y = -0.02;
  mailSkirt.castShadow = true;
  torso.add(mailSkirt);

  const chestPts = [
    new THREE.Vector2(0.22, 0.12),
    new THREE.Vector2(0.27, 0.28),
    new THREE.Vector2(0.35, 0.48),
    new THREE.Vector2(0.3, 0.64),
    new THREE.Vector2(0.18, 0.7),
  ];
  const chest = new THREE.Mesh(new THREE.LatheGeometry(chestPts, 16), primaryMat);
  chest.scale.set(1.12, 1, 0.86);
  chest.castShadow = true;
  torso.add(chest);

  const chestTrim = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.028, 8, 18), trimMat);
  chestTrim.rotation.x = Math.PI / 2;
  chestTrim.position.y = 0.49;
  chestTrim.scale.set(1.15, 0.88, 1);
  torso.add(chestTrim);

  // Golden Lion Chestplate Relief & Layered Tassets for Aurelius
  if (config.id === 'aurelius') {
    const lionHead = new THREE.Mesh(new THREE.DodecahedronGeometry(0.125, 0), trimMat);
    lionHead.position.set(0, 0.44, 0.27);
    lionHead.scale.set(1.05, 1.15, 0.72);
    lionHead.castShadow = true;
    torso.add(lionHead);

    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const maneSpike = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.2, 5), trimMat);
      maneSpike.position.set(Math.cos(ang) * 0.145, 0.44 + Math.sin(ang) * 0.145, 0.245);
      maneSpike.rotation.z = ang - Math.PI / 2;
      maneSpike.rotation.x = 0.22;
      torso.add(maneSpike);
    }

    for (const side of [-1, 1]) {
      const tassetPlate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.18), primaryMat);
      tassetPlate.position.set(side * 0.22, 0.04, 0.08);
      tassetPlate.rotation.z = side * 0.2;
      const tassetTrim = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.04, 0.195), trimMat);
      tassetTrim.position.set(side * 0.22, -0.07, 0.08);
      tassetTrim.rotation.z = side * 0.2;
      torso.add(tassetPlate, tassetTrim);
    }

    // Triple Knee-Claw Spikes on Armored Greaves
    for (const kneeGroup of [leftLegRig.knee, rightLegRig.knee]) {
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.17, 5), trimMat);
        claw.position.set(c * 0.04, -0.07, 0.12);
        claw.rotation.x = Math.PI * 0.88;
        kneeGroup.add(claw);
      }
    }
  }

  // Tattered War Cloak
  const cloakGeo = new THREE.PlaneGeometry(0.8, 1.4, 8, 10);
  const cPos = cloakGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const y = cPos.getY(i);
    const x = cPos.getX(i);
    const taper = 1 + (0.7 - y) * 0.34;
    cPos.setX(i, x * taper);
    cPos.setZ(i, Math.sin(x * 6) * 0.04);
  }
  cloakGeo.computeVertexNormals();
  cloakGeo.translate(0, -0.7, 0);
  const cloak = new THREE.Mesh(cloakGeo, cloakMat);
  cloak.position.set(0, 0.64, -0.25);
  cloak.rotation.x = 0.16;
  cloak.castShadow = true;
  torso.add(cloak);

  // Boss Head & Iconic Helm
  const head = new THREE.Group();
  head.position.set(0, 0.76, 0);
  torso.add(head);

  const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.19, 0.36, 14), primaryMat);
  helm.position.y = 0.12;
  helm.castShadow = true;
  head.add(helm);

  const faceMask = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.18, 6), trimMat);
  faceMask.rotation.x = Math.PI / 2;
  faceMask.position.set(0, 0.09, 0.14);
  faceMask.scale.set(0.95, 1, 0.6);
  head.add(faceMask);

  const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.025, 0.05), eyeGlowMat);
  eyes.position.set(0, 0.14, 0.165);
  head.add(eyes);

  if (config.id === 'vaelen') {
    const hornGeo = new THREE.ConeGeometry(0.055, 0.44, 8);
    const lHorn = new THREE.Mesh(hornGeo, trimMat);
    lHorn.position.set(-0.17, 0.31, 0);
    lHorn.rotation.z = 0.52;
    const rHorn = new THREE.Mesh(hornGeo, trimMat);
    rHorn.position.set(0.17, 0.31, 0);
    rHorn.rotation.z = -0.52;
    head.add(lHorn, rHorn);
  } else if (config.id === 'seraphina') {
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(0.08, 0.38);
    wingShape.lineTo(-0.06, 0.28);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008 });
    const lWing = new THREE.Mesh(wingGeo, trimMat);
    lWing.position.set(-0.17, 0.18, -0.04);
    lWing.rotation.set(-0.25, -0.4, 0.3);
    const rWing = new THREE.Mesh(wingGeo, trimMat);
    rWing.position.set(0.17, 0.18, -0.04);
    rWing.rotation.set(-0.25, 0.4, -0.3);
    head.add(lWing, rWing);
  } else if (config.id === 'nyxara') {
    // Crescent Lunar Crest Helm + Slung Umbral Bow on Back
    const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.026, 6, 16, Math.PI * 1.2), trimMat);
    crescent.position.set(0, 0.34, 0.04);
    crescent.rotation.z = -Math.PI * 0.1;
    head.add(crescent);
    const bossBow = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.028, 6, 16, Math.PI * 0.9), trimMat);
    bossBow.position.set(0.05, 0.36, -0.3);
    bossBow.rotation.z = -Math.PI * 0.45;
    torso.add(bossBow);
  } else if (config.id === 'ignis') {
    // Furnace-Grate Executioner Crown + Glowing Shoulder Kilns
    const crownRim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.12, 8), trimMat);
    crownRim.position.set(0, 0.28, 0);
    head.add(crownRim);
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const bladeHorn = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.34, 5), trimMat);
      bladeHorn.position.set(Math.cos(ang) * 0.17, 0.36, Math.sin(ang) * 0.17);
      head.add(bladeHorn);
    }
  } else if (config.id === 'aurelius') {
    // Tall Swept Golden Paladin Horns + Central Crown Crest
    const lHorn = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.48, 6), trimMat);
    lHorn.position.set(-0.14, 0.38, 0.02);
    lHorn.rotation.set(-0.12, 0, 0.32);
    const rHorn = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.48, 6), trimMat);
    rHorn.position.set(0.14, 0.38, 0.02);
    rHorn.rotation.set(-0.12, 0, -0.32);
    const crownCrest = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 6), trimMat);
    crownCrest.position.set(0, 0.35, 0.07);
    const browCrown = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.02, 6, 14), trimMat);
    browCrown.rotation.x = Math.PI / 2;
    browCrown.position.y = 0.23;
    head.add(lHorn, rHorn, crownCrest, browCrown);
  } else {
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.22, 6), trimMat);
      spike.position.set(Math.cos(ang) * 0.15, 0.36, Math.sin(ang) * 0.15);
      head.add(spike);
    }
  }

  // Articulated Boss Arms
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.45, 0.62, 0);

    const pauldron = new THREE.Mesh(
      new THREE.SphereGeometry(config.id === 'malakor' ? 0.23 : 0.18, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.65),
      primaryMat
    );
    pauldron.rotation.z = -side * 0.38;
    pauldron.castShadow = true;
    arm.add(pauldron);

    const paulTrim = new THREE.Mesh(
      new THREE.TorusGeometry(config.id === 'malakor' ? 0.21 : 0.17, 0.024, 6, 14),
      trimMat
    );
    paulTrim.rotation.x = Math.PI / 2;
    paulTrim.position.y = -0.02;
    arm.add(paulTrim);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.088, 0.3, 10), chainmailMat);
    upper.position.y = -0.17;
    upper.castShadow = true;
    arm.add(upper);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.28, 10), primaryMat);
    lower.position.y = -0.44;
    lower.castShadow = true;
    arm.add(lower);

    return arm;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm, rightArm);

  // Aurelius: Triple Golden Pauldron Spires & Towering Ivory-Gold Greatshield on Left Arm
  if (config.id === 'aurelius') {
    for (let s = -1; s <= 1; s++) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.42 - Math.abs(s) * 0.08, 6), trimMat);
      spire.position.set(-0.08 + s * 0.03, 0.24, s * 0.09);
      spire.rotation.z = 0.26;
      leftArm.add(spire);
    }

    const greatShieldPivot = new THREE.Group();
    greatShieldPivot.position.set(-0.16, -0.34, 0.16);
    greatShieldPivot.rotation.y = 0.38;
    leftArm.add(greatShieldPivot);

    const shieldShape = new THREE.Shape();
    shieldShape.moveTo(0, 0.68);
    shieldShape.lineTo(0.36, 0.56);
    shieldShape.lineTo(0.42, 0.12);
    shieldShape.lineTo(0.32, -0.44);
    shieldShape.lineTo(0, -0.78);
    shieldShape.lineTo(-0.32, -0.44);
    shieldShape.lineTo(-0.42, 0.12);
    shieldShape.lineTo(-0.36, 0.56);
    shieldShape.closePath();

    const shieldGeo = new THREE.ExtrudeGeometry(shieldShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.024,
      bevelSegments: 2,
    });
    shieldGeo.center();
    const shieldBody = new THREE.Mesh(shieldGeo, primaryMat);
    shieldBody.rotation.y = -Math.PI / 2;
    shieldBody.castShadow = true;

    const crimsonMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      metalness: 0.45,
      roughness: 0.38,
    });
    const shieldTrimV = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.32, 0.055), trimMat);
    shieldTrimV.position.set(-0.045, 0, 0);
    const shieldInlay = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.96, 0.48), crimsonMat);
    shieldInlay.position.set(-0.035, 0.02, 0);
    const shieldLionBoss = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), trimMat);
    shieldLionBoss.position.set(-0.06, 0.08, 0);
    shieldLionBoss.scale.set(0.55, 1.1, 1);

    greatShieldPivot.add(shieldBody, shieldInlay, shieldTrimV, shieldLionBoss);
  }

  // Boss Signature Sculpted Weapon
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.54, 0.08);
  weaponPivot.rotation.x = Math.PI * 0.44;
  rightArm.add(weaponPivot);

  const weaponBase = new THREE.Object3D();
  const weaponTip = new THREE.Object3D();

  if (config.id === 'vaelen') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.38, 8), leatherMat);
    weaponPivot.add(handle);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.055, 0.07), trimMat);
    guard.position.y = 0.21;
    weaponPivot.add(guard);

    const bladeGeo = createBeveledSwordBlade(1.75, 0.14, 0.075, 0.024);
    const blade = new THREE.Mesh(bladeGeo, weaponEdgeMat);
    blade.position.y = 0.24;
    blade.castShadow = true;
    weaponPivot.add(blade);
    weaponBase.position.set(0, 0.28, 0);
    weaponTip.position.set(0, 1.98, 0);
  } else if (config.id === 'seraphina') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 2.25, 10), leatherMat);
    pole.position.y = 0.72;
    pole.castShadow = true;
    weaponPivot.add(pole);

    const spearGeo = createBeveledSwordBlade(0.45, 0.07, 0.02, 0.015);
    const spear = new THREE.Mesh(spearGeo, weaponEdgeMat);
    spear.position.y = 1.82;
    weaponPivot.add(spear);

    // Sculpted Crescent Halberd Axe Head
    const axeShape = new THREE.Shape();
    axeShape.moveTo(0.02, -0.24);
    axeShape.quadraticCurveTo(0.38, -0.15, 0.36, 0.26);
    axeShape.quadraticCurveTo(0.16, 0.06, 0.02, 0.18);
    axeShape.closePath();
    const axeGeo = new THREE.ExtrudeGeometry(axeShape, {
      depth: 0.02,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    axeGeo.translate(0, 0, -0.01);
    const axeHead = new THREE.Mesh(axeGeo, weaponEdgeMat);
    axeHead.position.set(0.02, 1.56, 0);
    axeHead.castShadow = true;
    weaponPivot.add(axeHead);
    weaponBase.position.set(0, 1.2, 0);
    weaponTip.position.set(0, 2.22, 0);
  } else if (config.id === 'nyxara') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.032, 0.38, 8), leatherMat);
    weaponPivot.add(handle);
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 6, 12, Math.PI), trimMat);
    guard.position.y = 0.2;
    weaponPivot.add(guard);
    const blade = new THREE.Mesh(createBeveledSwordBlade(1.85, 0.105, 0.045, 0.02), weaponEdgeMat);
    blade.position.y = 0.23;
    blade.castShadow = true;
    weaponPivot.add(blade);
    weaponBase.position.set(0, 0.26, 0);
    weaponTip.position.set(0, 2.08, 0);
  } else if (config.id === 'ignis') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 0.44, 8), leatherMat);
    weaponPivot.add(handle);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.07, 0.085), trimMat);
    guard.position.y = 0.24;
    weaponPivot.add(guard);
    const blade = new THREE.Mesh(createBeveledSwordBlade(1.92, 0.175, 0.095, 0.028), weaponEdgeMat);
    blade.position.y = 0.27;
    blade.castShadow = true;
    weaponPivot.add(blade);
    weaponBase.position.set(0, 0.3, 0);
    weaponTip.position.set(0, 2.18, 0);
  } else if (config.id === 'aurelius') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.46, 8), leatherMat);
    weaponPivot.add(handle);

    const pommel = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.16, 6), trimMat);
    pommel.rotation.x = Math.PI;
    pommel.position.y = -0.26;
    weaponPivot.add(pommel);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.08), trimMat);
    guard.position.y = 0.24;
    weaponPivot.add(guard);

    // Cleaver-Tipped Broad Greatsword Silhouette matching reference art
    const cleaverShape = new THREE.Shape();
    cleaverShape.moveTo(-0.11, 0);
    cleaverShape.lineTo(0.11, 0);
    cleaverShape.lineTo(0.135, 1.48);
    cleaverShape.lineTo(0.22, 1.72);
    cleaverShape.lineTo(0.02, 1.94);
    cleaverShape.lineTo(-0.125, 1.66);
    cleaverShape.closePath();

    const bladeGeo = new THREE.ExtrudeGeometry(cleaverShape, {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.016,
      bevelSegments: 2,
    });
    bladeGeo.translate(0, 0, -0.015);
    const blade = new THREE.Mesh(bladeGeo, weaponEdgeMat);
    blade.position.y = 0.26;
    blade.castShadow = true;
    weaponPivot.add(blade);

    const spineGold = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.55, 0.055), trimMat);
    spineGold.position.set(-0.095, 1.04, 0);
    const crimsonAccent = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.85, 0.052),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, metalness: 0.5, roughness: 0.35 })
    );
    crimsonAccent.position.set(0.02, 0.72, 0);
    weaponPivot.add(spineGold, crimsonAccent);

    weaponBase.position.set(0, 0.3, 0);
    weaponTip.position.set(0, 2.2, 0);
  } else {
    const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 1.9, 10), leatherMat);
    haft.position.y = 0.65;
    haft.castShadow = true;
    weaponPivot.add(haft);

    const hub = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.14), trimMat);
    hub.position.y = 1.44;
    weaponPivot.add(hub);

    // Bearded Double-Axe Head
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0.06, -0.12);
    bladeShape.quadraticCurveTo(0.46, -0.34, 0.44, 0.32);
    bladeShape.quadraticCurveTo(0.2, 0.16, 0.06, 0.14);
    bladeShape.closePath();
    const axeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.018,
      bevelSegments: 2,
    });
    axeGeo.translate(0, 0, -0.016);
    const rightBlade = new THREE.Mesh(axeGeo, weaponEdgeMat);
    rightBlade.position.set(0.04, 1.44, 0);
    rightBlade.castShadow = true;
    const leftBlade = new THREE.Mesh(axeGeo, weaponEdgeMat);
    leftBlade.position.set(-0.04, 1.44, 0);
    leftBlade.scale.x = -1;
    leftBlade.castShadow = true;
    weaponPivot.add(rightBlade, leftBlade);
    weaponBase.position.set(0, 1.1, 0);
    weaponTip.position.set(0, 1.85, 0);
  }

  weaponPivot.add(weaponBase, weaponTip);
  bodyPivot.scale.setScalar(config.scale);

  const contactShadow = makeContactShadow(textures, 0.92 * config.scale);
  root.add(contactShadow);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg: leftLegRig.hip,
    rightLeg: rightLegRig.hip,
    leftKnee: leftLegRig.knee,
    rightKnee: rightLegRig.knee,
    cloak,
    weaponPivot,
    weaponBase,
    weaponTip,
    weaponEdgeMat,
    eyeGlowMat,
    contactShadow,
  };
}

function buildSantaBossModel(config: BossConfig, textures: ProceduralTextureSet): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const velvetMat = new THREE.MeshPhysicalMaterial({
    color: 0x991b1b,
    map: textures.clothAlbedo,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    metalness: 0.08,
    roughness: 0.72,
    clearcoat: 0.12,
  });

  const furMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    metalness: 0.03,
    roughness: 0.94,
  });

  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x16161a,
    metalness: 0.25,
    roughness: 0.65,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.92,
    roughness: 0.22,
  });

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf1c2a0,
    metalness: 0.04,
    roughness: 0.72,
  });

  const cloakMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    map: textures.clothAlbedo,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    metalness: 0.04,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });

  const eyeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 2.5,
    roughness: 0.18,
  });

  const weaponEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    map: textures.steelAlbedo,
    normalMap: textures.steelNormal,
    normalScale: new THREE.Vector2(0.4, 0.4),
    metalness: 0.86,
    roughness: 0.18,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.35,
  });

  // Heavy winter boots & articulated legs
  const leftLegRig = makeArticulatedLeg(-0.22, velvetMat, bootMat, furMat, 1.12);
  const rightLegRig = makeArticulatedLeg(0.22, velvetMat, bootMat, furMat, 1.12);
  const lBootCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.14, 0.12, 12), furMat);
  lBootCuff.position.set(0, -0.14, 0);
  const rBootCuff = lBootCuff.clone();
  leftLegRig.knee.add(lBootCuff);
  rightLegRig.knee.add(rBootCuff);
  bodyPivot.add(leftLegRig.hip, rightLegRig.hip);

  // Jolly armored torso & fur-trimmed crimson coat
  const torso = new THREE.Group();
  torso.position.set(0, 0.96, 0);
  bodyPivot.add(torso);

  const coatSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.49, 0.56, 18), velvetMat);
  coatSkirt.position.y = -0.02;
  coatSkirt.castShadow = true;
  torso.add(coatSkirt);

  const skirtFur = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.068, 10, 22), furMat);
  skirtFur.rotation.x = Math.PI / 2;
  skirtFur.position.y = -0.29;
  torso.add(skirtFur);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), velvetMat);
  belly.position.set(0, 0.3, 0.08);
  belly.scale.set(1.06, 0.98, 1.04);
  belly.castShadow = true;
  torso.add(belly);

  const chestStrip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.86, 0.09), furMat);
  chestStrip.position.set(0, 0.22, 0.46);
  torso.add(chestStrip);

  // Black leather belt & giant gold buckle
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.055, 8, 22), bootMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.set(0, 0.16, 0.06);
  belt.scale.set(1.05, 1.02, 1);
  torso.add(belt);

  const buckleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.055), goldMat);
  buckleFrame.position.set(0, 0.16, 0.49);
  const buckleInner = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.06), bootMat);
  buckleInner.position.set(0, 0.16, 0.495);
  torso.add(buckleFrame, buckleInner);

  // Fluffy fur collar & crimson-gold mantle pauldrons
  const collarFur = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 10, 20), furMat);
  collarFur.rotation.x = Math.PI / 2;
  collarFur.position.y = 0.67;
  torso.add(collarFur);

  // Gift sack slung across back
  const sackMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.95, metalness: 0.02 });
  const sack = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), sackMat);
  sack.position.set(0.16, 0.42, -0.4);
  sack.scale.set(0.95, 1.25, 0.82);
  sack.castShadow = true;
  const sackTie = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.028, 7, 14), goldMat);
  sackTie.rotation.x = Math.PI / 2;
  sackTie.position.set(0.16, 0.84, -0.38);
  torso.add(sack, sackTie);

  // Flowing crimson Santa cloak
  const cloakShape = new THREE.Shape();
  cloakShape.moveTo(-0.38, 0);
  cloakShape.lineTo(0.38, 0);
  cloakShape.quadraticCurveTo(0.54, -0.82, 0.62, -1.32);
  cloakShape.quadraticCurveTo(0, -1.44, -0.62, -1.32);
  cloakShape.quadraticCurveTo(-0.54, -0.82, -0.38, 0);
  const cloak = new THREE.Mesh(new THREE.ShapeGeometry(cloakShape, 8), cloakMat);
  cloak.position.set(0, 0.66, -0.26);
  cloak.rotation.x = 0.14;
  cloak.castShadow = true;
  torso.add(cloak);

  // Head: warm face, glowing frosty eyes, snowy-white beard, mustache & tall Santa hat
  const head = new THREE.Group();
  head.position.set(0, 0.78, 0.02);
  torso.add(head);

  const face = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), skinMat);
  face.position.y = 0.15;
  face.castShadow = true;
  head.add(face);

  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(0.042, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xe57373, roughness: 0.55 })
  );
  nose.position.set(0, 0.14, 0.215);
  head.add(nose);

  const eyeGeo = new THREE.SphereGeometry(0.032, 8, 8);
  const lEye = new THREE.Mesh(eyeGeo, eyeGlowMat);
  lEye.position.set(-0.075, 0.19, 0.185);
  const rEye = lEye.clone();
  rEye.position.x = 0.075;
  head.add(lEye, rEye);

  // Thick snowy brows
  const browGeo = new THREE.BoxGeometry(0.09, 0.032, 0.04);
  const lBrow = new THREE.Mesh(browGeo, furMat);
  lBrow.position.set(-0.078, 0.235, 0.185);
  lBrow.rotation.z = 0.18;
  const rBrow = new THREE.Mesh(browGeo, furMat);
  rBrow.position.set(0.078, 0.235, 0.185);
  rBrow.rotation.z = -0.18;
  head.add(lBrow, rBrow);

  // Flowing beard & curled mustache
  const beardUpper = new THREE.Mesh(new THREE.SphereGeometry(0.235, 14, 12), furMat);
  beardUpper.position.set(0, 0.04, 0.11);
  beardUpper.scale.set(1.06, 0.85, 0.88);
  beardUpper.castShadow = true;
  const beardLower = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.42, 12), furMat);
  beardLower.rotation.x = Math.PI + 0.12;
  beardLower.position.set(0, -0.16, 0.15);
  beardLower.castShadow = true;
  const lStache = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.11, 6, 8), furMat);
  lStache.position.set(-0.085, 0.095, 0.21);
  lStache.rotation.z = 1.25;
  const rStache = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.11, 6, 8), furMat);
  rStache.position.set(0.085, 0.095, 0.21);
  rStache.rotation.z = -1.25;
  head.add(beardUpper, beardLower, lStache, rStache);

  // Iconic Santa Hat with white fur brim & bouncing pom-pom
  const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.068, 10, 20), furMat);
  hatBrim.rotation.x = Math.PI / 2;
  hatBrim.position.y = 0.28;
  hatBrim.castShadow = true;
  const hatBase = new THREE.Mesh(new THREE.ConeGeometry(0.225, 0.46, 16), velvetMat);
  hatBase.position.set(0, 0.49, -0.02);
  hatBase.rotation.x = -0.18;
  hatBase.castShadow = true;
  const hatTip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.36, 12), velvetMat);
  hatTip.position.set(0.12, 0.54, -0.22);
  hatTip.rotation.set(-1.35, 0.25, -0.45);
  const pomPom = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), furMat);
  pomPom.position.set(0.2, 0.46, -0.37);
  pomPom.castShadow = true;
  head.add(hatBrim, hatBase, hatTip, pomPom);

  // Arms with fur cuffs & dark leather gauntlets
  const buildSantaArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.47, 0.58, 0);
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), velvetMat);
    pauldron.scale.set(1.15, 0.85, 1.05);
    pauldron.castShadow = true;
    const pauldronTrim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.036, 8, 14), furMat);
    pauldronTrim.rotation.x = Math.PI / 2;
    pauldronTrim.position.y = -0.05;
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.1, 0.52, 12), velvetMat);
    sleeve.position.y = -0.28;
    sleeve.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.044, 8, 14), furMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.49;
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), bootMat);
    glove.position.y = -0.58;
    arm.add(pauldron, pauldronTrim, sleeve, cuff, glove);
    return arm;
  };

  const leftArm = buildSantaArm(-1);
  const rightArm = buildSantaArm(1);
  torso.add(leftArm, rightArm);

  // Sleighbell Greatshield on left arm
  const shieldPivot = new THREE.Group();
  shieldPivot.position.set(-0.18, -0.36, 0.1);
  shieldPivot.rotation.y = 0.25;
  leftArm.add(shieldPivot);

  const shShape = new THREE.Shape();
  shShape.moveTo(-0.34, 0.52);
  shShape.lineTo(0.34, 0.52);
  shShape.lineTo(0.32, -0.04);
  shShape.lineTo(0, -0.62);
  shShape.lineTo(-0.32, -0.04);
  shShape.closePath();
  const shGeo = new THREE.ExtrudeGeometry(shShape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  shGeo.center();
  const shMesh = new THREE.Mesh(shGeo, velvetMat);
  shMesh.rotation.y = -Math.PI / 2;
  shMesh.castShadow = true;
  const shRimTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.72), furMat);
  shRimTop.position.set(-0.02, 0.49, 0);
  const shCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.04, 0.08), furMat);
  shCrossV.position.set(-0.04, -0.02, 0);
  const shCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.62), furMat);
  shCrossH.position.set(-0.04, 0.1, 0);
  const shBell = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), goldMat);
  shBell.position.set(-0.07, 0.1, 0);
  shieldPivot.add(shMesh, shRimTop, shCrossV, shCrossH, shBell);

  // Giant Solstice Candy-Cleaver on right arm
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.54, 0.08);
  weaponPivot.rotation.x = Math.PI * 0.44;
  rightArm.add(weaponPivot);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.044, 0.44, 10), bootMat);
  const pommelBell = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), goldMat);
  pommelBell.position.y = -0.24;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.075, 0.09), goldMat);
  guard.position.y = 0.24;
  const furGuard = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.042, 8, 14), furMat);
  furGuard.rotation.x = Math.PI / 2;
  furGuard.position.y = 0.28;
  weaponPivot.add(grip, pommelBell, guard, furGuard);

  const cleaverShape = new THREE.Shape();
  cleaverShape.moveTo(-0.11, 0);
  cleaverShape.lineTo(0.11, 0);
  cleaverShape.lineTo(0.14, 1.38);
  cleaverShape.lineTo(0.24, 1.66);
  cleaverShape.lineTo(0.04, 1.88);
  cleaverShape.lineTo(-0.13, 1.62);
  cleaverShape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(cleaverShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.018,
    bevelSegments: 2,
  });
  bladeGeo.translate(0, 0, -0.018);
  const blade = new THREE.Mesh(bladeGeo, weaponEdgeMat);
  blade.position.y = 0.26;
  blade.castShadow = true;
  weaponPivot.add(blade);

  const candyRedMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x991b1b,
    emissiveIntensity: 0.32,
    roughness: 0.24,
    metalness: 0.35,
  });
  for (let i = 0; i < 5; i++) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.085, 0.068), candyRedMat);
    stripe.position.set(0.01, 0.5 + i * 0.29, 0);
    stripe.rotation.z = 0.44;
    weaponPivot.add(stripe);
  }

  const weaponBase = new THREE.Object3D();
  weaponBase.position.set(0, 0.3, 0);
  const weaponTip = new THREE.Object3D();
  weaponTip.position.set(0, 2.15, 0);
  weaponPivot.add(weaponBase, weaponTip);

  root.scale.setScalar(config.scale);
  const contactShadow = makeContactShadow(textures, 0.96 * config.scale);
  root.add(contactShadow);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg: leftLegRig.hip,
    rightLeg: rightLegRig.hip,
    leftKnee: leftLegRig.knee,
    rightKnee: rightLegRig.knee,
    cloak,
    weaponPivot,
    weaponBase,
    weaponTip,
    weaponEdgeMat,
    shieldPivot,
    eyeGlowMat,
    contactShadow,
  };
}

// 1. ROTMAW — THE COLOSSAL PLAGUE-ZOMBIE (Big Hulking Zombie Boss!)
function buildRotmawZombieBossModel(config: BossConfig, textures: ProceduralTextureSet): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0x556b3f,
    map: textures.clothAlbedo,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.86,
    metalness: 0.05,
  });

  const bruisedMat = new THREE.MeshStandardMaterial({
    color: 0x3b4231,
    roughness: 0.9,
    metalness: 0.06,
  });

  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xd6d3be,
    roughness: 0.62,
    metalness: 0.08,
  });

  const ragMat = new THREE.MeshStandardMaterial({
    color: 0x3a2f24,
    map: textures.clothAlbedo,
    roughness: 0.95,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x3e4046,
    roughness: 0.55,
    metalness: 0.78,
  });

  const eyeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xd9f99d,
    emissive: 0x84cc16,
    emissiveIntensity: 3.1,
    roughness: 0.15,
  });

  const weaponEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x62675a,
    map: textures.steelAlbedo,
    roughness: 0.78,
    metalness: 0.25,
    emissive: 0x65a30d,
    emissiveIntensity: 0.45,
  });

  const leftLegRig = makeArticulatedLeg(-0.24, skinMat, ragMat, ironMat, 1.12);
  const rightLegRig = makeArticulatedLeg(0.24, skinMat, ragMat, ironMat, 1.12);
  bodyPivot.add(leftLegRig.hip, rightLegRig.hip);

  // Massive hunched zombie torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.96, 0.05);
  torso.rotation.x = 0.14;
  bodyPivot.add(torso);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 14), skinMat);
  belly.position.set(0, 0.22, 0.1);
  belly.scale.set(1.12, 0.95, 1.08);
  belly.castShadow = true;
  torso.add(belly);

  const hunch = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), bruisedMat);
  hunch.position.set(0, 0.56, -0.06);
  hunch.scale.set(1.18, 0.92, 1.05);
  hunch.castShadow = true;
  torso.add(hunch);

  // Exposed pale ribcage bones jutting from chest
  for (let i = 0; i < 4; i++) {
    const ribL = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.028, 6, 12, Math.PI * 0.55), boneMat);
    ribL.position.set(-0.04, 0.24 + i * 0.1, 0.44 - i * 0.02);
    ribL.rotation.set(Math.PI / 2, 0.2, -0.3);
    const ribR = ribL.clone();
    ribR.position.x = 0.04;
    ribR.rotation.y = -0.2;
    torso.add(ribL, ribR);
  }

  // Tattered burial loincloth & rusted chains
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.52, 0.5, 14), ragMat);
  skirt.position.set(0, -0.08, 0.04);
  torso.add(skirt);

  const chainBelt = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.042, 6, 18), ironMat);
  chainBelt.rotation.x = Math.PI / 2;
  chainBelt.position.set(0, 0.1, 0.06);
  torso.add(chainBelt);

  const cloak = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.1, 3, 4), ragMat);
  cloak.position.set(0, 0.54, -0.36);
  cloak.rotation.x = 0.22;
  torso.add(cloak);

  // Zombie head: gaunt skull face, gaping jaw, fangs & mismatched lime eyes
  const head = new THREE.Group();
  head.position.set(0, 0.78, 0.18);
  torso.add(head);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 12), skinMat);
  cranium.position.y = 0.16;
  cranium.scale.set(1.02, 1.05, 1.12);
  cranium.castShadow = true;
  head.add(cranium);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.22), bruisedMat);
  jaw.position.set(0, -0.02, 0.09);
  jaw.rotation.x = 0.28;
  head.add(jaw);

  for (let i = -2; i <= 2; i++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.06, 4), boneMat);
    tooth.position.set(i * 0.042, 0.055, 0.21);
    tooth.rotation.x = Math.PI;
    head.add(tooth);
  }

  const lEye = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), eyeGlowMat);
  lEye.position.set(-0.08, 0.2, 0.21);
  const rEye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeGlowMat);
  rEye.position.set(0.082, 0.185, 0.215);
  head.add(lEye, rEye);

  // Bone spikes erupting from back & right shoulder
  const buildZombieArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    const isMutant = side === 1;
    arm.position.set(side * (isMutant ? 0.56 : 0.48), isMutant ? 0.58 : 0.5, 0.04);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(isMutant ? 0.25 : 0.17, 12, 10), isMutant ? bruisedMat : skinMat);
    shoulder.castShadow = true;
    arm.add(shoulder);
    if (isMutant) {
      for (let i = 0; i < 3; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.26 + i * 0.06, 5), boneMat);
        spike.position.set(0.08 + i * 0.05, 0.22, -0.04 + i * 0.05);
        spike.rotation.z = -0.35 - i * 0.15;
        arm.add(spike);
      }
    }
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(isMutant ? 0.13 : 0.095, isMutant ? 0.12 : 0.085, 0.58, 10), skinMat);
    upper.position.y = -0.3;
    upper.castShadow = true;
    const fist = new THREE.Mesh(new THREE.SphereGeometry(isMutant ? 0.15 : 0.11, 10, 8), bruisedMat);
    fist.position.y = -0.62;
    const shackle = new THREE.Mesh(new THREE.TorusGeometry(isMutant ? 0.13 : 0.1, 0.025, 6, 12), ironMat);
    shackle.rotation.x = Math.PI / 2;
    shackle.position.y = -0.5;
    arm.add(upper, fist, shackle);
    return arm;
  };

  const leftArm = buildZombieArm(-1);
  const rightArm = buildZombieArm(1);
  torso.add(leftArm, rightArm);

  // Chained Tombstone Greatclub
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.62, 0.1);
  weaponPivot.rotation.x = Math.PI * 0.42;
  rightArm.add(weaponPivot);

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.72, 8), ironMat);
  handle.position.y = 0.26;
  const tombShape = new THREE.Shape();
  tombShape.moveTo(-0.22, 0);
  tombShape.lineTo(0.22, 0);
  tombShape.lineTo(0.26, 0.92);
  tombShape.quadraticCurveTo(0, 1.24, -0.26, 0.92);
  tombShape.closePath();
  const tombGeo = new THREE.ExtrudeGeometry(tombShape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025 });
  tombGeo.translate(0, 0, -0.07);
  const tombstone = new THREE.Mesh(tombGeo, weaponEdgeMat);
  tombstone.position.y = 0.54;
  tombstone.castShadow = true;

  const mossBand = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.18), eyeGlowMat);
  mossBand.position.y = 1.05;
  const chainWrap = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 6, 14), ironMat);
  chainWrap.position.y = 0.74;
  chainWrap.rotation.x = Math.PI / 2;
  weaponPivot.add(handle, tombstone, mossBand, chainWrap);

  const weaponBase = new THREE.Object3D();
  weaponBase.position.set(0, 0.45, 0);
  const weaponTip = new THREE.Object3D();
  weaponTip.position.set(0, 1.78, 0);
  weaponPivot.add(weaponBase, weaponTip);

  root.scale.setScalar(config.scale);
  const contactShadow = makeContactShadow(textures, 1.05 * config.scale);
  root.add(contactShadow);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg: leftLegRig.hip,
    rightLeg: rightLegRig.hip,
    leftKnee: leftLegRig.knee,
    rightKnee: rightLegRig.knee,
    cloak,
    weaponPivot,
    weaponBase,
    weaponTip,
    weaponEdgeMat,
    eyeGlowMat,
    contactShadow,
  };
}

// 2. MORVATH — THE LICH-KING OF ASH
function buildMorvathLichBossModel(config: BossConfig, textures: ProceduralTextureSet): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const boneMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.48, metalness: 0.15 });
  const robeMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    map: textures.clothAlbedo,
    roughness: 0.9,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const tealMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.52, metalness: 0.35 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.32, metalness: 0.85 });
  const eyeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xccfbf1,
    emissive: 0x14b8a6,
    emissiveIntensity: 3.0,
    roughness: 0.15,
  });
  const weaponEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x99f6e4,
    metalness: 0.88,
    roughness: 0.16,
    emissive: 0x14b8a6,
    emissiveIntensity: 0.95,
  });

  const leftLegRig = makeArticulatedLeg(-0.17, robeMat, ironMat, boneMat, 1.15);
  const rightLegRig = makeArticulatedLeg(0.17, robeMat, ironMat, boneMat, 1.15);
  bodyPivot.add(leftLegRig.hip, rightLegRig.hip);

  const torso = new THREE.Group();
  torso.position.set(0, 1.0, 0);
  bodyPivot.add(torso);

  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, 1.15, 14), robeMat);
  robe.position.y = 0.08;
  robe.castShadow = true;
  torso.add(robe);

  const soulCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 1), eyeGlowMat);
  soulCore.position.set(0, 0.42, 0.24);
  torso.add(soulCore);

  const mantle = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.055, 8, 16), boneMat);
  mantle.rotation.x = Math.PI / 2;
  mantle.position.y = 0.62;
  torso.add(mantle);

  const cloak = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.48, 3, 5), tealMat);
  cloak.position.set(0, 0.62, -0.26);
  cloak.rotation.x = 0.16;
  torso.add(cloak);

  const head = new THREE.Group();
  head.position.set(0, 0.78, 0.02);
  torso.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), boneMat);
  skull.position.y = 0.15;
  skull.scale.set(0.94, 1.08, 1.02);
  skull.castShadow = true;
  head.add(skull);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), eyeGlowMat);
  eyeL.position.set(-0.072, 0.17, 0.17);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.072;
  head.add(eyeL, eyeR);

  // Floating jagged lich crown
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.28, 5), ironMat);
    spike.position.set(Math.cos(a) * 0.2, 0.42, Math.sin(a) * 0.2);
    head.add(spike);
  }

  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.4, 0.58, 0);
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), boneMat);
    const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.58, 8), boneMat);
    bone.position.y = -0.3;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.11), ironMat);
    hand.position.y = -0.6;
    arm.add(pauldron, bone, hand);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm, rightArm);

  // Towering Soul-Scythe
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.58, 0.08);
  weaponPivot.rotation.x = Math.PI * 0.42;
  rightArm.add(weaponPivot);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 2.35, 10), ironMat);
  pole.position.y = 0.85;
  pole.castShadow = true;
  const sShape = new THREE.Shape();
  sShape.moveTo(0, 0);
  sShape.quadraticCurveTo(0.68, 0.26, 1.15, -0.36);
  sShape.quadraticCurveTo(0.62, -0.02, 0, -0.2);
  sShape.closePath();
  const sGeo = new THREE.ExtrudeGeometry(sShape, { depth: 0.028, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01 });
  sGeo.translate(0, 0, -0.014);
  const scytheBlade = new THREE.Mesh(sGeo, weaponEdgeMat);
  scytheBlade.position.set(0, 1.9, 0);
  scytheBlade.castShadow = true;
  weaponPivot.add(pole, scytheBlade);

  const weaponBase = new THREE.Object3D();
  weaponBase.position.set(0, 1.2, 0);
  const weaponTip = new THREE.Object3D();
  weaponTip.position.set(0.95, 1.75, 0);
  weaponPivot.add(weaponBase, weaponTip);

  root.scale.setScalar(config.scale);
  const contactShadow = makeContactShadow(textures, 0.9 * config.scale);
  root.add(contactShadow);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg: leftLegRig.hip,
    rightLeg: rightLegRig.hip,
    leftKnee: leftLegRig.knee,
    rightKnee: rightLegRig.knee,
    cloak,
    weaponPivot,
    weaponBase,
    weaponTip,
    weaponEdgeMat,
    eyeGlowMat,
    contactShadow,
  };
}

// 3. THAROK — THE TEMPEST COLOSSUS
function buildTharokStormBossModel(config: BossConfig, textures: ProceduralTextureSet): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const plateMat = new THREE.MeshPhysicalMaterial({
    color: 0x243447,
    map: textures.steelAlbedo,
    normalMap: textures.steelNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    metalness: 0.88,
    roughness: 0.28,
    clearcoat: 0.3,
  });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xc27834, metalness: 0.92, roughness: 0.22 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.68, metalness: 0.35 });
  const cloakMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.85, side: THREE.DoubleSide });
  const eyeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 3.4,
    roughness: 0.12,
  });
  const weaponEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.92,
    roughness: 0.2,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.0,
  });

  const leftLegRig = makeArticulatedLeg(-0.23, plateMat, darkMat, copperMat, 1.18);
  const rightLegRig = makeArticulatedLeg(0.23, plateMat, darkMat, copperMat, 1.18);
  bodyPivot.add(leftLegRig.hip, rightLegRig.hip);

  const torso = new THREE.Group();
  torso.position.set(0, 1.02, 0);
  bodyPivot.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.68, 0.48), plateMat);
  chest.position.y = 0.36;
  chest.castShadow = true;
  const trimBand = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.1, 0.52), copperMat);
  trimBand.position.y = 0.42;
  torso.add(chest, trimBand);

  // Twin back-mounted lightning coils
  [-0.36, 0.36].forEach((x) => {
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.85, 8), copperMat);
    pylon.position.set(x, 0.82, -0.26);
    pylon.rotation.z = x < 0 ? 0.26 : -0.26;
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), eyeGlowMat);
    orb.position.set(x * 1.25, 1.24, -0.26);
    torso.add(pylon, orb);
  });

  const cloak = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.4, 3, 4), cloakMat);
  cloak.position.set(0, 0.66, -0.28);
  cloak.rotation.x = 0.14;
  torso.add(cloak);

  const head = new THREE.Group();
  head.position.set(0, 0.78, 0.02);
  torso.add(head);

  const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.36, 8), plateMat);
  helm.position.y = 0.16;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.08), eyeGlowMat);
  visor.position.set(0, 0.17, 0.18);
  const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.38, 6), copperMat);
  hornL.position.set(-0.22, 0.32, 0);
  hornL.rotation.z = 0.7;
  const hornR = hornL.clone();
  hornR.position.x = 0.22;
  hornR.rotation.z = -0.7;
  head.add(helm, visor, hornL, hornR);

  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.52, 0.58, 0);
    const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.34), plateMat);
    const pauldronTrim = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.06, 0.37), copperMat);
    pauldronTrim.position.y = -0.1;
    const armBar = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.095, 0.58, 10), plateMat);
    armBar.position.y = -0.34;
    const gauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), copperMat);
    gauntlet.position.y = -0.62;
    arm.add(pauldron, pauldronTrim, armBar, gauntlet);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm, rightArm);

  // Colossal Thunderhead Warhammer
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.6, 0.08);
  weaponPivot.rotation.x = Math.PI * 0.43;
  rightArm.add(weaponPivot);

  const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 1.95, 10), darkMat);
  haft.position.y = 0.72;
  const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.42), weaponEdgeMat);
  hammerHead.position.y = 1.66;
  hammerHead.castShadow = true;
  const arcRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.036, 8, 18), eyeGlowMat);
  arcRing.rotation.y = Math.PI / 2;
  arcRing.position.y = 1.66;
  weaponPivot.add(haft, hammerHead, arcRing);

  const weaponBase = new THREE.Object3D();
  weaponBase.position.set(0, 1.3, 0);
  const weaponTip = new THREE.Object3D();
  weaponTip.position.set(0, 1.98, 0);
  weaponPivot.add(weaponBase, weaponTip);

  root.scale.setScalar(config.scale);
  const contactShadow = makeContactShadow(textures, 1.0 * config.scale);
  root.add(contactShadow);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg: leftLegRig.hip,
    rightLeg: rightLegRig.hip,
    leftKnee: leftLegRig.knee,
    rightKnee: rightLegRig.knee,
    cloak,
    weaponPivot,
    weaponBase,
    weaponTip,
    weaponEdgeMat,
    eyeGlowMat,
    contactShadow,
  };
}

// 4. SYLVARA — THE THORNBOUND DRYAD-KNIGHT
function buildSylvaraDryadBossModel(config: BossConfig, textures: ProceduralTextureSet): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const barkMat = new THREE.MeshStandardMaterial({
    color: 0x1a3c28,
    map: textures.clothAlbedo,
    normalMap: textures.clothNormal,
    roughness: 0.74,
    metalness: 0.12,
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3d22, roughness: 0.85, metalness: 0.06 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.78, side: THREE.DoubleSide });
  const eyeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xa7f3d0,
    emissive: 0x10b981,
    emissiveIntensity: 2.8,
    roughness: 0.18,
  });
  const weaponEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    metalness: 0.72,
    roughness: 0.2,
    emissive: 0x10b981,
    emissiveIntensity: 0.85,
  });

  const leftLegRig = makeArticulatedLeg(-0.17, barkMat, woodMat, leafMat, 1.16);
  const rightLegRig = makeArticulatedLeg(0.17, barkMat, woodMat, leafMat, 1.16);
  bodyPivot.add(leftLegRig.hip, rightLegRig.hip);

  const torso = new THREE.Group();
  torso.position.set(0, 1.0, 0);
  bodyPivot.add(torso);

  const cuirass = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.66, 12), barkMat);
  cuirass.position.y = 0.34;
  cuirass.castShadow = true;
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 0.44, 12), leafMat);
  skirt.position.y = -0.02;
  torso.add(cuirass, skirt);

  const cloak = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 1.44, 3, 5), leafMat);
  cloak.position.set(0, 0.64, -0.24);
  cloak.rotation.x = 0.15;
  torso.add(cloak);

  const head = new THREE.Group();
  head.position.set(0, 0.78, 0.02);
  torso.add(head);

  const mask = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.42, 8), woodMat);
  mask.position.y = 0.18;
  mask.rotation.x = Math.PI;
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeGlowMat);
  eyeL.position.set(-0.07, 0.2, 0.14);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.07;
  head.add(mask, eyeL, eyeR);

  // Towering branching stag antlers with emerald blossoms
  [-1, 1].forEach((side) => {
    const mainBranch = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, 0.72, 6), woodMat);
    mainBranch.position.set(side * 0.24, 0.56, -0.02);
    mainBranch.rotation.z = side * -0.45;
    const tine = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.34, 5), woodMat);
    tine.position.set(side * 0.42, 0.66, 0.04);
    tine.rotation.z = side * -0.2;
    const bloom = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), eyeGlowMat);
    bloom.position.set(side * 0.38, 0.88, -0.02);
    head.add(mainBranch, tine, bloom);
  });

  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.38, 0.56, 0);
    const pauldron = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.26, 7), leafMat);
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.56, 8), barkMat);
    limb.position.y = -0.3;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), woodMat);
    hand.position.y = -0.58;
    arm.add(pauldron, limb, hand);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm, rightArm);

  // Bramblefang Spear
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.54, 0.08);
  weaponPivot.rotation.x = Math.PI * 0.44;
  rightArm.add(weaponPivot);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 2.3, 8), woodMat);
  shaft.position.y = 0.8;
  const spearTip = new THREE.Mesh(createBeveledSwordBlade(0.66, 0.09, 0.03, 0.016), weaponEdgeMat);
  spearTip.position.y = 1.92;
  spearTip.castShadow = true;
  weaponPivot.add(shaft, spearTip);

  const weaponBase = new THREE.Object3D();
  weaponBase.position.set(0, 1.4, 0);
  const weaponTip = new THREE.Object3D();
  weaponTip.position.set(0, 2.55, 0);
  weaponPivot.add(weaponBase, weaponTip);

  root.scale.setScalar(config.scale);
  const contactShadow = makeContactShadow(textures, 0.9 * config.scale);
  root.add(contactShadow);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg: leftLegRig.hip,
    rightLeg: rightLegRig.hip,
    leftKnee: leftLegRig.knee,
    rightKnee: rightLegRig.knee,
    cloak,
    weaponPivot,
    weaponBase,
    weaponTip,
    weaponEdgeMat,
    eyeGlowMat,
    contactShadow,
  };
}

// 5. SOLARIS — THE STAR-FORGED WARDEN
function buildSolarisAstralBossModel(config: BossConfig, textures: ProceduralTextureSet): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const voidPlateMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    map: textures.steelAlbedo,
    normalMap: textures.steelNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    metalness: 0.94,
    roughness: 0.16,
    clearcoat: 0.5,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.96, roughness: 0.16 });
  const cloakMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.85, side: THREE.DoubleSide });
  const eyeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfefce8,
    emissive: 0xfde047,
    emissiveIntensity: 3.6,
    roughness: 0.1,
  });
  const weaponEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    metalness: 0.92,
    roughness: 0.14,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.25,
  });

  const leftLegRig = makeArticulatedLeg(-0.21, voidPlateMat, voidPlateMat, goldMat, 1.2);
  const rightLegRig = makeArticulatedLeg(0.21, voidPlateMat, voidPlateMat, goldMat, 1.2);
  bodyPivot.add(leftLegRig.hip, rightLegRig.hip);

  const torso = new THREE.Group();
  torso.position.set(0, 1.02, 0);
  bodyPivot.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.25, 0.72, 14), voidPlateMat);
  chest.position.y = 0.36;
  chest.castShadow = true;
  const sunCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), goldMat);
  sunCrest.position.set(0, 0.44, 0.28);
  torso.add(chest, sunCrest);

  // Orbiting Golden Eclipse Halo behind shoulders
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.04, 10, 32), goldMat);
  haloRing.position.set(0, 0.78, -0.34);
  torso.add(haloRing);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const star = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24, 4), eyeGlowMat);
    star.position.set(Math.cos(a) * 0.88, 0.78 + Math.sin(a) * 0.88, -0.34);
    star.rotation.z = a - Math.PI / 2;
    torso.add(star);
  }

  const cloak = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 1.48, 3, 5), cloakMat);
  cloak.position.set(0, 0.66, -0.26);
  cloak.rotation.x = 0.14;
  torso.add(cloak);

  const head = new THREE.Group();
  head.position.set(0, 0.8, 0.02);
  torso.add(head);

  const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.38, 12), voidPlateMat);
  helm.position.y = 0.16;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.08), eyeGlowMat);
  visor.position.set(0, 0.18, 0.17);
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.32, 0.34), goldMat);
  crest.position.set(0, 0.38, -0.02);
  head.add(helm, visor, crest);

  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.45, 0.6, 0);
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), goldMat);
    pauldron.scale.set(1.1, 0.8, 1.0);
    const armSeg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.58, 10), voidPlateMat);
    armSeg.position.y = -0.32;
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), goldMat);
    glove.position.y = -0.6;
    arm.add(pauldron, armSeg, glove);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm, rightArm);

  // Comet-Edge Greatsword
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.56, 0.08);
  weaponPivot.rotation.x = Math.PI * 0.44;
  rightArm.add(weaponPivot);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.44, 8), voidPlateMat);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.07, 0.09), goldMat);
  guard.position.y = 0.22;
  const blade = new THREE.Mesh(createBeveledSwordBlade(1.98, 0.16, 0.082, 0.026), weaponEdgeMat);
  blade.position.y = 0.24;
  blade.castShadow = true;
  weaponPivot.add(grip, guard, blade);

  const weaponBase = new THREE.Object3D();
  weaponBase.position.set(0, 0.3, 0);
  const weaponTip = new THREE.Object3D();
  weaponTip.position.set(0, 2.24, 0);
  weaponPivot.add(weaponBase, weaponTip);

  root.scale.setScalar(config.scale);
  const contactShadow = makeContactShadow(textures, 0.98 * config.scale);
  root.add(contactShadow);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg: leftLegRig.hip,
    rightLeg: rightLegRig.hip,
    leftKnee: leftLegRig.knee,
    rightKnee: rightLegRig.knee,
    cloak,
    weaponPivot,
    weaponBase,
    weaponTip,
    weaponEdgeMat,
    eyeGlowMat,
    contactShadow,
  };
}

function buildDragonRiderBossModel(config: BossConfig, textures: ProceduralTextureSet): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const scaleMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d161b,
    map: textures.steelAlbedo,
    normalMap: textures.steelNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.44,
    metalness: 0.48,
    clearcoat: 0.25,
    clearcoatRoughness: 0.4,
  });

  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0x3b1f22,
    roughness: 0.65,
    metalness: 0.28,
  });

  const hornMat = new THREE.MeshStandardMaterial({
    color: 0xd6b676,
    roughness: 0.36,
    metalness: 0.45,
  });

  const wingMembraneMat = new THREE.MeshStandardMaterial({
    color: 0x45121b,
    roughness: 0.82,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });

  const eyeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xef4444,
    emissiveIntensity: 3.1,
    roughness: 0.15,
  });

  const weaponEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.94,
    roughness: 0.18,
    emissive: 0xef4444,
    emissiveIntensity: 0.65,
  });

  // Dragon Torso & Scaled Chest
  const torso = new THREE.Group();
  torso.position.set(0, 1.35, 0);
  bodyPivot.add(torso);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.68, 16, 14), scaleMat);
  chest.scale.set(0.95, 0.86, 1.55);
  chest.castShadow = true;
  torso.add(chest);

  const underbelly = new THREE.Mesh(new THREE.SphereGeometry(0.56, 12, 10), bellyMat);
  underbelly.position.set(0, -0.14, 0.05);
  underbelly.scale.set(0.84, 0.72, 1.48);
  torso.add(underbelly);

  // Dorsal spine spikes
  for (let i = 0; i < 6; i++) {
    const spine = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.32 - i * 0.025, 5), hornMat);
    spine.position.set(0, 0.56 - i * 0.03, 0.55 - i * 0.28);
    spine.rotation.x = -0.35;
    torso.add(spine);
  }

  // 4 Muscular Dragon Legs (mapped so existing locomotion animates all 4)
  const makeDragonLeg = (x: number, z: number) => {
    const hip = new THREE.Group();
    hip.position.set(x, 0.92, z);
    const thigh = new THREE.Mesh(createLatheArmorLimb(0.18, 0.21, 0.14, 0.48), scaleMat);
    thigh.castShadow = true;
    hip.add(thigh);
    const knee = new THREE.Group();
    knee.position.set(0, -0.45, 0);
    hip.add(knee);
    const shin = new THREE.Mesh(createLatheArmorLimb(0.13, 0.14, 0.095, 0.44), bellyMat);
    shin.castShadow = true;
    knee.add(shin);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.34), scaleMat);
    foot.position.set(0, -0.43, 0.08);
    foot.castShadow = true;
    knee.add(foot);
    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.18, 5), hornMat);
      claw.rotation.x = Math.PI / 2;
      claw.position.set(c * 0.075, -0.44, 0.28);
      knee.add(claw);
    }
    return { hip, knee };
  };

  const frontL = makeDragonLeg(-0.52, 0.62);
  const frontR = makeDragonLeg(0.52, 0.62);
  const hindL = makeDragonLeg(-0.48, -0.58);
  const hindR = makeDragonLeg(0.48, -0.58);
  bodyPivot.add(frontL.hip, frontR.hip, hindL.hip, hindR.hip);

  // Articulated Long Neck + 4-Eyed, 2-Horned Dragon Head
  const dragonNeck = new THREE.Group();
  dragonNeck.position.set(0, 0.25, 0.85);
  torso.add(dragonNeck);

  const neckLower = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.72, 12), scaleMat);
  neckLower.position.set(0, 0.28, 0.22);
  neckLower.rotation.x = 0.65;
  neckLower.castShadow = true;
  const neckUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.26, 0.68, 12), scaleMat);
  neckUpper.position.set(0, 0.66, 0.52);
  neckUpper.rotation.x = 0.22;
  neckUpper.castShadow = true;
  dragonNeck.add(neckLower, neckUpper);

  const head = new THREE.Group();
  head.position.set(0, 0.96, 0.62);
  dragonNeck.add(head);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.36, 0.56), scaleMat);
  skull.position.set(0, 0.04, 0.14);
  skull.castShadow = true;
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.54), scaleMat);
  snout.position.set(0, -0.02, 0.58);
  snout.castShadow = true;
  head.add(skull, snout);

  // Articulated Lower Jaw + Fangs
  const dragonJaw = new THREE.Group();
  dragonJaw.position.set(0, -0.11, 0.18);
  const jawMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.62), bellyMat);
  jawMesh.position.set(0, -0.03, 0.32);
  dragonJaw.add(jawMesh);
  for (const side of [-1, 1]) {
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.14, 5), hornMat);
    fang.position.set(side * 0.1, 0.05, 0.56);
    dragonJaw.add(fang);
  }
  head.add(dragonJaw);

  // TWO HUGE CURVED HORNS sweeping back from the Dragon's Brow
  for (const side of [-1, 1]) {
    const hornBase = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.72, 8), hornMat);
    hornBase.position.set(side * 0.22, 0.28, -0.12);
    hornBase.rotation.set(-0.92, 0, -side * 0.34);
    hornBase.castShadow = true;
    const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.45, 7), hornMat);
    hornTip.position.set(side * 0.36, 0.52, -0.44);
    hornTip.rotation.set(-1.18, 0, -side * 0.2);
    head.add(hornBase, hornTip);
  }

  // FOUR GLOWING EYES (Upper Primary Pair + Lower/Outer Cheek Pair)
  const eyePositions: Array<[number, number, number, number]> = [
    [-0.21, 0.12, 0.34, 0.068],
    [0.21, 0.12, 0.34, 0.068],
    [-0.24, -0.01, 0.25, 0.054],
    [0.24, -0.01, 0.25, 0.054],
  ];
  eyePositions.forEach(([ex, ey, ez, er]) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(er, 8, 8), eyeGlowMat);
    eye.position.set(ex, ey, ez);
    eye.scale.set(0.75, 0.85, 1.35);
    head.add(eye);
  });

  // TWO SPREAD DRAGON WINGS
  const buildWing = (side: -1 | 1): THREE.Group => {
    const wingPivot = new THREE.Group();
    wingPivot.position.set(side * 0.46, 0.38, 0.15);

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 1.45, 8), scaleMat);
    arm.rotation.z = side * -1.18;
    arm.position.set(side * 0.65, 0.42, -0.15);
    arm.castShadow = true;
    wingPivot.add(arm);

    const outerSpar = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.025, 1.65, 8), scaleMat);
    outerSpar.rotation.z = side * -1.55;
    outerSpar.position.set(side * 1.95, 0.58, -0.35);
    outerSpar.castShadow = true;
    wingPivot.add(outerSpar);

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(1.25 * side, 0.68);
    wingShape.lineTo(2.75 * side, 0.48);
    wingShape.lineTo(2.2 * side, -0.58);
    wingShape.lineTo(1.25 * side, -0.45);
    wingShape.lineTo(0.35 * side, -0.65);
    wingShape.closePath();

    const membrane = new THREE.Mesh(new THREE.ShapeGeometry(wingShape), wingMembraneMat);
    membrane.position.set(0, 0.05, -0.15);
    membrane.rotation.x = 0.25;
    membrane.castShadow = true;
    wingPivot.add(membrane);

    return wingPivot;
  };

  const dragonWingL = buildWing(-1);
  const dragonWingR = buildWing(1);
  torso.add(dragonWingL, dragonWingR);

  // Articulated Spiked Tail
  const dragonTail = new THREE.Group();
  dragonTail.position.set(0, 0.05, -0.92);
  for (let t = 0; t < 4; t++) {
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22 - t * 0.04, 0.26 - t * 0.04, 0.56, 8),
      scaleMat
    );
    seg.rotation.x = Math.PI / 2 - 0.14;
    seg.position.set(0, -t * 0.07, -0.28 - t * 0.48);
    seg.castShadow = true;
    dragonTail.add(seg);
  }
  const tailBlade = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.45, 5), hornMat);
  tailBlade.rotation.x = -Math.PI / 2;
  tailBlade.position.set(0, -0.25, -2.15);
  dragonTail.add(tailBlade);
  torso.add(dragonTail);

  // MOUNTED RIDER ("Kaelen") seated on the Dragon's Saddle!
  const riderGroup = new THREE.Group();
  riderGroup.position.set(0, 0.54, 0.05);
  torso.add(riderGroup);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, 0.62), bellyMat);
  saddle.position.y = 0.04;
  riderGroup.add(saddle);

  const riderPlateMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b1822,
    metalness: 0.9,
    roughness: 0.24,
  });
  const riderTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.19, 0.58, 12), riderPlateMat);
  riderTorso.position.y = 0.42;
  riderTorso.castShadow = true;
  riderGroup.add(riderTorso);

  const cloakMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    map: textures.clothAlbedo,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const cloak = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.05), cloakMat);
  cloak.position.set(0, 0.22, -0.24);
  cloak.rotation.x = 0.34;
  riderGroup.add(cloak);

  const riderHead = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.145, 0.28, 12), riderPlateMat);
  riderHead.position.y = 0.86;
  riderHead.castShadow = true;
  const riderVisor = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.024, 0.05), eyeGlowMat);
  riderVisor.position.set(0, 0.86, 0.13);
  const riderCrest = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.26, 6), hornMat);
  riderCrest.position.set(0, 1.08, 0);
  riderGroup.add(riderHead, riderVisor, riderCrest);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.3, 0.62, 0.08);
  const lArmMesh = new THREE.Mesh(createLatheArmorLimb(0.07, 0.08, 0.06, 0.42), riderPlateMat);
  leftArm.add(lArmMesh);
  riderGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.32, 0.64, 0.05);
  const rArmMesh = new THREE.Mesh(createLatheArmorLimb(0.075, 0.085, 0.065, 0.44), riderPlateMat);
  rightArm.add(rArmMesh);
  riderGroup.add(rightArm);

  // Rider's Long Dragon-Lance held in Right Hand
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.42, 0.06);
  weaponPivot.rotation.x = Math.PI * 0.45;
  rightArm.add(weaponPivot);

  const lanceShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 2.35, 8), hornMat);
  lanceShaft.position.y = 0.8;
  lanceShaft.castShadow = true;
  const lanceTip = new THREE.Mesh(createBeveledSwordBlade(0.65, 0.095, 0.025, 0.018), weaponEdgeMat);
  lanceTip.position.y = 1.9;
  lanceTip.castShadow = true;
  weaponPivot.add(lanceShaft, lanceTip);

  const weaponBase = new THREE.Object3D();
  weaponBase.position.set(0, 1.1, 0);
  const weaponTip = new THREE.Object3D();
  weaponTip.position.set(0, 2.55, 0);
  weaponPivot.add(weaponBase, weaponTip);

  bodyPivot.scale.setScalar(config.scale);
  const contactShadow = makeContactShadow(textures, 1.45 * config.scale);
  root.add(contactShadow);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg: frontL.hip,
    rightLeg: frontR.hip,
    leftKnee: hindL.hip,
    rightKnee: hindR.hip,
    cloak,
    weaponPivot,
    weaponBase,
    weaponTip,
    weaponEdgeMat,
    eyeGlowMat,
    contactShadow,
    isDragonRider: true,
    dragonWingL,
    dragonWingR,
    dragonNeck,
    dragonJaw,
    dragonTail,
    riderGroup,
  };
}

export function buildDragonRiderDismountedModel(
  config: BossConfig,
  textures: ProceduralTextureSet
): CharacterRig {
  const riderCfg: BossConfig = {
    ...config,
    id: 'aurelius',
    scale: 1.42,
    primaryColor: 0x3b1822,
    trimColor: 0xe5b857,
    emissiveColor: 0xef4444,
  };
  const rig = buildBossModel(riderCfg, textures);
  if (rig.cloak.material instanceof THREE.MeshStandardMaterial) {
    rig.cloak.material.color.setHex(0x7f1d1d);
  }
  rig.weaponEdgeMat.emissive.setHex(0xef4444);
  rig.weaponEdgeMat.emissiveIntensity = 1.4;
  rig.eyeGlowMat.emissiveIntensity = 3.2;
  return rig;
}

export function buildLevelGuardModel(
  config: BossConfig,
  textures: ProceduralTextureSet,
  elite: boolean
): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const scale = elite ? 1.15 : 0.98;

  const armorMat = new THREE.MeshPhysicalMaterial({
    color: elite ? config.primaryColor : 0x262a33,
    map: textures.steelAlbedo,
    normalMap: textures.steelNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: textures.steelRoughness,
    metalness: 0.85,
    roughness: 0.38,
  });

  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x16181e,
    roughness: 0.65,
    metalness: 0.55,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: elite ? config.trimColor : 0x64748b,
    metalness: 0.82,
    roughness: 0.32,
  });

  const eyeGlowMat = new THREE.MeshStandardMaterial({
    color: config.emissiveColor,
    emissive: config.emissiveColor,
    emissiveIntensity: elite ? 2.4 : 1.5,
  });

  const weaponEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.9,
    roughness: 0.25,
    emissive: config.emissiveColor,
    emissiveIntensity: elite ? 0.35 : 0.1,
  });

  const leftLegRig = makeArticulatedLeg(-0.18, armorMat, darkMat, trimMat, 0.92);
  const rightLegRig = makeArticulatedLeg(0.18, armorMat, darkMat, trimMat, 0.92);
  bodyPivot.add(leftLegRig.hip, rightLegRig.hip);

  const torso = new THREE.Group();
  torso.position.y = 0.92;
  bodyPivot.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.22, 0.54, 12), armorMat);
  chest.position.y = 0.27;
  chest.scale.set(1.12, 1, 0.78);
  chest.castShadow = true;
  torso.add(chest);

  const shoulderL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), armorMat);
  shoulderL.position.set(-0.34, 0.48, 0);
  const shoulderR = shoulderL.clone();
  shoulderR.position.x = 0.34;
  torso.add(shoulderL, shoulderR);

  const head = new THREE.Group();
  head.position.set(0, 0.68, 0);
  const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.26, 10), armorMat);
  helm.castShadow = true;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.06), eyeGlowMat);
  visor.position.set(0, 0.02, 0.12);
  head.add(helm, visor);

  if (elite) {
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.22), trimMat);
    crest.position.set(0, 0.18, -0.02);
    head.add(crest);
  }
  torso.add(head);

  const cloakMat = new THREE.MeshStandardMaterial({
    color: elite ? 0x45121b : 0x1b1f29,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const cloak = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.85), cloakMat);
  cloak.position.set(0, 0.08, -0.2);
  cloak.rotation.x = 0.16;
  torso.add(cloak);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.36, 0.46, 0);
  const leftLimb = new THREE.Mesh(createLatheArmorLimb(0.075, 0.082, 0.062, 0.48), darkMat);
  leftArm.add(leftLimb);

  if (elite) {
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.68, 0.44), armorMat);
    shield.position.set(-0.08, -0.35, 0.12);
    shield.castShadow = true;
    leftArm.add(shield);
  }
  torso.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.36, 0.46, 0);
  const rightLimb = new THREE.Mesh(createLatheArmorLimb(0.075, 0.082, 0.062, 0.48), darkMat);
  rightArm.add(rightLimb);
  torso.add(rightArm);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.48, 0.08);
  weaponPivot.rotation.x = Math.PI / 2 - 0.12;
  rightArm.add(weaponPivot);

  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.05), trimMat);
  guard.position.y = 0.12;
  const blade = new THREE.Mesh(
    createBeveledSwordBlade(elite ? 1.32 : 1.05, elite ? 0.082 : 0.065, 0.04, 0.014),
    weaponEdgeMat
  );
  blade.position.y = 0.14;
  blade.castShadow = true;
  weaponPivot.add(guard, blade);

  const weaponBase = new THREE.Object3D();
  weaponBase.position.set(0, 0.14, 0);
  const weaponTip = new THREE.Object3D();
  weaponTip.position.set(0, elite ? 1.46 : 1.2, 0);
  weaponPivot.add(weaponBase, weaponTip);

  bodyPivot.scale.setScalar(scale);
  const contactShadow = makeContactShadow(textures, 0.68 * scale);
  root.add(contactShadow);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg: leftLegRig.hip,
    rightLeg: rightLegRig.hip,
    leftKnee: leftLegRig.knee,
    rightKnee: rightLegRig.knee,
    cloak,
    weaponPivot,
    weaponBase,
    weaponTip,
    weaponEdgeMat,
    eyeGlowMat,
    contactShadow,
  };
}

export function buildZombieGuardModel(
  textures: ProceduralTextureSet,
  elite: boolean
): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const scale = elite ? 1.24 : 1.0;

  const skinMat = new THREE.MeshStandardMaterial({
    color: elite ? 0x435739 : 0x4d5e45,
    map: textures.clothAlbedo,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.92,
    metalness: 0.04,
  });

  const darkRotMat = new THREE.MeshStandardMaterial({
    color: elite ? 0x263120 : 0x2c3428,
    roughness: 0.96,
    metalness: 0.02,
  });

  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xd6d3c1,
    roughness: 0.72,
    metalness: 0.08,
  });

  const ragMat = new THREE.MeshStandardMaterial({
    color: elite ? 0x3b2a22 : 0x2f2d28,
    roughness: 0.95,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const eyeGlowMat = new THREE.MeshStandardMaterial({
    color: elite ? 0xbef264 : 0x84cc16,
    emissive: elite ? 0x84cc16 : 0x65a30d,
    emissiveIntensity: elite ? 2.6 : 1.9,
  });

  const weaponEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x84cc16,
    emissive: 0x3f6212,
    emissiveIntensity: 0.25,
    roughness: 0.85,
  });

  const leftLegRig = makeArticulatedLeg(-0.19, skinMat, darkRotMat, boneMat, 0.88);
  const rightLegRig = makeArticulatedLeg(0.19, skinMat, darkRotMat, boneMat, 0.88);
  bodyPivot.add(leftLegRig.hip, rightLegRig.hip);

  const torso = new THREE.Group();
  torso.position.y = 0.88;
  torso.rotation.x = 0.22; // hunched zombie posture
  bodyPivot.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.21, 0.56, 10), skinMat);
  chest.position.y = 0.26;
  chest.scale.set(1.08, 1, 0.86);
  chest.castShadow = true;
  torso.add(chest);

  // Exposed ribcage bars
  for (let i = 0; i < 3; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.19 - i * 0.015, 0.018, 6, 12, Math.PI * 0.85), boneMat);
    rib.position.set(0, 0.34 - i * 0.09, 0.08);
    rib.rotation.set(Math.PI / 2 - 0.12, 0, Math.PI * 0.075);
    torso.add(rib);
  }

  // Rotten tattered shoulders & optional bone spikes on elites
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 7), darkRotMat);
    shoulder.position.set(side * 0.33, 0.46, 0.02);
    shoulder.scale.set(1.1, 0.85, 0.95);
    torso.add(shoulder);

    if (elite) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 6), boneMat);
      spike.position.set(side * 0.37, 0.62, -0.02);
      spike.rotation.z = -side * 0.48;
      torso.add(spike);
    }
  }

  // Hunched zombie head with glowing lime eyes & open jaw
  const head = new THREE.Group();
  head.position.set(0, 0.66, 0.1);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.155, 10, 8), skinMat);
  skull.scale.set(0.92, 1.05, 1.08);
  skull.castShadow = true;
  head.add(skull);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.085, 0.15), darkRotMat);
  jaw.position.set(0, -0.1, 0.06);
  head.add(jaw);

  // Bone teeth row
  for (let i = -1; i <= 1; i++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.035, 0.02), boneMat);
    tooth.position.set(i * 0.042, -0.065, 0.13);
    head.add(tooth);
  }

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), eyeGlowMat);
    eye.position.set(side * 0.058, 0.02, 0.145);
    head.add(eye);
  }

  if (elite) {
    const crownHornL = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.2, 5), boneMat);
    crownHornL.position.set(-0.08, 0.16, -0.02);
    crownHornL.rotation.z = 0.35;
    const crownHornR = crownHornL.clone();
    crownHornR.position.x = 0.08;
    crownHornR.rotation.z = -0.35;
    head.add(crownHornL, crownHornR);
  }
  torso.add(head);

  // Tattered cloth rags hanging off back & waist
  const cloak = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.72), ragMat);
  cloak.position.set(0, 0.02, -0.2);
  cloak.rotation.x = 0.22;
  torso.add(cloak);

  // Outstretched zombie grasping arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.35, 0.45, 0.02);
  const leftLimb = new THREE.Mesh(createLatheArmorLimb(0.068, 0.072, 0.052, 0.52), skinMat);
  const leftClaw = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 5), boneMat);
  leftClaw.position.set(0, -0.52, 0.04);
  leftClaw.rotation.x = Math.PI - 0.3;
  leftArm.add(leftLimb, leftClaw);
  leftArm.rotation.x = -1.25;
  torso.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.35, 0.45, 0.02);
  const rightLimb = new THREE.Mesh(createLatheArmorLimb(0.068, 0.072, 0.052, 0.52), skinMat);
  const rightClaw = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 5), boneMat);
  rightClaw.position.set(0, -0.52, 0.04);
  rightClaw.rotation.x = Math.PI - 0.3;
  rightArm.add(rightLimb, rightClaw);
  rightArm.rotation.x = -1.25;
  torso.add(rightArm);

  // Invisible weapon pivot/tip for CharacterRig compatibility
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.5, 0.12);
  rightArm.add(weaponPivot);
  const weaponBase = new THREE.Object3D();
  const weaponTip = new THREE.Object3D();
  weaponTip.position.set(0, 0.4, 0);
  weaponPivot.add(weaponBase, weaponTip);

  bodyPivot.scale.setScalar(scale);
  const contactShadow = makeContactShadow(textures, 0.72 * scale);
  root.add(contactShadow);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg: leftLegRig.hip,
    rightLeg: rightLegRig.hip,
    leftKnee: leftLegRig.knee,
    rightKnee: rightLegRig.knee,
    cloak,
    weaponPivot,
    weaponBase,
    weaponTip,
    weaponEdgeMat,
    eyeGlowMat,
    contactShadow,
  };
}

interface ArenaPalette {
  bg: number;
  fog: number;
  fogDensity: number;
  horizonVec: [number, number, number];
  zenithVec: [number, number, number];
  moonColor: number;
  haloColor: number;
  floorTint: number;
  outerTint: number;
  ringColor: number;
  pillarColor: number;
  cragColor: number;
  flameColor: number;
  lightColor: number;
  mistColor: number;
}

const ARENA_PALETTES: Record<ArenaZoneId, ArenaPalette> = {
  high_wall: {
    bg: 0x050811,
    fog: 0x070c18,
    fogDensity: 0.0185,
    horizonVec: [0.055, 0.088, 0.165],
    zenithVec: [0.012, 0.02, 0.045],
    moonColor: 0xe6f0ff,
    haloColor: 0x7da2e0,
    floorTint: 0xffffff,
    outerTint: 0x0a0d15,
    ringColor: 0x4b556b,
    pillarColor: 0x202636,
    cragColor: 0x0b101d,
    flameColor: 0xff9438,
    lightColor: 0xff7e2b,
    mistColor: 0xffffff,
  },
  pale_cathedral: {
    bg: 0x060b18,
    fog: 0x0b1426,
    fogDensity: 0.0165,
    horizonVec: [0.09, 0.15, 0.28],
    zenithVec: [0.015, 0.03, 0.075],
    moonColor: 0xf0f9ff,
    haloColor: 0x93c5fd,
    floorTint: 0xb8cbe0,
    outerTint: 0x0c1322,
    ringColor: 0x7dd3fc,
    pillarColor: 0x334155,
    cragColor: 0x101c33,
    flameColor: 0x7dd3fc,
    lightColor: 0x60a5fa,
    mistColor: 0xdbeafe,
  },
  eclipse_parapet: {
    bg: 0x090514,
    fog: 0x120926,
    fogDensity: 0.0195,
    horizonVec: [0.15, 0.07, 0.26],
    zenithVec: [0.025, 0.01, 0.05],
    moonColor: 0xe9d5ff,
    haloColor: 0xa855f7,
    floorTint: 0xa79ec4,
    outerTint: 0x10081f,
    ringColor: 0xa855f7,
    pillarColor: 0x271d3d,
    cragColor: 0x140b24,
    flameColor: 0xd8b4fe,
    lightColor: 0xa855f7,
    mistColor: 0xe9d5ff,
  },
  sunken_keep: {
    bg: 0x090807,
    fog: 0x14110d,
    fogDensity: 0.021,
    horizonVec: [0.14, 0.105, 0.07],
    zenithVec: [0.025, 0.02, 0.015],
    moonColor: 0xfde68a,
    haloColor: 0xd97706,
    floorTint: 0xa89f91,
    outerTint: 0x120e0b,
    ringColor: 0xb45309,
    pillarColor: 0x29231d,
    cragColor: 0x14100d,
    flameColor: 0xfbbf24,
    lightColor: 0xf59e0b,
    mistColor: 0xfef3c7,
  },
  cinder_kiln: {
    bg: 0x120604,
    fog: 0x1f0a06,
    fogDensity: 0.019,
    horizonVec: [0.28, 0.085, 0.035],
    zenithVec: [0.045, 0.012, 0.008],
    moonColor: 0xfdba74,
    haloColor: 0xf97316,
    floorTint: 0x8f746b,
    outerTint: 0x180906,
    ringColor: 0xf97316,
    pillarColor: 0x2a1814,
    cragColor: 0x1a0b08,
    flameColor: 0xfb923c,
    lightColor: 0xf97316,
    mistColor: 0xfed7aa,
  },
  dragonspire_bridge: {
    bg: 0x10050b,
    fog: 0x1c0912,
    fogDensity: 0.0145,
    horizonVec: [0.26, 0.065, 0.11],
    zenithVec: [0.035, 0.01, 0.025],
    moonColor: 0xfecdd3,
    haloColor: 0xf43f5e,
    floorTint: 0x99878e,
    outerTint: 0x14080e,
    ringColor: 0xf43f5e,
    pillarColor: 0x2b1922,
    cragColor: 0x1a0a12,
    flameColor: 0xfb7185,
    lightColor: 0xf43f5e,
    mistColor: 0xffe4e6,
  },
  gilded_sanctum: {
    bg: 0x0d0b08,
    fog: 0x18130d,
    fogDensity: 0.0155,
    horizonVec: [0.21, 0.155, 0.095],
    zenithVec: [0.035, 0.025, 0.018],
    moonColor: 0xfef3c7,
    haloColor: 0xe5b857,
    floorTint: 0xe2dfd7,
    outerTint: 0x17130e,
    ringColor: 0xd4af5a,
    pillarColor: 0x474139,
    cragColor: 0x1c1712,
    flameColor: 0xf87171,
    lightColor: 0xef4444,
    mistColor: 0xfef3c7,
  },
  frost_citadel: {
    bg: 0x07101f,
    fog: 0x102038,
    fogDensity: 0.0145,
    horizonVec: [0.16, 0.24, 0.38],
    zenithVec: [0.025, 0.05, 0.11],
    moonColor: 0xe0f2fe,
    haloColor: 0x38bdf8,
    floorTint: 0xdbeafe,
    outerTint: 0x0b172a,
    ringColor: 0xef4444,
    pillarColor: 0x334155,
    cragColor: 0x1e293b,
    flameColor: 0xf87171,
    lightColor: 0xef4444,
    mistColor: 0xf8fafc,
  },
  plague_mire: {
    bg: 0x070d06,
    fog: 0x101c0d,
    fogDensity: 0.022,
    horizonVec: [0.14, 0.2, 0.09],
    zenithVec: [0.02, 0.035, 0.015],
    moonColor: 0xd9f99d,
    haloColor: 0x84cc16,
    floorTint: 0x8d9b7c,
    outerTint: 0x0b1208,
    ringColor: 0x84cc16,
    pillarColor: 0x262e1f,
    cragColor: 0x141a10,
    flameColor: 0xa3e635,
    lightColor: 0x84cc16,
    mistColor: 0xd9f99d,
  },
  bone_ossuary: {
    bg: 0x050e12,
    fog: 0x0b1c22,
    fogDensity: 0.0185,
    horizonVec: [0.08, 0.22, 0.24],
    zenithVec: [0.012, 0.032, 0.042],
    moonColor: 0xccfbf1,
    haloColor: 0x14b8a6,
    floorTint: 0xbac7c7,
    outerTint: 0x091318,
    ringColor: 0x2dd4bf,
    pillarColor: 0x334144,
    cragColor: 0x141f22,
    flameColor: 0x2dd4bf,
    lightColor: 0x14b8a6,
    mistColor: 0xccfbf1,
  },
  storm_bastion: {
    bg: 0x060b16,
    fog: 0x0e192d,
    fogDensity: 0.016,
    horizonVec: [0.12, 0.19, 0.34],
    zenithVec: [0.018, 0.03, 0.075],
    moonColor: 0xbae6fd,
    haloColor: 0x38bdf8,
    floorTint: 0x8b9eb5,
    outerTint: 0x09101f,
    ringColor: 0x38bdf8,
    pillarColor: 0x283548,
    cragColor: 0x111927,
    flameColor: 0x7dd3fc,
    lightColor: 0x38bdf8,
    mistColor: 0xe0f2fe,
  },
  emerald_grove: {
    bg: 0x05110a,
    fog: 0x0b2114,
    fogDensity: 0.0185,
    horizonVec: [0.09, 0.24, 0.14],
    zenithVec: [0.015, 0.04, 0.025],
    moonColor: 0xd1fae5,
    haloColor: 0x10b981,
    floorTint: 0x8fb098,
    outerTint: 0x08150d,
    ringColor: 0x34d399,
    pillarColor: 0x223828,
    cragColor: 0x101e14,
    flameColor: 0x34d399,
    lightColor: 0x10b981,
    mistColor: 0xd1fae5,
  },
  astral_spire: {
    bg: 0x070614,
    fog: 0x110e2a,
    fogDensity: 0.014,
    horizonVec: [0.22, 0.17, 0.28],
    zenithVec: [0.02, 0.015, 0.055],
    moonColor: 0xfef9c3,
    haloColor: 0xfbbf24,
    floorTint: 0xc2b9a7,
    outerTint: 0x0c0a1d,
    ringColor: 0xfbbf24,
    pillarColor: 0x2c2745,
    cragColor: 0x141026,
    flameColor: 0xfde047,
    lightColor: 0xfbbf24,
    mistColor: 0xfef3c7,
  },
};

export function buildArenaEnvironment(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean,
  zoneId: ArenaZoneId = 'high_wall'
): ArenaEnvironment {
  const pal = ARENA_PALETTES[zoneId] || ARENA_PALETTES.high_wall;
  const group = new THREE.Group();
  const arenaRadius = zoneId === 'dragonspire_bridge' ? 23.0 : 21.5;
  const disposables: Array<{ dispose: () => void }> = [];

  // Atmospheric Night Sky Gradient Dome
  const bgColor = new THREE.Color(pal.bg);
  scene.background = bgColor;
  scene.fog = new THREE.FogExp2(pal.fog, pal.fogDensity);

  const skyDomeGeo = new THREE.SphereGeometry(125, 32, 20);
  const skyDomeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 horizon = vec3(${pal.horizonVec[0]}, ${pal.horizonVec[1]}, ${pal.horizonVec[2]});
        vec3 zenith = vec3(${pal.zenithVec[0]}, ${pal.zenithVec[1]}, ${pal.zenithVec[2]});
        vec3 col = mix(horizon, zenith, clamp(pow(max(h, 0.0), 0.55), 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  group.add(new THREE.Mesh(skyDomeGeo, skyDomeMat));
  disposables.push(skyDomeGeo, skyDomeMat);

  // Full Moon + Atmospheric Scattering Halo
  const moonGeo = new THREE.SphereGeometry(5.2, 24, 20);
  const moonMat = new THREE.MeshBasicMaterial({ color: pal.moonColor, fog: false });
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.position.set(-36, 42, -72);
  group.add(moonMesh);
  disposables.push(moonGeo, moonMat);

  const haloGeo = new THREE.CircleGeometry(14.0, 32);
  const haloMat = new THREE.MeshBasicMaterial({
    map: textures.mistSprite,
    color: pal.haloColor,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    fog: false,
  });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.position.copy(moonMesh.position);
  halo.lookAt(0, 0, 0);
  group.add(halo);
  disposables.push(haloGeo, haloMat);

  // Crisp Night Starfield
  const starCount = 460;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.44;
    const r = 112 + Math.random() * 10;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = Math.max(12, r * Math.cos(phi));
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xdbeafe,
    size: 0.55,
    sizeAttenuation: true,
    fog: false,
  });
  group.add(new THREE.Points(starGeo, starMat));
  disposables.push(starGeo, starMat);

  // Extended Outer Rock Shelf + Wet Cobblestone Courtyard
  const outerGroundGeo = new THREE.CircleGeometry(98, 48);
  outerGroundGeo.rotateX(-Math.PI / 2);
  const outerGroundMat = new THREE.MeshStandardMaterial({
    color: pal.outerTint,
    roughness: 0.94,
    metalness: 0.04,
  });
  const outerGround = new THREE.Mesh(outerGroundGeo, outerGroundMat);
  outerGround.position.y = -0.18;
  outerGround.receiveShadow = true;
  group.add(outerGround);
  disposables.push(outerGroundGeo, outerGroundMat);

  const arenaFloorGeo = new THREE.CylinderGeometry(arenaRadius + 1.2, arenaRadius + 1.8, 0.2, 56);
  const arenaFloorMat = new THREE.MeshStandardMaterial({
    color: pal.floorTint,
    map: textures.stoneAlbedo,
    normalMap: textures.stoneNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: textures.stoneRoughness,
    roughness: 0.88,
    metalness: 0.16,
  });
  const arenaFloor = new THREE.Mesh(arenaFloorGeo, arenaFloorMat);
  arenaFloor.position.y = -0.1;
  arenaFloor.receiveShadow = true;
  group.add(arenaFloor);
  disposables.push(arenaFloorGeo, arenaFloorMat);

  // Carved Metallic Courtyard Ritual Ring
  const ringGeo = new THREE.RingGeometry(arenaRadius - 0.65, arenaRadius - 0.32, 64);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshStandardMaterial({
    color: pal.ringColor,
    metalness: 0.78,
    roughness: 0.32,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.position.y = 0.015;
  ringMesh.receiveShadow = true;
  group.add(ringMesh);
  disposables.push(ringGeo, ringMat);

  // Ruined Gothic Pillars & Fallen Stone Blocks (leaving south gate open for the Dark Souls causeway)
  const pillarCount = 16;
  const pillarGeo = new THREE.CylinderGeometry(0.62, 0.74, 6.4, 12);
  const pillarMat = new THREE.MeshStandardMaterial({
    color: pal.pillarColor,
    roughness: 0.88,
    metalness: 0.06,
    normalMap: textures.stoneNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
  });
  const pillarInst = new THREE.InstancedMesh(pillarGeo, pillarMat, pillarCount);
  pillarInst.castShadow = !isSoftwareGl;
  pillarInst.receiveShadow = true;

  const capGeo = new THREE.BoxGeometry(1.85, 0.48, 1.85);
  const capInst = new THREE.InstancedMesh(capGeo, pillarMat, pillarCount);
  capInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < pillarCount; i++) {
    const angle = (i / pillarCount) * Math.PI * 2 + 0.19;
    const r = arenaRadius + 1.35;
    // Leave southern entrance archway unobstructed
    if (Math.sin(angle) > 0.86 && Math.abs(Math.cos(angle)) < 0.38) {
      dummy.position.set(0, -40, 0);
      dummy.scale.set(0.01, 0.01, 0.01);
      dummy.updateMatrix();
      pillarInst.setMatrixAt(i, dummy.matrix);
      capInst.setMatrixAt(i, dummy.matrix);
      continue;
    }
    const hScale =
      zoneId === 'pale_cathedral' || zoneId === 'gilded_sanctum'
        ? 1.15
        : i % 3 === 0
        ? 0.58
        : 0.92 + (i % 2) * 0.18;
    dummy.position.set(Math.cos(angle) * r, (6.4 * hScale) / 2 - 0.1, Math.sin(angle) * r);
    dummy.rotation.set(0, -angle, 0);
    dummy.scale.set(1, hScale, 1);
    dummy.updateMatrix();
    pillarInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(Math.cos(angle) * r, 0.22, Math.sin(angle) * r);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    capInst.setMatrixAt(i, dummy.matrix);
  }
  pillarInst.instanceMatrix.needsUpdate = true;
  capInst.instanceMatrix.needsUpdate = true;
  pillarInst.computeBoundingSphere();
  capInst.computeBoundingSphere();
  group.add(pillarInst, capInst);
  disposables.push(pillarGeo, capGeo, pillarMat);

  // Dark Souls Approach Causeway (extended 84m bridge for Dragonspire, 41m for standard levels)
  const isLongBridge = zoneId === 'dragonspire_bridge';
  const corridorHalfWidth = isLongBridge ? 5.6 : 5.0;
  const corridorZMax = isLongBridge ? 104.0 : 61.0;
  const gateZ = arenaRadius - 0.3;
  const causewayLen = corridorZMax + 1.5 - gateZ;
  const causewayCenterZ = gateZ + causewayLen * 0.5;

  const causewayFloorGeo = new THREE.BoxGeometry(corridorHalfWidth * 2 + 1.6, 0.4, causewayLen);
  const causewayFloor = new THREE.Mesh(causewayFloorGeo, arenaFloorMat);
  causewayFloor.position.set(0, -0.2, causewayCenterZ);
  causewayFloor.receiveShadow = true;
  group.add(causewayFloor);
  disposables.push(causewayFloorGeo);

  const parapetWallGeo = new THREE.BoxGeometry(0.9, 2.3, causewayLen);
  const wallLeft = new THREE.Mesh(parapetWallGeo, pillarMat);
  wallLeft.position.set(-(corridorHalfWidth + 0.95), 1.05, causewayCenterZ);
  wallLeft.castShadow = !isSoftwareGl;
  wallLeft.receiveShadow = true;
  const wallRight = new THREE.Mesh(parapetWallGeo, pillarMat);
  wallRight.position.set(corridorHalfWidth + 0.95, 1.05, causewayCenterZ);
  wallRight.castShadow = !isSoftwareGl;
  wallRight.receiveShadow = true;
  const wallBack = new THREE.Mesh(new THREE.BoxGeometry(corridorHalfWidth * 2 + 2.8, 2.3, 0.9), pillarMat);
  wallBack.position.set(0, 1.05, corridorZMax + 1.3);
  wallBack.receiveShadow = true;
  group.add(wallLeft, wallRight, wallBack);
  disposables.push(parapetWallGeo, wallBack.geometry);

  // Gothic Battlement Columns along the Dark Souls Bridge
  const bridgePillarGeo = new THREE.BoxGeometry(1.15, 5.2, 1.15);
  const bridgeZPositions = isLongBridge
    ? [28, 38, 48, 58, 68, 78, 88, 98]
    : [26.5, 35.5, 44.5, 53.5];
  bridgeZPositions.forEach((zp) => {
    const pL = new THREE.Mesh(bridgePillarGeo, pillarMat);
    pL.position.set(-(corridorHalfWidth + 0.8), 2.5, zp);
    pL.castShadow = !isSoftwareGl;
    pL.receiveShadow = true;
    const pR = new THREE.Mesh(bridgePillarGeo, pillarMat);
    pR.position.set(corridorHalfWidth + 0.8, 2.5, zp);
    pR.castShadow = !isSoftwareGl;
    pR.receiveShadow = true;
    group.add(pL, pR);
  });
  disposables.push(bridgePillarGeo);

  // Towering Fog Gate Archway at gateZ (plus mid-bridge ruin arch on long Dragonspire Bridge)
  const gatePierGeo = new THREE.BoxGeometry(2.1, 6.4, 1.9);
  const gatePierL = new THREE.Mesh(gatePierGeo, pillarMat);
  gatePierL.position.set(-(corridorHalfWidth + 0.1), 3.1, gateZ);
  gatePierL.castShadow = !isSoftwareGl;
  gatePierL.receiveShadow = true;
  const gatePierR = new THREE.Mesh(gatePierGeo, pillarMat);
  gatePierR.position.set(corridorHalfWidth + 0.1, 3.1, gateZ);
  gatePierR.castShadow = !isSoftwareGl;
  gatePierR.receiveShadow = true;
  const gateLintelGeo = new THREE.BoxGeometry(corridorHalfWidth * 2 + 2.4, 1.35, 2.1);
  const gateLintel = new THREE.Mesh(gateLintelGeo, pillarMat);
  gateLintel.position.set(0, 5.9, gateZ);
  gateLintel.castShadow = !isSoftwareGl;
  group.add(gatePierL, gatePierR, gateLintel);
  disposables.push(gatePierGeo, gateLintelGeo);

  if (isLongBridge) {
    const midPierL = new THREE.Mesh(gatePierGeo, pillarMat);
    midPierL.position.set(-(corridorHalfWidth + 0.1), 3.1, 63);
    const midPierR = new THREE.Mesh(gatePierGeo, pillarMat);
    midPierR.position.set(corridorHalfWidth + 0.1, 3.1, 63);
    const midLintel = new THREE.Mesh(gateLintelGeo, pillarMat);
    midLintel.position.set(0, 5.9, 63);
    group.add(midPierL, midPierR, midLintel);
  }

  // Shimmering Dark Souls Fog Wall inside the Archway
  const fogGateGeo = new THREE.PlaneGeometry(corridorHalfWidth * 1.65, 5.25);
  const fogGateMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.78 },
      uColor: { value: new THREE.Color(pal.haloColor) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float w1 = sin(vUv.x * 11.0 + uTime * 2.1) * cos(vUv.y * 8.0 - uTime * 1.4);
        float w2 = sin((vUv.x + vUv.y) * 16.0 - uTime * 2.9);
        float swirl = 0.55 + 0.25 * w1 + 0.2 * w2;
        float edgeX = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        float edgeY = smoothstep(0.0, 0.1, vUv.y) * smoothstep(1.0, 0.82, vUv.y);
        vec3 col = mix(uColor * 0.72, vec3(0.96, 0.97, 1.0), clamp(swirl * 0.65, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(swirl * edgeX * edgeY * uOpacity, 0.0, 0.92));
      }
    `,
  });
  const fogGateMesh = new THREE.Mesh(fogGateGeo, fogGateMat);
  fogGateMesh.position.set(0, 2.6, gateZ);
  group.add(fogGateMesh);
  disposables.push(fogGateGeo, fogGateMat);

  // Distant Mountain Crags (avoid southern causeway path)
  const cragCount = 30;
  const cragGeo = new THREE.ConeGeometry(8.0, 24, 6);
  const cragMat = new THREE.MeshStandardMaterial({
    color: pal.cragColor,
    roughness: 0.96,
    metalness: 0.02,
  });
  const cragInst = new THREE.InstancedMesh(cragGeo, cragMat, cragCount);
  for (let i = 0; i < cragCount; i++) {
    const ang = (i / cragCount) * Math.PI * 2;
    const dist = 74 + (i % 4) * 9;
    const sc = 0.78 + ((i * 37) % 10) * 0.07;
    const cx = Math.cos(ang) * dist;
    const cz = Math.sin(ang) * dist;
    if (cz > 15 && Math.abs(cx) < 16) {
      dummy.position.set(cx + (cx >= 0 ? 18 : -18), 9.5 * sc - 1.5, cz);
    } else {
      dummy.position.set(cx, 9.5 * sc - 1.5, cz);
    }
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.scale.set(sc * 1.25, sc, sc * 0.92);
    dummy.updateMatrix();
    cragInst.setMatrixAt(i, dummy.matrix);
  }
  cragInst.instanceMatrix.needsUpdate = true;
  cragInst.computeBoundingSphere();
  group.add(cragInst);
  disposables.push(cragGeo, cragMat);

  // Six Iron Fire Braziers in Courtyard + Corridor Wall Torches
  const braziers: BrazierLight[] = [];
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1c1f27,
    normalMap: textures.steelNormal,
    metalness: 0.88,
    roughness: 0.34,
  });
  const bowlGeo = new THREE.CylinderGeometry(0.55, 0.25, 0.45, 10);
  const standGeo = new THREE.CylinderGeometry(0.14, 0.24, 1.35, 10);
  const flameGeo = new THREE.ConeGeometry(0.32, 0.78, 8);
  const flameMat = new THREE.MeshBasicMaterial({ color: pal.flameColor });
  disposables.push(ironMat, bowlGeo, standGeo, flameGeo, flameMat);

  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + Math.PI / 3;
    const r = arenaRadius - 0.6;
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;

    const stand = new THREE.Mesh(standGeo, ironMat);
    stand.position.set(x, 0.67, z);
    stand.castShadow = !isSoftwareGl;
    group.add(stand);

    const bowl = new THREE.Mesh(bowlGeo, ironMat);
    bowl.position.set(x, 1.45, z);
    group.add(bowl);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(x, 1.88, z);
    group.add(flame);

    const light = new THREE.PointLight(pal.lightColor, 16, 26, 1.55);
    light.position.set(x, 2.3, z);
    group.add(light);

    braziers.push({
      light,
      flame,
      baseIntensity: 16,
      phase: i * 1.37,
    });
  }

  // Corridor Braziers flanking the Dark Souls Causeway (only 2 PointLights even on long bridge to save GPU)
  const torchZList = isLongBridge ? [33, 53, 73, 93] : [31, 49];
  torchZList.forEach((cz, idx) => {
    let light: THREE.PointLight | null = null;
    if (!isLongBridge || idx === 0 || idx === 2) {
      light = new THREE.PointLight(pal.lightColor, 15, isLongBridge ? 34 : 22, 1.5);
      light.position.set(0, 3.2, cz);
      group.add(light);
    }

    [-(corridorHalfWidth - 0.05), corridorHalfWidth - 0.05].forEach((cx, sideIdx) => {
      const stand = new THREE.Mesh(standGeo, ironMat);
      stand.position.set(cx, 0.67, cz);
      const bowl = new THREE.Mesh(bowlGeo, ironMat);
      bowl.position.set(cx, 1.45, cz);
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(cx, 1.88, cz);
      group.add(stand, bowl, flame);
      if (light && sideIdx === 0) {
        braziers.push({
          light,
          flame,
          baseIntensity: 15,
          phase: 4.1 + idx * 1.2,
        });
      }
    });
  });

  // Dark Souls Starting Bonfire Shrine with Coiled Sword at Entrance Terrace
  const bonfirePos = new THREE.Vector3(0, 0, corridorZMax - 2.8);
  const bonfireGroup = new THREE.Group();
  bonfireGroup.position.copy(bonfirePos);
  const ashGeo = new THREE.ConeGeometry(0.95, 0.36, 12);
  const ashMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.96, metalness: 0.05 });
  const ashMound = new THREE.Mesh(ashGeo, ashMat);
  ashMound.position.y = 0.18;
  bonfireGroup.add(ashMound);

  const coiledBladeGeo = new THREE.BoxGeometry(0.065, 1.45, 0.025);
  const coiledMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.88,
    roughness: 0.35,
  });
  const coiledSword = new THREE.Mesh(coiledBladeGeo, coiledMat);
  coiledSword.position.set(0, 0.72, 0);
  coiledSword.rotation.z = 0.16;
  coiledSword.rotation.x = -0.12;
  const coiledGuard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.04), coiledMat);
  coiledGuard.position.set(-0.08, 1.15, 0.05);
  coiledGuard.rotation.z = 0.16;
  const bonFlameGeo = new THREE.ConeGeometry(0.36, 0.92, 8);
  const bonFlameMat = new THREE.MeshBasicMaterial({ color: 0xff7b29 });
  const bonFlame = new THREE.Mesh(bonFlameGeo, bonFlameMat);
  bonFlame.position.set(0, 0.56, 0);
  const bonLight = new THREE.PointLight(0xff7722, 18, 20, 1.6);
  bonLight.position.set(0, 1.2, 0);
  bonfireGroup.add(coiledSword, coiledGuard, bonFlame, bonLight);
  group.add(bonfireGroup);
  disposables.push(ashGeo, ashMat, coiledBladeGeo, coiledMat, bonFlameGeo, bonFlameMat);

  braziers.push({
    light: bonLight,
    flame: bonFlame,
    baseIntensity: 18,
    phase: 2.7,
  });

  // Drifting Ground Mist across the Courtyard & Causeway
  const mistCount = 64;
  const mistPos = new Float32Array(mistCount * 3);
  for (let i = 0; i < mistCount; i++) {
    const ang = Math.random() * Math.PI * 2;
    const r = 3 + Math.random() * (arenaRadius + 3);
    mistPos[i * 3] = Math.cos(ang) * r;
    mistPos[i * 3 + 1] = 0.5 + Math.random() * 1.1;
    mistPos[i * 3 + 2] = Math.sin(ang) * r;
  }
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
  const mistMat = new THREE.PointsMaterial({
    map: textures.mistSprite,
    color: pal.mistColor,
    size: 7.5,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const mistPoints = new THREE.Points(mistGeo, mistMat);
  mistPoints.frustumCulled = false;
  group.add(mistPoints);
  disposables.push(mistGeo, mistMat);

  scene.add(group);

  return {
    group,
    braziers,
    mistPoints,
    fogGateMesh,
    fogGateMat,
    bonfirePos,
    arenaRadius,
    corridorHalfWidth,
    corridorZMax,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
      scene.remove(group);
    },
  };
}
