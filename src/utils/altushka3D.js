import * as THREE from 'three';

function createAnimeFaceTexture(expression = 'normal') {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Porcelain anime skin base
  ctx.fillStyle = '#fff2ee';
  ctx.fillRect(0, 0, 1024, 512);

  // Sphere UV mapping: u = 0.5 is +X or +Z depending on rotation.
  // We rotate head sphere by -Math.PI/2 around Y so u = 0.5 faces +Z (camera front)!
  const cx = 512;

  // Soft anime cheek blush + "///" cute blush lines
  const drawBlush = (bx, by) => {
    const grad = ctx.createRadialGradient(bx, by, 4, bx, by, 44);
    grad.addColorStop(0, 'rgba(244, 114, 182, 0.58)');
    grad.addColorStop(1, 'rgba(244, 114, 182, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bx, by, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(236, 72, 153, 0.45)';
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(bx + i * 10 - 4, by + 6);
      ctx.lineTo(bx + i * 10 + 4, by - 6);
      ctx.stroke();
    }
  };
  drawBlush(cx - 88, 306);
  drawBlush(cx + 88, 306);

  // HUGE SPARKLING ANIME EYES ("с большими глазками")
  const drawBigAnimeEye = (ex, ey, isLeft) => {
    if (expression === 'blink') {
      ctx.strokeStyle = '#1e1b2e';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, ey + 6, 36, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      return;
    }

    // Crisp white sclera
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(ex, ey, 40, 48, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.clip();

    // Huge vibrant violet-rose anime iris
    const irisGrad = ctx.createLinearGradient(ex, ey - 42, ex, ey + 44);
    irisGrad.addColorStop(0, '#3b0764');
    irisGrad.addColorStop(0.45, '#9333ea');
    irisGrad.addColorStop(0.82, '#ec4899');
    irisGrad.addColorStop(1, '#fbcfe8');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(ex, ey + 3, 31, 41, 0, 0, Math.PI * 2);
    ctx.fill();

    // Deep dark pupil
    ctx.fillStyle = '#1e0a3c';
    ctx.beginPath();
    ctx.ellipse(ex, ey + 4, 14, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lower luminescent pink crescent
    ctx.fillStyle = 'rgba(255, 228, 246, 0.72)';
    ctx.beginPath();
    ctx.ellipse(ex, ey + 27, 20, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Big sparkling anime catchlights!
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 11, ey - 15, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex + 12, ey + 13, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Cute 4-point star sparkle inside iris (extra bright in 'love' mode)
    ctx.fillStyle = expression === 'love' ? '#fff1f2' : '#ffffff';
    const sx = ex + 9;
    const sy = ey - 12;
    const sr = expression === 'love' ? 9 : 6;
    ctx.beginPath();
    ctx.moveTo(sx, sy - sr);
    ctx.quadraticCurveTo(sx, sy, sx + sr, sy);
    ctx.quadraticCurveTo(sx, sy, sx, sy + sr);
    ctx.quadraticCurveTo(sx, sy, sx - sr, sy);
    ctx.quadraticCurveTo(sx, sy, sx, sy - sr);
    ctx.fill();

    ctx.restore();

    // Thick sweeping upper anime eyelashes
    ctx.strokeStyle = '#140f1d';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(ex, ey + 3, 41, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();

    // Outer wing flick
    const dir = isLeft ? -1 : 1;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(ex + dir * 37, ey - 14);
    ctx.lineTo(ex + dir * 49, ey - 25);
    ctx.stroke();

    // Delicate silver-grey eyebrow above bangs
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(ex, ey - 32, 28, Math.PI * 1.2, Math.PI * 1.8);
    ctx.stroke();
  };

  drawBigAnimeEye(cx - 64, 256, true);
  drawBigAnimeEye(cx + 64, 256, false);

  // Tiny anime nose dot
  ctx.fillStyle = 'rgba(190, 120, 130, 0.55)';
  ctx.beginPath();
  ctx.arc(cx, 304, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Cute ":3" cat-smile mouth
  ctx.strokeStyle = '#9f1239';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  if (expression === 'love') {
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(cx, 336, 13, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(cx - 10, 334, 10, 0.1 * Math.PI, 0.92 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 10, 334, 10, 0.08 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createStockingsTexture(pinkStripes = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Top 22% = bare porcelain thigh ("zettai ryouiki"!), lower 78% = striped thigh-high stocking!
  ctx.fillStyle = '#fff1ed';
  ctx.fillRect(0, 0, 128, 58);

  // Lace garter band
  ctx.fillStyle = '#0f1117';
  ctx.fillRect(0, 56, 128, 12);

  const stripeB = pinkStripes ? '#f472b6' : '#f1f5f9';
  for (let y = 68; y < 256; y += 20) {
    ctx.fillStyle = '#11131a';
    ctx.fillRect(0, y, 128, 11);
    ctx.fillStyle = stripeB;
    ctx.fillRect(0, y + 11, 128, 9);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPlaidSkirtTexture(mainColor = '#18181b', lineColor = '#e11d48') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = mainColor;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 4;
  for (let i = 0; i < 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.38)';
  ctx.lineWidth = 1.5;
  for (let i = 16; i < 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

function createTaperedHairStrand(points, baseRadius = 4.5, material) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const tubularSegments = 24;
  const radialSegments = 10;
  const geo = new THREE.TubeGeometry(curve, tubularSegments, baseRadius, radialSegments, false);

  // Taper radius smoothly from root (1.0) to pointed anime hair tip (0.06)
  const pos = geo.attributes.position;
  const center = new THREE.Vector3();
  const vtx = new THREE.Vector3();
  for (let s = 0; s <= tubularSegments; s++) {
    const t = s / tubularSegments;
    curve.getPointAt(t, center);
    const scale = t < 0.15 ? 0.75 + (t / 0.15) * 0.3 : Math.max(0.06, 1.05 * (1 - (t - 0.15) / 0.85));
    for (let r = 0; r <= radialSegments; r++) {
      const idx = s * (radialSegments + 1) + r;
      if (idx < pos.count) {
        vtx.fromBufferAttribute(pos, idx);
        vtx.sub(center).multiplyScalar(scale).add(center);
        pos.setXYZ(idx, vtx.x, vtx.y, vtx.z);
      }
    }
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}

export function buildAltushkaRig() {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xfff1ed,
    roughness: 0.65,
    metalness: 0.02,
  });

  // Silky Snow-White Anime Hair ("белые волосы")
  const whiteHairMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe2e8f0,
    emissiveIntensity: 0.18,
    roughness: 0.36,
    metalness: 0.08,
  });

  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x11131a,
    roughness: 0.35,
    metalness: 0.45,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.2,
    metalness: 0.85,
  });
  const ribbonPinkMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    roughness: 0.4,
  });

  // Face textures for normal, blink, and love
  const faceTextures = {
    normal: createAnimeFaceTexture('normal'),
    blink: createAnimeFaceTexture('blink'),
    love: createAnimeFaceTexture('love'),
  };

  // ================= LEGS & PLATFORM BOOTS (standing on pedestal Y = 28) =================
  const hips = new THREE.Group();
  hips.position.set(0, 96, 0);
  root.add(hips);

  const stockingMatBW = new THREE.MeshStandardMaterial({
    map: createStockingsTexture(false),
    roughness: 0.6,
  });
  const stockingMatPink = new THREE.MeshStandardMaterial({
    map: createStockingsTexture(true),
    roughness: 0.6,
  });

  const createLeg = (side) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 9.2, 0, 0);

    // Smooth anime thigh + shin cylinder in striped thigh-highs
    const legMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 4.1, 52, 20),
      stockingMatBW
    );
    legMesh.position.set(0, -25, 0);
    legPivot.add(legMesh);

    // Chunky Alt/Goth Platform Boot (bottom at local Y = -68 -> world Y = 28!)
    const bootShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(5.5, 6.4, 22, 18),
      darkMetalMat
    );
    bootShaft.position.set(0, -53, 0.5);
    legPivot.add(bootShaft);

    const bootToe = new THREE.Mesh(new THREE.SphereGeometry(6.8, 16, 12), darkMetalMat);
    bootToe.scale.set(0.95, 0.72, 1.38);
    bootToe.position.set(0, -61, 4.2);
    legPivot.add(bootToe);

    const platformSole = new THREE.Mesh(
      new THREE.CylinderGeometry(7.2, 7.6, 6.5, 18),
      new THREE.MeshStandardMaterial({ color: 0x090a0f, roughness: 0.5 })
    );
    platformSole.scale.set(0.95, 1, 1.32);
    platformSole.position.set(0, -64.7, 3.2);
    legPivot.add(platformSole);

    // Silver goth boot straps/buckles
    [-46, -53].forEach((by) => {
      const buckle = new THREE.Mesh(new THREE.TorusGeometry(5.9, 0.65, 8, 20), silverMat);
      buckle.rotation.x = Math.PI / 2;
      buckle.position.set(0, by, 0.6);
      legPivot.add(buckle);
    });

    return { legPivot, legMesh };
  };

  const leftLegObj = createLeg(1);
  const rightLegObj = createLeg(-1);
  hips.add(leftLegObj.legPivot, rightLegObj.legPivot);

  // ================= WAIST, SKIRT & TORSO =================
  const skirtGroup = new THREE.Group();
  skirtGroup.position.set(0, 4, 0);
  hips.add(skirtGroup);

  const spine = new THREE.Group();
  spine.position.set(0, 4, 0);
  hips.add(spine);

  // Base slender anime torso (under outfits)
  const baseTorso = new THREE.Mesh(
    new THREE.CylinderGeometry(9.8, 7.6, 30, 20),
    skinMat
  );
  baseTorso.scale.set(1.05, 1, 0.78);
  baseTorso.position.set(0, 16, 0);
  spine.add(baseTorso);

  const outfitGroup = new THREE.Group();
  spine.add(outfitGroup);

  const neck = new THREE.Group();
  neck.position.set(0, 33, 0);
  spine.add(neck);

  const neckCyl = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.3, 9, 16), skinMat);
  neckCyl.position.set(0, 3.5, 0);
  neck.add(neckCyl);

  const neckAttach = new THREE.Group();
  neck.add(neckAttach);

  // ================= ARMS & HANDS =================
  const createArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 12.5, 29, 0);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 2.9, 20, 14), skinMat);
    upperArm.position.set(side * 2.2, -9.5, 0);
    upperArm.rotation.z = -side * 0.16;
    shoulder.add(upperArm);

    const sleeveSlot = new THREE.Group();
    shoulder.add(sleeveSlot);

    const elbow = new THREE.Group();
    elbow.position.set(side * 4.2, -19, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.4, 18, 14), skinMat);
    forearm.position.set(side * 1.2, -8.5, 1.5);
    forearm.rotation.x = 0.15;
    elbow.add(forearm);

    // Cute striped goth arm-warmer cuff
    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(3.1, 3.3, 11, 14),
      darkMetalMat
    );
    cuff.position.set(side * 1.4, -11.5, 1.8);
    cuff.rotation.x = 0.15;
    elbow.add(cuff);

    const hand = new THREE.Group();
    hand.position.set(side * 1.8, -18, 2.8);
    elbow.add(hand);

    const palm = new THREE.Mesh(new THREE.SphereGeometry(3.1, 12, 12), skinMat);
    hand.add(palm);

    const propSlot = new THREE.Group();
    hand.add(propSlot);

    return { shoulder, elbow, hand, sleeveSlot, propSlot };
  };

  const armL = createArm(1);
  const armR = createArm(-1);
  spine.add(armL.shoulder, armR.shoulder);

  // ================= ANIME HEAD, BIG EYES & SNOW-WHITE HAIR =================
  const head = new THREE.Group();
  head.position.set(0, 20.5, 0);
  neck.add(head);

  // Sculpted anime face sphere (tapered chin for authentic anime silhouette!)
  const headGeo = new THREE.SphereGeometry(16.5, 36, 28);
  const hPos = headGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    let vx = hPos.getX(i);
    let vy = hPos.getY(i);
    let vz = hPos.getZ(i);
    if (vy < 0) {
      const t = Math.min(1, -vy / 16.5);
      const chinTaper = 1 - t * 0.24;
      vx *= chinTaper;
      vz *= 1 - t * 0.16;
    }
    hPos.setXYZ(i, vx, vy, vz);
  }
  headGeo.computeVertexNormals();

  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTextures.normal,
    roughness: 0.62,
    metalness: 0.02,
  });

  const headMesh = new THREE.Mesh(headGeo, faceMat);
  // Rotate -90 deg around Y so texture center u=0.5 faces +Z (camera)!
  headMesh.rotation.y = -Math.PI / 2;
  head.add(headMesh);

  // Voluminous Snow-White Anime Hair Crown + Back Hair + Bangs + Twin-Tails!
  const hairGroup = new THREE.Group();
  head.add(hairGroup);

  // Upper/back hair cap
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(17.5, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.62),
    whiteHairMat
  );
  hairCap.position.set(0, 1.5, -0.8);
  hairCap.rotation.x = -0.18;
  hairGroup.add(hairCap);

  const backHairDome = new THREE.Mesh(
    new THREE.SphereGeometry(17.2, 24, 20, 0, Math.PI, 0, Math.PI * 0.88),
    whiteHairMat
  );
  backHairDome.rotation.x = Math.PI / 2;
  backHairDome.position.set(0, 0, -1.2);
  hairGroup.add(backHairDome);

  // Cute Ahoge (bouncy top anime hair sprout!)
  hairGroup.add(
    createTaperedHairStrand(
      [
        [0, 17.2, 1],
        [2.5, 23.5, 3],
        [-2.0, 27.0, 1.5],
        [-5.2, 25.5, 0],
      ],
      2.2,
      whiteHairMat
    )
  );

  // Layered Front Anime Bangs framing her big eyes without blocking them!
  const bangPaths = [
    // Center delicate strands dipping between eyes
    { pts: [[0, 16.5, 8.5], [0, 12.2, 15.6], [0.4, 5.2, 17.2]], r: 2.8 },
    { pts: [[-3.5, 16.5, 8.2], [-4.2, 12.6, 15.2], [-3.2, 6.8, 16.8]], r: 2.7 },
    { pts: [[3.5, 16.5, 8.2], [4.2, 12.6, 15.2], [3.2, 6.8, 16.8]], r: 2.7 },
    // Sweeping brow bangs Left & Right
    { pts: [[-7.5, 16.0, 7.5], [-10.2, 12.5, 13.8], [-12.5, 7.2, 14.2]], r: 3.4 },
    { pts: [[7.5, 16.0, 7.5], [10.2, 12.5, 13.8], [12.5, 7.2, 14.2]], r: 3.4 },
    // Long Hime-cut cheek-framing side locks!
    { pts: [[-12.5, 13.5, 5.5], [-16.2, 4.0, 9.8], [-15.8, -8.5, 10.2], [-13.5, -20.0, 9.0]], r: 3.8 },
    { pts: [[12.5, 13.5, 5.5], [16.2, 4.0, 9.8], [15.8, -8.5, 10.2], [13.5, -20.0, 9.0]], r: 3.8 },
  ];
  bangPaths.forEach(({ pts, r }) => {
    hairGroup.add(createTaperedHairStrand(pts, r, whiteHairMat));
  });

  // Cute X-shaped black goth hairclips on her left side bang!
  const clipGroup = new THREE.Group();
  const c1 = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.1, 1.1), ribbonPinkMat);
  c1.rotation.z = 0.65;
  const c2 = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.1, 1.1), ribbonPinkMat);
  c2.rotation.z = -0.65;
  clipGroup.add(c1, c2);
  clipGroup.position.set(13.8, 7.5, 13.8);
  clipGroup.rotation.y = 0.55;
  hairGroup.add(clipGroup);

  // Flowing back hair locks
  [-9, -3, 3, 9].forEach((bx) => {
    hairGroup.add(
      createTaperedHairStrand(
        [
          [bx, 8, -14.5],
          [bx * 1.12, -8, -16.8],
          [bx * 1.2, -26, -15.5],
          [bx * 1.15, -42, -13.0],
        ],
        4.8,
        whiteHairMat
      )
    );
  });

  // TWO ARTICULATED LONG SNOWY TWIN-TAILS (with goth black/pink bows!)
  const buildTwinTail = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 15.8, 7.5, -4.5);

    // Goth ribbon tie at root of twin-tail
    const tie = new THREE.Mesh(new THREE.TorusGeometry(3.6, 1.4, 8, 16), darkMetalMat);
    tie.rotation.y = Math.PI / 2;
    pivot.add(tie);

    const bowL = new THREE.Mesh(new THREE.ConeGeometry(3.6, 6.5, 4), ribbonPinkMat);
    bowL.position.set(side * 1.2, 2.5, 3.2);
    bowL.rotation.x = Math.PI / 2;
    const bowR = new THREE.Mesh(new THREE.ConeGeometry(3.6, 6.5, 4), ribbonPinkMat);
    bowR.position.set(side * 1.2, -2.5, -3.2);
    bowR.rotation.x = -Math.PI / 2;
    pivot.add(bowL, bowR);

    // Lush twin-tail hair volume (2 intertwined curved strands)
    pivot.add(
      createTaperedHairStrand(
        [
          [0, 0, 0],
          [side * 8.5, -6, -2],
          [side * 13.5, -24, 1.5],
          [side * 11.5, -46, 4.5],
          [side * 14.5, -64, 2.0],
        ],
        5.8,
        whiteHairMat
      )
    );
    pivot.add(
      createTaperedHairStrand(
        [
          [0, -1, -1],
          [side * 6.5, -10, -5],
          [side * 9.5, -28, -3.5],
          [side * 13.5, -48, -1.0],
        ],
        4.2,
        whiteHairMat
      )
    );
    return pivot;
  };

  const twinTailL = buildTwinTail(1);
  const twinTailR = buildTwinTail(-1);
  head.add(twinTailL, twinTailR);

  const headAttach = new THREE.Group();
  head.add(headAttach);

  const glassesAttach = new THREE.Group();
  head.add(glassesAttach);

  // Function to equip Altushka's 3D Wardrobe & Accessories!
  const applyAltushkaEquipment = (equipped = {}) => {
    [
      skirtGroup,
      outfitGroup,
      neckAttach,
      headAttach,
      glassesAttach,
      armL.sleeveSlot,
      armR.sleeveSlot,
      armL.propSlot,
      armR.propSlot,
    ].forEach((grp) => {
      while (grp.children.length > 0) grp.remove(grp.children[0]);
    });

    const torsoId = equipped.torso || 'default_alt';

    // Update striped stockings color based on outfit
    const usePinkStockings = torsoId === 'alt_pink_hoodie' || equipped.hand === 'alt_pink_energy';
    leftLegObj.legMesh.material = usePinkStockings ? stockingMatPink : stockingMatBW;
    rightLegObj.legMesh.material = usePinkStockings ? stockingMatPink : stockingMatBW;

    // 1. OUTFITS (Torso + Skirt + Sleeves)
    if (torsoId === 'default_alt') {
      // Cute default Alt Goth Crop-Top + Pleated Plaid Skirt + Silver Waist Chain
      const top = new THREE.Mesh(
        new THREE.CylinderGeometry(10.3, 8.6, 20, 20),
        new THREE.MeshStandardMaterial({ color: 0x12131a, roughness: 0.55 })
      );
      top.scale.set(1.06, 1, 0.8);
      top.position.set(0, 20, 0);
      outfitGroup.add(top);

      // Pink heart emblem on crop top
      const badge = new THREE.Mesh(new THREE.OctahedronGeometry(2.6), ribbonPinkMat);
      badge.position.set(0, 21, 8.4);
      outfitGroup.add(badge);

      const skirt = new THREE.Mesh(
        new THREE.CylinderGeometry(8.5, 19.5, 19, 28, 1, true),
        new THREE.MeshStandardMaterial({
          map: createPlaidSkirtTexture('#14141b', '#ec4899'),
          side: THREE.DoubleSide,
          roughness: 0.65,
        })
      );
      skirt.position.set(0, -3, 0);
      skirtGroup.add(skirt);
    } else if (torsoId === 'alt_oversize_stripes') {
      // Oversize Black "Три Полоски" Streetwear Tee + Crimson Plaid Mini-Skirt!
      const teeCanvas = document.createElement('canvas');
      teeCanvas.width = 512;
      teeCanvas.height = 512;
      const ctx = teeCanvas.getContext('2d');
      ctx.fillStyle = '#0f1117';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 512, 22);
      ctx.font = '900 48px Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      // Cylinder u=0.25 or u=0.5 front: we draw on both front/back centers (128 & 384)
      [128, 384].forEach((ux) => {
        ctx.fillText('ABIBAS', ux, 220);
        ctx.font = '700 28px Inter, Arial, sans-serif';
        ctx.fillText('★ ALT GIRL ★', ux, 265);
        ctx.font = '900 48px Inter, Arial, sans-serif';
      });
      const teeTex = new THREE.CanvasTexture(teeCanvas);
      teeTex.colorSpace = THREE.SRGBColorSpace;

      const oversizeTee = new THREE.Mesh(
        new THREE.CylinderGeometry(11.4, 13.8, 35, 24),
        new THREE.MeshStandardMaterial({ map: teeTex, roughness: 0.65 })
      );
      oversizeTee.rotation.y = Math.PI / 2;
      oversizeTee.scale.set(0.84, 1, 1.08);
      oversizeTee.position.set(0, 14, 0);
      outfitGroup.add(oversizeTee);

      // Baggy 3-stripe half sleeves on arms!
      [armL, armR].forEach((arm, idx) => {
        const s = idx === 0 ? 1 : -1;
        const slv = new THREE.Mesh(
          new THREE.CylinderGeometry(4.6, 5.4, 15, 16),
          new THREE.MeshStandardMaterial({ color: 0x0f1117, roughness: 0.6 })
        );
        slv.position.set(s * 2.0, -7.5, 0);
        slv.rotation.z = -s * 0.16;
        arm.sleeveSlot.add(slv);

        // 3 white stripes on sleeve
        [-2.2, 0, 2.2].forEach((zOff) => {
          const stp = new THREE.Mesh(
            new THREE.BoxGeometry(1.2, 14.5, 1.0),
            new THREE.MeshBasicMaterial({ color: 0xffffff })
          );
          stp.position.set(s * 6.4, -7.5, zOff);
          stp.rotation.z = -s * 0.16;
          arm.sleeveSlot.add(stp);
        });
      });

      const skirt = new THREE.Mesh(
        new THREE.CylinderGeometry(11.5, 20.5, 16, 28, 1, true),
        new THREE.MeshStandardMaterial({
          map: createPlaidSkirtTexture('#18181b', '#e11d48'),
          side: THREE.DoubleSide,
        })
      );
      skirt.position.set(0, -6, 0);
      skirtGroup.add(skirt);
    } else if (torsoId === 'alt_goth_lolita') {
      // Puff-skirt Gothic Lolita Dress with white lace frills & corset!
      const bodice = new THREE.Mesh(
        new THREE.CylinderGeometry(10.4, 8.2, 26, 20),
        new THREE.MeshStandardMaterial({ color: 0x111118, roughness: 0.45 })
      );
      bodice.scale.set(1.06, 1, 0.8);
      bodice.position.set(0, 18, 0);
      outfitGroup.add(bodice);

      const whitePlastron = new THREE.Mesh(
        new THREE.BoxGeometry(8.5, 22, 2.2),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
      );
      whitePlastron.position.set(0, 19, 7.6);
      outfitGroup.add(whitePlastron);

      // Multi-tiered bell skirt + white lace hem
      const bellSkirt = new THREE.Mesh(
        new THREE.CylinderGeometry(8.4, 25.5, 24, 32),
        new THREE.MeshStandardMaterial({ color: 0x14141d, roughness: 0.5 })
      );
      bellSkirt.position.set(0, -6, 0);
      const laceFrill = new THREE.Mesh(
        new THREE.TorusGeometry(25.2, 2.4, 10, 36),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })
      );
      laceFrill.rotation.x = Math.PI / 2;
      laceFrill.position.set(0, -17.5, 0);
      skirtGroup.add(bellSkirt, laceFrill);
    } else if (torsoId === 'alt_pink_hoodie') {
      // Cute Pink-Black Oversize Hoodie
      const hoodBody = new THREE.Mesh(
        new THREE.CylinderGeometry(11.6, 14.2, 36, 24),
        new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.65 })
      );
      hoodBody.scale.set(1.08, 1, 0.88);
      hoodBody.position.set(0, 13, 0);
      outfitGroup.add(hoodBody);

      // Black heart on chest
      const bHeart = new THREE.Mesh(new THREE.OctahedronGeometry(3.8), darkMetalMat);
      bHeart.position.set(0, 19, 11.2);
      outfitGroup.add(bHeart);

      [armL, armR].forEach((arm, idx) => {
        const s = idx === 0 ? 1 : -1;
        const slv = new THREE.Mesh(
          new THREE.CylinderGeometry(4.4, 5.0, 20, 14),
          new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.65 })
        );
        slv.position.set(s * 2.2, -9.5, 0);
        slv.rotation.z = -s * 0.16;
        arm.sleeveSlot.add(slv);
      });
    } else if (torsoId === 'alt_maid_dress') {
      // Classic Black & White Maid Dress with Giant Back Bow!
      const bodice = new THREE.Mesh(
        new THREE.CylinderGeometry(10.4, 8.2, 26, 20),
        new THREE.MeshStandardMaterial({ color: 0x0f1117, roughness: 0.45 })
      );
      bodice.scale.set(1.06, 1, 0.8);
      bodice.position.set(0, 18, 0);
      outfitGroup.add(bodice);

      const apronTop = new THREE.Mesh(
        new THREE.BoxGeometry(10, 20, 2.2),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 })
      );
      apronTop.position.set(0, 18, 7.6);
      outfitGroup.add(apronTop);

      const maidSkirt = new THREE.Mesh(
        new THREE.CylinderGeometry(8.5, 24.5, 23, 32),
        new THREE.MeshStandardMaterial({ color: 0x0f1117, roughness: 0.5 })
      );
      maidSkirt.position.set(0, -6, 0);

      const frontApron = new THREE.Mesh(
        new THREE.CylinderGeometry(8.9, 24.0, 21, 20, 1, false, -Math.PI * 0.28, Math.PI * 0.56),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 })
      );
      frontApron.position.set(0, -5.5, 0.8);

      // Giant White Back Ribbon Bow!
      const bowL = new THREE.Mesh(
        new THREE.ConeGeometry(6.5, 13, 4),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
      );
      bowL.rotation.z = Math.PI / 2;
      bowL.position.set(6.5, 3, -9.5);
      const bowR = new THREE.Mesh(
        new THREE.ConeGeometry(6.5, 13, 4),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
      );
      bowR.rotation.z = -Math.PI / 2;
      bowR.position.set(-6.5, 3, -9.5);

      skirtGroup.add(maidSkirt, frontApron, bowL, bowR);
    } else if (torsoId === 'alt_cardigan_tie') {
      // Cozy Japanese Cardigan + White Shirt + Crimson Tie + Navy Pleated Skirt
      const shirt = new THREE.Mesh(
        new THREE.CylinderGeometry(10.2, 8.8, 28, 20),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
      );
      shirt.scale.set(1.04, 1, 0.8);
      shirt.position.set(0, 17, 0);

      const cardigan = new THREE.Mesh(
        new THREE.CylinderGeometry(11.0, 10.5, 29, 20, 1, false, Math.PI * 0.2, Math.PI * 1.6),
        new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.75, side: THREE.DoubleSide })
      );
      cardigan.scale.set(1.06, 1, 0.84);
      cardigan.position.set(0, 16.5, 0);

      const tie = new THREE.Mesh(
        new THREE.ConeGeometry(2.6, 17, 4),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 })
      );
      tie.rotation.x = Math.PI;
      tie.scale.set(1, 1, 0.35);
      tie.position.set(0, 19.5, 8.6);
      outfitGroup.add(shirt, cardigan, tie);

      const skirt = new THREE.Mesh(
        new THREE.CylinderGeometry(8.8, 20.5, 19, 28, 1, true),
        new THREE.MeshStandardMaterial({
          map: createPlaidSkirtTexture('#1e293b', '#38bdf8'),
          side: THREE.DoubleSide,
        })
      );
      skirt.position.set(0, -3.5, 0);
      skirtGroup.add(skirt);
    }

    // 2. HATS ON HEAD
    if (equipped.hat === 'alt_cat_ears') {
      [-9.5, 9.5].forEach((hx, i) => {
        const s = i === 0 ? -1 : 1;
        const earOuter = new THREE.Mesh(new THREE.ConeGeometry(5.2, 10.5, 4), whiteHairMat);
        earOuter.position.set(hx, 18.5, 2.0);
        earOuter.rotation.z = -s * 0.32;
        earOuter.rotation.y = Math.PI / 4;
        const earInner = new THREE.Mesh(new THREE.ConeGeometry(3.2, 7.5, 4), ribbonPinkMat);
        earInner.position.set(hx, 18.0, 3.2);
        earInner.rotation.z = -s * 0.32;
        earInner.rotation.y = Math.PI / 4;
        headAttach.add(earOuter, earInner);

        if (i === 1) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.45, 8, 16), silverMat);
          ring.position.set(hx + 3.2, 17.5, 3.5);
          headAttach.add(ring);
        }
      });
    } else if (equipped.hat === 'alt_rgb_headphones') {
      const neonMat = new THREE.MeshStandardMaterial({
        color: 0xf472b6,
        emissive: 0xec4899,
        emissiveIntensity: 1.1,
      });
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(18.2, 1.6, 10, 28, Math.PI),
        darkMetalMat
      );
      band.position.set(0, 1.5, 0);
      headAttach.add(band);

      [-18.0, 18.0].forEach((ex) => {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 4.2, 20), darkMetalMat);
        cup.rotation.z = Math.PI / 2;
        cup.position.set(ex, 1.5, 1.0);
        const glowRing = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.8, 8, 20), neonMat);
        glowRing.rotation.y = Math.PI / 2;
        glowRing.position.set(ex + Math.sign(ex) * 2.2, 1.5, 1.0);
        headAttach.add(cup, glowRing);
      });
    } else if (equipped.hat === 'alt_fallen_halo') {
      const haloMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 1.3,
      });
      const halo = new THREE.Mesh(new THREE.TorusGeometry(11.5, 1.1, 10, 32), haloMat);
      halo.rotation.x = Math.PI / 2 - 0.15;
      halo.position.set(0, 25.5, 0);
      headAttach.add(halo);

      [-7.5, 7.5].forEach((hx) => {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(2.8, 9.5, 12), darkMetalMat);
        horn.position.set(hx, 18.5, 4.5);
        horn.rotation.z = -Math.sign(hx) * 0.35;
        horn.rotation.x = 0.25;
        headAttach.add(horn);
      });
    } else if (equipped.hat === 'alt_goth_beret') {
      const beret = new THREE.Mesh(
        new THREE.SphereGeometry(14.5, 24, 16),
        new THREE.MeshStandardMaterial({ color: 0x11131a, roughness: 0.8 })
      );
      beret.scale.set(1.15, 0.42, 1.15);
      beret.position.set(-2.5, 16.5, 0);
      beret.rotation.z = 0.24;

      const crossV = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.2, 1.1), silverMat);
      crossV.position.set(-9.5, 16.5, 12.2);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.1, 1.1), silverMat);
      crossH.position.set(-9.5, 17.2, 12.2);
      headAttach.add(beret, crossV, crossH);
    }

    // 3. GLASSES & FACE ACCESSORIES
    if (equipped.glasses === 'alt_round_glasses') {
      [-6.2, 6.2].forEach((gx) => {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.45, 8, 24), silverMat);
        rim.position.set(gx, 0.8, 16.8);
        glassesAttach.add(rim);
      });
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.5, 0.5), silverMat);
      bridge.position.set(0, 1.2, 17.0);
      // Cute pink band-aid across nose!
      const bandaid = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 2.0, 0.8),
        new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.6 })
      );
      bandaid.position.set(0, -2.5, 16.6);
      bandaid.rotation.z = -0.12;
      glassesAttach.add(bridge, bandaid);
    } else if (equipped.glasses === 'alt_heart_shades') {
      const heartShape = new THREE.Shape();
      heartShape.moveTo(0, -2.5);
      heartShape.bezierCurveTo(3.8, 0.2, 4.4, 3.6, 2.0, 4.2);
      heartShape.bezierCurveTo(0.6, 4.5, 0, 3.2, 0, 2.4);
      heartShape.bezierCurveTo(0, 3.2, -0.6, 4.5, -2.0, 4.2);
      heartShape.bezierCurveTo(-4.4, 3.6, -3.8, 0.2, 0, -2.5);
      const hGeo = new THREE.ExtrudeGeometry(heartShape, { depth: 1.2, bevelEnabled: false });
      const lensM = new THREE.MeshStandardMaterial({
        color: 0xec4899,
        emissive: 0x9d174d,
        emissiveIntensity: 0.5,
      });
      [-6.4, 6.4].forEach((gx) => {
        const hm = new THREE.Mesh(hGeo, lensM);
        hm.position.set(gx, 0.2, 16.5);
        glassesAttach.add(hm);
      });
    }

    // 4. NECK CHOKER
    if (equipped.neck === 'alt_spike_choker') {
      const band = new THREE.Mesh(new THREE.TorusGeometry(4.3, 0.9, 8, 24), darkMetalMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 3.2, 0);
      neckAttach.add(band);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.2, 6), silverMat);
        spike.position.set(Math.sin(a) * 5.2, 3.2, Math.cos(a) * 5.2);
        spike.rotation.x = Math.PI / 2;
        spike.rotation.z = -a;
        neckAttach.add(spike);
      }
      const charm = new THREE.Mesh(new THREE.OctahedronGeometry(1.6), ribbonPinkMat);
      charm.position.set(0, 1.2, 5.2);
      neckAttach.add(charm);
    }

    // 5. HAND PROPS
    if (equipped.hand === 'alt_pink_energy') {
      const can = new THREE.Mesh(
        new THREE.CylinderGeometry(3.2, 3.2, 11.5, 18),
        new THREE.MeshStandardMaterial({ color: 0xf472b6, metalness: 0.55, roughness: 0.25 })
      );
      can.position.set(2, -1, 3.5);
      can.rotation.x = 0.5;
      armL.propSlot.add(can);
    } else if (equipped.hand === 'alt_plush_cat') {
      const catGroup = new THREE.Group();
      const catMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(5.5, 14, 14), catMat);
      body.scale.set(1, 1.15, 0.9);
      const cHead = new THREE.Mesh(new THREE.SphereGeometry(4.8, 14, 14), catMat);
      cHead.position.set(0, 7.5, 0.8);
      [-2.5, 2.5].forEach((ex) => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(1.8, 3.8, 4), catMat);
        ear.position.set(ex, 12.0, 0.8);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(1.0, 8, 8), eyeMat);
        eye.position.set(ex * 0.75, 8.0, 5.0);
        catGroup.add(ear, eye);
      });
      catGroup.add(body, cHead);
      catGroup.position.set(2.5, 2, 5.5);
      armL.propSlot.add(catGroup);
    } else if (equipped.hand === 'alt_v_guitar') {
      const gGroup = new THREE.Group();
      const wing1 = new THREE.Mesh(new THREE.ConeGeometry(5.5, 22, 4), darkMetalMat);
      wing1.position.set(-5.5, -8, 0);
      wing1.rotation.z = 0.42;
      const wing2 = new THREE.Mesh(new THREE.ConeGeometry(5.5, 22, 4), ribbonPinkMat);
      wing2.position.set(5.5, -8, 0);
      wing2.rotation.z = -0.42;
      const gNeck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 30, 1.4), darkMetalMat);
      gNeck.position.set(0, 12, 0.5);
      gGroup.add(wing1, wing2, gNeck);
      gGroup.position.set(-3, 2, 7.5);
      gGroup.rotation.z = -0.6;
      armR.propSlot.add(gGroup);
    }
  };

  const setExpression = (expr) => {
    faceMat.map = faceTextures[expr] || faceTextures.normal;
    faceMat.needsUpdate = true;
  };

  return {
    root,
    hips,
    spine,
    skirtGroup,
    head,
    twinTailL,
    twinTailR,
    armL,
    armR,
    leftLeg: leftLegObj.legPivot,
    rightLeg: rightLegObj.legPivot,
    applyAltushkaEquipment,
    setExpression,
  };
}
