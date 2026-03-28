/**
 * wallball.js
 * Animated wall ball scene rendered on a <canvas> element.
 *
 * Structure:
 *   1. Setup & resize
 *   2. Layout  — responsive coordinate helpers
 *   3. Keyframes — figure pose data
 *   4. Interpolation — joint lerp between keyframes
 *   5. Ball trajectory — throw + return arcs
 *   6. Particles — impact burst
 *   7. Draw helpers — background, target, figure, ball
 *   8. Main loop
 */

(function initWallBall() {
  /* ══════════════════════════════════════════════════════════
     1. SETUP & RESIZE
  ══════════════════════════════════════════════════════════ */
  const canvas = document.getElementById("wb-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  let W, H;

  function resize() {
    W = canvas.width = canvas.offsetWidth;
    H = canvas.height = canvas.offsetHeight;
  }

  resize();
  window.addEventListener("resize", resize);

  /* ══════════════════════════════════════════════════════════
     2. LAYOUT
     All spatial values derived from canvas size so the scene
     stays proportional on any screen.
  ══════════════════════════════════════════════════════════ */

  /**
   * @returns {{ floorY, figH, unit, figX, wallX, targetY, ballR }}
   */
  function getLayout() {
    const floorY = H * 0.81;
    const figH = H * 0.37; // standing figure height in px
    const unit = figH; // 1 unit = full standing height
    const figX = W * 0.36; // hip X (horizontal anchor)
    const wallX = figX - unit * 0.48; // right edge of the wall
    const targetY = floorY - unit * 1.32; // target circle on wall
    const ballR = unit * 0.057;
    return { floorY, figH, unit, figX, wallX, targetY, ballR };
  }

  /* ══════════════════════════════════════════════════════════
     3. FIGURE KEYFRAMES
     Each keyframe defines the normalised position of every
     joint at a specific point in the movement cycle (t 0→1).

     Coordinate system:
       x:  0 = hip centre
           negative = toward wall (left on screen)
           positive = away from wall (right on screen)
       y:  0 = floor
           1 = top of standing figure height

     Joints:
       hd  = head centre
       nk  = neck / top of spine
       ls  = left  (front) shoulder
       rs  = right (back)  shoulder
       le  = left  (front) elbow
       re  = right (back)  elbow
       lh  = left  (front) hand
       rh  = right (back)  hand
       hp  = hip centre
       lk  = left  (front) knee
       rk  = right (back)  knee
       lf  = left  (front) foot
       rf  = right (back)  foot

     ball: normalised coords when in hands (null = in flight)
     hasBall: boolean — whether figure is holding the ball
  ══════════════════════════════════════════════════════════ */
  const KEYFRAMES = [
    // ── 0  t=0.00  Catch / absorb (ball just received, slight dip) ──
    {
      t: 0.0,
      hd: [0.0, 0.87],
      nk: [0.0, 0.81],
      ls: [-0.12, 0.77],
      rs: [0.12, 0.77],
      le: [-0.21, 0.65],
      re: [0.2, 0.65],
      lh: [-0.14, 0.56],
      rh: [0.13, 0.56],
      hp: [0.0, 0.53],
      lk: [-0.17, 0.31],
      rk: [0.15, 0.3],
      lf: [-0.16, 0.0],
      rf: [0.14, 0.0],
      ball: [0.0, 0.56],
      hasBall: true,
    },

    // ── 1  t=0.09  Stand tall, reset ──
    {
      t: 0.09,
      hd: [0.0, 0.93],
      nk: [0.0, 0.87],
      ls: [-0.12, 0.83],
      rs: [0.12, 0.83],
      le: [-0.19, 0.71],
      re: [0.19, 0.71],
      lh: [-0.13, 0.6],
      rh: [0.13, 0.6],
      hp: [0.0, 0.57],
      lk: [-0.13, 0.35],
      rk: [0.12, 0.34],
      lf: [-0.12, 0.0],
      rf: [0.11, 0.0],
      ball: [0.0, 0.6],
      hasBall: true,
    },

    // ── 2  t=0.22  Mid descent into squat ──
    {
      t: 0.22,
      hd: [-0.03, 0.75],
      nk: [-0.02, 0.69],
      ls: [-0.16, 0.64],
      rs: [0.1, 0.64],
      le: [-0.21, 0.52],
      re: [0.12, 0.52],
      lh: [-0.13, 0.44],
      rh: [0.06, 0.44],
      hp: [-0.02, 0.43],
      lk: [-0.26, 0.24],
      rk: [0.21, 0.23],
      lf: [-0.19, 0.0],
      rf: [0.15, 0.0],
      ball: [-0.04, 0.44],
      hasBall: true,
    },

    // ── 3  t=0.34  Bottom of deep squat ──
    {
      t: 0.34,
      hd: [-0.07, 0.63],
      nk: [-0.06, 0.57],
      ls: [-0.19, 0.52],
      rs: [0.07, 0.52],
      le: [-0.23, 0.43],
      re: [0.07, 0.43],
      lh: [-0.15, 0.37],
      rh: [0.03, 0.37],
      hp: [-0.04, 0.37],
      lk: [-0.31, 0.2],
      rk: [0.24, 0.19],
      lf: [-0.2, 0.0],
      rf: [0.15, 0.0],
      ball: [-0.07, 0.37],
      hasBall: true,
    },

    // ── 4  t=0.45  Explosive rise, arms swinging up ──
    {
      t: 0.45,
      hd: [-0.01, 0.88],
      nk: [0.0, 0.82],
      ls: [-0.14, 0.77],
      rs: [0.09, 0.77],
      le: [-0.23, 0.9],
      re: [0.13, 0.88],
      lh: [-0.17, 1.02],
      rh: [0.1, 1.02],
      hp: [0.0, 0.57],
      lk: [-0.15, 0.34],
      rk: [0.15, 0.33],
      lf: [-0.13, 0.0],
      rf: [0.12, 0.0],
      ball: [-0.12, 1.05],
      hasBall: true,
    },

    // ── 5  t=0.50  Full extension — RELEASE ──
    {
      t: 0.5,
      hd: [0.0, 0.93],
      nk: [0.0, 0.87],
      ls: [-0.13, 0.83],
      rs: [0.1, 0.83],
      le: [-0.16, 0.95],
      re: [0.12, 0.95],
      lh: [-0.14, 1.08],
      rh: [0.1, 1.08],
      hp: [0.0, 0.58],
      lk: [-0.11, 0.37],
      rk: [0.11, 0.36],
      lf: [-0.1, 0.0],
      rf: [0.09, 0.0],
      ball: null,
      hasBall: false,
    },

    // ── 6  t=0.68  Recovery, arms lowering, watching ball ──
    {
      t: 0.68,
      hd: [-0.02, 0.92],
      nk: [-0.02, 0.86],
      ls: [-0.12, 0.82],
      rs: [0.12, 0.82],
      le: [-0.17, 0.72],
      re: [0.18, 0.72],
      lh: [-0.12, 0.63],
      rh: [0.13, 0.63],
      hp: [0.0, 0.57],
      lk: [-0.13, 0.34],
      rk: [0.12, 0.34],
      lf: [-0.12, 0.0],
      rf: [0.11, 0.0],
      ball: null,
      hasBall: false,
    },

    // ── 7  t=0.84  Arms up, ready to receive ──
    {
      t: 0.84,
      hd: [-0.01, 0.91],
      nk: [-0.01, 0.85],
      ls: [-0.12, 0.81],
      rs: [0.12, 0.81],
      le: [-0.2, 0.69],
      re: [0.2, 0.7],
      lh: [-0.14, 0.59],
      rh: [0.14, 0.59],
      hp: [0.0, 0.57],
      lk: [-0.13, 0.34],
      rk: [0.12, 0.34],
      lf: [-0.12, 0.0],
      rf: [0.11, 0.0],
      ball: null,
      hasBall: false,
    },

    // ── Wrap (identical to KF 0 at t=1) ──
    {
      t: 1.0,
      hd: [0.0, 0.87],
      nk: [0.0, 0.81],
      ls: [-0.12, 0.77],
      rs: [0.12, 0.77],
      le: [-0.21, 0.65],
      re: [0.2, 0.65],
      lh: [-0.14, 0.56],
      rh: [0.13, 0.56],
      hp: [0.0, 0.53],
      lk: [-0.17, 0.31],
      rk: [0.15, 0.3],
      lf: [-0.16, 0.0],
      rf: [0.14, 0.0],
      ball: [0.0, 0.56],
      hasBall: true,
    },
  ];

  const JOINT_KEYS = [
    "hd",
    "nk",
    "ls",
    "rs",
    "le",
    "re",
    "lh",
    "rh",
    "hp",
    "lk",
    "rk",
    "lf",
    "rf",
  ];

  /* ══════════════════════════════════════════════════════════
     4. INTERPOLATION
  ══════════════════════════════════════════════════════════ */

  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const smooth = (t) => t * t * (3 - 2 * t); // smoothstep

  /**
   * Returns interpolated joint positions for any t in [0, 1].
   * @param {number} t  Cycle progress 0→1
   * @returns {Object}  Joint map + hasBall + ball coords
   */
  function getJoints(t) {
    // Find surrounding keyframe pair
    let i = 0;
    while (i < KEYFRAMES.length - 2 && KEYFRAMES[i + 1].t <= t) i++;

    const kfA = KEYFRAMES[i];
    const kfB = KEYFRAMES[i + 1];
    const span = kfB.t - kfA.t;
    const alpha = smooth(clamp((t - kfA.t) / span, 0, 1));

    const joints = {};
    for (const key of JOINT_KEYS) {
      joints[key] = [
        lerp(kfA[key][0], kfB[key][0], alpha),
        lerp(kfA[key][1], kfB[key][1], alpha),
      ];
    }

    // Ball in hands
    joints.hasBall = alpha < 0.5 ? kfA.hasBall : kfB.hasBall;
    if (kfA.hasBall && kfB.hasBall && kfA.ball && kfB.ball) {
      joints.ball = [
        lerp(kfA.ball[0], kfB.ball[0], alpha),
        lerp(kfA.ball[1], kfB.ball[1], alpha),
      ];
    } else if (kfA.hasBall && kfA.ball) {
      joints.ball = kfA.ball;
    } else {
      joints.ball = null;
    }

    return joints;
  }

  /**
   * Convert a normalised joint coord to canvas pixels.
   * @param {[number,number]} joint  [x_norm, y_norm]
   * @param {number} figX   Hip X in canvas px
   * @param {number} floorY Floor Y in canvas px
   * @param {number} unit   1 unit in px
   * @returns {[number, number]}
   */
  function jointToCanvas(joint, figX, floorY, unit) {
    return [figX + joint[0] * unit, floorY - joint[1] * unit];
  }

  /* ══════════════════════════════════════════════════════════
     5. BALL TRAJECTORY
     Phase split:
       THROW  t 0.50–0.60  hands → wall target  (quadratic Bézier arc)
       RETURN t 0.60–0.93  wall target → hands  (quadratic Bézier)
  ══════════════════════════════════════════════════════════ */
  const THROW_START = 0.5;
  const THROW_END = 0.6;
  const RET_START = 0.6;
  const RET_END = 0.93;

  /**
   * @returns {[number,number]|null}  Canvas [x, y], or null when ball is in hands.
   */
  function getBallCanvasPos(t, figX, floorY, unit, wallX, targetY) {
    if (t >= THROW_START && t < THROW_END) {
      const p = smooth((t - THROW_START) / (THROW_END - THROW_START));
      const sx = figX - 0.13 * unit;
      const sy = floorY - 1.06 * unit;
      const ex = wallX;
      const ey = targetY;
      const cpx = (sx + ex) / 2 - 0.04 * unit;
      const cpy = Math.min(sy, ey) - 0.18 * unit;
      return [
        (1 - p) * (1 - p) * sx + 2 * (1 - p) * p * cpx + p * p * ex,
        (1 - p) * (1 - p) * sy + 2 * (1 - p) * p * cpy + p * p * ey,
      ];
    }

    if (t >= RET_START && t < RET_END) {
      const p = smooth((t - RET_START) / (RET_END - RET_START));
      const sx = wallX;
      const sy = targetY;
      const ex = figX + 0.01 * unit;
      const ey = floorY - 0.58 * unit;
      const cpx = wallX + 0.06 * unit;
      const cpy = targetY - 0.06 * unit;
      return [
        (1 - p) * (1 - p) * sx + 2 * (1 - p) * p * cpx + p * p * ex,
        (1 - p) * (1 - p) * sy + 2 * (1 - p) * p * cpy + p * p * ey,
      ];
    }

    return null;
  }

  /* ══════════════════════════════════════════════════════════
     6. PARTICLES
  ══════════════════════════════════════════════════════════ */
  let particles = [];
  let impactFlash = 0; // 1→0, fades after wall hit

  function spawnImpact(x, y) {
    impactFlash = 1.0;
    for (let i = 0; i < 18; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.8 + Math.random() * 3.2;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.4,
        life: 1,
        r: 1.5 + Math.random() * 3,
      });
    }
  }

  function tickParticles() {
    impactFlash = Math.max(0, impactFlash - 0.055);
    particles = particles.filter((p) => p.life > 0);
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.14; // gravity
      p.life -= 0.038;
    }
  }

  function drawParticles() {
    for (const p of particles) {
      const r = p.r * p.life;
      if (r <= 0) continue; // ctx.arc throws if radius ≤ 0
      ctx.save();
      ctx.globalAlpha = p.life * 0.82;
      ctx.shadowBlur = 8;
      ctx.shadowColor = "#ffed00";
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = "#ffed00";
      ctx.fill();
      ctx.restore();
    }
  }

  /* ══════════════════════════════════════════════════════════
     7. DRAW HELPERS
  ══════════════════════════════════════════════════════════ */

  /** Gym background: floor grid, wall panel, ceiling light cone */
  function drawBackground({ floorY, wallX, figX }) {
    // Base fill
    ctx.fillStyle = "#080a0f";
    ctx.fillRect(0, 0, W, H);

    // Horizontal atmosphere lines
    ctx.save();
    ctx.globalAlpha = 0.04;
    for (let y = 40; y < floorY; y += 80) {
      const g = ctx.createLinearGradient(0, y, W, y);
      g.addColorStop(0, "transparent");
      g.addColorStop(0.5, "#8090b0");
      g.addColorStop(1, "transparent");
      ctx.strokeStyle = g;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.restore();

    // Floor perspective grid
    ctx.save();
    ctx.globalAlpha = 0.045;
    ctx.strokeStyle = "#8090c0";
    ctx.lineWidth = 1;
    const gStep = Math.max(30, W / 22);
    for (let x = -W; x < W * 2; x += gStep) {
      ctx.beginPath();
      ctx.moveTo(x, floorY);
      ctx.lineTo(x - (floorY - H) * 0.22, H);
      ctx.stroke();
    }
    for (let fy = floorY; fy <= H; fy += 28) {
      ctx.beginPath();
      ctx.moveTo(0, fy);
      ctx.lineTo(W, fy);
      ctx.stroke();
    }
    ctx.restore();

    // Floor line
    ctx.save();
    ctx.globalAlpha = 0.18;
    const flGrad = ctx.createLinearGradient(0, 0, W, 0);
    flGrad.addColorStop(0, "transparent");
    flGrad.addColorStop(0.35, "#8090c0");
    flGrad.addColorStop(1, "transparent");
    ctx.strokeStyle = flGrad;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.lineTo(W, floorY);
    ctx.stroke();
    ctx.restore();

    // Wall panel
    const wallGrad = ctx.createLinearGradient(0, 0, wallX, 0);
    wallGrad.addColorStop(0, "#0a0c14");
    wallGrad.addColorStop(1, "#0e1120");
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, wallX, H);

    // Wall horizontal texture
    ctx.save();
    ctx.globalAlpha = 0.055;
    ctx.strokeStyle = "#8090c0";
    ctx.lineWidth = 1;
    for (let y = 20; y < H; y += 38) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(wallX, y);
      ctx.stroke();
    }
    ctx.restore();

    // Wall edge line
    ctx.save();
    ctx.globalAlpha = 0.22;
    const weGrad = ctx.createLinearGradient(0, 0, 0, H);
    weGrad.addColorStop(0, "transparent");
    weGrad.addColorStop(0.3, "#8090c0");
    weGrad.addColorStop(0.8, "#8090c0");
    weGrad.addColorStop(1, "transparent");
    ctx.strokeStyle = weGrad;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(wallX, 0);
    ctx.lineTo(wallX, H);
    ctx.stroke();
    ctx.restore();

    // Overhead gym light cone
    ctx.save();
    const lightX = figX * 1.25;
    const lgrd = ctx.createRadialGradient(lightX, 0, 0, lightX, 0, H * 0.85);
    lgrd.addColorStop(0, "rgba(180,220,255,0.038)");
    lgrd.addColorStop(1, "transparent");
    ctx.fillStyle = lgrd;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  /** Target circle on the wall with optional flash */
  function drawTarget({ wallX, targetY }) {
    const fl = impactFlash;
    ctx.save();
    if (fl > 0) {
      ctx.shadowBlur = 28 * fl;
      ctx.shadowColor = "#ffed00";
    }
    ctx.globalAlpha = 0.28 + fl * 0.55;

    const col = fl > 0.25 ? "#ffed00" : "#7080a8";
    ctx.strokeStyle = col;

    for (let ring = 3; ring > 0; ring--) {
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(wallX - 3, targetY, 7 * ring, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(wallX - 3, targetY, 3, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();

    // Height label
    ctx.globalAlpha = 0.22 + fl * 0.15;
    ctx.fillStyle = col;
    ctx.font = '700 10px "Barlow Condensed",sans-serif';
    ctx.textAlign = "right";
    ctx.fillText("10 FT", wallX - 28, targetY + 4);
    ctx.restore();
  }

  /**
   * Rep counter drawn above the wall target.
   * Shows "XX / 100" while running, then a ✓ badge when complete.
   */
  function drawCounter({ wallX, targetY }, unit) {
    ctx.save();

    const cx = wallX - 3; // horizontally centred on target
    const cy = targetY - unit * 0.23; // sits comfortably above the rings

    const isFinished = done || repCount >= MAX_REPS;
    const fl = impactFlash;

    // ── Animated scale pop on each new rep ──
    const popScale = 1 + fl * 0.18;
    ctx.translate(cx, cy);
    ctx.scale(popScale, popScale);
    ctx.translate(-cx, -cy);

    if (isFinished) {
      // ── "100 ✓" completion badge ──
      ctx.shadowBlur = 22;
      ctx.shadowColor = "#ffed00";

      // Pill background
      const pw = unit * 0.52,
        ph = unit * 0.13;
      ctx.beginPath();
      ctx.roundRect(cx - pw / 2, cy - ph / 2, pw, ph, ph / 2);
      ctx.fillStyle = "rgba(184,240,53,0.12)";
      ctx.fill();
      ctx.strokeStyle = "rgba(184,240,53,0.55)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // Text
      ctx.fillStyle = "#ffed00";
      ctx.font = `700 ${Math.round(unit * 0.072)}px "Bebas Neue","Barlow Condensed",sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("100 ✓", cx, cy);
    } else {
      // ── "XX / 100" running counter ──
      const baseAlpha = 0.55 + fl * 0.45;

      // Fraction  "/ 100"
      ctx.globalAlpha = baseAlpha * 0.45;
      ctx.fillStyle = "#8090b8";
      ctx.font = `400 ${Math.round(unit * 0.045)}px "Barlow Condensed",sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(`/ ${MAX_REPS}`, cx, cy + unit * 0.005);

      // Big rep number
      ctx.globalAlpha = baseAlpha;
      ctx.fillStyle = fl > 0.3 ? "#b8f035" : "#ccd8f8";
      if (fl > 0.3) {
        ctx.shadowBlur = 14;
        ctx.shadowColor = "#b8f035";
      }
      ctx.font = `700 ${Math.round(unit * 0.11)}px "Bebas Neue","Barlow Condensed",sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(String(repCount).padStart(2, "0"), cx, cy - unit * 0.025);
    }

    ctx.restore();
  }

  /** Lime-green ball with radial gradient and specular dot */
  function drawBall(x, y, unit, glow = 0) {
    const r = unit * 0.057;
    ctx.save();
    if (glow > 0) {
      ctx.shadowBlur = 22 * glow;
      ctx.shadowColor = "#ffed00";
    }

    const g = ctx.createRadialGradient(
      x - r * 0.3,
      y - r * 0.3,
      r * 0.08,
      x,
      y,
      r,
    );
    g.addColorStop(0, "#fff8a0");
    g.addColorStop(0.5, "#ffed00");
    g.addColorStop(1, "#a89600");

    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();

    // Specular highlight
    ctx.beginPath();
    ctx.arc(x - r * 0.28, y - r * 0.3, r * 0.25, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.38)";
    ctx.fill();
    ctx.restore();
  }

  /**
   * Draw a stick figure at any position/scale/opacity.
   * @param {Object} joints  Output of getJoints()
   * @param {number} figX    Canvas hip X
   * @param {number} floorY  Canvas floor Y
   * @param {number} unit    1 unit in px
   * @param {number} alpha   Global opacity 0–1
   */
  function drawFigure(joints, figX, floorY, unit, alpha) {
    if (alpha < 0.01) return;

    const c = (joint) => jointToCanvas(joint, figX, floorY, unit);
    const lw = unit * 0.031;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowBlur = 12;
    ctx.shadowColor = "rgba(180,210,255,0.25)";

    const FRONT_COL = "#ccd8f8";
    const BACK_COL = "rgba(180,200,240,0.6)";

    /** Draw one limb segment */
    function seg(jA, jB, width = lw, col = FRONT_COL) {
      ctx.beginPath();
      ctx.moveTo(...c(jA));
      ctx.lineTo(...c(jB));
      ctx.strokeStyle = col;
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.stroke();
    }

    const j = joints;

    // Back leg (dimmer — farther from viewer)
    seg(j.rf, j.rk, lw * 0.85, BACK_COL);
    seg(j.rk, j.hp, lw * 0.85, BACK_COL);

    // Back arm
    seg(j.rs, j.re, lw * 0.8, BACK_COL);
    seg(j.re, j.rh, lw * 0.75, BACK_COL);

    // Torso
    seg(j.hp, j.nk, lw * 1.4);

    // Shoulder crossbar
    seg(j.ls, j.rs, lw * 0.7, BACK_COL);

    // Front leg
    seg(j.lf, j.lk, lw * 1.15);
    seg(j.lk, j.hp, lw * 1.15);

    // Front arm
    seg(j.ls, j.le, lw * 1.05);
    seg(j.le, j.lh, lw * 1.0);

    // Head
    const [hx, hy] = c(j.hd);
    const hr = unit * 0.063;
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(hx, hy, hr, 0, Math.PI * 2);
    ctx.strokeStyle = FRONT_COL;
    ctx.lineWidth = lw;
    ctx.stroke();

    // Joint dots at key articulations
    for (const key of ["lk", "le", "lh", "rk", "re"]) {
      const [jx, jy] = c(j[key]);
      ctx.beginPath();
      ctx.arc(jx, jy, lw * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = key.startsWith("l") ? FRONT_COL : BACK_COL;
      ctx.fill();
    }

    ctx.restore();
  }

  /** Full-frame edge vignette */
  function drawVignette() {
    const vig = ctx.createRadialGradient(
      W / 2,
      H / 2,
      H * 0.28,
      W / 2,
      H / 2,
      H * 0.85,
    );
    vig.addColorStop(0, "transparent");
    vig.addColorStop(1, "rgba(0,0,0,0.5)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }

  /* ══════════════════════════════════════════════════════════
     8. MAIN LOOP
  ══════════════════════════════════════════════════════════ */
  const CYCLE_MS = 2700; // ms per full rep
  const MAX_REPS = 100;
  let startTime = null;
  let repCount = 0; // 0 → 100
  let done = false; // true once 100 reps are complete
  let lastRepCycle = -1; // cycleIndex of the last counted rep

  // Each rep is counted once: when t first crosses THROW_END within a new cycle.
  // cycleIndex = Math.floor(elapsed / CYCLE_MS) — a counter that only ever goes up,
  // so there are zero wrap-around edge cases.

  /** Ghost figures add depth — separate phase offsets, smaller & dimmer */
  const GHOSTS = [
    { xFactor: 0.65, scaleFactor: 0.68, phaseOffset: 0.48, alpha: 0.14 },
    { xFactor: 0.82, scaleFactor: 0.52, phaseOffset: 0.18, alpha: 0.09 },
  ];

  function loop(timestamp) {
    if (!startTime) startTime = timestamp;

    const elapsed = timestamp - startTime;
    const cycleIndex = Math.floor(elapsed / CYCLE_MS);
    // t: 0→1 within the current cycle (or frozen at THROW_END when done)
    const t = done ? THROW_END : (elapsed % CYCLE_MS) / CYCLE_MS;

    const L = getLayout();
    const { floorY, unit, figX, wallX, targetY } = L;

    // ── Count a rep the first time t passes THROW_END in each new cycle ──
    if (!done && t >= THROW_END && cycleIndex > lastRepCycle) {
      lastRepCycle = cycleIndex;
      spawnImpact(wallX, targetY);
      repCount++;
      if (repCount >= MAX_REPS) done = true;
    }

    // ── Update physics ──
    tickParticles();

    // ── Draw ──
    ctx.clearRect(0, 0, W, H);
    drawBackground(L);

    // Ghost figures (atmospheric depth) — keep animating even after done
    const ghostT = done ? THROW_END : t;
    for (const g of GHOSTS) {
      const gt = (ghostT + g.phaseOffset) % 1.0;
      drawFigure(
        getJoints(gt),
        W * g.xFactor,
        floorY,
        unit * g.scaleFactor,
        g.alpha,
      );
    }

    drawTarget(L);
    drawCounter(L, unit);

    // ── Figure & ball ──
    if (done) {
      // Freeze in the "arms raised, just released" pose
      drawFigure(getJoints(THROW_END), figX, floorY, unit, 0.88);
    } else {
      const joints = getJoints(t);
      drawFigure(joints, figX, floorY, unit, 0.88);

      // Ball: in flight or in hands
      if (t >= THROW_START && t < RET_END) {
        const bp = getBallCanvasPos(t, figX, floorY, unit, wallX, targetY);
        if (bp) {
          const glow = t >= THROW_END && t < THROW_END + 0.08 ? impactFlash : 0;
          drawBall(bp[0], bp[1], unit, glow);
        }
      } else if (joints.ball) {
        drawBall(
          figX + joints.ball[0] * unit,
          floorY - joints.ball[1] * unit,
          unit,
          0,
        );
      }
    }

    drawParticles();
    drawVignette();

    // Keep the RAF loop alive until done AND all particles have faded
    if (!done || particles.length > 0) {
      requestAnimationFrame(loop);
    }
  }

  requestAnimationFrame(loop);
})();
