import React, { useEffect, useRef, useState } from 'react';
import {
  DIFFICULTY_LEVELS,
  ITEMS_BY_ID,
  computeHeroStats,
  getStarMultiplier,
} from './itemsData';
import { getItemIconUrl } from './iconGenerator';
import { SFX } from './soundEngine';

const BOSS_CONFIGS = {
  3: {
    name: 'Золотой Гоблин-Казначей',
    color: '#c2922b',
    radius: 34,
    unlockBranch: 5,
    biome: {
      ground: '#302410',
      inner: '#4a3614',
      rim: '#d97706',
      fissure: 'rgba(245, 158, 11, 0.35)',
      foliage: '#6b5319',
    },
  },
  6: {
    name: 'Кровавый Мясник',
    color: '#9e353b',
    radius: 36,
    unlockBranch: 1,
    biome: {
      ground: '#2d1316',
      inner: '#47191f',
      rim: '#dc2626',
      fissure: 'rgba(220, 38, 38, 0.38)',
      foliage: '#541e22',
    },
  },
  10: {
    name: 'Крылатый Потрошитель',
    color: '#2f7a5f',
    radius: 39,
    unlockBranch: 2,
    biome: {
      ground: '#122920',
      inner: '#193d2f',
      rim: '#10b981',
      fissure: 'rgba(16, 185, 129, 0.34)',
      foliage: '#1d4d3a',
    },
  },
  15: {
    name: 'Каменный Титан Бездны',
    color: '#a85226',
    radius: 42,
    unlockBranch: 3,
    biome: {
      ground: '#291811',
      inner: '#422214',
      rim: '#ea580c',
      fissure: 'rgba(249, 115, 22, 0.4)',
      foliage: '#4f2b17',
    },
  },
  20: {
    name: 'Кровавая Графиня',
    color: '#9c3668',
    radius: 44,
    unlockBranch: 4,
    biome: {
      ground: '#291222',
      inner: '#421936',
      rim: '#db2777',
      fissure: 'rgba(236, 72, 153, 0.36)',
      foliage: '#4d1d3e',
    },
  },
};

export function isBossWave(wave) {
  return wave === 3 || wave === 6 || wave === 10 || wave === 15 || wave === 20 || (wave >= 25 && wave % 5 === 0);
}

export function getBossInfo(wave) {
  if (BOSS_CONFIGS[wave]) return BOSS_CONFIGS[wave];
  if (wave >= 25 && wave % 5 === 0) {
    const names = ['Архонт Хаоса', 'Пожиратель Звёзд', 'Владыка Пепла', 'Император Пустоты'];
    return {
      name: `${names[(Math.floor(wave / 5) - 5) % names.length]} (Ур. ${wave})`,
      color: '#7e52a3',
      radius: 44,
      unlockBranch: null,
      biome: {
        ground: '#1f1430',
        inner: '#311d4d',
        rim: '#9333ea',
        fissure: 'rgba(168, 85, 247, 0.38)',
        foliage: '#382057',
      },
    };
  }
  return null;
}

export default function ArenaCanvas({
  wave,
  difficulty = 'normal',
  equipped,
  unlockedSlots,
  activeRunes,
  gold,
  sdkPaused,
  reviveSignal,
  onLowHpComebackOffer,
  onWaveComplete,
}) {
  const diffCfg = DIFFICULTY_LEVELS[difficulty] || DIFFICULTY_LEVELS.normal;
  const canvasRef = useRef(null);
  const [hudState, setHudState] = useState({
    hp: 90,
    maxHp: 90,
    shield: 0,
    timeLeft: 60,
    waveGold: 0,
    kills: 0,
    bossHp: 0,
    bossMaxHp: 0,
    bossName: '',
    slotCds: [0, 0, 0, 0, 0, 0],
    slotMaxCds: [1, 1, 1, 1, 1, 1],
    slotFlash: [0, 0, 0, 0, 0, 0],
    avatarActive: false,
    wardReady: false,
  });

  const stateRef = useRef(null);
  const pausedRef = useRef(sdkPaused);
  pausedRef.current = sdkPaused;

  // Handle Rewarded Ad Comeback Revive!
  useEffect(() => {
    if (!reviveSignal || !stateRef.current) return;
    const st = stateRef.current;
    if (st.awaitingRevive) {
      st.awaitingRevive = false;
      st.hero.hp = st.stats.maxHp;
      st.hero.shield = Math.round(st.stats.maxHp * 0.35);
      st.hero.avatarTimer = 3.5;
      st.shake = 14;
      SFX.avatar();
      // Tight protective blast ONLY in close radius (145px) — NEVER whole map & NEVER damages/one-shots Bosses!
      const REVIVE_KILL_RADIUS = 145;
      const BOSS_PUSH_RADIUS = 180;
      st.rings.push({
        x: st.hero.x,
        y: st.hero.y,
        r: 18,
        maxR: REVIVE_KILL_RADIUS,
        color: '#fde047',
        alpha: 1,
        lw: 7,
      });
      st.texts.push({
        x: st.hero.x,
        y: st.hero.y - 42,
        txt: 'КАМБЭК АЛЬТУХИ! ЩИТ 3.5С!',
        color: '#fde047',
        life: 1.5,
        big: true,
      });
      for (const e of st.enemies) {
        const dx = e.x - st.hero.x;
        const dy = e.y - st.hero.y;
        const dist = Math.hypot(dx, dy) || 1;
        if (e.isBoss) {
          // Bosses NEVER take lethal/heavy damage from revive — only brief stun + slight knockback!
          if (dist < BOSS_PUSH_RADIUS) {
            e.stunTimer = Math.max(e.stunTimer, 1.2);
            e.x = Math.max(e.r, Math.min(st.worldW - e.r, e.x + (dx / dist) * 85));
            e.y = Math.max(e.r, Math.min(st.worldH - e.r, e.y + (dy / dist) * 85));
            st.texts.push({
              x: e.x,
              y: e.y - e.r - 12,
              txt: 'ОТТОЛКНУТ ЩИТОМ!',
              color: '#fde047',
              life: 1.1,
            });
          }
        } else if (dist <= REVIVE_KILL_RADIUS + e.r) {
          // Only regular spirits inside the 145px ring are slain!
          e.hp = 0;
        }
      }
    }
  }, [reviveSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const stats = computeHeroStats(equipped, activeRunes);
    // Gold -> Damage scaling (`Трон Золотого Императора` etc.)
    const bonusGoldDmg = stats.goldToDmgPct > 0 ? Math.round((gold * stats.goldToDmgPct) / 100) : 0;
    stats.physDmg += bonusGoldDmg;

    const bossInfo = getBossInfo(wave);
    const waveDuration = bossInfo
      ? 75
      : wave === 1
      ? 48
      : wave === 2
      ? 54
      : Math.min(66, 58 + Math.floor(wave * 0.35));

    // Expanded 2.5D Woodland & Ruins Arena dimensions!
    const WORLD_W = 1660;
    const WORLD_H = 1180;

    // Deterministic seeded PRNG for earthy terrain patches, grass tufts, trees & stone cover
    let rngSeed = (wave * 7919 + 1337) >>> 0;
    const nextRand = () => {
      rngSeed = (rngSeed * 1664525 + 1013904223) >>> 0;
      return rngSeed / 4294967296;
    };

    const groundPatches = [];
    for (let i = 0; i < 46; i++) {
      groundPatches.push({
        x: 60 + nextRand() * (WORLD_W - 120),
        y: 60 + nextRand() * (WORLD_H - 120),
        rx: 48 + nextRand() * 95,
        ry: 32 + nextRand() * 62,
        rot: nextRand() * Math.PI,
        kind: i % 3 === 0 ? 'dirt' : i % 3 === 1 ? 'moss' : 'stone',
      });
    }

    const grassTufts = [];
    for (let i = 0; i < 110; i++) {
      grassTufts.push({
        x: 40 + nextRand() * (WORLD_W - 80),
        y: 40 + nextRand() * (WORLD_H - 80),
        sz: 5 + nextRand() * 6,
        pebble: i % 4 === 0,
      });
    }

    // Place collidable 2.5D Trees, Mossy Boulders & Ruin Pillars (keeping Hero center & Boss spawn clear!)
    const worldProps = [];
    const heroStartX = WORLD_W / 2;
    const heroStartY = WORLD_H / 2;
    const bossStartX = WORLD_W / 2;
    const bossStartY = 210;
    for (let attempt = 0; attempt < 150 && worldProps.length < 22; attempt++) {
      const px = 115 + nextRand() * (WORLD_W - 230);
      const py = 125 + nextRand() * (WORLD_H - 230);
      if (Math.hypot(px - heroStartX, py - heroStartY) < 195) continue;
      if (Math.hypot(px - bossStartX, py - bossStartY) < 175) continue;
      if (worldProps.some((p) => Math.hypot(p.x - px, p.y - py) < 165)) continue;
      const rollP = nextRand();
      const pKind = rollP < 0.56 ? 'tree' : rollP < 0.8 ? 'rock' : 'pillar';
      worldProps.push({
        id: worldProps.length + 1,
        kind: pKind,
        x: px,
        y: py,
        r: pKind === 'tree' ? 21 : pKind === 'rock' ? 27 : 23,
        canopyR: pKind === 'tree' ? 58 + nextRand() * 14 : 0,
        variant: nextRand(),
      });
    }

    // Build slot auto-skills
    const cdrFactor = Math.max(0.28, 1 - stats.cdrPct / 100);
    const slotSkills = equipped.map((inst, idx) => {
      if (!inst || idx >= unlockedSlots) return null;
      const item = ITEMS_BY_ID[inst.itemId];
      if (!item || !item.skill) return null;
      const mult = getStarMultiplier(inst.star || 0);
      const rawCd = item.skill.cd || 6;
      const cd = Math.max(0.65, rawCd * cdrFactor);
      return {
        slotIndex: idx,
        item,
        star: inst.star || 0,
        mult,
        skill: item.skill,
        maxCd: cd,
        cdLeft: item.skill.type === 'spellblock' ? 0 : cd * (0.25 + idx * 0.1),
        ready: item.skill.type === 'spellblock',
        flash: 0,
      };
    });

    const st = {
      stats,
      bossInfo,
      worldW: WORLD_W,
      worldH: WORLD_H,
      timeLeft: waveDuration,
      elapsed: 0,
      waveGold: 0,
      goldCarry: 0,
      kills: 0,
      droppedItems: [],
      comebackUsed: false,
      awaitingRevive: false,
      finished: false,
      rebirthLeft: stats.rebirthTier >= 7 ? 1 : 0,
      rebirthCd: 0,
      shake: 0,
      hero: {
        x: WORLD_W / 2,
        y: WORLD_H / 2,
        vx: 0,
        vy: 0,
        facing: 1,
        hp: stats.maxHp,
        shield: 0,
        atkCd: 0.25,
        avatarTimer: 0,
        vampSurgeTimer: 0,
        hasteTimer: 0,
        slowTimer: 0,
        invulnTimer: 0.8,
        anim: 0,
      },
      keys: {},
      joy: {
        active: false,
        id: null,
        ox: 0,
        oy: 0,
        cx: 0,
        cy: 0,
        dx: 0,
        dy: 0,
      },
      slotSkills,
      activeSkillSlot: -1,
      handDamage: 0,
      slotReport: [0, 1, 2, 3, 4, 5].map((idx) => {
        const inst = idx < unlockedSlots ? equipped[idx] : null;
        const it = inst ? ITEMS_BY_ID[inst.itemId] : null;
        return it
          ? { slotIndex: idx, itemId: it.id, star: inst.star || 0, dmg: 0, heal: 0, gold: 0 }
          : null;
      }),
      frostWaves: [],
      groundPatches,
      grassTufts,
      worldProps,
      bossDomainRadius: 0,
      bossDomainMax: 610,
      midEventSpawned: false,
      shrine: null,
      shrineBuff: false,
      enemies: [],
      heroBullets: [],
      enemyBullets: [],
      hazards: [],
      coins: [],
      beams: [],
      rings: [],
      vortexes: [],
      timeZones: [],
      particles: [],
      texts: [],
      spawnTimer: 0.4,
      bossSpawned: false,
      afkX: WORLD_W / 2,
      afkY: WORLD_H / 2,
      afkTimer: 0,
    };

    stateRef.current = st;

    // Spawn Boss immediately on Boss Waves — rumble the arena & begin spreading Boss Biome circle!
    if (bossInfo) {
      st.bossSpawned = true;
      st.shake = 20;
      SFX.bossWarn();
      const bossHp = Math.round(
        480 * Math.pow(1.36, wave - 1) * (wave <= 3 ? 0.85 : 1) * diffCfg.hpMult
      );
      const bossDmg = Math.round(28 * Math.pow(1.22, wave - 1) * diffCfg.dmgMult);
      st.enemies.push({
        id: Math.random(),
        kind: 'boss',
        isBoss: true,
        name: bossInfo.name,
        x: WORLD_W / 2,
        y: 210,
        r: bossInfo.radius,
        color: bossInfo.color,
        hp: bossHp,
        maxHp: bossHp,
        speed: 82 + Math.min(48, wave * 1.7),
        dmg: bossDmg,
        armor: Math.min(35, 3 + wave),
        castCd: 2.8,
        hitCd: 0,
        stunTimer: 0,
        polyTimer: 0,
        slowTimer: 0,
        goldVal: Math.round(18 + wave * 6),
      });
      st.texts.push({
        x: WORLD_W / 2,
        y: 190,
        txt: `⚠️ БОСС ВОЛНЫ: ${bossInfo.name.toUpperCase()}!`,
        color: '#fde047',
        life: 2.2,
        big: true,
      });
    }

    // Keyboard support for Yandex desktop browser
    const onKeyDown = (e) => {
      st.keys[e.code] = true;
    };
    const onKeyUp = (e) => {
      st.keys[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // Floating Touch / Pointer Joystick
    const getCanvasLocal = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      return { x: clientX - rect.left, y: clientY - rect.top };
    };

    const onPointerDown = (e) => {
      if (st.joy.active) return;
      canvas.setPointerCapture?.(e.pointerId);
      const pt = getCanvasLocal(e.clientX, e.clientY);
      st.joy.active = true;
      st.joy.id = e.pointerId;
      st.joy.ox = pt.x;
      st.joy.oy = pt.y;
      st.joy.cx = pt.x;
      st.joy.cy = pt.y;
      st.joy.dx = 0;
      st.joy.dy = 0;
    };

    const onPointerMove = (e) => {
      if (!st.joy.active || st.joy.id !== e.pointerId) return;
      const pt = getCanvasLocal(e.clientX, e.clientY);
      const rx = pt.x - st.joy.ox;
      const ry = pt.y - st.joy.oy;
      const maxJoy = 48;
      const d = Math.hypot(rx, ry);
      if (d > maxJoy) {
        st.joy.cx = st.joy.ox + (rx / d) * maxJoy;
        st.joy.cy = st.joy.oy + (ry / d) * maxJoy;
        st.joy.dx = rx / d;
        st.joy.dy = ry / d;
      } else {
        st.joy.cx = pt.x;
        st.joy.cy = pt.y;
        st.joy.dx = d > 5 ? rx / maxJoy : 0;
        st.joy.dy = d > 5 ? ry / maxJoy : 0;
      }
    };

    const onPointerUp = (e) => {
      if (st.joy.active && st.joy.id === e.pointerId) {
        st.joy.active = false;
        st.joy.id = null;
        st.joy.dx = 0;
        st.joy.dy = 0;
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    const buildDpsReport = () => {
      const rows = [
        {
          key: 'hand',
          label: 'Атака с руки Альтухи',
          isHand: true,
          dmg: Math.round(st.handDamage),
          heal: 0,
          gold: 0,
        },
      ];
      for (const r of st.slotReport) {
        if (!r) continue;
        rows.push({
          key: `slot_${r.slotIndex}`,
          slotIndex: r.slotIndex,
          itemId: r.itemId,
          star: r.star,
          dmg: Math.round(r.dmg),
          heal: Math.round(r.heal),
          gold: Math.round(r.gold),
        });
      }
      return rows;
    };

    // Helper functions inside simulation
    const addHeal = (amount, sourceIsSkill = false) => {
      if (amount <= 0) return;
      if (sourceIsSkill && st.activeSkillSlot >= 0 && st.slotReport[st.activeSkillSlot]) {
        st.slotReport[st.activeSkillSlot].heal += amount;
      }
      const h = st.hero;
      const missing = st.stats.maxHp - h.hp;
      const toHp = Math.min(missing, amount);
      h.hp += toHp;
      const extra = amount - toHp;
      if (extra > 0 && st.stats.overhealShield > 0) {
        h.shield = Math.min(st.stats.maxHp, h.shield + extra * 0.75);
      }
      // Holy Heal -> Pure Damage Aura (`Сердце Богини Жизни`)
      if (st.stats.healToDmg > 0 && amount >= 4) {
        const burn = amount * st.stats.healToDmg;
        for (const e of st.enemies) {
          if (Math.hypot(e.x - h.x, e.y - h.y) < 185) {
            e.hp -= burn;
          }
        }
      }
      if (sourceIsSkill && amount >= 18) {
        st.texts.push({
          x: h.x + (Math.random() - 0.5) * 24,
          y: h.y - 28,
          txt: `+${Math.round(amount)} ХП`,
          color: '#4ade80',
          life: 0.75,
        });
      }
    };

    const dealDamageToEnemy = (
      e,
      rawDmg,
      isMagic = false,
      canCrit = false,
      labelOverride = null,
      slotOverride = undefined
    ) => {
      if (!e || e.hp <= 0) return 0;
      let dmg = rawDmg * (st.shrineBuff ? 1.35 : 1);
      let isCrit = false;

      if (canCrit && Math.random() * 100 < st.stats.critChance) {
        isCrit = true;
        dmg *= st.stats.critMult;
      }
      if (e.polyTimer > 0) {
        dmg *= 1.45; // Frogs take +45% bonus damage!
      }
      if (!isMagic) {
        const effArmor = Math.max(0, (e.armor || 0) - st.stats.armorPierce);
        dmg *= 100 / (100 + effArmor * 4);
      }
      dmg = Math.max(1, Math.round(dmg));
      const actualDealt = Math.min(e.hp, dmg);
      e.hp -= dmg;

      // Attribute damage to exact item slot or hand attack for Post-Wave DPS Meter!
      const attribSlot = slotOverride !== undefined ? slotOverride : st.activeSkillSlot;
      if (attribSlot >= 0 && st.slotReport[attribSlot]) {
        st.slotReport[attribSlot].dmg += actualDealt;
      } else if (attribSlot === -1) {
        st.handDamage += actualDealt;
      }

      // Lifesteal & Spellvamp
      if (!isMagic && st.stats.lifestealPct > 0) {
        const mult = st.hero.vampSurgeTimer > 0 ? 3.2 : 1;
        addHeal((dmg * st.stats.lifestealPct * mult) / 100, false);
      }
      if (isMagic && st.stats.spellvampPct > 0) {
        addHeal((dmg * st.stats.spellvampPct) / 100, false);
      }

      if (st.texts.length < 42 && (isCrit || isMagic || dmg >= e.maxHp * 0.08 || Math.random() < 0.45)) {
        st.texts.push({
          x: e.x + (Math.random() - 0.5) * 20,
          y: e.y - e.r - 6,
          txt: labelOverride || (isCrit ? `${dmg}!` : `${dmg}`),
          color: isCrit ? '#fb7185' : isMagic ? '#67e8f9' : '#f8fafc',
          life: isCrit ? 0.8 : 0.55,
          big: isCrit,
        });
      }
      return dmg;
    };

    const tryBlockIncomingControlOrSpell = (attacker) => {
      // 1. Golden Avatar blocks ALL control & magic!
      if (st.hero.avatarTimer > 0) {
        st.texts.push({
          x: st.hero.x,
          y: st.hero.y - 34,
          txt: 'ИММУНИТЕТ АВАТАРА!',
          color: '#fde047',
          life: 0.75,
        });
        return true;
      }
      // 2. Water Ward / Mirror Sphere (`spellblock`)!
      const sphereSlot = st.slotSkills.find((s) => s && s.skill.type === 'spellblock' && s.ready);
      if (sphereSlot) {
        sphereSlot.ready = false;
        sphereSlot.cdLeft = sphereSlot.maxCd;
        sphereSlot.flash = 0.8;
        SFX.block();
        st.rings.push({
          x: st.hero.x,
          y: st.hero.y,
          r: 18,
          maxR: 92,
          color: '#38bdf8',
          alpha: 1,
          lw: 5,
        });
        const reflectMult = sphereSlot.skill.reflect || 0;
        if (reflectMult > 0 && attacker && attacker.hp > 0) {
          attacker.polyTimer = Math.max(attacker.polyTimer, 2.5);
          dealDamageToEnemy(
            attacker,
            (sphereSlot.skill.power + st.stats.magDmg * 2.2) * sphereSlot.mult * reflectMult,
            true,
            false,
            'ОТРАЖЕНИЕ ЧАР!'
          );
          st.beams.push({
            x1: st.hero.x,
            y1: st.hero.y,
            x2: attacker.x,
            y2: attacker.y,
            color: '#22d3ee',
            w: 6,
            life: 0.3,
          });
        } else {
          st.texts.push({
            x: st.hero.x,
            y: st.hero.y - 36,
            txt: 'БЛОК СФЕРЫ!',
            color: '#38bdf8',
            life: 0.9,
            big: true,
          });
        }
        return true;
      }
      return false;
    };

    const damageHero = (rawDmg, attacker = null, isMagicOrControl = false) => {
      const h = st.hero;
      if (h.invulnTimer > 0 || st.awaitingRevive || st.finished) return;
      if (h.avatarTimer > 0) {
        if (Math.random() < 0.35) {
          st.texts.push({ x: h.x, y: h.y - 32, txt: 'АВАТАР 0', color: '#fde047', life: 0.5 });
        }
        return;
      }
      if (isMagicOrControl && tryBlockIncomingControlOrSpell(attacker)) {
        return;
      }
      // Evasion check (also counter-dagger at high evasion!)
      if (!isMagicOrControl && Math.random() * 100 < st.stats.evasionPct) {
        st.texts.push({ x: h.x, y: h.y - 28, txt: 'УВОРОТ!', color: '#86efac', life: 0.55 });
        if (st.stats.evasionPct >= 35 && attacker && attacker.hp > 0) {
          st.heroBullets.push({
            x: h.x,
            y: h.y,
            vx: ((attacker.x - h.x) / (Math.hypot(attacker.x - h.x, attacker.y - h.y) || 1)) * 520,
            vy: ((attacker.y - h.y) / (Math.hypot(attacker.x - h.x, attacker.y - h.y) || 1)) * 520,
            dmg: st.stats.physDmg * 1.4,
            color: '#bef264',
            r: 6,
            life: 0.9,
          });
        }
        return;
      }

      let dmg = rawDmg;
      dmg = Math.max(1, dmg - st.stats.flatBlock);
      dmg *= 100 / (100 + Math.max(0, st.stats.armor) * 4.2);
      dmg *= 1 - st.stats.dmgReductionPct / 100;

      // Archangel One-Shot Protection (`Корона Архангела`)
      if (st.stats.oneshotCapPct > 0) {
        const cap = (st.stats.maxHp * st.stats.oneshotCapPct) / 100;
        if (dmg > cap) dmg = cap;
      }
      dmg = Math.max(1, Math.round(dmg));

      // Thorns reflect (`Шипастая Кольчуга` -> `Трон Мученика`)
      if (st.stats.thornsPct > 0 && attacker && attacker.hp > 0) {
        const refDmg = (rawDmg * st.stats.thornsPct) / 100 + st.stats.maxHp * 0.015;
        dealDamageToEnemy(attacker, refDmg, true, false);
      }

      // Absorb with Blood Shield first
      if (h.shield > 0) {
        const ab = Math.min(h.shield, dmg);
        h.shield -= ab;
        dmg -= ab;
      }
      h.hp -= dmg;
      st.shake = Math.min(10, st.shake + 3.5);

      // Check lethal damage -> Phoenix Rebirth item FIRST, then Rewarded Ad Comeback!
      if (h.hp <= 0) {
        if (st.rebirthLeft > 0 || (st.stats.rebirthTier === 9 && st.rebirthCd <= 0)) {
          if (st.stats.rebirthTier < 9) st.rebirthLeft -= 1;
          st.rebirthCd = 20;
          h.hp = Math.round(st.stats.maxHp * (st.stats.rebirthTier >= 8 ? 1.0 : 0.55));
          h.invulnTimer = 1.6;
          SFX.avatar();
          st.rings.push({ x: h.x, y: h.y, r: 15, maxR: 155, color: '#fb923c', alpha: 1, lw: 7 });
          st.texts.push({
            x: h.x,
            y: h.y - 40,
            txt: '🔥 ВОСКРЕШЕНИЕ ФЕНИКСА!',
            color: '#fde047',
            life: 1.4,
            big: true,
          });
          for (const e of st.enemies) {
            if (Math.hypot(e.x - h.x, e.y - h.y) <= 155 + e.r) {
              e.stunTimer = Math.max(e.stunTimer, 1.5);
              if (e.isBoss) {
                // Never one-shot or nuke a Boss on Phoenix Rebirth!
                const capped = Math.min(Math.round(e.maxHp * 0.05), Math.round(st.stats.magDmg * 1.4 + 40));
                if (e.hp > capped + 1) dealDamageToEnemy(e, capped, true, false);
              } else {
                dealDamageToEnemy(e, st.stats.magDmg * 3 + 130, true, false);
              }
            }
          }
          return;
        }

        h.hp = 0;
        if (!st.comebackUsed) {
          st.comebackUsed = true;
          st.awaitingRevive = true;
          SFX.defeat();
          onLowHpComebackOffer?.({
            finishDefeat: () => {
              if (st.finished) return;
              st.finished = true;
              onWaveComplete({
                won: false,
                goldEarned: Math.round(st.waveGold),
                kills: st.kills,
                droppedItems: st.droppedItems,
                dpsReport: buildDpsReport(),
              });
            },
          });
        } else if (!st.finished) {
          st.finished = true;
          SFX.defeat();
          onWaveComplete({
            won: false,
            goldEarned: Math.round(st.waveGold),
            kills: st.kills,
            droppedItems: st.droppedItems,
            dpsReport: buildDpsReport(),
          });
        }
      }
    };

    const fireAutoSkill = (slot) => {
      const h = st.hero;
      const sk = slot.skill;
      const pwr = (sk.power || 40) * slot.mult;
      const magScale = st.stats.magDmg * 1.45;
      const physScale = st.stats.physDmg * 1.45;

      // Sort living enemies by distance & by maxHp
      const living = st.enemies.filter((e) => e.hp > 0);
      const nearest = [...living].sort(
        (a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y)
      );
      const toughest = [...living].sort((a, b) => b.hp - a.hp);

      if (sk.type === 'spellblock') {
        slot.ready = true;
        slot.flash = 0.5;
        return true;
      }

      if (sk.type === 'goldenAvatar') {
        h.avatarTimer = Math.max(h.avatarTimer, sk.dur || 2.0);
        SFX.avatar();
        st.rings.push({ x: h.x, y: h.y, r: 16, maxR: 135, color: '#facc15', alpha: 1, lw: 6 });
        st.texts.push({
          x: h.x,
          y: h.y - 40,
          txt: `👑 ЗОЛОТОЙ АВАТАР ${sk.dur}С!`,
          color: '#fde047',
          life: 1.1,
          big: true,
        });
        for (const e of nearest) {
          if (Math.hypot(e.x - h.x, e.y - h.y) < 140) {
            dealDamageToEnemy(e, pwr + physScale, true, false);
          }
        }
        return true;
      }

      if (sk.type === 'healBurst' || sk.type === 'manaPulse' || sk.type === 'holyBarrier') {
        h.slowTimer = 0;
        addHeal(pwr + st.stats.maxHp * 0.08, true);
        st.rings.push({ x: h.x, y: h.y, r: 14, maxR: 130, color: '#34d399', alpha: 0.9, lw: 4 });
        for (const e of nearest) {
          if (Math.hypot(e.x - h.x, e.y - h.y) < 135) {
            dealDamageToEnemy(e, pwr * 0.7 + magScale, true, false);
          }
        }
        return true;
      }

      if (sk.type === 'vampSurge') {
        h.vampSurgeTimer = Math.max(h.vampSurgeTimer, sk.dur || 2.5);
        st.rings.push({ x: h.x, y: h.y, r: 14, maxR: 120, color: '#f43f5e', alpha: 0.95, lw: 5 });
        st.texts.push({ x: h.x, y: h.y - 36, txt: '🧛 КРОВАВЫЙ ПИР!', color: '#fb7185', life: 0.95 });
        return true;
      }

      if (sk.type === 'warCry') {
        h.hasteTimer = 3.0;
        st.rings.push({ x: h.x, y: h.y, r: 16, maxR: 180, color: '#fbbf24', alpha: 0.85, lw: 4 });
        st.texts.push({ x: h.x, y: h.y - 34, txt: '⚡ МАРШ УСКОРЕНИЯ!', color: '#fde047', life: 0.85 });
        return true;
      }

      // Offensive / Control skills require at least 1 enemy in arena
      if (living.length === 0) return false;

      if (sk.type === 'laser') {
        const t = toughest[0];
        SFX.laser();
        const dmg = dealDamageToEnemy(t, pwr + magScale * 2.2, true, false);
        if (sk.healPct > 0) addHeal(dmg * sk.healPct, true);
        st.beams.push({ x1: h.x, y1: h.y, x2: t.x, y2: t.y, color: '#fb7185', w: 8, life: 0.28 });
        st.rings.push({ x: t.x, y: t.y, r: 8, maxR: 52, color: '#f43f5e', alpha: 1, lw: 4 });
        return true;
      }

      if (sk.type === 'meteor') {
        const count = sk.count || 1;
        for (let i = 0; i < count; i++) {
          const target = living[Math.floor(Math.random() * living.length)] || nearest[0];
          const mx = target.x + (Math.random() - 0.5) * 45;
          const my = target.y + (Math.random() - 0.5) * 45;
          st.rings.push({ x: mx, y: my, r: 10, maxR: 115, color: '#fb923c', alpha: 1, lw: 6 });
          st.beams.push({ x1: mx - 60, y1: my - 180, x2: mx, y2: my, color: '#fdba74', w: 10, life: 0.25 });
          for (const e of living) {
            if (Math.hypot(e.x - mx, e.y - my) < 115 + e.r) {
              dealDamageToEnemy(e, pwr + magScale * 1.5, true, false);
            }
          }
        }
        st.shake = Math.min(10, st.shake + 4);
        return true;
      }

      if (sk.type === 'timeDome') {
        const t = toughest[0];
        st.timeZones.push({ x: t.x, y: t.y, r: 135, life: sk.dur || 1.6 });
        st.texts.push({ x: t.x, y: t.y - 40, txt: '⏳ КУПОЛ ВРЕМЕНИ!', color: '#a5b4fc', life: 1.1, big: true });
        for (const e of living) {
          if (Math.hypot(e.x - t.x, e.y - t.y) < 140 + e.r) {
            e.stunTimer = Math.max(e.stunTimer, sk.dur || 1.6);
            dealDamageToEnemy(e, pwr + magScale, true, false);
          }
        }
        return true;
      }

      if (sk.type === 'polymorph') {
        const cnt = sk.targets || 1;
        SFX.polymorph();
        toughest.slice(0, cnt).forEach((t) => {
          t.polyTimer = Math.max(t.polyTimer, sk.dur || 2.2);
          dealDamageToEnemy(t, pwr + magScale, true, false, '🐸 В ЖАБКУ!');
          st.rings.push({ x: t.x, y: t.y, r: 8, maxR: 48, color: '#e879f9', alpha: 1, lw: 4 });
        });
        return true;
      }

      if (sk.type === 'rootChains') {
        nearest.slice(0, 5).forEach((t) => {
          t.stunTimer = Math.max(t.stunTimer, sk.dur || 1.4);
          dealDamageToEnemy(t, pwr + magScale * 1.1, true, false);
          st.beams.push({ x1: h.x, y1: h.y, x2: t.x, y2: t.y, color: '#c084fc', w: 4, life: 0.25 });
        });
        return true;
      }

      if (sk.type === 'chainLightning') {
        const bounces = sk.bounces || 4;
        const targets = nearest.slice(0, bounces);
        let px = h.x;
        let py = h.y;
        targets.forEach((t) => {
          st.beams.push({ x1: px, y1: py, x2: t.x, y2: t.y, color: '#38bdf8', w: 4.5, life: 0.2 });
          dealDamageToEnemy(t, pwr + magScale * 0.9 + physScale * 0.6, true, false);
          px = t.x;
          py = t.y;
        });
        return true;
      }

      if (sk.type === 'multishot' || sk.type === 'clonePulse') {
        const arrows = sk.arrows || 5;
        const baseTarget = nearest[0];
        const baseAng = Math.atan2(baseTarget.y - h.y, baseTarget.x - h.x);
        for (let i = 0; i < arrows; i++) {
          const offset = (i - (arrows - 1) / 2) * 0.2;
          const a = baseAng + offset;
          st.heroBullets.push({
            x: h.x,
            y: h.y,
            vx: Math.cos(a) * 540,
            vy: Math.sin(a) * 540,
            dmg: pwr * 0.65 + physScale * 0.85,
            color: '#6ee7b7',
            r: 6,
            pierce: 2,
            life: 1.0,
            slotIdx: slot.slotIndex,
          });
        }
        return true;
      }

      if (sk.type === 'phaseStep') {
        // Phase-step away from closest threat or out of hazard circle!
        const threat = nearest[0];
        if (Math.hypot(threat.x - h.x, threat.y - h.y) > 220 && st.hazards.length === 0) {
          return false; // Hold Phase-Step until threat is close!
        }
        st.rings.push({ x: h.x, y: h.y, r: 12, maxR: 110, color: '#e879f9', alpha: 1, lw: 5 });
        for (const e of nearest) {
          if (Math.hypot(e.x - h.x, e.y - h.y) < 120) {
            dealDamageToEnemy(e, pwr + physScale, true, false);
          }
        }
        const awayAng = Math.atan2(h.y - threat.y, h.x - threat.x) + (Math.random() - 0.5) * 0.7;
        h.x = Math.max(54, Math.min(st.worldW - 54, h.x + Math.cos(awayAng) * 165));
        h.y = Math.max(54, Math.min(st.worldH - 54, h.y + Math.sin(awayAng) * 165));
        h.invulnTimer = Math.max(h.invulnTimer, 0.55);
        st.rings.push({ x: h.x, y: h.y, r: 8, maxR: 70, color: '#f0abfc', alpha: 1, lw: 4 });
        st.texts.push({ x: h.x, y: h.y - 34, txt: '✨ АВТО-СКАЧОК!', color: '#f0abfc', life: 0.8 });
        return true;
      }

      if (
        sk.type === 'whirlwind' ||
        sk.type === 'cleaveWave' ||
        sk.type === 'critSlash' ||
        sk.type === 'goldSlash' ||
        sk.type === 'spikeNova' ||
        sk.type === 'shieldPulse' ||
        sk.type === 'holyNova' ||
        sk.type === 'sunPulse'
      ) {
        const rad = sk.type === 'whirlwind' || sk.type === 'goldSlash' ? 185 : 165;
        const colMap = {
          whirlwind: '#fb923c',
          cleaveWave: '#fde047',
          critSlash: '#f43f5e',
          goldSlash: '#facc15',
          spikeNova: '#e879f9',
          shieldPulse: '#fb923c',
          holyNova: '#fef08a',
          sunPulse: '#f97316',
        };
        st.rings.push({ x: h.x, y: h.y, r: 18, maxR: rad, color: colMap[sk.type] || '#fb923c', alpha: 1, lw: 6 });
        let hitAny = false;
        for (const e of living) {
          if (Math.hypot(e.x - h.x, e.y - h.y) <= rad + e.r) {
            hitAny = true;
            dealDamageToEnemy(e, pwr + physScale * 1.25, sk.type === 'holyNova' || sk.type === 'sunPulse', true);
            if (sk.type === 'goldSlash') {
              const gGain = 2 + Math.floor(wave * 0.4);
              st.waveGold += gGain;
              if (st.slotReport[slot.slotIndex]) st.slotReport[slot.slotIndex].gold += gGain;
            }
          }
        }
        if (!hitAny && nearest[0]) {
          // Throw projectile slash toward nearest enemy if nobody is in melee range
          const t = nearest[0];
          const a = Math.atan2(t.y - h.y, t.x - h.x);
          st.heroBullets.push({
            x: h.x,
            y: h.y,
            vx: Math.cos(a) * 480,
            vy: Math.sin(a) * 480,
            dmg: pwr + physScale * 1.2,
            color: colMap[sk.type] || '#fb923c',
            r: 11,
            pierce: 4,
            life: 1.1,
            slotIdx: slot.slotIndex,
          });
        }
        return true;
      }

      if (sk.type === 'frostNova') {
        // Expanding Arctic Frost Wave (compact balanced 195px radius!)
        st.frostWaves.push({
          x: h.x,
          y: h.y,
          r: 20,
          maxR: 195,
          speed: 275,
          dmg: pwr + magScale * 1.3,
          slowDur: sk.dur || 3.0,
          slotIdx: slot.slotIndex,
          hitIds: new Set(),
        });
        st.texts.push({
          x: h.x,
          y: h.y - 36,
          txt: '❄️ ЛЕДЯНАЯ ВОЛНА!',
          color: '#7dd3fc',
          life: 0.9,
        });
        return true;
      }

      if (sk.type === 'quakeSlam') {
        const t = nearest[0];
        st.rings.push({ x: t.x, y: t.y, r: 12, maxR: 115, color: '#facc15', alpha: 1, lw: 6 });
        for (const e of living) {
          if (Math.hypot(e.x - t.x, e.y - t.y) <= 115 + e.r) {
            e.stunTimer = Math.max(e.stunTimer, sk.dur || 1.2);
            dealDamageToEnemy(e, pwr + physScale * 1.35, false, true, 'ОГЛУШЕНИЕ!');
          }
        }
        return true;
      }

      if (sk.type === 'shadowStrike') {
        const t = toughest[0];
        st.beams.push({ x1: h.x, y1: h.y, x2: t.x, y2: t.y, color: '#a855f7', w: 6, life: 0.22 });
        if (sk.execPct > 0 && !t.isBoss && t.hp / t.maxHp <= sk.execPct) {
          t.hp = 0;
          st.texts.push({ x: t.x, y: t.y - 24, txt: '💀 КАЗНЬ!', color: '#e879f9', life: 0.9, big: true });
        } else {
          dealDamageToEnemy(t, pwr + physScale * 1.8, false, true);
        }
        return true;
      }

      if (sk.type === 'soulDrain') {
        const t = toughest[0];
        const pctDmg = Math.min(t.maxHp * 0.22, (t.hp * (sk.drainPct || 8)) / 100);
        const dealt = dealDamageToEnemy(t, pwr + magScale + pctDmg, true, false);
        addHeal(dealt * 0.65, true);
        st.beams.push({ x1: t.x, y1: t.y, x2: h.x, y2: h.y, color: '#f472b6', w: 6, life: 0.28 });
        return true;
      }

      if (sk.type === 'goldTouch') {
        SFX.goldTouch();
        const nonBoss = living.filter((e) => !e.isBoss);
        const pool = nonBoss.length > 0 ? nonBoss : living;
        const targets = pool.slice(0, sk.targets || 1);
        targets.forEach((t) => {
          const bonusGold = Math.max(
            6,
            Math.round(
              (t.goldVal || 5) *
                (sk.mult || 5) *
                (1 + st.stats.goldBonusPct / 100) *
                0.45 *
                diffCfg.goldMult
            )
          );
          st.waveGold += bonusGold;
          if (st.slotReport[slot.slotIndex]) st.slotReport[slot.slotIndex].gold += bonusGold;
          if (!t.isBoss) {
            t.hp = 0;
          } else {
            dealDamageToEnemy(t, pwr + magScale * 2, true, false);
          }
          st.beams.push({ x1: h.x, y1: h.y, x2: t.x, y2: t.y, color: '#fde047', w: 7, life: 0.3 });
          st.rings.push({ x: t.x, y: t.y, r: 8, maxR: 65, color: '#facc15', alpha: 1, lw: 5 });
          st.texts.push({
            x: t.x,
            y: t.y - 28,
            txt: `✨ ЗЛАТОПЛАВ +${bonusGold}🪙!`,
            color: '#fde047',
            life: 1.1,
            big: true,
          });
          // Contraband free item drop chance (`Сундук Контрабанды` / `Философский Камень`)
          if (st.stats.lootDropTier > 0 && st.droppedItems.length < 2 && Math.random() < 0.28) {
            st.droppedItems.push(st.stats.lootDropTier);
            st.texts.push({
              x: t.x,
              y: t.y - 52,
              txt: `🎁 ВЫПАЛ СУНДУК Т${st.stats.lootDropTier}!`,
              color: '#6ee7b7',
              life: 1.4,
              big: true,
            });
          }
        });
        return true;
      }

      if (sk.type === 'greedVortex') {
        const t = toughest[0];
        st.vortexes.push({ x: t.x, y: t.y, r: 175, life: sk.dur || 1.7, dps: pwr + magScale });
        st.texts.push({ x: t.x, y: t.y - 36, txt: '🌀 ВОРОНКА АЛЧНОСТИ!', color: '#facc15', life: 1.0, big: true });
        return true;
      }

      return false;
    };

    const resolvePropCollisions = (ent, entR) => {
      for (const p of st.worldProps) {
        const dx = ent.x - p.x;
        const dy = ent.y - p.y;
        const d = Math.hypot(dx, dy) || 0.01;
        const minD = entR + p.r;
        if (d < minD) {
          const push = minD - d;
          ent.x += (dx / d) * push;
          ent.y += (dy / d) * push;
        }
      }
    };

    const spawnMob = () => {
      // Spawn around Altushka at comfortable offscreen/outer distance inside expanded woodland map!
      const h = st.hero;
      const ang = Math.random() * Math.PI * 2;
      const dist = 510 + Math.random() * 140;
      let x = Math.max(46, Math.min(WORLD_W - 46, h.x + Math.cos(ang) * dist));
      let y = Math.max(46, Math.min(WORLD_H - 46, h.y + Math.sin(ang) * dist));
      if (Math.hypot(x - h.x, y - h.y) < 330) {
        x = x < WORLD_W / 2 ? WORLD_W - 64 : 64;
      }

      const earlyGentle = wave === 1 ? 0.76 : wave === 2 ? 0.9 : 1.0;
      const hpScale = Math.pow(1.27, wave - 1) * earlyGentle * diffCfg.hpMult;
      const dmgScale =
        Math.pow(1.22, wave - 1) * (wave === 1 ? 0.72 : wave === 2 ? 0.88 : 1.0) * diffCfg.dmgMult;
      const roll = Math.random();

      // Strict cap on simultaneous ranged shooters (archer + shaman) so arena isn't bullet-hell!
      const activeShooters = st.enemies.filter(
        (e) => e.hp > 0 && (e.kind === 'archer' || e.kind === 'shaman')
      ).length;
      const maxShooters =
        wave <= 1 ? 0 : wave <= 3 ? 2 : wave <= 7 ? 3 : 4;
      const canSpawnShooter = activeShooters < maxShooters;

      let kind = 'runner';
      if (wave >= 3 && roll > 0.84) {
        kind = 'charger';
      } else if (wave >= 4 && canSpawnShooter && roll > 0.75) {
        kind = 'shaman';
      } else if (wave >= 2 && canSpawnShooter && roll > 0.61) {
        kind = 'archer';
      } else if (wave >= 2 && roll > 0.36) {
        kind = 'brute';
      }

      // Muted atmospheric phantom palette so legless ghosts blend nicely without glaring!
      const templates = {
        runner: { r: 14, color: '#875260', hp: 25, speed: 114, dmg: 17, gold: 0.9 },
        brute: { r: 19, color: '#53626e', hp: 48, speed: 84, dmg: 23, gold: 1.35 },
        archer: { r: 15, color: '#615882', hp: 22, speed: 82, dmg: 18, gold: 1.1 },
        shaman: { r: 17, color: '#6e4e78', hp: 36, speed: 74, dmg: 21, gold: 1.55 },
        charger: { r: 21, color: '#875c42', hp: 64, speed: 94, dmg: 29, gold: 1.8 },
      };
      const tp = templates[kind];
      const expectedGold = tp.gold * (1 + (wave - 1) * 0.11);
      const goldRoll = Math.floor(expectedGold) + (Math.random() < expectedGold % 1 ? 1 : 0);
      st.enemies.push({
        id: Math.random(),
        kind,
        isBoss: false,
        x,
        y,
        r: tp.r,
        color: tp.color,
        hp: Math.round(tp.hp * hpScale),
        maxHp: Math.round(tp.hp * hpScale),
        speed: tp.speed + Math.min(50, wave * 1.5),
        dmg: Math.round(tp.dmg * dmgScale),
        armor: Math.floor(wave * 0.6),
        castCd: 1.3 + Math.random() * 1.5,
        hitCd: 0,
        stunTimer: 0,
        polyTimer: 0,
        slowTimer: 0,
        dashTimer: 0,
        dashVx: 0,
        dashVy: 0,
        goldVal: Math.max(1, goldRoll),
      });
    };

    let lastTime = performance.now();
    let hudSyncTimer = 0;
    let rafId = 0;

    const tick = (now) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!pausedRef.current && !st.awaitingRevive && !st.finished) {
        updateSim(dt);
      }
      renderScene();

      hudSyncTimer -= dt;
      if (hudSyncTimer <= 0) {
        hudSyncTimer = 0.08;
        const boss = st.enemies.find((e) => e.isBoss && e.hp > 0);
        setHudState({
          hp: Math.max(0, Math.round(st.hero.hp)),
          maxHp: st.stats.maxHp,
          shield: Math.round(st.hero.shield),
          timeLeft: Math.max(0, Math.ceil(st.timeLeft)),
          waveGold: Math.round(st.waveGold),
          kills: st.kills,
          bossHp: boss ? Math.max(0, Math.round(boss.hp)) : 0,
          bossMaxHp: boss ? boss.maxHp : 0,
          bossName: boss ? boss.name : '',
          slotCds: st.slotSkills.map((s) => (s ? s.cdLeft : 0)),
          slotMaxCds: st.slotSkills.map((s) => (s ? s.maxCd : 1)),
          slotFlash: st.slotSkills.map((s) => (s ? s.flash : 0)),
          avatarActive: st.hero.avatarTimer > 0,
          wardReady: st.slotSkills.some((s) => s && s.skill.type === 'spellblock' && s.ready),
        });
      }
    };

    function updateSim(dt) {
      const h = st.hero;
      st.elapsed += dt;
      st.timeLeft -= dt;
      if (st.rebirthCd > 0) st.rebirthCd -= dt;
      if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 22);

      // Expand Boss Biome Corruption Circle smoothly outward from Boss!
      const activeBoss = st.enemies.find((e) => e.isBoss && e.hp > 0);
      if (activeBoss) {
        st.bossDomainRadius = Math.min(st.bossDomainMax, st.bossDomainRadius + 240 * dt);
      } else if (st.bossDomainRadius > 0) {
        st.bossDomainRadius = Math.max(0, st.bossDomainRadius - 320 * dt);
      }

      // Passive HP regen & Gold/sec
      const regenPerSec = st.stats.hpRegen + (st.stats.maxHp * st.stats.hpRegenPct) / 100;
      if (regenPerSec > 0) addHeal(regenPerSec * dt, false);

      if (st.stats.goldPerSec > 0) {
        st.goldCarry += st.stats.goldPerSec * dt;
        if (st.goldCarry >= 1) {
          const whole = Math.floor(st.goldCarry);
          st.waveGold += whole;
          st.goldCarry -= whole;
        }
      }

      // Solar Burn Aura (`Уголь Пламени` -> `Сверхновая Солнечного Бога`, Solar Aura)
      if (st.stats.solarBurnDps > 0) {
        const rad = 215;
        const radSlotIdx = st.slotReport.findIndex(
          (r) => r && ITEMS_BY_ID[r.itemId]?.stats?.solarBurnDps > 0
        );
        for (const e of st.enemies) {
          if (e.hp > 0 && Math.hypot(e.x - h.x, e.y - h.y) <= rad + e.r) {
            const tickDmg = st.stats.solarBurnDps * dt * (st.shrineBuff ? 1.35 : 1);
            const dealt = Math.min(e.hp, tickDmg);
            e.hp -= tickDmg;
            if (radSlotIdx >= 0) st.slotReport[radSlotIdx].dmg += dealt;
          }
        }
      }

      // Mid-Wave Mini-Event (~19s into wave): Treasure Goblin Thief OR Power Shrine!
      if (!st.midEventSpawned && st.elapsed >= 19 && st.timeLeft > 14) {
        st.midEventSpawned = true;
        if (Math.random() < 0.52) {
          // Event A: Золотой Вор-Гоблин!
          const gx = h.x < WORLD_W / 2 ? WORLD_W - 70 : 70;
          const gy = 110 + Math.random() * (WORLD_H - 220);
          const gobHp = Math.round(95 * Math.pow(1.26, wave - 1) * diffCfg.hpMult);
          st.enemies.push({
            id: Math.random(),
            kind: 'goblinThief',
            isBoss: false,
            isGoblin: true,
            x: gx,
            y: gy,
            r: 17,
            color: '#facc15',
            hp: gobHp,
            maxHp: gobHp,
            speed: 142,
            dmg: 0,
            armor: 0,
            castCd: 99,
            hitCd: 99,
            stunTimer: 0,
            polyTimer: 0,
            slowTimer: 0,
            escapeTimer: 9.5,
            maxEscape: 9.5,
            wanderAng: Math.random() * Math.PI * 2,
            goldVal: Math.round(22 + wave * 8),
          });
          st.texts.push({
            x: h.x,
            y: h.y - 54,
            txt: '💰 ПОЯВИЛСЯ ЗОЛОТОЙ ВОР! УСПЕЙ СЛИТЬ ЗА 9 СЕК!',
            color: '#fde047',
            life: 2.2,
            big: true,
          });
        } else {
          // Event B: Святилище Мощи на полу!
          const sx = Math.max(150, Math.min(WORLD_W - 150, WORLD_W / 2 + (Math.random() - 0.5) * 320));
          const sy = Math.max(150, Math.min(WORLD_H - 150, WORLD_H / 2 + (Math.random() - 0.5) * 240));
          st.shrine = { x: sx, y: sy, r: 84, charge: 0, need: 2.8, life: 15 };
          st.texts.push({
            x: sx,
            y: sy - 42,
            txt: '⛩️ СВЯТИЛИЩЕ! ПРОСТОЙ В КРУГЕ 3 СЕК!',
            color: '#67e8f9',
            life: 2.3,
            big: true,
          });
        }
      }

      // Tick active Shrine circle
      if (st.shrine) {
        st.shrine.life -= dt;
        if (Math.hypot(h.x - st.shrine.x, h.y - st.shrine.y) <= st.shrine.r) {
          st.shrine.charge += dt;
          //Standing inside shrine pauses anti-AFK penalty so player can capture it fairly!
          st.afkTimer = 0;
          if (st.shrine.charge >= st.shrine.need) {
            st.shrineBuff = true;
            addHeal(st.stats.maxHp * 0.35, true);
            const bonusG = Math.round((14 + wave * 5) * diffCfg.goldMult);
            st.waveGold += bonusG;
            SFX.waveWin();
            st.rings.push({
              x: st.shrine.x,
              y: st.shrine.y,
              r: 20,
              maxR: 210,
              color: '#38bdf8',
              alpha: 1,
              lw: 7,
            });
            st.texts.push({
              x: h.x,
              y: h.y - 48,
              txt: `⚡ БЛАГОСЛОВЕНИЕ +35% УРОНА И +${bonusG}🪙!`,
              color: '#67e8f9',
              life: 1.9,
              big: true,
            });
            st.shrine = null;
          }
        }
        if (st.shrine && st.shrine.life <= 0) {
          st.shrine = null;
        }
      }

      // Hero timers
      if (h.avatarTimer > 0) h.avatarTimer -= dt;
      if (h.vampSurgeTimer > 0) h.vampSurgeTimer -= dt;
      if (h.hasteTimer > 0) h.hasteTimer -= dt;
      if (h.slowTimer > 0) h.slowTimer -= dt;
      if (h.invulnTimer > 0) h.invulnTimer -= dt;

      // Movement vector (Floating Joystick + WASD)
      let mx = st.joy.dx;
      let my = st.joy.dy;
      if (st.keys.KeyW || st.keys.ArrowUp) my -= 1;
      if (st.keys.KeyS || st.keys.ArrowDown) my += 1;
      if (st.keys.KeyA || st.keys.ArrowLeft) mx -= 1;
      if (st.keys.KeyD || st.keys.ArrowRight) mx += 1;
      const mLen = Math.hypot(mx, my);
      if (mLen > 1) {
        mx /= mLen;
        my /= mLen;
      }

      const baseSpd =
        215 *
        (1 + st.stats.moveSpeedPct / 100) *
        (h.hasteTimer > 0 ? 1.28 : 1) *
        (st.shrineBuff ? 1.18 : 1) *
        (h.slowTimer > 0 ? 0.62 : 1);
      h.vx = mx * baseSpd;
      h.vy = my * baseSpd;
      h.x = Math.max(40, Math.min(WORLD_W - 40, h.x + h.vx * dt));
      h.y = Math.max(40, Math.min(WORLD_H - 40, h.y + h.vy * dt));
      resolvePropCollisions(h, 16);
      h.x = Math.max(40, Math.min(WORLD_W - 40, h.x));
      h.y = Math.max(40, Math.min(WORLD_H - 40, h.y));
      if (Math.abs(mx) > 0.08) h.facing = mx > 0 ? 1 : -1;
      if (mLen > 0.08) h.anim += dt * 11;

      // Anti-AFK Hazard: standing still in one spot triggers an incoming fire circle!
      if (Math.hypot(h.x - st.afkX, h.y - st.afkY) > 28) {
        st.afkX = h.x;
        st.afkY = h.y;
        st.afkTimer = 0;
      } else if (st.enemies.length > 0) {
        st.afkTimer += dt;
        if (st.afkTimer >= 2.15) {
          st.afkTimer = 0;
          st.hazards.push({
            x: h.x,
            y: h.y,
            r: 78,
            t: 0,
            delay: 0.95,
            dmg: Math.max(30, Math.round(st.stats.maxHp * 0.34)),
            owner: st.enemies[0] || null,
          });
          st.texts.push({
            x: h.x,
            y: h.y - 42,
            txt: '⚠️ НЕ СТОЙ НА МЕСТЕ!',
            color: '#fb7185',
            life: 0.95,
            big: true,
          });
        }
      }

      // Hero Auto-Basic Attack ( + Altushka Clones!)
      h.atkCd -= dt;
      if (h.atkCd <= 0 && st.enemies.length > 0) {
        let best = null;
        let bestD = 370;
        for (const e of st.enemies) {
          if (e.hp <= 0) continue;
          const d = Math.hypot(e.x - h.x, e.y - h.y);
          if (d < bestD) {
            bestD = d;
            best = e;
          }
        }
        if (best) {
          const atkRate = 1.45 * (1 + st.stats.atkSpeedPct / 100) * (h.hasteTimer > 0 ? 1.35 : 1);
          h.atkCd = Math.max(0.14, 1 / atkRate);
          const ang = Math.atan2(best.y - h.y, best.x - h.x);
          const baseShotDmg = st.stats.physDmg + st.stats.magDmg * 0.55;
          st.heroBullets.push({
            x: h.x,
            y: h.y,
            vx: Math.cos(ang) * 560,
            vy: Math.sin(ang) * 560,
            dmg: baseShotDmg,
            color: h.avatarTimer > 0 ? '#fde047' : '#f472b6',
            r: 6,
            pierce: st.stats.cleavePct >= 65 ? 2 : 1,
            cleavePct: st.stats.cleavePct,
            life: 0.85,
          });
          SFX.hit();

          // Altushka Clones also fire alongside her!
          for (let c = 0; c < st.stats.clones; c++) {
            const ca = st.elapsed * 2.4 + (c * Math.PI * 2) / st.stats.clones;
            const cx = h.x + Math.cos(ca) * 44;
            const cy = h.y + Math.sin(ca) * 44;
            const cAng = Math.atan2(best.y - cy, best.x - cx);
            st.heroBullets.push({
              x: cx,
              y: cy,
              vx: Math.cos(cAng) * 560,
              vy: Math.sin(cAng) * 560,
              dmg: baseShotDmg * 0.65,
              color: '#5eead4',
              r: 5,
              pierce: 1,
              life: 0.8,
            });
          }
        }
      }

      // Tick all 6 Equipped Item Auto-Skills!
      for (const slot of st.slotSkills) {
        if (!slot) continue;
        if (slot.flash > 0) slot.flash = Math.max(0, slot.flash - dt * 2.2);
        if (slot.skill.type === 'spellblock') {
          if (!slot.ready) {
            slot.cdLeft -= dt;
            if (slot.cdLeft <= 0) {
              slot.cdLeft = 0;
              slot.ready = true;
              slot.flash = 0.6;
            }
          }
        } else {
          slot.cdLeft -= dt;
          if (slot.cdLeft <= 0) {
            st.activeSkillSlot = slot.slotIndex;
            const fired = fireAutoSkill(slot);
            st.activeSkillSlot = -1;
            slot.cdLeft = fired ? slot.maxCd : 0.35;
            if (fired) slot.flash = 0.85;
          }
        }
      }

      // Sweep Expanding Frost Waves!
      for (let i = st.frostWaves.length - 1; i >= 0; i--) {
        const fw = st.frostWaves[i];
        fw.r += fw.speed * dt;
        for (const e of st.enemies) {
          if (e.hp <= 0 || fw.hitIds.has(e.id)) continue;
          const d = Math.hypot(e.x - fw.x, e.y - fw.y);
          if (d <= fw.r + e.r) {
            fw.hitIds.add(e.id);
            e.slowTimer = Math.max(e.slowTimer, fw.slowDur);
            dealDamageToEnemy(e, fw.dmg, true, false, null, fw.slotIdx);
          }
        }
        if (fw.r >= fw.maxR) st.frostWaves.splice(i, 1);
      }

      // Active Greed Vortexes pull enemies in
      for (let i = st.vortexes.length - 1; i >= 0; i--) {
        const v = st.vortexes[i];
        v.life -= dt;
        for (const e of st.enemies) {
          const dx = v.x - e.x;
          const dy = v.y - e.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < v.r) {
            if (!e.isBoss) {
              e.x += (dx / d) * 155 * dt;
              e.y += (dy / d) * 155 * dt;
            }
            e.hp -= v.dps * 0.55 * dt;
          }
        }
        if (v.life <= 0) st.vortexes.splice(i, 1);
      }

      // Time dome zones
      for (let i = st.timeZones.length - 1; i >= 0; i--) {
        st.timeZones[i].life -= dt;
        if (st.timeZones[i].life <= 0) st.timeZones.splice(i, 1);
      }

      // Boss / Charger ground hazard telegraphs
      for (let i = st.hazards.length - 1; i >= 0; i--) {
        const hz = st.hazards[i];
        hz.t += dt;
        // If Altushka has Phase-Step ready right before slam hits, Phase-Step saves her!
        if (hz.t >= hz.delay - 0.12 && Math.hypot(h.x - hz.x, h.y - hz.y) < hz.r) {
          const stepSlot = st.slotSkills.find((s) => s && s.skill.type === 'phaseStep' && s.cdLeft <= 0.4);
          if (stepSlot) {
            st.activeSkillSlot = stepSlot.slotIndex;
            fireAutoSkill(stepSlot);
            st.activeSkillSlot = -1;
            stepSlot.cdLeft = stepSlot.maxCd;
            stepSlot.flash = 1;
          }
        }
        if (hz.t >= hz.delay) {
          st.rings.push({ x: hz.x, y: hz.y, r: 12, maxR: hz.r, color: '#ef4444', alpha: 1, lw: 6 });
          if (Math.hypot(h.x - hz.x, h.y - hz.y) <= hz.r + 12) {
            damageHero(hz.dmg, hz.owner, true);
          }
          st.hazards.splice(i, 1);
        }
      }

      // Spawn regular mobs (gentler count & cadence on Wave 1 so new runs don't wipe immediately!)
      st.spawnTimer -= dt;
      const maxAlive = st.bossInfo
        ? 14
        : wave === 1
        ? 8
        : wave === 2
        ? 12
        : Math.min(32, 11 + wave * 2);
      if (st.spawnTimer <= 0 && st.timeLeft > 1.5 && st.enemies.length < maxAlive) {
        const batch = st.bossInfo ? 1 : wave >= 9 ? 2 : 1;
        for (let b = 0; b < batch; b++) spawnMob();
        st.spawnTimer = st.bossInfo
          ? 1.65
          : wave === 1
          ? 1.65
          : wave === 2
          ? 1.32
          : Math.max(0.38, 1.15 - wave * 0.033);
      }

      // Update enemies
      for (let i = st.enemies.length - 1; i >= 0; i--) {
        const e = st.enemies[i];
        if (e.hp <= 0) {
          st.kills += 1;
          if (st.stats.killHeal > 0) addHeal(st.stats.killHeal, false);
          const gVal = Math.max(
            1,
            Math.round(e.goldVal * (1 + st.stats.goldBonusPct / 100) * diffCfg.goldMult)
          );
          st.coins.push({ x: e.x, y: e.y, val: gVal });
          for (let p = 0; p < (e.isBoss ? 22 : 6); p++) {
            const a = Math.random() * Math.PI * 2;
            const sp = 50 + Math.random() * 130;
            st.particles.push({
              x: e.x,
              y: e.y,
              vx: Math.cos(a) * sp,
              vy: Math.sin(a) * sp,
              color: e.color,
              life: 0.45 + Math.random() * 0.3,
            });
          }
          if (e.isGoblin) {
            const chestTier = Math.min(3, 1 + Math.floor(wave / 5));
            st.droppedItems.push(chestTier);
            st.texts.push({
              x: e.x,
              y: e.y - 34,
              txt: `🎉 ВОР ПОВЕРЖЕН! +ШМОТКА Т${chestTier}!`,
              color: '#fde047',
              life: 1.8,
              big: true,
            });
          }
          const killedWasBoss = e.isBoss;
          st.enemies.splice(i, 1);

          // Killing the Wave Boss clears the Boss Wave in triumph!
          if (killedWasBoss && !st.finished) {
            st.finished = true;
            // Hard difficulty bonus trophy chest roll on Boss kill!
            if (difficulty === 'hard' && Math.random() < 0.5) {
              st.droppedItems.push(Math.min(4, 2 + Math.floor(wave / 7)));
            }
            // Collect remaining ground coins automatically!
            for (const c of st.coins) st.waveGold += c.val;
            st.coins.length = 0;
            SFX.waveWin();
            onWaveComplete({
              won: true,
              bossKilled: true,
              goldEarned: Math.round(st.waveGold + (16 + wave * 5) * diffCfg.goldMult),
              kills: st.kills,
              droppedItems: st.droppedItems,
              dpsReport: buildDpsReport(),
            });
            return;
          }
          continue;
        }

        // Treasure Goblin Thief escape timer & evasive run!
        if (e.isGoblin) {
          e.escapeTimer -= dt;
          if (e.escapeTimer <= 0) {
            st.texts.push({
              x: e.x,
              y: e.y - 24,
              txt: '💨 ЗОЛОТОЙ ВОР СБЕЖАЛ!',
              color: '#94a3b8',
              life: 1.3,
            });
            st.enemies.splice(i, 1);
            continue;
          }
          e.wanderAng += (Math.random() - 0.5) * 3.5 * dt;
          const awayAng = Math.atan2(e.y - h.y, e.x - h.x);
          const mixAng = Math.hypot(e.x - h.x, e.y - h.y) < 210 ? awayAng : e.wanderAng;
          const gSpd = e.speed * (e.slowTimer > 0 ? 0.52 : 1) * (e.polyTimer > 0 ? 0.35 : 1);
          if (e.stunTimer <= 0) {
            e.x = Math.max(45, Math.min(WORLD_W - 45, e.x + Math.cos(mixAng) * gSpd * dt));
            e.y = Math.max(45, Math.min(WORLD_H - 45, e.y + Math.sin(mixAng) * gSpd * dt));
          } else {
            e.stunTimer -= dt;
          }
          if (e.slowTimer > 0) e.slowTimer -= dt;
          if (e.polyTimer > 0) e.polyTimer -= dt;
          continue;
        }

        if (e.hitCd > 0) e.hitCd -= dt;
        if (e.stunTimer > 0) {
          e.stunTimer -= dt;
          continue;
        }
        if (e.polyTimer > 0) e.polyTimer -= dt;
        if (e.slowTimer > 0) e.slowTimer -= dt;

        const dx = h.x - e.x;
        const dy = h.y - e.y;
        const dist = Math.hypot(dx, dy) || 1;
        const spdMult = (e.polyTimer > 0 ? 0.35 : 1) * (e.slowTimer > 0 ? 0.52 : 1);

        if (e.dashTimer > 0) {
          e.dashTimer -= dt;
          e.x += e.dashVx * dt;
          e.y += e.dashVy * dt;
        } else if (e.kind === 'archer' && dist < 235 && e.polyTimer <= 0) {
          // Keep slight range
          if (dist < 155) {
            e.x -= (dx / dist) * e.speed * 0.6 * spdMult * dt;
            e.y -= (dy / dist) * e.speed * 0.6 * spdMult * dt;
          }
        } else {
          e.x += (dx / dist) * e.speed * spdMult * dt;
          e.y += (dy / dist) * e.speed * spdMult * dt;
        }

        e.x = Math.max(e.r, Math.min(WORLD_W - e.r, e.x));
        e.y = Math.max(e.r, Math.min(WORLD_H - e.r, e.y));
        if (!e.isBoss) {
          resolvePropCollisions(e, e.r * 0.85);
        }

        // Enemy special attacks (disabled while Polymorphed into a Frog, and 42% slower when Chilled by Frost Wave!)
        if (e.polyTimer <= 0) {
          e.castCd -= dt * (e.slowTimer > 0 ? 0.58 : 1);
          if (e.kind === 'archer' && e.castCd <= 0 && dist < 370) {
            e.castCd = 2.85;
            st.enemyBullets.push({
              x: e.x,
              y: e.y,
              vx: (dx / dist) * 245,
              vy: (dy / dist) * 245,
              dmg: e.dmg,
              isControl: false,
              color: '#f87171',
              r: 6,
              owner: e,
              life: 2.2,
            });
          } else if (e.kind === 'shaman' && e.castCd <= 0 && dist < 410) {
            // Swamp Shaman fires a purple curse bolt -> Water Ward & Golden Avatar counter it!
            e.castCd = 3.9;
            st.enemyBullets.push({
              x: e.x,
              y: e.y,
              vx: (dx / dist) * 240,
              vy: (dy / dist) * 240,
              dmg: e.dmg,
              isControl: true,
              color: '#e879f9',
              r: 8,
              owner: e,
              life: 2.4,
            });
          } else if (e.kind === 'charger' && e.castCd <= 0 && dist < 290) {
            e.castCd = 3.8;
            e.dashTimer = 0.42;
            e.dashVx = (dx / dist) * 320;
            e.dashVy = (dy / dist) * 320;
          } else if (e.isBoss && e.castCd <= 0) {
            e.castCd = 3.1;
            // Subtle boss stomp screen shake when unleashing domain slam!
            st.shake = Math.max(st.shake, 7.5);
            // Boss places telegraphed ground slam under Altushka + fires radial bolts!
            st.hazards.push({
              x: h.x,
              y: h.y,
              r: 95,
              t: 0,
              delay: 1.15,
              dmg: e.dmg * 1.65,
              owner: e,
            });
            const radial = 6 + Math.min(6, Math.floor(wave / 4));
            for (let k = 0; k < radial; k++) {
              const ba = (k * Math.PI * 2) / radial + st.elapsed;
              st.enemyBullets.push({
                x: e.x,
                y: e.y,
                vx: Math.cos(ba) * 220,
                vy: Math.sin(ba) * 220,
                dmg: e.dmg * 0.9,
                isControl: k % 3 === 0,
                color: k % 3 === 0 ? '#e879f9' : '#fb923c',
                r: 7,
                owner: e,
                life: 2.8,
              });
            }
          }
        }

        // Melee collision with Altushka (also slowed when Chilled!)
        if (dist <= e.r + 18 && e.hitCd <= 0 && e.polyTimer <= 0) {
          e.hitCd = e.slowTimer > 0 ? 0.88 : 0.55;
          damageHero(e.dmg, e, false);
        }
      }

      // Hero projectiles
      for (let i = st.heroBullets.length - 1; i >= 0; i--) {
        const b = st.heroBullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;
        let remove = b.life <= 0 || b.x < 0 || b.x > WORLD_W || b.y < 0 || b.y > WORLD_H;
        if (!remove) {
          const projSlot = b.slotIdx !== undefined ? b.slotIdx : -1;
          for (const e of st.enemies) {
            if (e.hp <= 0 || b.lastHit === e.id) continue;
            if (Math.hypot(e.x - b.x, e.y - b.y) <= e.r + b.r + 4) {
              dealDamageToEnemy(e, b.dmg, false, true, null, projSlot);
              // Cleave splash
              if (b.cleavePct > 0) {
                for (const other of st.enemies) {
                  if (other.id !== e.id && other.hp > 0 && Math.hypot(other.x - e.x, other.y - e.y) < 95) {
                    dealDamageToEnemy(other, (b.dmg * b.cleavePct) / 100, false, false, null, projSlot);
                  }
                }
              }
              b.lastHit = e.id;
              b.pierce = (b.pierce || 1) - 1;
              if (b.pierce <= 0) {
                remove = true;
                break;
              }
            }
          }
        }
        if (remove) st.heroBullets.splice(i, 1);
      }

      // Enemy projectiles (blocked by solid trees, boulders & stone pillars so cover matters!)
      for (let i = st.enemyBullets.length - 1; i >= 0; i--) {
        const b = st.enemyBullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;
        const hitCover = st.worldProps.some(
          (p) => Math.hypot(b.x - p.x, b.y - p.y) <= p.r + b.r * 0.6
        );
        if (hitCover) {
          st.particles.push({
            x: b.x,
            y: b.y,
            vx: (Math.random() - 0.5) * 60,
            vy: (Math.random() - 0.5) * 60,
            color: '#94a3b8',
            life: 0.25,
          });
          st.enemyBullets.splice(i, 1);
          continue;
        }
        if (Math.hypot(b.x - h.x, b.y - h.y) <= b.r + 16) {
          if (b.isControl) {
            if (!tryBlockIncomingControlOrSpell(b.owner)) {
              h.slowTimer = 1.1;
              damageHero(b.dmg, b.owner, false);
              st.texts.push({ x: h.x, y: h.y - 34, txt: 'ПРОКЛЯТИЕ ШАМАНА!', color: '#e879f9', life: 0.8 });
            }
          } else {
            damageHero(b.dmg, b.owner, false);
          }
          st.enemyBullets.splice(i, 1);
          continue;
        }
        if (b.life <= 0 || b.x < 0 || b.x > WORLD_W || b.y < 0 || b.y > WORLD_H) {
          st.enemyBullets.splice(i, 1);
        }
      }

      // Coins magnet & pickup
      const pickupRad = 95 + st.stats.magnetBonus;
      for (let i = st.coins.length - 1; i >= 0; i--) {
        const c = st.coins[i];
        const dx = h.x - c.x;
        const dy = h.y - c.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < pickupRad) {
          c.x += (dx / d) * 440 * dt;
          c.y += (dy / d) * 440 * dt;
        }
        if (d < 26) {
          st.waveGold += c.val;
          SFX.coin();
          st.coins.splice(i, 1);
        }
      }

      // Visual FX decay
      for (let i = st.beams.length - 1; i >= 0; i--) {
        st.beams[i].life -= dt;
        if (st.beams[i].life <= 0) st.beams.splice(i, 1);
      }
      for (let i = st.rings.length - 1; i >= 0; i--) {
        const rg = st.rings[i];
        rg.r += (rg.maxR - rg.r) * Math.min(1, dt * 11);
        rg.alpha -= dt * 2.4;
        if (rg.alpha <= 0) st.rings.splice(i, 1);
      }
      for (let i = st.particles.length - 1; i >= 0; i--) {
        const p = st.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) st.particles.splice(i, 1);
      }
      for (let i = st.texts.length - 1; i >= 0; i--) {
        const t = st.texts[i];
        t.y -= 32 * dt;
        t.life -= dt;
        if (t.life <= 0) st.texts.splice(i, 1);
      }

      // Wave timer end!
      if (st.timeLeft <= 0 && !st.finished) {
        st.finished = true;
        const bossStillAlive = st.enemies.some((e) => e.isBoss && e.hp > 0);
        for (const c of st.coins) st.waveGold += c.val;
        st.coins.length = 0;
        if (bossStillAlive) {
          SFX.defeat();
          onWaveComplete({
            won: false,
            bossTimeout: true,
            goldEarned: Math.round(st.waveGold),
            kills: st.kills,
            droppedItems: st.droppedItems,
            dpsReport: buildDpsReport(),
          });
        } else {
          SFX.waveWin();
          onWaveComplete({
            won: true,
            bossKilled: false,
            goldEarned: Math.round(st.waveGold + (8 + wave * 3) * diffCfg.goldMult),
            kills: st.kills,
            droppedItems: st.droppedItems,
            dpsReport: buildDpsReport(),
          });
        }
      }
    }

    // 2.5D Volumetric Character Maquette of Altushka (3/4 perspective diorama style)
    function drawAltushka25D(ctx, x, y, facing, anim, vx = 0, scale = 1, isClone = false, isAvatar = false) {
      ctx.save();
      ctx.translate(x, y);
      if (isClone) ctx.globalAlpha = 0.64;
      const s = scale * (isAvatar ? 1.24 : 1.06);
      const lean = Math.max(-0.09, Math.min(0.09, (vx / 260) * 0.08));
      ctx.rotate(lean);
      ctx.scale(s * facing, s);

      const bounce = Math.sin(anim) * 2.1;
      const step = Math.sin(anim) * 4.2;

      // 2.5D Ground contact shadow + subtle diorama base ring
      ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
      ctx.beginPath();
      ctx.ellipse(0, 21, 18, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isAvatar ? 'rgba(253, 224, 71, 0.55)' : 'rgba(236, 72, 153, 0.28)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 21, 15, 6, 0, 0, Math.PI * 2);
      ctx.stroke();

      // BACK twin-tail (rendered behind body for true 2.5D depth!)
      const tailSwing = Math.sin(anim * 0.85) * 4.2;
      ctx.strokeStyle = isAvatar ? '#b45309' : '#120e1c';
      ctx.lineWidth = 8.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-9, -12 + bounce);
      ctx.quadraticCurveTo(-22 - tailSwing * 0.35, -1 + bounce, -19, 12 + bounce);
      ctx.stroke();
      ctx.strokeStyle = isClone ? '#2dd4bf' : isAvatar ? '#fde047' : '#be185d';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(-20, 4 + bounce);
      ctx.lineTo(-18 - tailSwing * 0.25, 15 + bounce);
      ctx.stroke();

      // 2.5D Chunky Platform Boots (extruded sole thickness + upper shaft)
      const drawBoot = (bx, by) => {
        // Thick platform sole (dark bevel)
        ctx.fillStyle = '#09070f';
        ctx.beginPath();
        ctx.roundRect(bx - 4, by + 4, 8.5, 5, 2);
        ctx.fill();
        // Boot upper leather
        ctx.fillStyle = isAvatar ? '#92400e' : '#1c1629';
        ctx.strokeStyle = '#3b2d54';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.roundRect(bx - 3.5, by - 2, 7.5, 7, 2);
        ctx.fill();
        ctx.stroke();
        // Buckle strap
        ctx.fillStyle = '#ec4899';
        ctx.fillRect(bx - 2.5, by + 1, 5.5, 1.5);
      };
      // Back leg first, front leg second
      drawBoot(-5.5, 14 - step * 0.38);
      drawBoot(4.5, 15 + step * 0.38);

      // 2.5D Volumetric Pleated Gothic Skirt (lit left, shaded right cone + elliptical hem!)
      const skirtGrad = ctx.createLinearGradient(-14, 0, 14, 14);
      if (isAvatar) {
        skirtGrad.addColorStop(0, '#fef08a');
        skirtGrad.addColorStop(0.55, '#eab308');
        skirtGrad.addColorStop(1, '#854d0e');
      } else {
        skirtGrad.addColorStop(0, '#32244d');
        skirtGrad.addColorStop(0.5, '#1e1530');
        skirtGrad.addColorStop(1, '#100b1c');
      }
      ctx.fillStyle = skirtGrad;
      ctx.strokeStyle = isClone ? '#2dd4bf' : '#db2777';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-7.5, -1 + bounce);
      ctx.lineTo(7.5, -1 + bounce);
      ctx.lineTo(14.5, 12.5 + bounce);
      ctx.quadraticCurveTo(0, 16.5 + bounce, -14.5, 12.5 + bounce);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 2.5D Skirt pleat folds
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      [-6, 0, 6].forEach((px) => {
        ctx.beginPath();
        ctx.moveTo(px * 0.55, 1 + bounce);
        ctx.lineTo(px, 13.5 + bounce);
        ctx.stroke();
      });

      // Fitted 2.5D Corset Torso & puffed sleeves
      const torsoGrad = ctx.createLinearGradient(-7, -8, 8, 2);
      torsoGrad.addColorStop(0, isAvatar ? '#fde047' : '#2b2140');
      torsoGrad.addColorStop(1, isAvatar ? '#a16207' : '#140e21');
      ctx.fillStyle = torsoGrad;
      ctx.beginPath();
      ctx.roundRect(-6.8, -8.5 + bounce, 13.6, 9.5, 3);
      ctx.fill();

      // Corset Pink X-lacing
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-2.5, -6 + bounce);
      ctx.lineTo(2.5, -2 + bounce);
      ctx.moveTo(2.5, -6 + bounce);
      ctx.lineTo(-2.5, -2 + bounce);
      ctx.stroke();

      // Swinging front arm in 2.5D
      ctx.strokeStyle = isAvatar ? '#fef08a' : '#f5d5d8';
      ctx.lineWidth = 3.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(6.5, -6 + bounce);
      ctx.lineTo(10.5, 2 + bounce - step * 0.25);
      ctx.stroke();

      // Spiked Choker
      ctx.strokeStyle = '#e11d48';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-4.5, -8.5 + bounce);
      ctx.lineTo(4.5, -8.5 + bounce);
      ctx.stroke();

      // 2.5D Shaded Sphere Head (3/4 turn offset toward facing!)
      const headGrad = ctx.createRadialGradient(-3, -19 + bounce, 2, 0, -16 + bounce, 13);
      headGrad.addColorStop(0, isAvatar ? '#fef9c3' : '#fff1f2');
      headGrad.addColorStop(0.7, isAvatar ? '#fde047' : '#f7d4d8');
      headGrad.addColorStop(1, isAvatar ? '#ca8a04' : '#cfa2ab');
      ctx.fillStyle = headGrad;
      ctx.beginPath();
      ctx.arc(0, -16.5 + bounce, 11.2, 0, Math.PI * 2);
      ctx.fill();

      // Layered 3D Bangs & Crown Hair
      ctx.fillStyle = isAvatar ? '#a16207' : '#171126';
      ctx.beginPath();
      ctx.arc(0, -18.5 + bounce, 11.8, Math.PI * 0.92, Math.PI * 2.08);
      ctx.fill();
      // Side face-framing hair locks
      ctx.beginPath();
      ctx.moveTo(-10.5, -17 + bounce);
      ctx.quadraticCurveTo(-12, -10 + bounce, -8.5, -6 + bounce);
      ctx.lineTo(-6.5, -13 + bounce);
      ctx.closePath();
      ctx.fill();

      // FRONT twin-tail (in front of shoulder for 2.5D volume!)
      ctx.strokeStyle = isAvatar ? '#ca8a04' : '#1d1630';
      ctx.lineWidth = 8.2;
      ctx.beginPath();
      ctx.moveTo(10, -15 + bounce);
      ctx.quadraticCurveTo(22 + tailSwing * 0.4, -3 + bounce, 18.5, 11 + bounce);
      ctx.stroke();
      ctx.strokeStyle = isClone ? '#5eead4' : isAvatar ? '#fef08a' : '#f43f5e';
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.moveTo(19.5, 3 + bounce);
      ctx.lineTo(18 + tailSwing * 0.3, 14.5 + bounce);
      ctx.stroke();

      // Iconic X Hairpin
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(4.5, -22 + bounce);
      ctx.lineTo(8.5, -18 + bounce);
      ctx.moveTo(8.5, -22 + bounce);
      ctx.lineTo(4.5, -18 + bounce);
      ctx.stroke();

      // 3/4 Expressive Eyes + white specular catchlight
      ctx.fillStyle = isClone ? '#14b8a6' : '#be123c';
      ctx.beginPath();
      ctx.ellipse(-2.2, -15.5 + bounce, 1.9, 2.5, 0, 0, Math.PI * 2);
      ctx.ellipse(5.0, -15.5 + bounce, 2.1, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-2.6, -16.4 + bounce, 0.8, 0, Math.PI * 2);
      ctx.arc(4.5, -16.4 + bounce, 0.9, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // Muted, Atmospheric Legless Floating Ghosts ("призраки без ног разного вида, окраса и формы")
    function drawGhostEntity(ctx, e, elapsed) {
      ctx.save();
      ctx.translate(e.x, e.y);

      if (e.polyTimer > 0) {
        // POLYMORPHED INTO A GREEN FROG!
        const hop = Math.abs(Math.sin(elapsed * 10)) * 6;
        ctx.fillStyle = '#22c55e';
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, -hop, 13, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(-5, -8 - hop, 3.2, 0, Math.PI * 2);
        ctx.arc(5, -8 - hop, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const phase = elapsed * 4.2 + e.id * 17;
        const bob = Math.sin(phase) * (e.isBoss ? 4.5 : 3.2);
        const r = e.r;

        // Soft detached ground shadow beneath hovering legless spirit
        ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.95, r * 0.72, r * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(0, -5 + bob);
        ctx.globalAlpha = e.isBoss ? 0.96 : 0.88;

        const baseCol = e.slowTimer > 0 ? '#4b7c96' : e.color;
        const grad = ctx.createLinearGradient(0, -r * 1.15, 0, r * 1.25);
        grad.addColorStop(0, baseCol);
        grad.addColorStop(0.72, '#1d1b29');
        grad.addColorStop(1, 'rgba(18, 16, 28, 0.12)');

        ctx.fillStyle = grad;
        ctx.strokeStyle = e.isBoss
          ? 'rgba(245, 196, 81, 0.75)'
          : 'rgba(203, 213, 225, 0.22)';
        ctx.lineWidth = e.isBoss ? 2.6 : 1.3;

        const wave1 = Math.sin(phase * 1.5) * (r * 0.18);
        const wave2 = Math.cos(phase * 1.4) * (r * 0.18);

        // Distinct legless ghost silhouettes by kind!
        ctx.beginPath();
        if (e.kind === 'archer') {
          // Tall narrow spindle/lantern spirit tapering to a single wispy tail
          ctx.moveTo(0, -r * 1.28);
          ctx.quadraticCurveTo(r * 0.92, -r * 0.25, r * 0.52, r * 0.55);
          ctx.quadraticCurveTo(wave1, r * 1.35, 0, r * 1.38);
          ctx.quadraticCurveTo(-wave1, r * 1.35, -r * 0.52, r * 0.55);
          ctx.quadraticCurveTo(-r * 0.92, -r * 0.25, 0, -r * 1.28);
        } else if (e.kind === 'brute') {
          // Broad bell-shaped armored phantom with wide misty skirt (no legs!)
          ctx.arc(0, -r * 0.2, r * 0.98, Math.PI, 0);
          ctx.lineTo(r * 1.08, r * 0.72);
          ctx.quadraticCurveTo(r * 0.55, r * 1.15 + wave1 * 0.5, r * 0.2, r * 0.85);
          ctx.quadraticCurveTo(0, r * 1.22 - wave1 * 0.5, -r * 0.25, r * 0.85);
          ctx.quadraticCurveTo(-r * 0.65, r * 1.15 + wave2 * 0.5, -r * 1.08, r * 0.72);
          ctx.closePath();
        } else {
          // Classic hooded wraith / Boss Arch-Phantom with 3 fluttering spectral tatters at bottom
          ctx.arc(0, -r * 0.22, r * 0.92, Math.PI, 0);
          ctx.quadraticCurveTo(r * 0.96, r * 0.5, r * 0.78 + wave1 * 0.4, r * 1.05);
          ctx.quadraticCurveTo(r * 0.35, r * 0.68, r * 0.08 + wave2 * 0.4, r * 1.18);
          ctx.quadraticCurveTo(-r * 0.28, r * 0.7, -r * 0.78 + wave1 * 0.4, r * 1.05);
          ctx.quadraticCurveTo(-r * 0.96, r * 0.5, -r * 0.92, -r * 0.22);
          ctx.closePath();
        }
        ctx.fill();
        ctx.stroke();

        // Kind-specific subtle ghost details
        if (e.isBoss || e.kind === 'charger') {
          // Swept spectral horns
          ctx.fillStyle = e.isBoss ? '#eab308' : '#a8896c';
          [-1, 1].forEach((dir) => {
            ctx.beginPath();
            ctx.moveTo(dir * r * 0.52, -r * 0.75);
            ctx.lineTo(dir * r * 1.05, -r * 1.32);
            ctx.lineTo(dir * r * 0.18, -r * 0.95);
            ctx.closePath();
            ctx.fill();
          });
        } else if (e.kind === 'brute') {
          // Floating muted iron shoulder plates
          ctx.fillStyle = '#64748b';
          ctx.fillRect(-r * 1.05, -r * 0.25, r * 0.36, r * 0.48);
          ctx.fillRect(r * 0.69, -r * 0.25, r * 0.36, r * 0.48);
        } else if (e.kind === 'shaman') {
          // Faint occult halo behind hood
          ctx.strokeStyle = 'rgba(192, 132, 252, 0.42)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, -r * 0.3, r * 1.08, 0, Math.PI * 2);
          ctx.stroke();
        } else if (e.kind === 'archer') {
          // Two dim orbiting spirit motes
          const oa = elapsed * 3.5 + e.id;
          ctx.fillStyle = 'rgba(196, 181, 253, 0.55)';
          ctx.beginPath();
          ctx.arc(Math.cos(oa) * (r + 5), Math.sin(oa) * 6, 2.6, 0, Math.PI * 2);
          ctx.arc(-Math.cos(oa) * (r + 5), -Math.sin(oa) * 6, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }

        // Hollow dark hood cavity + soft spectral eyes
        ctx.fillStyle = 'rgba(8, 6, 14, 0.72)';
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.24, r * 0.52, r * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = e.isBoss
          ? '#fde047'
          : e.isGoblin
          ? '#fef08a'
          : 'rgba(226, 232, 240, 0.78)';
        if (e.kind === 'archer') {
          // Cyclops spirit slit
          ctx.beginPath();
          ctx.ellipse(0, -r * 0.25, r * 0.22, r * 0.12, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(-r * 0.22, -r * 0.25, Math.max(1.8, r * 0.11), 0, Math.PI * 2);
          ctx.arc(r * 0.22, -r * 0.25, Math.max(1.8, r * 0.11), 0, Math.PI * 2);
          ctx.fill();
        }

        if (e.stunTimer > 0) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(0, -r - 8, 11, 3.8, elapsed * 5, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (e.isGoblin) {
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`💰 ВОР ${Math.ceil(e.escapeTimer)}с`, 0, -e.r - 20);
      }
      if ((e.hp < e.maxHp || e.isGoblin) && !e.isBoss) {
        const bw = Math.max(24, e.r * 1.7);
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(-bw / 2, -e.r - 15, bw, 4);
        ctx.fillStyle = '#c25968';
        ctx.fillRect(-bw / 2, -e.r - 15, bw * Math.max(0, e.hp / e.maxHp), 4);
      }
      ctx.restore();
    }

    // 2.5D Props: Collidable Tree Trunks, Extruded Boulders & Ruin Pillars
    function drawWorldProp(ctx, p, activeBoss) {
      ctx.save();
      ctx.translate(p.x, p.y);
      const corrupted =
        activeBoss &&
        st.bossInfo?.biome &&
        Math.hypot(p.x - activeBoss.x, p.y - activeBoss.y) < st.bossDomainRadius;

      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(4, 8, p.r * 1.35, p.r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();

      if (p.kind === 'rock') {
        // 2.5D Extruded Mossy Boulder (dark front cliff face + lighter top face)
        ctx.fillStyle = '#252826';
        ctx.strokeStyle = '#141715';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 2, p.r, p.r * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = corrupted ? st.bossInfo.biome.inner : '#3b423c';
        ctx.beginPath();
        ctx.ellipse(-2, -6, p.r * 0.86, p.r * 0.56, -0.15, 0, Math.PI * 2);
        ctx.fill();

        // Moss patch on top
        ctx.fillStyle = corrupted ? st.bossInfo.biome.rim : '#385233';
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.ellipse(-5, -8, p.r * 0.42, p.r * 0.25, 0.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'pillar') {
        // 2.5D Ancient Ruin Stone Pillar (blocks projectiles!)
        ctx.fillStyle = '#2b2927';
        ctx.strokeStyle = '#141312';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-p.r * 0.85, -34, p.r * 1.7, 42, 4);
        ctx.fill();
        ctx.stroke();

        // Lighter chiseled top bevel
        ctx.fillStyle = corrupted ? st.bossInfo.biome.rim : '#47443f';
        ctx.beginPath();
        ctx.roundRect(-p.r * 0.85, -36, p.r * 1.7, 12, 3);
        ctx.fill();
      } else {
        // 2.5D Gnarled Tree Trunk & Roots (canopy drawn in upper layer!)
        ctx.fillStyle = '#2b1f17';
        ctx.strokeStyle = '#140e0a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-11, 8);
        ctx.quadraticCurveTo(-8, -14, -7, -34);
        ctx.lineTo(7, -34);
        ctx.quadraticCurveTo(8, -14, 11, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawTreeCanopy(ctx, p, h, activeBoss) {
      if (p.kind !== 'tree') return;
      const distHero = Math.hypot(h.x - p.x, h.y - (p.y - 38));
      // Fade canopy slightly when Altushka walks behind/under the branches!
      const heroBehind = h.y < p.y + 8 && distHero < p.canopyR + 18;
      const corrupted =
        activeBoss &&
        st.bossInfo?.biome &&
        Math.hypot(p.x - activeBoss.x, p.y - activeBoss.y) < st.bossDomainRadius;

      ctx.save();
      ctx.translate(p.x, p.y - 42);
      if (heroBehind) ctx.globalAlpha = 0.48;

      const cOuter = corrupted ? st.bossInfo.biome.ground : '#1c2e20';
      const cMid = corrupted ? st.bossInfo.biome.foliage : '#263f2a';
      const cTop = corrupted ? st.bossInfo.biome.inner : '#325236';
      const cr = p.canopyR;

      ctx.fillStyle = cOuter;
      ctx.strokeStyle = '#0f1711';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 4, cr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = cMid;
      ctx.beginPath();
      ctx.arc(-cr * 0.22, -4, cr * 0.76, 0, Math.PI * 2);
      ctx.arc(cr * 0.26, -2, cr * 0.68, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = cTop;
      ctx.beginPath();
      ctx.arc(-4, -10, cr * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function renderScene() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = Math.max(1, Math.round(rect.width * dpr));
      const ch = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }

      const ctx = canvas.getContext('2d');
      ctx.save();
      ctx.scale(dpr, dpr);
      const vw = rect.width;
      const vh = rect.height;

      // Outer forest darkness
      ctx.fillStyle = '#0d100d';
      ctx.fillRect(0, 0, vw, vh);

      // Camera follows Altushka smoothly inside expanded WORLD_W x WORLD_H
      const h = st.hero;
      const zoom = vw < 560 ? 0.84 : 0.96;
      const halfW = vw / (2 * zoom);
      const halfH = vh / (2 * zoom);
      let camX = Math.max(halfW - 36, Math.min(WORLD_W - halfW + 36, h.x));
      let camY = Math.max(halfH - 36, Math.min(WORLD_H - halfH + 36, h.y));
      if (WORLD_W * zoom <= vw) camX = WORLD_W / 2;
      if (WORLD_H * zoom <= vh) camY = WORLD_H / 2;

      const shakeX = st.shake > 0 ? (Math.random() - 0.5) * st.shake : 0;
      const shakeY = st.shake > 0 ? (Math.random() - 0.5) * st.shake : 0;

      ctx.save();
      ctx.translate(vw / 2 + shakeX, vh / 2 + shakeY);
      ctx.scale(zoom, zoom);
      ctx.translate(-camX, -camY);

      // 1. NATURAL WOODLAND EARTH & MOSS TERRAIN
      ctx.fillStyle = '#1d221a';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      for (const gp of st.groundPatches) {
        ctx.save();
        ctx.translate(gp.x, gp.y);
        ctx.rotate(gp.rot);
        ctx.fillStyle =
          gp.kind === 'dirt'
            ? 'rgba(54, 43, 32, 0.52)'
            : gp.kind === 'moss'
            ? 'rgba(36, 56, 36, 0.45)'
            : 'rgba(46, 50, 48, 0.42)';
        ctx.beginPath();
        ctx.ellipse(0, 0, gp.rx, gp.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 2. CIRCULAR BOSS BIOME TRANSFORMATION SPREADING FROM BOSS!
      const activeBoss = st.enemies.find((e) => e.isBoss && e.hp > 0);
      if (activeBoss && st.bossInfo?.biome && st.bossDomainRadius > 4) {
        const bm = st.bossInfo.biome;
        const domR = st.bossDomainRadius;
        ctx.save();
        const bgGrad = ctx.createRadialGradient(
          activeBoss.x,
          activeBoss.y,
          18,
          activeBoss.x,
          activeBoss.y,
          domR
        );
        bgGrad.addColorStop(0, bm.inner);
        bgGrad.addColorStop(0.72, bm.ground);
        bgGrad.addColorStop(1, 'rgba(29, 34, 26, 0)');
        ctx.fillStyle = bgGrad;
        ctx.beginPath();
        ctx.arc(activeBoss.x, activeBoss.y, domR, 0, Math.PI * 2);
        ctx.fill();

        // Radial biome fissures emanating from the Boss
        ctx.strokeStyle = bm.fissure;
        ctx.lineWidth = 2.2;
        for (let k = 0; k < 8; k++) {
          const fa = (k * Math.PI) / 4 + 0.25;
          ctx.beginPath();
          ctx.moveTo(activeBoss.x + Math.cos(fa) * 28, activeBoss.y + Math.sin(fa) * 28);
          ctx.lineTo(
            activeBoss.x + Math.cos(fa + 0.08) * (domR * 0.85),
            activeBoss.y + Math.sin(fa + 0.08) * (domR * 0.85)
          );
          ctx.stroke();
        }

        // Pulsating Boss Domain Frontier Ring
        ctx.strokeStyle = bm.rim;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([14, 9]);
        ctx.beginPath();
        ctx.arc(activeBoss.x, activeBoss.y, domR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Grass blades & small stones across the earth
      for (const gt of st.grassTufts) {
        if (gt.pebble) {
          ctx.fillStyle = 'rgba(100, 108, 102, 0.35)';
          ctx.beginPath();
          ctx.ellipse(gt.x, gt.y, gt.sz * 0.7, gt.sz * 0.45, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = 'rgba(66, 94, 58, 0.55)';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(gt.x, gt.y);
          ctx.lineTo(gt.x - 3, gt.y - gt.sz);
          ctx.moveTo(gt.x, gt.y);
          ctx.lineTo(gt.x + 2.5, gt.y - gt.sz * 0.9);
          ctx.stroke();
        }
      }

      // Ancient stone arena perimeter wall
      ctx.strokeStyle = st.bossInfo ? st.bossInfo.biome?.rim || '#b91c1c' : '#4a5546';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, WORLD_W - 8, WORLD_H - 8);

      // Solar Burn Aura + Crisp Fiery Outline (`Аура Пекла` at 215px!)
      if (st.stats.solarBurnDps > 0) {
        const burnRad = 215;
        const rg = ctx.createRadialGradient(h.x, h.y, 24, h.x, h.y, burnRad);
        rg.addColorStop(0, 'rgba(251, 146, 60, 0.02)');
        rg.addColorStop(0.78, 'rgba(251, 146, 60, 0.11)');
        rg.addColorStop(1, 'rgba(249, 115, 22, 0.24)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(h.x, h.y, burnRad, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.58)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.arc(h.x, h.y, burnRad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Mid-Wave Power Shrine Circle on floor
      if (st.shrine) {
        const sh = st.shrine;
        const prog = Math.min(1, sh.charge / sh.need);
        ctx.save();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.13)';
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.72)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(sh.x, sh.y, sh.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (prog > 0) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.34)';
          ctx.beginPath();
          ctx.arc(sh.x, sh.y, sh.r * prog, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#e0f2fe';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`⛩️ СВЯТИЛИЩЕ ${Math.round(prog * 100)}%`, sh.x, sh.y + 4);
        ctx.restore();
      }

      // Expanding Frost Waves (195px)!
      for (const fw of st.frostWaves) {
        const fade = Math.max(0.18, 1 - fw.r / fw.maxR);
        ctx.save();
        ctx.strokeStyle = `rgba(125, 211, 252, ${0.88 * fade})`;
        ctx.lineWidth = 10 * fade + 3;
        ctx.beginPath();
        ctx.arc(fw.x, fw.y, fw.r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(224, 242, 254, ${0.95 * fade})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(fw.x, fw.y, Math.max(4, fw.r - 6), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Time domes
      for (const cz of st.timeZones) {
        ctx.fillStyle = 'rgba(99, 102, 241, 0.24)';
        ctx.strokeStyle = '#a5b4fc';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cz.x, cz.y, cz.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Greed Vortexes
      for (const v of st.vortexes) {
        ctx.strokeStyle = '#facc15';
        ctx.fillStyle = 'rgba(168, 85, 247, 0.25)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(v.x, v.y, v.r * (0.7 + 0.3 * Math.sin(st.elapsed * 9)), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Boss ground hazard telegraphs
      for (const hz of st.hazards) {
        const prog = Math.min(1, hz.t / hz.delay);
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
        ctx.beginPath();
        ctx.arc(hz.x, hz.y, hz.r * prog, 0, Math.PI * 2);
        ctx.fill();
      }

      // SUBTLE THIN GREY COIN-MAGNET PICKUP OUTLINE ("тоненькая серая обводка подбора монет")
      const pickupRad = 95 + st.stats.magnetBonus;
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(h.x, h.y, pickupRad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Gold coins
      for (const c of st.coins) {
        ctx.fillStyle = '#eab308';
        ctx.strokeStyle = '#422006';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // 3. TRUE 2.5D Y-SORTED RENDER PASS (Props + Legless Ghosts + Clones + 2.5D Altushka!)
      const renderQueue = [];
      for (const p of st.worldProps) {
        renderQueue.push({ sortY: p.y, kind: 'prop', obj: p });
      }
      for (const e of st.enemies) {
        renderQueue.push({ sortY: e.y, kind: 'enemy', obj: e });
      }
      for (let c = 0; c < st.stats.clones; c++) {
        const ca = st.elapsed * 2.4 + (c * Math.PI * 2) / st.stats.clones;
        const cx = h.x + Math.cos(ca) * 44;
        const cy = h.y + Math.sin(ca) * 44;
        renderQueue.push({ sortY: cy, kind: 'clone', cx, cy, c });
      }
      renderQueue.push({ sortY: h.y, kind: 'hero' });
      renderQueue.sort((a, b) => a.sortY - b.sortY);

      for (const item of renderQueue) {
        if (item.kind === 'prop') {
          drawWorldProp(ctx, item.obj, activeBoss);
        } else if (item.kind === 'enemy') {
          drawGhostEntity(ctx, item.obj, st.elapsed);
        } else if (item.kind === 'clone') {
          drawAltushka25D(ctx, item.cx, item.cy, h.facing, h.anim + item.c, h.vx, 0.86, true, false);
        } else {
          drawAltushka25D(ctx, h.x, h.y, h.facing, h.anim, h.vx, 1.04, false, h.avatarTimer > 0);
        }
      }

      // Upper 2.5D Tree Canopies (overhead foliage with auto-fade when Altushka walks behind!)
      for (const p of st.worldProps) {
        if (p.kind === 'tree') drawTreeCanopy(ctx, p, h, activeBoss);
      }

      // Active Golden Avatar Halo
      if (h.avatarTimer > 0) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(h.x, h.y, 32 + Math.sin(st.elapsed * 12) * 3, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Active Crimson Feast Aura
      if (h.vampSurgeTimer > 0) {
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(h.x, h.y, 28, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Active Water Ward Bubble
      const hasReadyWard = st.slotSkills.some((s) => s && s.skill.type === 'spellblock' && s.ready);
      if (hasReadyWard) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.88)';
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(h.x, h.y - 2, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Hero Overhead HP + Blood Shield Bar
      const hbw = 52;
      ctx.fillStyle = 'rgba(9, 7, 20, 0.85)';
      ctx.fillRect(h.x - hbw / 2, h.y - 36, hbw, 6.5);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(h.x - hbw / 2, h.y - 36, hbw * Math.max(0, Math.min(1, h.hp / st.stats.maxHp)), 6.5);
      if (h.shield > 0) {
        ctx.fillStyle = '#e879f9';
        ctx.fillRect(h.x - hbw / 2, h.y - 40, hbw * Math.min(1, h.shield / st.stats.maxHp), 3.5);
      }

      // Projectiles
      for (const b of st.heroBullets) {
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const b of st.enemyBullets) {
        ctx.fillStyle = b.color;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Expanding rings
      for (const rg of st.rings) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, rg.alpha);
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = rg.lw || 4;
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Laser & Lightning beams
      for (const bm of st.beams) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, bm.life * 4);
        ctx.strokeStyle = bm.color;
        ctx.lineWidth = bm.w;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bm.x1, bm.y1);
        ctx.lineTo(bm.x2, bm.y2);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.5, bm.w * 0.35);
        ctx.stroke();
        ctx.restore();
      }

      // Particles
      for (const p of st.particles) {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.life * 1.6);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Floating combat texts
      for (const t of st.texts) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, t.life * 1.8);
        ctx.font = t.big ? 'bold 16px sans-serif' : 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#090714';
        ctx.lineWidth = 3.5;
        ctx.strokeText(t.txt, t.x, t.y);
        ctx.fillStyle = t.color;
        ctx.fillText(t.txt, t.x, t.y);
        ctx.restore();
      }

      ctx.restore(); // end world camera

      // Draw Floating Touch Joystick in Screen Space!
      if (st.joy.active) {
        ctx.save();
        ctx.strokeStyle = 'rgba(167, 139, 250, 0.55)';
        ctx.fillStyle = 'rgba(30, 22, 56, 0.35)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(st.joy.ox, st.joy.oy, 48, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(244, 114, 182, 0.85)';
        ctx.beginPath();
        ctx.arc(st.joy.cx, st.joy.cy, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    }

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
    };
  }, [wave, difficulty, equipped, unlockedSlots, activeRunes]);

  const hpPct = Math.max(0, Math.min(100, (hudState.hp / Math.max(1, hudState.maxHp)) * 100));

  return (
    <div className="arena-wrap">
      <canvas ref={canvasRef} className="arena-canvas" />

      {/* Top Arena Combat HUD */}
      <div className="arena-hud-top">
        <div className="arena-hp-card">
          <div className="arena-hp-row">
            <span className="arena-hero-tag">🖤 АЛЬТУХА</span>
            <span className="arena-hp-nums">
              {hudState.hp} / {hudState.maxHp} ХП
              {hudState.shield > 0 ? ` (+${hudState.shield} Щит)` : ''}
            </span>
          </div>
          <div className="arena-hp-track">
            <div className="arena-hp-fill" style={{ width: `${hpPct}%` }} />
          </div>
          <div className="arena-buff-pills">
            <span
              className="buff-pill"
              style={{ borderColor: diffCfg.color, color: diffCfg.color }}
            >
              {diffCfg.badge}
            </span>
            {hudState.avatarActive && <span className="buff-pill gold">👑 ЗОЛОТОЙ АВАТАР</span>}
            {hudState.wardReady && <span className="buff-pill cyan">💧 СФЕРА ГОТОВА</span>}
            {(activeRunes.damage || 0) > 0 && <span className="buff-pill red">⚔️ РУНА ×2 УР</span>}
            {(activeRunes.hp || 0) > 0 && <span className="buff-pill orange">🛡️ РУНА ХП</span>}
            {(activeRunes.arcane || 0) > 0 && <span className="buff-pill violet">🔮 РУНА КД</span>}
            {(activeRunes.gold || 0) > 0 && <span className="buff-pill gold">💰 РУНА ×2 ГОЛД</span>}
          </div>
        </div>

        <div className="arena-wave-box">
          <div className="arena-wave-lbl">ВОЛНА {wave}</div>
          <div className="arena-timer">{hudState.timeLeft}с</div>
          <div className="arena-loot-row">
            <span>🪙 +{hudState.waveGold}</span>
            <span>💀 {hudState.kills}</span>
          </div>
        </div>
      </div>

      {/* Boss HP Bar if Boss is alive */}
      {hudState.bossMaxHp > 0 && (
        <div className="arena-boss-bar">
          <div className="arena-boss-title">
            👹 БОСС: {hudState.bossName} — {hudState.bossHp} / {hudState.bossMaxHp}
          </div>
          <div className="arena-boss-track">
            <div
              className="arena-boss-fill"
              style={{ width: `${Math.max(0, (hudState.bossHp / hudState.bossMaxHp) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Bottom 6 Passive/Auto-Cooldown Slots (NO manual click needed — pure visual CD feedback!) */}
      <div className="arena-slots-dock">
        <div className="arena-control-hint">
          Зажми и веди пальцем в любом месте экрана — скиллы бьют сами по КД!
        </div>
        <div className="arena-slots-row">
          {[0, 1, 2, 3, 4, 5].map((idx) => {
            const locked = idx >= unlockedSlots;
            const inst = !locked ? equipped[idx] : null;
            const item = inst ? ITEMS_BY_ID[inst.itemId] : null;
            const cd = hudState.slotCds[idx] || 0;
            const maxCd = hudState.slotMaxCds[idx] || 1;
            const pct = item?.skill ? Math.max(0, Math.min(100, (cd / maxCd) * 100)) : 0;
            const flashing = (hudState.slotFlash[idx] || 0) > 0.1;

            return (
              <div
                key={idx}
                className={`arena-cd-slot ${locked ? 'locked' : ''} ${flashing ? 'flash' : ''} ${
                  item?.isGod ? 'god' : ''
                }`}
              >
                {locked ? (
                  <span className="slot-lock-txt">🔒</span>
                ) : item ? (
                  <>
                    <img src={getItemIconUrl(item, inst.star)} alt={item.name} />
                    {item.skill && pct > 2 && (
                      <div className="slot-cd-veil" style={{ height: `${pct}%` }}>
                        <span>{cd.toFixed(1)}</span>
                      </div>
                    )}
                    <span className="slot-tier-mini">{item.tierLabel}</span>
                  </>
                ) : (
                  <span className="slot-empty-dot">•</span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
