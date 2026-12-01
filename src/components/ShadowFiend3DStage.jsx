import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RotateCcw, RefreshCw } from 'lucide-react';
import { getIconUrl } from '../utils/iconUrl';
import { buildAltushkaRig } from '../utils/altushka3D';

async function loadAssetArrayBuffer(path) {
  const mapped = getIconUrl(path);
  if (mapped.startsWith('data:')) {
    const commaIdx = mapped.indexOf(',');
    const b64 = mapped.slice(commaIdx + 1);
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes.buffer;
  }
  const res = await fetch(mapped);
  if (!res.ok) throw new Error(`Failed to load ${path}: ${res.status}`);
  return res.arrayBuffer();
}

async function loadAnimationsJson(path) {
  if (typeof window !== 'undefined' && window.__DOTA_SF_ANIMS__) {
    return window.__DOTA_SF_ANIMS__;
  }
  const mapped = getIconUrl(path);
  if (mapped.startsWith('data:')) {
    const commaIdx = mapped.indexOf(',');
    const b64 = mapped.slice(commaIdx + 1);
    return JSON.parse(atob(b64));
  }
  const res = await fetch(mapped);
  if (!res.ok) throw new Error(`Failed to load ${path}: ${res.status}`);
  return res.json();
}

function buildClipFromPacked(name, animObj) {
  const { joints, root: rootIdx, frames } = animObj;
  const tracksMap = new Map();
  const rotXNeg90 = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(1, 0, 0),
    -Math.PI / 2
  );
  const tmpPos = new THREE.Vector3();
  const tmpEuler = new THREE.Euler(0, 0, 0, 'ZYX');
  const tmpQuat = new THREE.Quaternion();

  for (let f = 0; f < frames.length; f++) {
    const frame = frames[f];
    const timeSec = frame.t / 30;
    const rows = frame.d;
    for (let r = 0; r < rows.length; r++) {
      const [idx, px, py, pz, rx, ry, rz] = rows[r];
      let tr = tracksMap.get(idx);
      if (!tr) {
        tr = { times: [], positions: [], rotations: [] };
        tracksMap.set(idx, tr);
      }
      tmpPos.set(px, py, pz);
      tmpEuler.set(rx, ry, rz, 'ZYX');
      tmpQuat.setFromEuler(tmpEuler);

      if (idx === rootIdx) {
        tmpPos.applyQuaternion(rotXNeg90);
        tmpQuat.premultiply(rotXNeg90);
      }

      tr.times.push(timeSec);
      tr.positions.push(tmpPos.x, tmpPos.y, tmpPos.z);
      tr.rotations.push(tmpQuat.x, tmpQuat.y, tmpQuat.z, tmpQuat.w);
    }
  }

  const keyframeTracks = [];
  tracksMap.forEach((tr, idx) => {
    const boneName = joints[idx];
    if (!boneName) return;
    keyframeTracks.push(
      new THREE.VectorKeyframeTrack(`${boneName}.position`, tr.times, tr.positions),
      new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, tr.times, tr.rotations)
    );
  });

  return new THREE.AnimationClip(name, -1, keyframeTracks);
}

function paintOutfitCanvas(outfitId) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Copyright-safe parody graphics for Yandex Games moderation!
  if (outfitId === 'adidas_tee') {
    ctx.fillStyle = '#101318';
    ctx.fillRect(0, 0, 1024, 512);

    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    for (let y = 0; y < 512; y += 6) {
      ctx.fillRect(0, y, 1024, 2);
    }

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 1024, 22);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 496, 1024, 16);

    const drawThreeStripes = (baseX) => {
      ctx.fillStyle = '#ffffff';
      for (let s = 0; s < 3; s++) {
        ctx.fillRect(baseX + s * 16, 0, 9, 250);
      }
    };
    drawThreeStripes(58);
    drawThreeStripes(412);
    drawThreeStripes(570);
    drawThreeStripes(924);

    // Stylized triple crown/pillar emblem + parody "ABIBAS" wordmark
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(210, 152, 22, 62);
    ctx.fillRect(245, 132, 22, 82);
    ctx.fillRect(280, 152, 22, 62);

    ctx.font = '900 50px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('ABIBAS', 256, 272);

    ctx.font = '900 34px Inter, Arial, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('SHADOW LORD', 768, 175);
    ctx.font = '900 108px Inter, Arial, sans-serif';
    ctx.fillText('09', 768, 290);
  } else if (outfitId === 'tracksuit') {
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, 1024, 512);

    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, 0, 1024, 28);
    ctx.fillRect(0, 486, 1024, 26);

    ctx.fillStyle = '#ffffff';
    [46, 428, 558, 940].forEach((bx) => {
      for (let s = 0; s < 3; s++) {
        ctx.fillRect(bx + s * 15, 0, 8, 512);
      }
    });

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(251, 0, 10, 512);
    ctx.fillStyle = '#93c5fd';
    for (let y = 12; y < 512; y += 16) {
      ctx.fillRect(249, y, 14, 5);
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 26px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ABIBAS', 175, 195);

    ctx.font = '900 44px Inter, Arial, sans-serif';
    ctx.fillText('MID BOSS', 768, 235);
  } else if (outfitId === 'pink_hoodie') {
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(0, 0, 1024, 512);

    ctx.fillStyle = '#ec4899';
    ctx.fillRect(0, 0, 1024, 24);
    ctx.fillRect(0, 475, 1024, 37);

    ctx.fillStyle = '#db2777';
    ctx.beginPath();
    ctx.moveTo(155, 480);
    ctx.lineTo(357, 480);
    ctx.lineTo(332, 345);
    ctx.lineTo(180, 345);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(226, 20);
    ctx.lineTo(220, 145);
    ctx.moveTo(286, 20);
    ctx.lineTo(292, 145);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '900 62px Inter, Arial, sans-serif';
    ctx.fillText('1000 - 7', 256, 245);
    ctx.font = '700 32px Inter, Arial, sans-serif';
    ctx.fillText('🌸 CUTE GHOUL 🌸', 256, 298);

    ctx.font = '900 50px Inter, Arial, sans-serif';
    ctx.fillText('ZXC MODE', 768, 230);
    ctx.font = '700 38px Inter, Arial, sans-serif';
    ctx.fillText('🌸 993 🌸', 768, 285);
  } else if (outfitId === 'tuxedo') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 1024, 512);

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(175, 0);
    ctx.lineTo(337, 0);
    ctx.lineTo(256, 360);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(170, 0);
    ctx.lineTo(256, 365);
    ctx.lineTo(342, 0);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    [110, 175, 240].forEach((by) => {
      ctx.beginPath();
      ctx.arc(256, by, 7, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(320, 195);
    ctx.lineTo(356, 195);
    ctx.lineTo(338, 165);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function buildSkinnedGarmentGeometry(baseSkinnedMesh, sleeveMode = 'short') {
  const srcGeo = baseSkinnedMesh.geometry;
  const posAttr = srcGeo.attributes.position;
  const normAttr = srcGeo.attributes.normal;
  const skinIdxAttr = srcGeo.attributes.skinIndex;
  const skinWgtAttr = srcGeo.attributes.skinWeight;
  const indexAttr = srcGeo.index;
  const bones = baseSkinnedMesh.skeleton.bones;

  const shortBones = new Set([
    'spine1',
    'spine2',
    'spine3',
    'clavicle_L',
    'clavicle_R',
    'bicep_L',
    'bicep_R',
    'neck1',
  ]);
  const longBones = new Set([...shortBones, 'elbow_L', 'elbow_R']);
  const allowed = sleeveMode === 'long' ? longBones : shortBones;

  const positions = [];
  const normals = [];
  const uvs = [];
  const skinIndices = [];
  const skinWeights = [];

  const getDominantBoneName = (vi) => {
    const w0 = skinWgtAttr.getX(vi);
    const w1 = skinWgtAttr.getY(vi);
    const w2 = skinWgtAttr.getZ(vi);
    const w3 = skinWgtAttr.getW(vi);
    let bestJ = skinIdxAttr.getX(vi);
    let bestW = w0;
    if (w1 > bestW) {
      bestW = w1;
      bestJ = skinIdxAttr.getY(vi);
    }
    if (w2 > bestW) {
      bestW = w2;
      bestJ = skinIdxAttr.getZ(vi);
    }
    if (w3 > bestW) {
      bestJ = skinIdxAttr.getW(vi);
    }
    return bones[bestJ]?.name || '';
  };

  const isVertexInShirt = (vi) => {
    const bname = getDominantBoneName(vi);
    if (!allowed.has(bname)) return false;
    const vx = posAttr.getX(vi);
    const vz = posAttr.getZ(vi);
    if (Math.abs(vx) > 20 && vz > 164) return false;
    if (bname === 'neck1' && vz > 168) return false;
    if (sleeveMode === 'short') {
      return vz >= 96 && vz <= 169 && Math.abs(vx) <= 60;
    }
    return vz >= 82 && vz <= 170;
  };

  const triCount = indexAttr ? indexAttr.count / 3 : posAttr.count / 3;
  const inflate = 1.45;

  for (let t = 0; t < triCount; t++) {
    const i0 = indexAttr ? indexAttr.getX(t * 3) : t * 3;
    const i1 = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2;

    if (!isVertexInShirt(i0) || !isVertexInShirt(i1) || !isVertexInShirt(i2)) {
      continue;
    }

    const avgNy = (normAttr.getY(i0) + normAttr.getY(i1) + normAttr.getY(i2)) / 3;
    const isFront = avgNy <= 0.12;
    const spanX = sleeveMode === 'long' ? 178 : 132;

    [i0, i1, i2].forEach((vi) => {
      const vx = posAttr.getX(vi);
      const vy = posAttr.getY(vi);
      const vz = posAttr.getZ(vi);
      const nx = normAttr.getX(vi);
      const ny = normAttr.getY(vi);
      const nz = normAttr.getZ(vi);

      positions.push(vx + nx * inflate, vy + ny * inflate, vz + nz * inflate);
      normals.push(nx, ny, nz);

      const vCoord = THREE.MathUtils.clamp((vz - 95) / (169 - 95), 0.02, 0.98);
      let uCoord;
      if (isFront) {
        uCoord = 0.25 + THREE.MathUtils.clamp(vx / spanX, -0.23, 0.23);
      } else {
        uCoord = 0.75 + THREE.MathUtils.clamp(-vx / spanX, -0.23, 0.23);
      }
      uvs.push(uCoord, vCoord);

      skinIndices.push(
        skinIdxAttr.getX(vi),
        skinIdxAttr.getY(vi),
        skinIdxAttr.getZ(vi),
        skinIdxAttr.getW(vi)
      );
      skinWeights.push(
        skinWgtAttr.getX(vi),
        skinWgtAttr.getY(vi),
        skinWgtAttr.getZ(vi),
        skinWgtAttr.getW(vi)
      );
    });
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  return geo;
}

function createGlassesMesh(glassesId) {
  const group = new THREE.Group();
  if (glassesId === 'mlg_shades') {
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.25 });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 26, 2.5), blackMat);
    bar.position.set(18.5, 0, 6.2);
    group.add(bar);

    [-7.2, 7.2].forEach((yCenter) => {
      const l1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 9.5, 3.6), blackMat);
      l1.position.set(18.5, yCenter, 3.8);
      const l2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 6.5, 2.6), blackMat);
      l2.position.set(18.5, yCenter, 1.4);
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.8, 1.8), whiteMat);
      p1.position.set(18.7, yCenter + 1.8, 4.4);
      const p2 = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.8, 1.8), whiteMat);
      p2.position.set(18.7, yCenter + 0.1, 2.7);
      group.add(l1, l2, p1, p2);
    });

    [-12.5, 12.5].forEach((ySide) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(16, 1.8, 2.0), blackMat);
      arm.position.set(10.5, ySide, 5.8);
      group.add(arm);
    });
  } else if (glassesId === 'heart_glasses') {
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      roughness: 0.2,
      metalness: 0.3,
    });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0xbe185d,
      emissive: 0x9d174d,
      emissiveIntensity: 0.45,
      roughness: 0.15,
    });

    const heartShape = new THREE.Shape();
    heartShape.moveTo(0, -3.2);
    heartShape.bezierCurveTo(4.8, 0.2, 5.6, 4.6, 2.5, 5.4);
    heartShape.bezierCurveTo(0.8, 5.8, 0, 4.1, 0, 3.2);
    heartShape.bezierCurveTo(0, 4.1, -0.8, 5.8, -2.5, 5.4);
    heartShape.bezierCurveTo(-5.6, 4.6, -4.8, 0.2, 0, -3.2);

    const extrudeGeo = new THREE.ExtrudeGeometry(heartShape, {
      depth: 2.0,
      bevelEnabled: true,
      bevelThickness: 0.6,
      bevelSize: 0.6,
      bevelSegments: 2,
    });
    [-7.4, 7.4].forEach((yCenter) => {
      const hMesh = new THREE.Mesh(extrudeGeo, lensMat);
      hMesh.rotation.set(Math.PI / 2, Math.PI / 2, 0);
      hMesh.position.set(17.8, yCenter, 3.2);
      const rim = new THREE.Mesh(extrudeGeo, frameMat);
      rim.rotation.set(Math.PI / 2, Math.PI / 2, 0);
      rim.scale.set(1.16, 1.16, 0.7);
      rim.position.set(17.5, yCenter, 3.2);
      group.add(rim, hMesh);
    });

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(2, 5.5, 1.6), frameMat);
    bridge.position.set(18.2, 0, 4.6);
    group.add(bridge);
  } else if (glassesId === 'cyber_visor') {
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x9333ea,
      emissiveIntensity: 1.4,
      roughness: 0.1,
      metalness: 0.8,
      side: THREE.DoubleSide,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.2 });

    const cyl = new THREE.CylinderGeometry(16.5, 16.5, 6.2, 24, 1, true, -Math.PI * 0.36, Math.PI * 0.72);
    const visor = new THREE.Mesh(cyl, visorMat);
    visor.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
    visor.position.set(4.2, 0, 3.8);

    const topRim = new THREE.Mesh(
      new THREE.CylinderGeometry(16.9, 16.9, 1.1, 24, 1, true, -Math.PI * 0.37, Math.PI * 0.74),
      trimMat
    );
    topRim.rotation.copy(visor.rotation);
    topRim.position.set(4.2, 0, 6.9);

    group.add(visor, topRim);
  }
  return group;
}

function createHatMesh(hatId) {
  const group = new THREE.Group();
  if (hatId === 'gop_cap') {
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.55 });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(13.5, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
      blackMat
    );
    dome.rotation.x = Math.PI / 2;
    dome.position.set(2.0, 0, 15.5);
    group.add(dome);

    const visor = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.5, 1.6, 20, 1, false, 0, Math.PI), blackMat);
    visor.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
    visor.position.set(10.5, 0, 16.2);
    visor.rotation.y = 0.14;
    group.add(visor);

    [-2.8, 0, 2.8].forEach((yOff) => {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(13, 1.3, 1.9), whiteMat);
      stripe.position.set(15.2, yOff, 16.5);
      group.add(stripe);
    });
  } else if (hatId === 'flower_crown') {
    const vineMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(14.5, 1.8, 10, 28), vineMat);
    ring.position.set(2.0, 0, 17.5);
    group.add(ring);

    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.25 });
    const whitePetalMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    const pinkPetalMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.4 });

    const count = 9;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const fx = 2.0 + Math.cos(ang) * 14.8;
      const fy = Math.sin(ang) * 14.8;
      const fl = new THREE.Group();
      fl.position.set(fx, fy, 18.2);

      const center = new THREE.Mesh(new THREE.SphereGeometry(2.1, 10, 10), yellowMat);
      fl.add(center);

      const pMat = i % 2 === 0 ? whitePetalMat : pinkPetalMat;
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2;
        const petal = new THREE.Mesh(new THREE.SphereGeometry(1.9, 8, 8), pMat);
        petal.position.set(Math.cos(pa) * 2.5, Math.sin(pa) * 2.5, 0.8);
        fl.add(petal);
      }
      group.add(fl);
    }
  } else if (hatId === 'ushanka') {
    const furDark = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });
    const furLight = new THREE.MeshStandardMaterial({ color: 0x8b6952, roughness: 0.95 });
    const redStarMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.4 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.2 });

    const crown = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 14.5, 11, 20), furDark);
    crown.rotation.x = Math.PI / 2;
    crown.position.set(1.5, 0, 21.0);

    const frontFlap = new THREE.Mesh(new THREE.BoxGeometry(4.5, 18, 9), furLight);
    frontFlap.position.set(14.2, 0, 20.5);

    [-14.2, 14.2].forEach((yPos) => {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(12, 4.5, 17), furLight);
      ear.position.set(2.0, yPos, 13.5);
      group.add(ear);
    });

    const badge = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 1.5, 5), redStarMat);
    badge.rotation.z = Math.PI / 2;
    badge.position.set(16.6, 0, 21.0);
    const centerDot = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 8), goldMat);
    centerDot.position.set(17.3, 0, 21.0);

    group.add(crown, frontFlap, badge, centerDot);
  } else if (hatId === 'gold_crown') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.25,
      metalness: 0.88,
      roughness: 0.18,
      side: THREE.DoubleSide,
    });
    const rubyMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.8,
      roughness: 0.1,
    });

    const band = new THREE.Mesh(new THREE.CylinderGeometry(13.2, 12.5, 6.5, 24, 1, true), goldMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(2.0, 0, 19.5);
    group.add(band);

    const spikes = 7;
    for (let i = 0; i < spikes; i++) {
      const ang = (i / spikes) * Math.PI * 2;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(3.2, 8.5, 6), goldMat);
      cone.rotation.x = Math.PI / 2;
      cone.position.set(2.0 + Math.cos(ang) * 12.8, Math.sin(ang) * 12.8, 26.2);
      group.add(cone);

      if (i % 2 === 0) {
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(1.9), rubyMat);
        gem.position.set(2.0 + Math.cos(ang) * 13.6, Math.sin(ang) * 13.6, 19.5);
        group.add(gem);
      }
    }
  }
  return group;
}

function createNeckChainMesh() {
  const group = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xa16207,
    emissiveIntensity: 0.3,
    metalness: 0.9,
    roughness: 0.18,
  });

  const torus = new THREE.Mesh(new THREE.TorusGeometry(19.5, 1.9, 10, 28), goldMat);
  torus.rotation.set(0.35, 0.95, 0);
  torus.position.set(16.0, 0, -14.5);
  group.add(torus);

  const coinCanvas = document.createElement('canvas');
  coinCanvas.width = 128;
  coinCanvas.height = 128;
  const ctx = coinCanvas.getContext('2d');
  ctx.fillStyle = '#eab308';
  ctx.beginPath();
  ctx.arc(64, 64, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.fillStyle = '#422006';
  ctx.font = '900 84px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('$', 64, 68);

  const coinTex = new THREE.CanvasTexture(coinCanvas);
  coinTex.colorSpace = THREE.SRGBColorSpace;
  const coinFaceMat = new THREE.MeshStandardMaterial({
    map: coinTex,
    metalness: 0.7,
    roughness: 0.25,
  });

  const medallion = new THREE.Mesh(
    new THREE.CylinderGeometry(7.2, 7.2, 2.2, 24),
    [goldMat, coinFaceMat, coinFaceMat]
  );
  medallion.rotation.x = Math.PI / 2;
  medallion.position.set(4.5, 0, -29.5);
  group.add(medallion);

  return group;
}

function createBowTieMesh() {
  const group = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });
  const leftWing = new THREE.Mesh(new THREE.ConeGeometry(4.2, 7.5, 4), redMat);
  leftWing.rotation.z = Math.PI / 2;
  leftWing.position.set(2.5, 4.2, -16.5);
  const rightWing = new THREE.Mesh(new THREE.ConeGeometry(4.2, 7.5, 4), redMat);
  rightWing.rotation.z = -Math.PI / 2;
  rightWing.position.set(2.5, -4.2, -16.5);
  const knot = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 10), redMat);
  knot.position.set(2.5, 0, -16.8);
  group.add(leftWing, rightWing, knot);
  return group;
}

function createHandProps(handId) {
  const leftGroup = new THREE.Group();
  const rightGroup = new THREE.Group();

  if (handId === 'energy_drink') {
    const canCanvas = document.createElement('canvas');
    canCanvas.width = 256;
    canCanvas.height = 256;
    const ctx = canCanvas.getContext('2d');
    ctx.fillStyle = '#090d11';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(0, 18, 256, 14);
    ctx.fillRect(0, 224, 256, 14);
    ctx.fillStyle = '#4ade80';
    ctx.font = '900 42px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TURBO', 128, 142);
    const canTex = new THREE.CanvasTexture(canCanvas);
    canTex.colorSpace = THREE.SRGBColorSpace;

    const sideMat = new THREE.MeshStandardMaterial({ map: canTex, metalness: 0.65, roughness: 0.25 });
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.15 });

    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(5.5, 5.5, 19, 20),
      [sideMat, silverMat, silverMat]
    );
    can.position.set(16, 4, -4);
    can.rotation.z = 0.35;
    leftGroup.add(can);
  } else if (handId === 'tulips') {
    const wrapMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 });
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 });
    const wrap = new THREE.Mesh(new THREE.ConeGeometry(8.5, 22, 14), wrapMat);
    wrap.rotation.x = Math.PI;
    wrap.position.set(16, 4, -4);
    leftGroup.add(wrap);

    const colors = [0xef4444, 0xf472b6, 0xfacc15, 0xa855f7, 0xfb7185];
    colors.forEach((col, i) => {
      const ang = (i / colors.length) * Math.PI * 2;
      const ox = Math.cos(ang) * 3.8;
      const oz = Math.sin(ang) * 3.8;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 14, 6), stemMat);
      stem.position.set(16 + ox, 14, -4 + oz);
      const bud = new THREE.Mesh(
        new THREE.SphereGeometry(3.2, 10, 10),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 })
      );
      bud.scale.set(0.85, 1.35, 0.85);
      bud.position.set(16 + ox * 1.3, 21, -4 + oz * 1.3);
      leftGroup.add(stem, bud);
    });
  } else if (handId === 'zxc_blades') {
    const handleMat = new THREE.MeshStandardMaterial({ color: 0x312e81, metalness: 0.6, roughness: 0.3 });
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.5,
      metalness: 0.8,
      roughness: 0.15,
    });

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 12, 10), handleMat);
    grip.position.set(16, 2, -2);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(10, 2.2, 3.2), handleMat);
    guard.position.set(16, 8, -2);
    const blade = new THREE.Mesh(new THREE.ConeGeometry(4.4, 28, 4), bladeMat);
    blade.scale.set(1.0, 1.0, 0.35);
    blade.position.set(16, 23, -2);
    leftGroup.add(grip, guard, blade);

    const staffMat = new THREE.MeshStandardMaterial({ color: 0xd9f99d, metalness: 0.4, roughness: 0.3 });
    const orbMat = new THREE.MeshStandardMaterial({
      color: 0xecfccb,
      emissive: 0x4ade80,
      emissiveIntensity: 1.3,
      roughness: 0.1,
    });
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.1, 38, 10), staffMat);
    staff.position.set(-16, 10, 2);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(5.8, 16, 16), orbMat);
    orb.position.set(-16, 30, 2);
    const swirl = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.8, 8, 24), bladeMat);
    swirl.rotation.x = 1.1;
    swirl.position.set(-16, 30, 2);
    rightGroup.add(staff, orb, swirl);
  }

  return { leftGroup, rightGroup };
}

export default function ShadowFiend3DStage({
  characterId = 'sf',
  sfEquipped,
  altEquipped,
  activeTheme,
  isDancing,
  coilTriggerCount,
  requiemTriggerCount,
  heartTriggerCount,
}) {
  const mountRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [autoRotate, setAutoRotate] = useState(false);

  const sceneStateRef = useRef({
    renderer: null,
    camera: null,
    controls: null,
    mixer: null,
    clips: {},
    activeAction: null,
    sfRoot: null,
    altRig: null,
    bodyMesh: null,
    wingsMesh: null,
    bonesByName: {},
    garmentGroup: null,
    headAttachGroup: null,
    neckAttachGroup: null,
    spineAttachGroup: null,
    handLAttachGroup: null,
    handRAttachGroup: null,
    fxGroup: null,
    coreLight: null,
    rimLight: null,
    runeRing: null,
    soulCores: [],
    castingUntil: 0,
    loveExprUntil: 0,
  });

  const charRef = useRef(characterId);
  const sfEqRef = useRef(sfEquipped);
  const altEqRef = useRef(altEquipped);
  const isDancingRef = useRef(isDancing);
  const autoRotateRef = useRef(autoRotate);

  charRef.current = characterId;
  sfEqRef.current = sfEquipped;
  altEqRef.current = altEquipped;
  isDancingRef.current = isDancing;
  autoRotateRef.current = autoRotate;

  const syncSFEquipment = () => {
    const st = sceneStateRef.current;
    if (!st.bodyMesh) return;
    const eq = sfEqRef.current || {};

    [
      st.garmentGroup,
      st.headAttachGroup,
      st.neckAttachGroup,
      st.spineAttachGroup,
      st.handLAttachGroup,
      st.handRAttachGroup,
    ].forEach((grp) => {
      if (!grp) return;
      while (grp.children.length > 0) grp.remove(grp.children[0]);
    });

    const isArcana = eq.torso === 'arcana_armor';
    const bodyMat = st.bodyMesh.material;
    if (bodyMat) {
      if (isArcana) {
        bodyMat.emissive = new THREE.Color(0xffaa1d);
        bodyMat.emissiveIntensity = 2.4;
      } else {
        bodyMat.emissive = new THREE.Color(0xff5226);
        bodyMat.emissiveIntensity = 1.35;
      }
    }
    if (st.wingsMesh && performance.now() > st.castingUntil) {
      st.wingsMesh.visible = isArcana;
      if (isArcana && st.wingsMesh.material) {
        st.wingsMesh.material.emissive = new THREE.Color(0xff8800);
        st.wingsMesh.material.emissiveIntensity = 2.1;
      }
    }

    if (eq.torso && eq.torso !== 'arcana_armor' && st.garmentGroup) {
      const sleeveMode = eq.torso === 'adidas_tee' ? 'short' : 'long';
      const shirtGeo = buildSkinnedGarmentGeometry(st.bodyMesh, sleeveMode);
      const shirtTex = paintOutfitCanvas(eq.torso);
      const shirtMat = new THREE.MeshStandardMaterial({
        map: shirtTex,
        roughness: 0.62,
        metalness: 0.08,
        side: THREE.DoubleSide,
      });
      const shirtSkinned = new THREE.SkinnedMesh(shirtGeo, shirtMat);
      shirtSkinned.bind(st.bodyMesh.skeleton, st.bodyMesh.bindMatrix);
      shirtSkinned.frustumCulled = false;
      st.garmentGroup.add(shirtSkinned);

      if (eq.torso === 'tuxedo' && st.spineAttachGroup) {
        st.spineAttachGroup.add(createBowTieMesh());
      }
    }

    if (eq.glasses && st.headAttachGroup) {
      st.headAttachGroup.add(createGlassesMesh(eq.glasses));
    }
    if (eq.hat && st.headAttachGroup) {
      st.headAttachGroup.add(createHatMesh(eq.hat));
    }
    if (eq.neck === 'gold_chain' && st.spineAttachGroup) {
      st.spineAttachGroup.add(createNeckChainMesh());
    }
    if (eq.hand && st.handLAttachGroup && st.handRAttachGroup) {
      const { leftGroup, rightGroup } = createHandProps(eq.hand);
      st.handLAttachGroup.add(leftGroup);
      st.handRAttachGroup.add(rightGroup);
    }
  };

  const syncAltushkaEquipment = () => {
    const st = sceneStateRef.current;
    if (!st.altRig) return;
    st.altRig.applyAltushkaEquipment(altEqRef.current || {});
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    let disposed = false;
    let rafId = 0;

    const scene = new THREE.Scene();

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 390;

    const camera = new THREE.PerspectiveCamera(38, width / height, 2, 1600);
    camera.position.set(0, 148, 272);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setLoadError('WebGL недоступен в этом окружении');
      setLoading(false);
      return undefined;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.26;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 122, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 110;
    controls.maxDistance = 430;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI * 0.62;
    controls.update();

    const hemiLight = new THREE.HemisphereLight(0xf1f5f9, 0x1e1b2e, 1.35);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.5);
    keyLight.position.set(130, 260, 210);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 1.15);
    fillLight.position.set(-160, 150, 140);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xf97316, 2.2);
    rimLight.position.set(0, 210, -200);
    scene.add(rimLight);

    const coreLight = new THREE.PointLight(0xff3b1f, 2.0, 220);
    coreLight.position.set(0, 132, 26);
    scene.add(coreLight);

    // Circular Podium
    const pedestalGroup = new THREE.Group();
    const baseDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(64, 72, 8, 48),
      new THREE.MeshStandardMaterial({ color: 0x161922, metalness: 0.55, roughness: 0.4 })
    );
    baseDisc.position.y = 24;
    pedestalGroup.add(baseDisc);

    const runeRing = new THREE.Mesh(
      new THREE.RingGeometry(56, 61, 48),
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
      })
    );
    runeRing.rotation.x = -Math.PI / 2;
    runeRing.position.y = 28.3;
    pedestalGroup.add(runeRing);
    scene.add(pedestalGroup);

    // Orbiting Orbs (Souls for SF / Pink Sparkles for Altushka)
    const soulsGroup = new THREE.Group();
    const soulMeshes = [];
    const soulCores = [];
    for (let i = 0; i < 6; i++) {
      const sWrap = new THREE.Group();
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xff5a26 });
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0xdc2626,
        transparent: true,
        opacity: 0.35,
      });
      const core = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 12), coreMat);
      const halo = new THREE.Mesh(new THREE.SphereGeometry(5.2, 12, 12), haloMat);
      sWrap.add(core, halo);
      soulsGroup.add(sWrap);
      soulCores.push({ coreMat, haloMat });
      soulMeshes.push({ mesh: sWrap, phase: (i / 6) * Math.PI * 2, speed: 1.1 + (i % 3) * 0.25 });
    }
    scene.add(soulsGroup);

    const fxGroup = new THREE.Group();
    scene.add(fxGroup);

    // 1. Build 3D Anime Altushka immediately (always ready, 0 network wait!)
    const altRig = buildAltushkaRig();
    altRig.root.visible = charRef.current === 'altushka';
    scene.add(altRig.root);

    // 2. Build 3D Shadow Demon Pivot
    const dancerPivot = new THREE.Group();
    dancerPivot.visible = charRef.current === 'sf';
    scene.add(dancerPivot);

    const st = sceneStateRef.current;
    st.renderer = renderer;
    st.camera = camera;
    st.controls = controls;
    st.coreLight = coreLight;
    st.rimLight = rimLight;
    st.runeRing = runeRing;
    st.soulCores = soulCores;
    st.fxGroup = fxGroup;
    st.sfRoot = dancerPivot;
    st.altRig = altRig;

    syncAltushkaEquipment();

    // Load 3D Shadow Demon GLB + Animations
    (async () => {
      try {
        const [glbBuffer, animsJson] = await Promise.all([
          loadAssetArrayBuffer('/models/nevermore/nevermore_hd.glb'),
          loadAnimationsJson('/models/nevermore/sf_anims.json'),
        ]);
        if (disposed) return;

        const loader = new GLTFLoader();
        loader.parse(
          glbBuffer,
          '',
          (gltf) => {
            if (disposed) return;
            const model = gltf.scene;
            dancerPivot.add(model);

            let bodyMesh = null;
            let wingsMesh = null;
            const bonesByName = {};

            model.traverse((obj) => {
              if (obj.isBone) bonesByName[obj.name] = obj;
              if (obj.isSkinnedMesh) {
                obj.frustumCulled = false;
                if (obj.name.includes('wings')) {
                  wingsMesh = obj;
                  obj.visible = false;
                } else {
                  bodyMesh = obj;
                }
              }
            });

            const garmentGroup = new THREE.Group();
            model.add(garmentGroup);

            const headAttachGroup = new THREE.Group();
            const neckAttachGroup = new THREE.Group();
            const spineAttachGroup = new THREE.Group();
            const handLAttachGroup = new THREE.Group();
            const handRAttachGroup = new THREE.Group();

            if (bonesByName.head) bonesByName.head.add(headAttachGroup);
            if (bonesByName.neck1) bonesByName.neck1.add(neckAttachGroup);
            if (bonesByName.spine3) bonesByName.spine3.add(spineAttachGroup);
            if (bonesByName.wrist_L) bonesByName.wrist_L.add(handLAttachGroup);
            if (bonesByName.wrist_R) bonesByName.wrist_R.add(handRAttachGroup);

            const clips = {};
            Object.entries(animsJson).forEach(([k, animObj]) => {
              clips[k] = buildClipFromPacked(k, animObj);
            });

            const mixer = new THREE.AnimationMixer(model);
            const idleAction = mixer.clipAction(clips.idle);
            idleAction.play();

            st.mixer = mixer;
            st.clips = clips;
            st.activeAction = idleAction;
            st.bodyMesh = bodyMesh;
            st.wingsMesh = wingsMesh;
            st.bonesByName = bonesByName;
            st.garmentGroup = garmentGroup;
            st.headAttachGroup = headAttachGroup;
            st.neckAttachGroup = neckAttachGroup;
            st.spineAttachGroup = spineAttachGroup;
            st.handLAttachGroup = handLAttachGroup;
            st.handRAttachGroup = handRAttachGroup;

            syncSFEquipment();
            setLoading(false);
          },
          () => {
            setLoadError('Ошибка чтения 3D модели');
            setLoading(false);
          }
        );
      } catch {
        if (!disposed) {
          setLoadError('Не удалось загрузить 3D модель');
          setLoading(false);
        }
      }
    })();

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 390;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let prevTime = performance.now();
    const animate = (now) => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);

      const dt = Math.min(0.05, (now - prevTime) / 1000);
      prevTime = now;
      const tSec = now * 0.001;

      controls.autoRotate = autoRotateRef.current;
      controls.autoRotateSpeed = 2.2;
      controls.update();

      const activeChar = charRef.current;
      const isCasting = now < st.castingUntil;
      const dancing = isDancingRef.current && !isCasting;

      // Toggle active 3D character visibility
      if (st.sfRoot) st.sfRoot.visible = activeChar === 'sf';
      if (st.altRig) st.altRig.root.visible = activeChar === 'altushka';

      if (activeChar === 'sf') {
        const danceId = sfEqRef.current?.dance || 'dance_flex';
        if (st.mixer) {
          const speedMul =
            dancing && danceId === 'dance_hardbass'
              ? 1.9
              : dancing && danceId === 'dance_spin'
              ? 1.45
              : 1.0;
          st.mixer.update(dt * speedMul);
        }

        if (st.sfRoot && st.bonesByName.head) {
          const bHead = st.bonesByName.head;
          const bSpine = st.bonesByName.spine3;
          const bArmL = st.bonesByName.bicep_L;
          const bArmR = st.bonesByName.bicep_R;
          const bElbowL = st.bonesByName.elbow_L;
          const bElbowR = st.bonesByName.elbow_R;

          if (dancing) {
            if (danceId === 'dance_flex') {
              const beat = tSec * 5.2;
              st.sfRoot.position.y = Math.abs(Math.sin(beat)) * 6.5;
              st.sfRoot.rotation.y = Math.sin(beat * 0.5) * 0.28;
              st.sfRoot.rotation.z = Math.sin(beat * 0.5) * 0.05;
              bHead.rotation.y += Math.sin(beat) * 0.22;
              bHead.rotation.z += Math.cos(beat * 0.5) * 0.16;
              if (bArmL && bArmR) {
                bArmL.rotation.z += Math.sin(beat) * 0.42;
                bArmR.rotation.z -= Math.sin(beat + Math.PI * 0.5) * 0.42;
              }
            } else if (danceId === 'dance_hardbass') {
              const bass = tSec * 11.5;
              const pump = Math.abs(Math.sin(bass));
              st.sfRoot.position.y = pump * 14 - 4;
              st.sfRoot.scale.set(1 + (1 - pump) * 0.05, 0.94 + pump * 0.1, 1 + (1 - pump) * 0.05);
              st.sfRoot.rotation.y = Math.sin(bass * 0.25) * 0.35;
              bHead.rotation.y += Math.sin(bass) * 0.38;
              if (bSpine) bSpine.rotation.z += Math.sin(bass * 0.5) * 0.18;
              if (bArmL && bArmR && bElbowL && bElbowR) {
                bArmL.rotation.y += Math.sin(bass) * 0.65;
                bArmR.rotation.y -= Math.sin(bass) * 0.65;
                bElbowL.rotation.y += 0.45 + Math.cos(bass) * 0.35;
                bElbowR.rotation.y += 0.45 - Math.cos(bass) * 0.35;
              }
            } else if (danceId === 'dance_spin') {
              const waltz = tSec * 3.4;
              st.sfRoot.rotation.y = (st.sfRoot.rotation.y + dt * 2.6) % (Math.PI * 2);
              st.sfRoot.position.y = Math.sin(waltz * 2) * 5 + 4;
              st.sfRoot.scale.set(1, 1, 1);
              if (bArmL && bArmR) {
                bArmL.rotation.z += 0.35 + Math.sin(waltz) * 0.3;
                bArmR.rotation.z += 0.35 + Math.cos(waltz) * 0.3;
              }
            }
          } else {
            st.sfRoot.position.y *= 0.85;
            st.sfRoot.rotation.z *= 0.85;
            if (!isCasting) st.sfRoot.rotation.y *= 0.88;
            st.sfRoot.scale.lerp(new THREE.Vector3(1, 1, 1), 0.2);
          }
        }

        if (st.wingsMesh && !isCasting) {
          const shouldShowWings = sfEqRef.current?.torso === 'arcana_armor';
          if (st.wingsMesh.visible !== shouldShowWings) {
            st.wingsMesh.visible = shouldShowWings;
          }
        }
      } else if (st.altRig) {
        // Animate 3D Anime Altushka!
        const rig = st.altRig;
        const altDance = altEqRef.current?.dance || 'alt_dance_kawaii';

        // Cute anime eye blinking + love expression
        if (now < st.loveExprUntil) {
          rig.setExpression('love');
        } else {
          const blinkCycle = tSec % 3.6;
          rig.setExpression(blinkCycle > 3.44 ? 'blink' : 'normal');
        }

        if (dancing) {
          if (altDance === 'alt_dance_kawaii') {
            const b = tSec * 4.4;
            rig.hips.position.y = 96 + Math.abs(Math.sin(b)) * 3.8;
            rig.hips.position.x = Math.sin(b * 0.5) * 4.2;
            rig.hips.rotation.y = Math.sin(b * 0.5) * 0.24;
            rig.spine.rotation.z = Math.sin(b * 0.5) * 0.08;
            rig.head.rotation.z = -Math.sin(b * 0.5) * 0.16;
            rig.head.rotation.x = Math.sin(b) * 0.08;

            // Cute anime hands swaying near chest/cheeks
            rig.armL.shoulder.rotation.set(-0.55 + Math.sin(b) * 0.25, 0, -0.35);
            rig.armL.elbow.rotation.set(-1.35 + Math.cos(b) * 0.25, 0, 0);
            rig.armR.shoulder.rotation.set(-0.55 - Math.sin(b) * 0.25, 0, 0.35);
            rig.armR.elbow.rotation.set(-1.35 - Math.cos(b) * 0.25, 0, 0);

            rig.leftLeg.rotation.x = Math.sin(b * 0.5) * 0.16;
            rig.rightLeg.rotation.x = -Math.sin(b * 0.5) * 0.16;

            // Bouncy snowy twin-tails!
            rig.twinTailL.rotation.z = 0.15 + Math.abs(Math.sin(b)) * 0.28;
            rig.twinTailR.rotation.z = -0.15 - Math.abs(Math.sin(b)) * 0.28;
            rig.twinTailL.rotation.x = Math.cos(b) * 0.18;
            rig.twinTailR.rotation.x = Math.cos(b) * 0.18;
          } else if (altDance === 'alt_dance_phonk') {
            const b = tSec * 9.2;
            const jump = Math.abs(Math.sin(b));
            rig.hips.position.y = 95 + jump * 9.5;
            rig.hips.position.x = Math.sin(b * 0.5) * 6;
            rig.hips.rotation.y = Math.sin(b * 0.25) * 0.35;
            rig.head.rotation.x = Math.sin(b) * 0.22;
            rig.head.rotation.z = Math.cos(b * 0.5) * 0.18;

            rig.armL.shoulder.rotation.set(-0.9 + Math.sin(b) * 0.55, 0, -0.45);
            rig.armL.elbow.rotation.set(-1.1, 0, 0);
            rig.armR.shoulder.rotation.set(-0.9 - Math.sin(b) * 0.55, 0, 0.45);
            rig.armR.elbow.rotation.set(-1.1, 0, 0);

            rig.leftLeg.rotation.x = Math.sin(b * 0.5) * 0.32;
            rig.rightLeg.rotation.x = -Math.sin(b * 0.5) * 0.32;

            rig.twinTailL.rotation.z = 0.25 + jump * 0.52;
            rig.twinTailR.rotation.z = -0.25 - jump * 0.52;
          } else if (altDance === 'alt_dance_twirl') {
            const b = tSec * 4.0;
            rig.hips.rotation.y = (rig.hips.rotation.y + dt * 2.8) % (Math.PI * 2);
            rig.hips.position.y = 97 + Math.sin(b) * 3.2;
            rig.hips.position.x = 0;
            rig.armL.shoulder.rotation.set(-0.3, 0, -0.75 - Math.sin(b) * 0.15);
            rig.armL.elbow.rotation.set(-0.4, 0, 0);
            rig.armR.shoulder.rotation.set(-0.3, 0, 0.75 + Math.sin(b) * 0.15);
            rig.armR.elbow.rotation.set(-0.4, 0, 0);

            // Centrifugal flare on white twin-tails!
            rig.twinTailL.rotation.z = 0.52 + Math.sin(b) * 0.12;
            rig.twinTailR.rotation.z = -0.52 - Math.sin(b) * 0.12;
          }
        } else {
          // Calm cute breathing idle pose for 360 inspection!
          const breath = Math.sin(tSec * 2.2);
          rig.hips.position.set(0, 96 + breath * 1.1, 0);
          rig.hips.rotation.y *= 0.88;
          rig.spine.rotation.z = breath * 0.02;
          rig.head.rotation.set(breath * 0.03, 0, Math.sin(tSec * 1.1) * 0.05);
          rig.armL.shoulder.rotation.set(-0.1, 0, -0.14);
          rig.armL.elbow.rotation.set(-0.25, 0, 0);
          rig.armR.shoulder.rotation.set(-0.1, 0, 0.14);
          rig.armR.elbow.rotation.set(-0.25, 0, 0);
          rig.leftLeg.rotation.x = 0;
          rig.rightLeg.rotation.x = 0;
          rig.twinTailL.rotation.set(0, 0, 0.08 + breath * 0.04);
          rig.twinTailR.rotation.set(0, 0, -0.08 - breath * 0.04);
        }
      }

      // Orbiting particles around character
      soulMeshes.forEach((s, idx) => {
        const a = tSec * s.speed + s.phase;
        const rad = 52 + Math.sin(tSec * 2 + idx) * 8;
        s.mesh.position.set(
          Math.cos(a) * rad,
          92 + (idx % 3) * 28 + Math.sin(tSec * 3 + idx) * 10,
          Math.sin(a) * rad
        );
      });

      // Transient FX
      for (let i = fxGroup.children.length - 1; i >= 0; i--) {
        const fx = fxGroup.children[i];
        fx.userData.age += dt;
        const p = fx.userData.age / fx.userData.life;
        if (p >= 1) {
          fxGroup.remove(fx);
        } else if (fx.userData.kind === 'raze') {
          const erupt = p < 0.28 ? p / 0.28 : 1;
          fx.scale.set(1 + p * 0.25, erupt * (1.1 - p * 0.2), 1 + p * 0.25);
          fx.material.opacity = (1 - p) * 0.88;
        } else if (fx.userData.kind === 'req_wave') {
          const s = 1 + p * 8.5;
          fx.scale.set(s, s, 1);
          fx.material.opacity = (1 - p) * 0.85;
        } else if (fx.userData.kind === 'req_soul' || fx.userData.kind === 'heart_float') {
          fx.position.addScaledVector(fx.userData.vel, dt);
          fx.rotation.y += dt * 3;
          fx.material.opacity = 1 - p;
        }
      }

      runeRing.rotation.z = tSec * 0.5;
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    syncSFEquipment();
  }, [sfEquipped]);

  useEffect(() => {
    syncAltushkaEquipment();
  }, [altEquipped]);

  // Update podium ring & orbiting soul colors when switching between SF and Altushka!
  useEffect(() => {
    const st = sceneStateRef.current;
    const isAlt = characterId === 'altushka';
    if (st.runeRing) {
      st.runeRing.material.color.setHex(isAlt ? 0xf472b6 : 0xef4444);
    }
    if (st.coreLight) {
      st.coreLight.color.setHex(isAlt ? 0xf9a8d4 : 0xff3b1f);
      st.coreLight.intensity = isAlt ? 1.4 : 2.2;
    }
    st.soulCores.forEach(({ coreMat, haloMat }, idx) => {
      if (isAlt) {
        coreMat.color.setHex(idx % 2 === 0 ? 0xf9a8d4 : 0xffffff);
        haloMat.color.setHex(0xec4899);
      } else {
        coreMat.color.setHex(0xff5a26);
        haloMat.color.setHex(0xdc2626);
      }
    });
  }, [characterId]);

  useEffect(() => {
    const st = sceneStateRef.current;
    if (!st.mixer || !st.clips.idle) return;
    if (performance.now() < st.castingUntil) return;

    const targetClip =
      isDancing && sfEquipped?.dance === 'dance_spin' && st.clips.flail
        ? st.clips.flail
        : st.clips.idle;

    const nextAct = st.mixer.clipAction(targetClip);
    if (st.activeAction !== nextAct) {
      if (st.activeAction) st.activeAction.fadeOut(0.2);
      nextAct.reset().fadeIn(0.2).play();
      st.activeAction = nextAct;
    }
  }, [sfEquipped?.dance, isDancing]);

  useEffect(() => {
    const st = sceneStateRef.current;
    if (!st.rimLight) return;
    const themeColors = {
      default: 0xf97316,
      flowers: 0xf472b6,
      meadow: 0x4ade80,
      zxc: 0xa855f7,
      ice: 0x38bdf8,
      hell: 0xdc2626,
    };
    st.rimLight.color.setHex(themeColors[activeTheme] || 0xf97316);
  }, [activeTheme]);

  // SF Z-X-C Coils
  useEffect(() => {
    if (!coilTriggerCount) return;
    const st = sceneStateRef.current;
    if (!st.mixer || !st.clips.raze1) return;

    const clipKey = ['raze1', 'raze2', 'raze3'][(coilTriggerCount - 1) % 3];
    const razeClip = st.clips[clipKey] || st.clips.raze1;
    st.castingUntil = performance.now() + 1150;

    if (st.activeAction) st.activeAction.fadeOut(0.12);
    const act = st.mixer.clipAction(razeClip);
    act.setLoop(THREE.LoopOnce, 1);
    act.clampWhenFinished = true;
    act.reset().fadeIn(0.1).play();
    st.activeAction = act;

    const positions = [
      [0, 26, 48],
      [-46, 26, 36],
      [46, 26, 36],
    ];
    positions.forEach(([px, py, pz], idx) => {
      setTimeout(() => {
        if (!st.fxGroup) return;
        const mat = new THREE.MeshBasicMaterial({
          color: idx === 1 ? 0xef4444 : 0xdc2626,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
        });
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(14, 22, 140, 20, 1, true), mat);
        pillar.position.set(px, py + 65, pz);
        pillar.userData = { kind: 'raze', age: 0, life: 0.75 };
        st.fxGroup.add(pillar);
      }, idx * 170);
    });

    const timer = setTimeout(() => {
      if (!st.mixer || !st.clips.idle) return;
      const idleAct = st.mixer.clipAction(st.clips.idle);
      act.fadeOut(0.2);
      idleAct.reset().fadeIn(0.2).play();
      st.activeAction = idleAct;
    }, 1150);
    return () => clearTimeout(timer);
  }, [coilTriggerCount]);

  // SF Requiem
  useEffect(() => {
    if (!requiemTriggerCount) return;
    const st = sceneStateRef.current;
    if (!st.mixer || !st.clips.requiem) return;

    st.castingUntil = performance.now() + 2100;
    if (st.wingsMesh) st.wingsMesh.visible = true;

    if (st.activeAction) st.activeAction.fadeOut(0.15);
    const reqAct = st.mixer.clipAction(st.clips.requiem);
    reqAct.setLoop(THREE.LoopOnce, 1);
    reqAct.clampWhenFinished = true;
    reqAct.reset().fadeIn(0.15).play();
    st.activeAction = reqAct;

    const burstTimer = setTimeout(() => {
      if (!st.fxGroup) return;
      const wave = new THREE.Mesh(
        new THREE.RingGeometry(18, 26, 40),
        new THREE.MeshBasicMaterial({
          color: 0xf97316,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
        })
      );
      wave.rotation.x = -Math.PI / 2;
      wave.position.y = 32;
      wave.userData = { kind: 'req_wave', age: 0, life: 0.9 };
      st.fxGroup.add(wave);

      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2;
        const soul = new THREE.Mesh(
          new THREE.SphereGeometry(4.8, 10, 10),
          new THREE.MeshBasicMaterial({
            color: i % 2 === 0 ? 0xff5a1f : 0xef4444,
            transparent: true,
            opacity: 1,
          })
        );
        soul.position.set(0, 118, 0);
        soul.userData = {
          kind: 'req_soul',
          age: 0,
          life: 0.95,
          vel: new THREE.Vector3(Math.cos(ang) * 210, -15, Math.sin(ang) * 210),
        };
        st.fxGroup.add(soul);
      }
    }, 920);

    const endTimer = setTimeout(() => {
      if (!st.mixer || !st.clips.idle) return;
      const idleAct = st.mixer.clipAction(st.clips.idle);
      reqAct.fadeOut(0.25);
      idleAct.reset().fadeIn(0.25).play();
      st.activeAction = idleAct;
    }, 2100);

    return () => {
      clearTimeout(burstTimer);
      clearTimeout(endTimer);
    };
  }, [requiemTriggerCount]);

  // Altushka Cute Heart Burst FX!
  useEffect(() => {
    if (!heartTriggerCount) return;
    const st = sceneStateRef.current;
    if (!st.fxGroup) return;

    st.loveExprUntil = performance.now() + 1800;

    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const heartGem = new THREE.Mesh(
        new THREE.OctahedronGeometry(4.2),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xf472b6 : 0xfbcfe8,
          transparent: true,
          opacity: 1,
        })
      );
      const rad = 22 + (i % 3) * 10;
      heartGem.position.set(Math.cos(ang) * rad, 95 + (i % 4) * 16, Math.sin(ang) * rad);
      heartGem.userData = {
        kind: 'heart_float',
        age: 0,
        life: 1.4,
        vel: new THREE.Vector3(Math.cos(ang) * 28, 58 + (i % 3) * 14, Math.sin(ang) * 28),
      };
      st.fxGroup.add(heartGem);
    }
  }, [heartTriggerCount]);

  const resetCamera = () => {
    const st = sceneStateRef.current;
    if (!st.camera || !st.controls) return;
    st.camera.position.set(0, 148, 272);
    st.controls.target.set(0, 122, 0);
    st.controls.update();
  };

  return (
    <div className="sf-3d-viewport-wrap">
      <div
        ref={mountRef}
        className="sf-3d-canvas-host"
        role="img"
        aria-label="Интерактивная 3D сцена персонажа (крутите мышкой на 360 градусов)"
      />

      <div className="sf-3d-hud-top">
        <span className="sf-3d-drag-hint">
          🖱 Зажми ЛКМ и крути 3D-модель на 360° • Колёсико — зум
        </span>

        <div className="sf-3d-cam-btns">
          <button
            type="button"
            className={`sf-cam-mini-btn ${autoRotate ? 'is-on' : ''}`}
            onClick={() => setAutoRotate((v) => !v)}
            title="Плавное автоматическое вращение подиума"
          >
            <RefreshCw size={13} />
            <span>Авто-поворот</span>
          </button>
          <button
            type="button"
            className="sf-cam-mini-btn"
            onClick={resetCamera}
            title="Вернуть камеру в исходный ракурс"
          >
            <RotateCcw size={13} />
            <span>Сброс ракурса</span>
          </button>
        </div>
      </div>

      {loading && characterId === 'sf' && (
        <div className="sf-3d-loading-overlay">
          <span>Загрузка 3D-сцены...</span>
        </div>
      )}

      {loadError && characterId === 'sf' && (
        <div className="sf-3d-loading-overlay is-error">
          <span>{loadError}</span>
        </div>
      )}
    </div>
  );
}
