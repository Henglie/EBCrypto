/* spring.js — Analytical Spring Motion Core (zero-dep · zero-egress)
 *
 * Exact closed-form analytical damped harmonic oscillator for underdamped (ζ < 1),
 * critically damped (ζ = 1), and overdamped (ζ > 1) springs:
 *   - Zero numerical damping distortion; identical crisp trajectory at 60/120/144/240Hz.
 *   - Velocity carry (interruption / retargeting never resets position or momentum).
 *   - State inspection & velocity restoration (getState / setVelocity) for seamless
 *     momentum handoff across DOM re-creation (e.g. .fam-seg op switching).
 *   - GPU layer promotion via translate(x, y) translateZ(0) scale(s).
 *   - Full html.reduce-motion compliance (synchronous snap, zero rAF scheduled).
 *
 * API:
 *   HLSpring.to(el, {x, y, scale, opacity, width?}, presetOrOpts) -> handle { stop() }
 *   HLSpring.set(el, {x, y, scale, opacity, width?})
 *   HLSpring.getState(el) -> { x, y, scale, opacity, width, vx, vy, vscale, vopacity, vwidth }
 *   HLSpring.setVelocity(el, { x|vx, y|vy, scale|vscale, opacity|vopacity, width|vwidth })
 *   HLSpring.impulse(el, { x?: Δv, y?: Δv, ... })
 *   HLSpring.stop(el)
 *   HLSpring.presets
 */
(function (global) {
  "use strict";

  var PRESETS = {
    pill:       { stiffness: 1050, dampingRatio: 0.90 },
    snap:       { stiffness: 1500, dampingRatio: 0.85 }, // Snappy micro-displacement
    gentle:     { stiffness: 200,  dampingRatio: 0.80 }, // Soft long travel
    dur75:      { stiffness: 2844, damping: 107 },       // ≈ --dur-1 75ms  no-bounce
    dur150:     { stiffness: 711,  damping: 53 },        // ≈ --dur-2 150ms no-bounce
    dur200:     { stiffness: 400,  damping: 40 },        // ≈ --dur-3 200ms no-bounce
    dur250:     { stiffness: 256,  damping: 32 },        // ≈ --dur-4 250ms no-bounce
    bouncy250:  { stiffness: 455,  damping: 32 },        // 250ms ζ≈0.75
    bouncy150:  { stiffness: 1422, damping: 42 }         // 150ms ζ≈0.56
  };

  var PROPS = ["x", "y", "scale", "opacity", "width"];
  var START = { x: 0, y: 0, scale: 1, opacity: 1, width: 0 };
  var EPS =   { x: 0.1, y: 0.1, scale: 0.001, opacity: 0.001, width: 0.1 };
  var VSTOP = { x: 2, y: 2, scale: 0.02, opacity: 0.02, width: 2 };
  var VEL_MAP = {
    x: "x", vx: "x",
    y: "y", vy: "y",
    scale: "scale", vscale: "scale",
    opacity: "opacity", vopacity: "opacity",
    width: "width", vwidth: "width"
  };

  var states = new WeakMap();
  var running = new Set();
  var externalRunning = new Set();
  var idleCallbacks = new Set();
  var rafId = 0, lastT = 0;

  function notifyIdle() {
    if (running.size || externalRunning.size || !idleCallbacks.size) return;
    var cbs = Array.from(idleCallbacks);
    idleCallbacks.clear();
    for (var i = 0; i < cbs.length; i++) {
      try { cbs[i](); } catch (_) {}
    }
  }

  function resolveCfg(o) {
    if (typeof o === "string") o = PRESETS[o] || {};
    else if (o && o.preset) o = Object.assign({}, PRESETS[o.preset] || {}, o);
    else o = o || {};
    var m = o.mass || 1, k = o.stiffness || 256;
    var c = (o.damping != null) ? o.damping
        : 2 * (o.dampingRatio != null ? o.dampingRatio : 1) * Math.sqrt(k * m);
    // Time scaling preserves damping ratio and velocity-carry semantics.
    var speed = global.document ? Number(document.documentElement.dataset.motionSpeed) : 1;
    if (speed !== 0.75 && speed !== 1.25) speed = 1;
    return {
      k: k / m / (speed * speed),
      c: c / m / speed,
      onRest: o.onRest || null,
      onUpdate: o.onUpdate || null
    };
  }

  function mk(v) { return { v: v, t: v, vel: 0 }; }
  function state(el) {
    var st = states.get(el);
    if (!st) {
      st = { cfg: resolveCfg(null) };
      for (var i = 0; i < PROPS.length; i++) st[PROPS[i]] = mk(START[PROPS[i]]);
      states.set(el, st);
    }
    return st;
  }

  function rnd(n) { return Math.round(n * 100) / 100; }

  function apply(el, st) {
    if (st.paint) { st.paint(getState(el)); return; }
    // translate(x,y) translateZ(0) promotes a GPU 3D compositor layer (equivalent to
    // translate3d(x,y,0)) while preserving translate(...) syntax for downstream parsers.
    el.style.transform = "translate(" + rnd(st.x.v) + "px," + rnd(st.y.v) + "px) translateZ(0) scale(" +
      st.scale.v.toFixed(4) + ")";
    el.style.opacity = st.opacity.v.toFixed(4);
    // Width is opt-in for an empty indicator; skip redundant writes when unchanged.
    if (st.width.enabled) {
      var nextW = Math.max(0, st.width.v).toFixed(2) + "px";
      if (el.style.width !== nextW) el.style.width = nextW;
    }
  }

  // Exact closed-form analytical solution for u'' + c*u' + k*u = 0 (u = v - target).
  function advance(p, k, c, dt) {
    if (dt <= 0) return;
    var u0 = p.v - p.t;
    var v0 = p.vel;
    if (u0 === 0 && v0 === 0) return;
    var w0 = Math.sqrt(k);
    var zeta = c / (2 * w0);
    var u, v;
    if (zeta < 1 - 1e-6) {
      // Underdamped (ζ < 1)
      var gamma = zeta * w0;
      var wd = w0 * Math.sqrt(1 - zeta * zeta);
      var decay = Math.exp(-gamma * dt);
      var cosd = Math.cos(wd * dt);
      var sind = Math.sin(wd * dt);
      var A = u0;
      var B = (v0 + gamma * u0) / wd;
      u = decay * (A * cosd + B * sind);
      v = decay * ((B * wd - A * gamma) * cosd - (A * wd + B * gamma) * sind);
    } else if (zeta > 1 + 1e-6) {
      // Overdamped (ζ > 1)
      var gammaO = zeta * w0;
      var beta = w0 * Math.sqrt(zeta * zeta - 1);
      var r1 = -gammaO + beta;
      var r2 = -gammaO - beta;
      var c1 = (v0 - r2 * u0) / (2 * beta);
      var c2 = u0 - c1;
      var e1 = Math.exp(r1 * dt);
      var e2 = Math.exp(r2 * dt);
      u = c1 * e1 + c2 * e2;
      v = c1 * r1 * e1 + c2 * r2 * e2;
    } else {
      // Critically damped (ζ ≈ 1)
      var decayC = Math.exp(-w0 * dt);
      var Bc = v0 + w0 * u0;
      u = decayC * (u0 + Bc * dt);
      v = decayC * (v0 - w0 * Bc * dt);
    }
    p.v = p.t + u;
    p.vel = v;
  }

  function getState(el) {
    var st = states.get(el);
    if (!st) {
      return {
        x: 0, y: 0, scale: 1, opacity: 1, width: 0,
        vx: 0, vy: 0, vscale: 0, vopacity: 0, vwidth: 0
      };
    }
    return {
      x: st.x.v, y: st.y.v, scale: st.scale.v, opacity: st.opacity.v, width: st.width.v,
      vx: st.x.vel, vy: st.y.vel, vscale: st.scale.vel, vopacity: st.opacity.vel, vwidth: st.width.vel
    };
  }

  function setVelocity(el, vels) {
    if (!vels) return;
    var st = state(el);
    for (var k in vels) {
      var prop = VEL_MAP[k];
      if (prop && Number.isFinite(vels[k])) st[prop].vel = vels[k];
    }
  }

  /* Retarget: preserve current value & velocity (seamless velocity carry). */
  function to(el, target, presetOrOpts) {
    var st = state(el);
    var cfg = resolveCfg(presetOrOpts);
    st.cfg = cfg;
    if (presetOrOpts && typeof presetOrOpts === 'object') {
      if (presetOrOpts.paint) st.paint = presetOrOpts.paint;
      if (presetOrOpts.from) writeValues(st, presetOrOpts.from);
    }
    if (presetOrOpts && typeof presetOrOpts === "object" && presetOrOpts.velocity) {
      setVelocity(el, presetOrOpts.velocity);
    }
    if (target) for (var i = 0; i < PROPS.length; i++) {
      var p = PROPS[i];
      if (p in target) { st[p].t = target[p]; st[p].enabled = true; }
    }
    if (global.document && document.documentElement.classList.contains("reduce-motion")) {
      set(el, target);
      if (cfg.onUpdate) cfg.onUpdate(el, getState(el));
      if (cfg.onRest) cfg.onRest(el);
      return { stop: function () {} };
    }
    if (presetOrOpts && presetOrOpts.from) apply(el, st);
    running.add(el);
    if (!rafId) { lastT = performance.now(); rafId = requestAnimationFrame(tick); }
    return { stop: function () { stop(el); } };
  }

  /* Immediate set (no animation): initial state & reduce-motion path. */
  function writeValues(st, values) {
    if (values) for (var i = 0; i < PROPS.length; i++) {
      var p = PROPS[i];
      if (p in values) { st[p].v = values[p]; st[p].t = values[p]; st[p].vel = 0; st[p].enabled = true; }
    }
  }
  function set(el, values, paint) {
    var st = state(el);
    if (paint) st.paint = paint;
    writeValues(st, values);
    apply(el, st);
    running.delete(el);
    if (!running.size && !externalRunning.size) notifyIdle();
  }

  /* Inject additive velocity without altering position or target. */
  function impulse(el, deltas) {
    if (!deltas) return;
    var st = state(el);
    for (var k in deltas) {
      var prop = VEL_MAP[k];
      if (prop && Number.isFinite(deltas[k])) st[prop].vel += deltas[k];
    }
    if (global.document && document.documentElement.classList.contains("reduce-motion")) return;
    running.add(el);
    if (!rafId) { lastT = performance.now(); rafId = requestAnimationFrame(tick); }
  }

  function stop(el) {
    var st = states.get(el);
    if (!st) return;
    for (var i = 0; i < PROPS.length; i++) st[PROPS[i]].vel = 0;
    running.delete(el);
    if (!running.size && !externalRunning.size) notifyIdle();
  }

  function forget(el) {
    states.delete(el);
    running.delete(el);
    notifyIdle();
  }

  function tick(now) {
    var rawDt = (now - lastT) / 1000;
    var dt = rawDt > 0 ? Math.min(rawDt, 1 / 30) : 0;
    if (now > lastT) lastT = now;
    Array.from(running).forEach(function (el) {
      if (!running.has(el)) return;
      var st = states.get(el);
      if (!st) { running.delete(el); return; }
      var a = st.cfg, alive = false;
      for (var i = 0; i < PROPS.length; i++) {
        var name = PROPS[i];
        var p = st[name];
        if (dt > 0) advance(p, a.k, a.c, dt);
        if (Math.abs(p.v - p.t) < EPS[name] && Math.abs(p.vel) < VSTOP[name]) {
          p.v = p.t; p.vel = 0;
        } else alive = true;
      }
      apply(el, st);
      if (a.onUpdate) a.onUpdate(el, getState(el));
      if (!alive) {
        running.delete(el);
        if (a.onRest) { var cb = a.onRest; a.onRest = null; cb(el); }
      }
    });
    if (running.size) rafId = requestAnimationFrame(tick);
    else { rafId = 0; lastT = 0; if (!externalRunning.size) notifyIdle(); }
  }

  function isRunning() { return running.size > 0 || externalRunning.size > 0; }
  function beginExternal(token) {
    if (token != null) externalRunning.add(token);
  }
  function endExternal(token) {
    if (token != null) externalRunning.delete(token);
    if (!running.size && !externalRunning.size) notifyIdle();
  }
  function onIdle(cb) {
    if (typeof cb !== "function") return;
    if (!running.size && !externalRunning.size) cb();
    else idleCallbacks.add(cb);
  }

  global.HLSpring = {
    to: to,
    set: set,
    getState: getState,
    setVelocity: setVelocity,
    impulse: impulse,
    stop: stop,
    forget: forget,
    isRunning: isRunning,
    beginExternal: beginExternal,
    endExternal: endExternal,
    onIdle: onIdle,
    presets: PRESETS
  };
})(typeof window !== "undefined" ? window : globalThis);

export const HLSpring = (typeof window !== "undefined" ? window : globalThis).HLSpring;
