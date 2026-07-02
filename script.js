/**
 * script.js
 * Premium Interactive Single Sunflower Webpage for Nikku
 * Powered by HTML5 Canvas & Web Audio API (No Libraries)
 * Optimized for Smooth 60 FPS mobile rendering & responsive layouts
 * Love, Rahul ❤️
 */

// ==========================================================================
// CONFIGURATION & GLOBAL STATE
// ==========================================================================

const MESSAGES = [
  "You are my sunshine.",
  "You make every day brighter.",
  "For my Nikku ❤️",
  "I'd choose you every time.",
  "You make my world bloom.",
  "My heart beats in sunflowers for you.",
  "Every petal blooms with love for you.",
  "You are my favorite thought.",
  "Forever and always, my sun.",
  "In a field of roses, you are my sunflower.",
  "Your smile makes my night sky glow.",
  "A garden of eternity, coded just for you.",
  "With you, I'm home.",
  "Nikku + Rahul = 🌻❤️",
  "You are the poetry I never knew how to write."
];

// MIDI Note to Frequency converter
function mtof(note) {
  return 440 * Math.pow(2, (note - 69) / 12);
}

// Chord Progression definition (MIDI notes) - Warm, rich jazz chords
const CHORDS = [
  // Cmaj9
  { bass: [36, 43], treble: [48, 52, 55, 59, 62, 67, 71, 74] },
  // Em7
  { bass: [40, 47], treble: [52, 55, 59, 62, 67, 71, 74, 79] },
  // Am9
  { bass: [33, 40], treble: [45, 48, 52, 55, 59, 64, 67, 72] },
  // Fmaj9
  { bass: [29, 36], treble: [41, 45, 48, 52, 55, 60, 64, 69] }
];

const state = {
  timeline: 'INTRO', // INTRO, GARDEN, ZOOM_OUT, FINISHED
  startTime: 0,
  gardenStartTime: 0,
  width: window.innerWidth,
  height: window.innerHeight,
  dpr: window.devicePixelRatio || 1,
  windAngle: 0,
  time: 0,
  
  // Camera parameters for responsive centering & zooming
  camera: {
    scale: 1.5,
    y: window.innerHeight * 0.5,
    targetScale: 1.5,
    targetY: window.innerHeight * 0.5
  },
  
  audioInitialized: false,
  musicPlaying: false
};

// Object Pools
let singleSunflower = null;
const hearts = [];
const particles = [];
const butterflies = [];
const stars = [];
const clouds = [];

let canvas, ctx;

// ==========================================================================
// DYNAMIC WEB AUDIO API SYNTHESIZER
// ==========================================================================

class RomanticSynth {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.delayNode = null;
    this.delayFeedback = null;
    
    this.currentChordIdx = 0;
    this.noteStep = 0;
    this.tempo = 480; // Milliseconds per note/step (slow, emotional arpeggios)
    this.nextNoteTime = 0;
    this.schedulerTimer = null;
  }

  init() {
    if (this.ctx) return;
    
    // Create Audio Context
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioContextClass();
    
    // Nodes
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(0, this.ctx.currentTime);
    
    // Delay effect node (to make it sound dreamy and ambient)
    this.delayNode = this.ctx.createDelay(1.0);
    this.delayFeedback = this.ctx.createGain();
    
    this.delayNode.delayTime.setValueAtTime(0.55, this.ctx.currentTime); // dotted-eighth feel
    this.delayFeedback.gain.setValueAtTime(0.42, this.ctx.currentTime); // feedback decay
    
    // Routing: Synth -> masterGain -> delayNode -> delayFeedback -> delayNode -> Destination
    this.masterGain.connect(this.ctx.destination); // dry
    this.masterGain.connect(this.delayNode); // wet input
    this.delayNode.connect(this.delayFeedback);
    this.delayFeedback.connect(this.delayNode); // feedback loop
    this.delayNode.connect(this.ctx.destination); // delay output
    
    this.nextNoteTime = this.ctx.currentTime + 0.1;
    this.startScheduler();
  }

  playTone(freq, volume, duration, time) {
    if (!this.ctx || this.ctx.state === 'suspended') return;

    const osc1 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const toneGain = this.ctx.createGain();

    // Use Triangle wave for warm music-box/piano sound
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, time);

    // Warm up bass notes with sub sine wave
    let osc2 = null;
    if (freq < 150) {
      osc2 = this.ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq, time);
      osc2.connect(filter);
    }

    // Lowpass filter to shave off harsh high frequencies
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 1.5 + 150, time);
    filter.Q.setValueAtTime(0.8, time);

    // Gain envelope (soft attack, slow decay & release)
    toneGain.gain.setValueAtTime(0, time);
    toneGain.gain.linearRampToValueAtTime(volume, time + 0.05); // soft attack
    toneGain.gain.exponentialRampToValueAtTime(volume * 0.45, time + 0.35); // decay
    toneGain.gain.exponentialRampToValueAtTime(0.001, time + duration - 0.05); // release

    osc1.connect(filter);
    filter.connect(toneGain);
    toneGain.connect(this.masterGain);

    osc1.start(time);
    osc1.stop(time + duration);

    if (osc2) {
      osc2.start(time);
      osc2.stop(time + duration);
    }
  }

  startScheduler() {
    const scheduleAheadTime = 0.2;
    
    const scheduleNextNotes = () => {
      while (this.nextNoteTime < this.ctx.currentTime + scheduleAheadTime) {
        this.scheduleStep(this.noteStep, this.nextNoteTime);
        
        // Advance clock
        const stepDuration = this.tempo / 1000;
        this.nextNoteTime += stepDuration;
        
        // Advance step sequencer
        this.noteStep = (this.noteStep + 1) % 8;
        if (this.noteStep === 0) {
          this.currentChordIdx = (this.currentChordIdx + 1) % CHORDS.length;
        }
      }
    };
    
    this.schedulerTimer = setInterval(scheduleNextNotes, 50);
  }

  scheduleStep(step, time) {
    const chord = CHORDS[this.currentChordIdx];
    
    if (step === 0) {
      // Root bass note
      const bassNote = chord.bass[0];
      this.playTone(mtof(bassNote), 0.35, 1.8, time);
    } 
    else if (step === 4) {
      // Alternate bass note
      const altBass = chord.bass[1] || chord.bass[0] + 7;
      this.playTone(mtof(altBass), 0.3, 1.5, time);
    }
    
    // Arpeggio & Melody scheduling
    if (step === 1 || step === 3 || step === 5 || step === 7) {
      const noteIndex = Math.floor(Math.random() * 4);
      const trebleNote = chord.treble[noteIndex];
      this.playTone(mtof(trebleNote), 0.18, 0.8, time);
    }
    
    // Soft high melody line
    if (step === 2 || step === 6) {
      if (Math.random() > 0.3) {
        const noteIndex = 4 + Math.floor(Math.random() * (chord.treble.length - 4));
        const melodyNote = chord.treble[noteIndex];
        this.playTone(mtof(melodyNote), 0.15, 1.2, time);
      }
    }
  }

  toggle(play) {
    this.init();
    
    if (play) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      this.masterGain.gain.linearRampToValueAtTime(0.3, this.ctx.currentTime + 0.5);
    } else {
      this.masterGain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.5);
    }
  }
}

const synthInstance = new RomanticSynth();

// ==========================================================================
// BACKGROUND SKY DECORATIONS (STARS, GOD RAYS, CLOUDS)
// ==========================================================================

class Star {
  constructor(x, y, size) {
    this.x = x;
    this.y = y;
    this.size = size;
    this.phase = Math.random() * Math.PI * 2;
    this.speed = 0.01 + Math.random() * 0.015;
  }

  draw(ctx, time) {
    const alpha = 0.25 + Math.abs(Math.sin(time * this.speed + this.phase)) * 0.75;
    ctx.fillStyle = `rgba(255, 245, 220, ${alpha})`;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

class Cloud {
  constructor(x, y, scale, speed) {
    this.x = x;
    this.y = y;
    this.scale = scale;
    this.speed = speed;
    
    // Create overlapping circle coordinates relative to center
    this.circles = [];
    const count = 5 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++) {
      this.circles.push({
        offsetX: (i * 22 - (count * 11)) * scale,
        offsetY: (Math.sin(i * 1.3) * 6) * scale,
        radius: (24 + Math.random() * 16) * scale
      });
    }
  }

  update(delta) {
    this.x += this.speed * (delta / 16.67);
    // Wrap clouds around screen boundaries
    const border = 180 * this.scale;
    if (this.x > state.width + border) {
      this.x = -border;
      this.y = state.height * 0.05 + Math.random() * (state.height * 0.35);
    }
  }

  draw(ctx) {
    ctx.fillStyle = 'rgba(255, 160, 100, 0.04)'; // faint warm pinkish-gold clouds
    for (let i = 0; i < this.circles.length; i++) {
      const c = this.circles[i];
      ctx.beginPath();
      ctx.arc(this.x + c.offsetX, this.y + c.offsetY, c.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawGodRays(ctx, time) {
  ctx.save();
  const rayCenterX = state.width / 2;
  const rayCenterY = state.height * 0.95;
  ctx.translate(rayCenterX, rayCenterY);
  ctx.rotate(time * 0.000045); // extremely slow rotation
  
  ctx.fillStyle = 'rgba(255, 180, 70, 0.011)';
  const rayCount = 8;
  const length = Math.max(state.width, state.height) * 1.8;
  const wedgeAngle = Math.PI / 18; // 10 degrees wide
  
  for (let i = 0; i < rayCount; i++) {
    const angle = i * (Math.PI * 2 / rayCount);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(angle) * length, Math.sin(angle) * length);
    ctx.lineTo(Math.cos(angle + wedgeAngle) * length, Math.sin(angle + wedgeAngle) * length);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// ==========================================================================
// SINGLE REALISTIC SUNFLOWER
// ==========================================================================

class Sunflower {
  constructor(baseX, baseY, targetHeight, scale) {
    this.baseX = baseX;
    this.baseY = baseY;
    this.targetHeight = targetHeight;
    this.scale = scale;
    
    this.growth = 0; // 0 to 1
    this.growthSpeed = 0.0055; // Snappy, magical 3-second bloom sequence
    this.scaleMultiplier = 1.0;
    
    // Wind parameters
    this.swayFreq = 0.8;
    this.swayPhase = 0;
    this.swayAmount = 14;
    
    // 5 overlapping detailed petal layers
    this.layers = [
      { num: 32, lenRatio: 1.00, widthRatio: 0.22, color: '#d95200', rotateOffset: 0 },         // Layer 1 (Back Deep Orange base)
      { num: 32, lenRatio: 0.92, widthRatio: 0.20, color: '#f57a00', rotateOffset: Math.PI/32 }, // Layer 2 (Warm Golden Orange)
      { num: 28, lenRatio: 0.84, widthRatio: 0.18, color: '#ffb700', rotateOffset: Math.PI/28 }, // Layer 3 (Sunflower Gold)
      { num: 24, lenRatio: 0.75, widthRatio: 0.16, color: '#ffcc00', rotateOffset: Math.PI/12 }, // Layer 4 (Bright Yellow)
      { num: 20, lenRatio: 0.62, widthRatio: 0.13, color: '#ffea6c', rotateOffset: Math.PI/8 }   // Layer 5 (Front Light Highlights)
    ];
  }

  update(time, delta) {
    if (state.timeline === 'INTRO') return;
    
    if (this.growth < 1.0) {
      this.growth += this.growthSpeed * (delta / 16.67);
      if (this.growth > 1.0) this.growth = 1.0;
    }
    
    // Smooth decay for interaction bounce
    if (this.scaleMultiplier > 1.0) {
      this.scaleMultiplier -= 0.015 * (delta / 16.67);
      if (this.scaleMultiplier < 1.0) this.scaleMultiplier = 1.0;
    }
  }

  draw(ctx, time) {
    const growth = this.growth;
    const currentScale = this.scale * this.scaleMultiplier;
    const currentHeight = this.targetHeight * growth;
    
    // Wind sway calculation using compound sines for organic sway
    const sway = (Math.sin(time * 0.001 * this.swayFreq) * 0.75 + 
                  Math.cos(time * 0.0005 * this.swayFreq) * 0.25) * this.swayAmount * growth;
    
    // Stem coordinates
    const startX = this.baseX;
    const startY = this.baseY;
    const endX = this.baseX + sway;
    const endY = this.baseY - currentHeight;
    
    // Control points for a graceful organic stem curve
    const ctrlX = this.baseX + sway * 0.35;
    const ctrlY = this.baseY - currentHeight * 0.5;
    
    const stemWidth = 14 * currentScale * Math.max(0.25, growth);
    
    // 1. DRAW TEXTURED STEM (fuzzy hair bristles on boundaries)
    // Avoid dynamic object creations inside frame loops for smooth 60 FPS
    if (growth > 0.1) {
      const steps = 30; // Optimized count
      ctx.strokeStyle = 'rgba(150, 210, 110, 0.4)';
      ctx.lineWidth = 0.8 * currentScale;
      
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        if (t > growth) break;
        
        const mt = 1 - t;
        const sx = mt * mt * startX + 2 * mt * t * ctrlX + t * t * endX;
        const sy = mt * mt * startY + 2 * mt * t * ctrlY + t * t * endY;
        
        const tx = 2 * mt * (ctrlX - startX) + 2 * t * (endX - ctrlX);
        const ty = 2 * mt * (ctrlY - startY) + 2 * t * (endY - ctrlY);
        const len = Math.sqrt(tx*tx + ty*ty);
        
        if (len > 0) {
          const nx = -ty / len;
          const ny = tx / len;
          const fuzzLen = (3.5 + Math.sin(i * 1.5) * 1.5) * currentScale;
          const halfW = stemWidth / 2;
          
          ctx.moveTo(sx + nx * halfW, sy + ny * halfW);
          ctx.lineTo(sx + nx * (halfW + fuzzLen), sy + ny * (halfW + fuzzLen));
          ctx.moveTo(sx - nx * halfW, sy - ny * halfW);
          ctx.lineTo(sx - nx * (halfW + fuzzLen), sy - ny * (halfW + fuzzLen));
        }
      }
      ctx.stroke();
    }
    
    // Draw central solid stem
    ctx.strokeStyle = '#274b1c'; // dark primary green
    ctx.lineWidth = stemWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.stroke();
    
    // Solid stem core highlight
    ctx.strokeStyle = '#3e702c'; 
    ctx.lineWidth = stemWidth * 0.4;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.stroke();
    
    // 2. DRAW 4 ALTERNATING LEAVES (with primary & secondary veins)
    if (growth > 0.25) {
      const leafTValues = [0.22, 0.42, 0.62, 0.78];
      const leafSides = [1, -1, 1, -1];
      
      for (let i = 0; i < leafTValues.length; i++) {
        const t = leafTValues[i];
        if (growth < t) continue;
        
        const mt = 1 - t;
        const lx = mt * mt * startX + 2 * mt * t * ctrlX + t * t * endX;
        const ly = mt * mt * startY + 2 * mt * t * ctrlY + t * t * endY;
        
        const dx = 2 * mt * (ctrlX - startX) + 2 * t * (endX - ctrlX);
        const dy = 2 * mt * (ctrlY - startY) + 2 * t * (endY - ctrlY);
        const baseAngle = Math.atan2(dy, dx);
        
        const side = leafSides[i];
        const leafAngle = baseAngle + (side * Math.PI / 2.3);
        
        const leafLength = 75 * currentScale * growth;
        const leafWidth = 28 * currentScale * growth;
        
        this.drawLeaf(ctx, lx, ly, leafLength, leafWidth, leafAngle, currentScale);
      }
    }
    
    // 3. DRAW HYPER-REALISTIC SUNFLOWER HEAD
    if (growth > 0.35) {
      const headScale = (growth - 0.35) * 1.54; // 0 to 1 scale
      const centerRadius = 38 * currentScale * headScale;
      
      ctx.save();
      ctx.translate(endX, endY);
      
      const petalFlutter = Math.sin(time * 0.012) * 0.015;
      
      // Sepals layer (Green leaf backing)
      ctx.fillStyle = '#203c15';
      const sepalCount = 20;
      const sepalLen = centerRadius * 1.35;
      const sepalWid = centerRadius * 0.32;
      for (let i = 0; i < sepalCount; i++) {
        const angle = i * (2 * Math.PI / sepalCount) + petalFlutter;
        ctx.save();
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(-sepalWid, -sepalLen * 0.3, -sepalWid * 0.6, -sepalLen * 0.8, 0, -sepalLen);
        ctx.bezierCurveTo(sepalWid * 0.6, -sepalLen * 0.8, sepalWid, -sepalLen * 0.3, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      
      // Render multiple nested layers of golden petals
      for (let l = 0; l < this.layers.length; l++) {
        const layer = this.layers[l];
        const numPetals = layer.num;
        const petalLen = centerRadius * 2.2 * layer.lenRatio;
        const petalWidth = centerRadius * 0.48 * layer.widthRatio;
        const color = layer.color;
        
        for (let i = 0; i < numPetals; i++) {
          const angle = (i * (2 * Math.PI / numPetals)) + layer.rotateOffset + (l % 2 === 0 ? petalFlutter : -petalFlutter);
          this.drawPetal(ctx, petalLen, petalWidth, angle, color);
        }
      }
      
      // Draw outer fluffy gold florets ring
      ctx.fillStyle = '#e69d00';
      const floretCount = 90;
      const floretRadius = centerRadius * 0.98;
      
      ctx.beginPath();
      for (let i = 0; i < floretCount; i++) {
        const angle = i * (2 * Math.PI / floretCount);
        // Simple fast deterministic displacement pattern
        const disp = (Math.sin(i * 3.5) * 1.5) * currentScale;
        const fx = Math.cos(angle) * (floretRadius + disp);
        const fy = Math.sin(angle) * (floretRadius + disp);
        const size = (2 + Math.abs(Math.sin(i * 2.5)) * 1.5) * currentScale;
        
        ctx.moveTo(fx + size, fy);
        ctx.arc(fx, fy, size, 0, Math.PI * 2);
      }
      ctx.fill();
      
      // Optimized 3D layered circles for disk center (avoiding createRadialGradient allocations in loop)
      ctx.fillStyle = '#1c0901'; // dark brown base
      ctx.beginPath();
      ctx.arc(0, 0, centerRadius, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.fillStyle = '#0a0300'; // central black core
      ctx.beginPath();
      ctx.arc(0, 0, centerRadius * 0.65, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.strokeStyle = 'rgba(217, 139, 0, 0.45)'; // golden rim highlights
      ctx.lineWidth = 2 * currentScale;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(0.1, centerRadius - 1.5 * currentScale), 0, Math.PI * 2);
      ctx.stroke();
      
      // Fermat's Spiral Seed Pattern (180 shaded dots)
      const seedPoints = Math.min(180, Math.floor(180 * headScale));
      
      // Draw in batches to minimize style bindings
      for (let shade = 0; shade < 3; shade++) {
        if (shade === 0) ctx.fillStyle = '#0f0601';
        else if (shade === 1) ctx.fillStyle = '#220e04';
        else ctx.fillStyle = '#421f0b';
        
        ctx.beginPath();
        for (let j = 0; j < seedPoints; j++) {
          // Determine batch category
          const isShade = (j < 50 && shade === 0) || 
                          (j >= 50 && j < 120 && shade === 1) || 
                          (j >= 120 && shade === 2);
          
          if (!isShade) continue;
          
          const rFactor = Math.sqrt(j / seedPoints);
          const theta = j * 2.39996; // Golden angle
          const dotR = (centerRadius - 3.5 * currentScale) * rFactor;
          const dotX = Math.cos(theta) * dotR;
          const dotY = Math.sin(theta) * dotR;
          const dotSize = (1.1 + (1.2 * rFactor)) * currentScale;
          
          ctx.moveTo(dotX + dotSize, dotY);
          ctx.arc(dotX, dotY, dotSize, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      
      // Specular golden glares (drawn as a single path)
      ctx.fillStyle = 'rgba(255, 170, 0, 0.35)';
      ctx.beginPath();
      for (let j = 100; j < seedPoints; j++) {
        // Fast deterministic pseudo-random filter
        if ((j % 3) === 0) {
          const rFactor = Math.sqrt(j / seedPoints);
          const theta = j * 2.39996;
          const dotR = (centerRadius - 3.5 * currentScale) * rFactor;
          const dotX = Math.cos(theta) * dotR;
          const dotY = Math.sin(theta) * dotR;
          const dotSize = (1.1 + (1.2 * rFactor)) * currentScale * 0.45;
          
          ctx.moveTo(dotX - 0.4 * currentScale + dotSize, dotY - 0.4 * currentScale);
          ctx.arc(dotX - 0.4 * currentScale, dotY - 0.4 * currentScale, dotSize, 0, Math.PI * 2);
        }
      }
      ctx.fill();
      
      ctx.restore();
    }
  }

  drawPetal(ctx, length, width, angle, color) {
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = color;
    
    // Draw drop shaped petal with bezier paths
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-width, -length * 0.35, -width * 0.72, -length * 0.82, 0, -length);
    ctx.bezierCurveTo(width * 0.72, -length * 0.82, width, -length * 0.35, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawLeaf(ctx, startX, startY, length, width, angle, scale) {
    ctx.save();
    ctx.translate(startX, startY);
    ctx.rotate(angle);
    
    // Split Leaf 3D shading (No dynamic linear gradient allocations inside frame loop)
    // Left half (lighter green vector shading)
    ctx.fillStyle = '#2d531d';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(length * 0.35, -width * 1.1, length * 0.75, -width * 0.7, length, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    
    // Right half (darker shadow green)
    ctx.fillStyle = '#17310d';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(length * 0.35, width * 1.1, length * 0.75, width * 0.7, length, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    
    // Leaf vein structures
    ctx.strokeStyle = '#437d2f';
    ctx.lineWidth = 1.6 * scale;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(length, 0);
    ctx.stroke();
    
    // Branching veins
    ctx.strokeStyle = 'rgba(67, 125, 47, 0.45)';
    ctx.lineWidth = 0.85 * scale;
    const veinSteps = 5;
    
    ctx.beginPath();
    for (let j = 1; j < veinSteps; j++) {
      const vx = length * (j / veinSteps);
      const vHeight = width * 0.55 * (1 - (j / veinSteps));
      
      ctx.moveTo(vx, 0);
      ctx.lineTo(vx + 5 * scale, -vHeight);
      ctx.moveTo(vx, 0);
      ctx.lineTo(vx + 5 * scale, vHeight);
    }
    ctx.stroke();
    
    ctx.restore();
  }

  checkClick(x, y) {
    if (this.growth < 0.55) return false;
    
    // Get absolute head position
    const currentHeight = this.targetHeight * this.growth;
    const sway = (Math.sin(state.time * 0.001 * this.swayFreq) * 0.75 + 
                  Math.cos(state.time * 0.0005 * this.swayFreq) * 0.25) * this.swayAmount * this.growth;
    const endX = this.baseX + sway;
    const endY = this.baseY - currentHeight;
    
    // Calculate canvas coordinates after camera transformations (centered scaling projection)
    const cx = state.width / 2;
    const cy = state.height * 0.5;
    
    let screenX = (endX - cx) * state.camera.scale + cx;
    let screenY = (endY - state.camera.y) * state.camera.scale + cy;
    
    const clickRadius = 70 * this.scale * state.camera.scale;
    const distSq = (x - screenX) * (x - screenX) + (y - screenY) * (y - screenY);
    
    if (distSq < clickRadius * clickRadius) {
      this.scaleMultiplier = 1.35; // trigger bounce
      return { x: screenX, y: screenY };
    }
    return false;
  }
}

// --------------------------------------------------------------------------
// HEART PARTICLE (SPAWNED ON TAP / FINAL STORM)
// --------------------------------------------------------------------------
class Heart {
  constructor(x, y, size, color) {
    this.x = x;
    this.y = y;
    this.size = size;
    this.color = color || 'rgba(255, 51, 102, 0.85)';
    this.alpha = 1.0;
    
    this.vx = (Math.random() - 0.5) * 2;
    this.vy = -1.5 - Math.random() * 2.5;
    
    this.swayFreq = 2 + Math.random() * 3;
    this.swayPhase = Math.random() * Math.PI * 2;
    this.rotation = (Math.random() - 0.5) * 0.5;
    this.rotationSpeed = (Math.random() - 0.5) * 0.02;
  }

  update(time, delta) {
    const factor = delta / 16.67;
    this.x += (this.vx + Math.sin(time * 0.0015 * this.swayFreq + this.swayPhase) * 0.4) * factor;
    this.y += this.vy * factor;
    this.rotation += this.rotationSpeed * factor;
    this.alpha -= 0.012 * factor;
    return this.alpha > 0;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);
    ctx.globalAlpha = Math.max(0, this.alpha);
    ctx.fillStyle = this.color;
    
    const s = this.size;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.3);
    ctx.bezierCurveTo(-s * 0.5, -s * 0.45, -s * 0.95, -s * 0.05, 0, s * 0.9);
    ctx.bezierCurveTo(s * 0.95, -s * 0.05, s * 0.5, -s * 0.45, 0, s * 0.3);
    ctx.closePath();
    ctx.fill();
    
    ctx.restore();
  }
}

// --------------------------------------------------------------------------
// SUNSET GLOW PARTICLES / FIREFLIES
// --------------------------------------------------------------------------
class Particle {
  constructor(x, y, isFirefly = false) {
    this.x = x;
    this.y = y;
    this.isFirefly = isFirefly;
    this.size = Math.random() * 3 + 1.2;
    
    const goldHue = 32 + Math.floor(Math.random() * 22);
    this.color = `hsla(${goldHue}, 100%, 70%, 1)`;
    
    if (this.isFirefly) {
      this.size = Math.random() * 2.8 + 2.0;
      this.color = `rgba(222, 255, 110, 1)`; // neon yellow-green
      this.vx = (Math.random() - 0.5) * 0.6;
      this.vy = (Math.random() - 0.5) * 0.6;
      this.phase = Math.random() * Math.PI * 2;
      this.pulseSpeed = 0.025 + Math.random() * 0.02;
    } else {
      this.vx = 0.35 + Math.random() * 0.6;
      this.vy = -0.12 - Math.random() * 0.18;
    }
    this.alpha = 0.32 + Math.random() * 0.58;
  }

  update(time, delta) {
    const factor = delta / 16.67;
    
    if (this.isFirefly) {
      this.vx += (Math.random() - 0.5) * 0.1 * factor;
      this.vy += (Math.random() - 0.5) * 0.1 * factor;
      
      this.vx = Math.max(-0.7, Math.min(0.7, this.vx));
      this.vy = Math.max(-0.7, Math.min(0.7, this.vy));
      
      this.x += this.vx * factor;
      this.y += this.vy * factor;
      
      this.currentAlpha = (0.2 + Math.abs(Math.sin(time * this.pulseSpeed + this.phase)) * 0.8) * this.alpha;
      
      if (this.x < 0) this.x = state.width;
      if (this.x > state.width) this.x = 0;
      if (this.y < 0) this.y = state.height;
      if (this.y > state.height) this.y = state.height * 0.9;
    } else {
      this.x += this.vx * factor;
      this.y += this.vy * factor;
      this.currentAlpha = this.alpha;
      
      if (this.x > state.width) {
        this.x = 0;
        this.y = Math.random() * state.height;
      }
      if (this.y < 0) {
        this.y = state.height;
        this.x = Math.random() * state.width;
      }
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.currentAlpha);
    ctx.fillStyle = this.color;
    
    if (this.isFirefly) {
      ctx.shadowBlur = 9;
      ctx.shadowColor = this.color;
    }
    
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// --------------------------------------------------------------------------
// FLYING BUTTERFLIES
// --------------------------------------------------------------------------
class Butterfly {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = Math.random() > 0.5 ? -40 : state.width + 40;
    this.y = state.height * 0.25 + Math.random() * (state.height * 0.4);
    
    this.targetX = this.x < 0 ? state.width + 100 : -100;
    this.targetY = state.height * 0.25 + Math.random() * (state.height * 0.4);
    
    this.progress = 0;
    this.speed = 0.0007 + Math.random() * 0.0006;
    
    this.ctrlX1 = state.width * 0.25 + (Math.random() - 0.5) * 80;
    this.ctrlY1 = state.height * 0.15 + Math.random() * (state.height * 0.4);
    this.ctrlX2 = state.width * 0.75 + (Math.random() - 0.5) * 80;
    this.ctrlY2 = state.height * 0.15 + Math.random() * (state.height * 0.4);
    
    const choice = Math.random();
    if (choice < 0.35) {
      this.color = '#ff99ee';
      this.glow = '#ff3388';
    } else if (choice < 0.7) {
      this.color = '#88ffff';
      this.glow = '#00aacc';
    } else {
      this.color = '#ffe4a0';
      this.glow = '#ee7700';
    }
    
    this.flapSpeed = 0.14 + Math.random() * 0.06;
    this.scale = 0.85 + Math.random() * 0.4;
  }

  update(time, delta) {
    const factor = delta / 16.67;
    this.progress += this.speed * factor;
    
    if (this.progress >= 1.0) {
      this.reset();
      return;
    }
    
    const t = this.progress;
    const mt = 1 - t;
    
    const x = mt*mt*mt * this.x + 3 * mt*mt*t * this.ctrlX1 + 3 * mt*t*t * this.ctrlX2 + t*t*t * this.targetX;
    const y = mt*mt*mt * this.y + 3 * mt*mt*t * this.ctrlY1 + 3 * mt*t*t * this.ctrlY2 + t*t*t * this.targetY;
    
    const prevT = Math.max(0, t - 0.015);
    const mpt = 1 - prevT;
    const px = mpt*mpt*mpt * this.x + 3 * mpt*mpt*prevT * this.ctrlX1 + 3 * mpt*prevT*prevT * this.ctrlX2 + prevT*prevT*prevT * this.targetX;
    const py = mpt*mpt*mpt * this.y + 3 * mpt*mpt*prevT * this.ctrlY1 + 3 * mpt*prevT*prevT * this.ctrlX2 + prevT*prevT*prevT * this.targetY;
    
    this.angle = Math.atan2(y - py, x - px);
    this.currentX = x;
    this.currentY = y;
  }

  draw(ctx, time) {
    const x = this.currentX;
    const y = this.currentY;
    
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.angle + Math.PI / 2);
    
    const scale = this.scale;
    const flap = Math.abs(Math.sin(time * this.flapSpeed));
    
    ctx.shadowBlur = 12;
    ctx.shadowColor = this.glow;
    ctx.fillStyle = this.color;
    
    // Wing Left
    ctx.save();
    ctx.scale(flap, 1);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-11 * scale, -13 * scale, -20 * scale, -4 * scale, 0, 3 * scale);
    ctx.bezierCurveTo(-15 * scale, 7 * scale, -9 * scale, 13 * scale, 0, 1 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    
    // Wing Right
    ctx.save();
    ctx.scale(-flap, 1);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-11 * scale, -13 * scale, -20 * scale, -4 * scale, 0, 3 * scale);
    ctx.bezierCurveTo(-15 * scale, 7 * scale, -9 * scale, 13 * scale, 0, 1 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    
    // Body line
    ctx.strokeStyle = '#1d0c24';
    ctx.lineWidth = 1.6 * scale;
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(0, -6 * scale);
    ctx.lineTo(0, 6 * scale);
    ctx.stroke();
    
    ctx.restore();
  }
}

// ==========================================================================
// SCENE SETUP & ENGINE RUNNER
// ==========================================================================

function initEngine() {
  canvas = document.getElementById('garden-canvas');
  ctx = canvas.getContext('2d');
  
  resizeCanvas();
  
  // Set camera default values to start in close-up focus of head
  state.camera.scale = 1.5;
  state.camera.targetScale = 1.5;
  state.camera.y = state.height * 0.51;
  state.camera.targetY = state.height * 0.51;
  
  // Setup coordinates for the single majestic sunflower
  const baseX = state.width / 2;
  const baseY = state.height * 0.95; 
  const targetHeight = state.height * 0.44; 
  const scale = 2.2; 
  
  singleSunflower = new Sunflower(baseX, baseY, targetHeight, scale);
  
  // Generate Ambient Particles
  const particleCount = 35;
  for (let i = 0; i < particleCount; i++) {
    particles.push(new Particle(
      Math.random() * state.width,
      Math.random() * state.height,
      false
    ));
  }
  
  const fireflyCount = 12;
  for (let i = 0; i < fireflyCount; i++) {
    particles.push(new Particle(
      Math.random() * state.width,
      state.height * 0.35 + Math.random() * (state.height * 0.6),
      true
    ));
  }
  
  // Generate Butterflies
  butterflies.push(new Butterfly());
  butterflies.push(new Butterfly());
  
  // Generate Ambient Clouds
  const cloudCount = 3;
  for (let i = 0; i < cloudCount; i++) {
    const cx = Math.random() * state.width;
    const cy = state.height * 0.08 + Math.random() * (state.height * 0.28);
    const cScale = 0.8 + Math.random() * 0.6;
    const cSpeed = 0.04 + Math.random() * 0.06;
    clouds.push(new Cloud(cx, cy, cScale, cSpeed));
  }
  
  // Generate Stars
  const starCount = 20;
  for (let i = 0; i < starCount; i++) {
    const sx = Math.random() * state.width;
    const sy = Math.random() * (state.height * 0.42);
    const sSize = 0.6 + Math.random() * 0.8;
    stars.push(new Star(sx, sy, sSize));
  }
  
  // Bind Events
  window.addEventListener('resize', resizeCanvas);
  
  // Touch binding
  canvas.addEventListener('mousedown', handleInteract);
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const touch = e.touches[0];
    handleInteract(touch);
  }, { passive: false });
}

function resizeCanvas() {
  state.width = window.innerWidth;
  state.height = window.innerHeight;
  
  canvas.width = state.width * state.dpr;
  canvas.height = state.height * state.dpr;
  
  canvas.style.width = state.width + 'px';
  canvas.style.height = state.height + 'px';
  
  ctx.scale(state.dpr, state.dpr);
  
  if (singleSunflower) {
    singleSunflower.baseX = state.width / 2;
    singleSunflower.baseY = state.height * 0.95;
    singleSunflower.targetHeight = state.height * 0.44;
  }
  
  // Re-generate stars to fit new window dimensions
  stars.length = 0;
  const starCount = 20;
  for (let i = 0; i < starCount; i++) {
    const sx = Math.random() * state.width;
    const sy = Math.random() * (state.height * 0.42);
    const sSize = 0.6 + Math.random() * 0.8;
    stars.push(new Star(sx, sy, sSize));
  }
  
  // Re-position clouds
  for (let i = 0; i < clouds.length; i++) {
    clouds[i].x = Math.random() * state.width;
    clouds[i].y = state.height * 0.08 + Math.random() * (state.height * 0.28);
  }
  
  // Update responsive camera focus points on resize
  if (state.timeline === 'GARDEN') {
    state.camera.targetScale = 1.5;
    state.camera.targetY = state.height * 0.51; // center on head
  } else if (state.timeline === 'FINISHED') {
    const baseScale = Math.min(state.width / 360, state.height / 700);
    state.camera.targetScale = Math.max(0.55, Math.min(0.85, baseScale * 0.85));
    state.camera.targetY = state.height * 0.77; // center lower to clear upper space
  }
}

function handleInteract(e) {
  const rect = canvas.getBoundingClientRect();
  const clickX = e.clientX - rect.left;
  const clickY = e.clientY - rect.top;
  
  const blossomCenter = singleSunflower.checkClick(clickX, clickY);
  
  if (blossomCenter) {
    const burstCount = 12 + Math.floor(Math.random() * 8);
    for (let k = 0; k < burstCount; k++) {
      const isRed = Math.random() > 0.4;
      const col = isRed ? 'rgba(255, 51, 102, 0.9)' : 'rgba(255, 205, 0, 0.9)';
      const heartSize = 7.5 + Math.random() * 8.5;
      hearts.push(new Heart(blossomCenter.x, blossomCenter.y, heartSize, col));
    }
    
    showMessage();
  } else {
    const size = 9 + Math.random() * 8;
    hearts.push(new Heart(clickX, clickY, size));
    
    for (let k = 0; k < 3; k++) {
      hearts.push(new Heart(
        clickX + (Math.random() - 0.5) * 16,
        clickY + (Math.random() - 0.5) * 16,
        4 + Math.random() * 3,
        'rgba(255, 215, 0, 0.85)'
      ));
    }
  }
  
  const tip = document.getElementById('interaction-tip');
  if (tip && !tip.classList.contains('fade-out')) {
    tip.classList.add('fade-out');
  }
}

function showMessage() {
  const card = document.getElementById('message-card');
  const textEl = document.getElementById('message-text');
  
  const msg = MESSAGES[Math.floor(Math.random() * MESSAGES.length)];
  
  if (card.classList.contains('active')) {
    card.classList.remove('active');
    setTimeout(() => {
      textEl.innerText = msg;
      card.classList.add('active');
    }, 220);
  } else {
    textEl.innerText = msg;
    card.classList.add('active');
  }
  
  clearTimeout(window.messageCardTimer);
  window.messageCardTimer = setTimeout(() => {
    card.classList.remove('active');
  }, 4200);
}

// ==========================================================================
// MAIN RENDER FRAME LOOP
// ==========================================================================

let lastTime = performance.now();

function tick(timestamp) {
  const now = timestamp || performance.now();
  let delta = now - lastTime;
  lastTime = now;
  
  state.time = now;
  
  // Bulletproof delta check against NaN, zero, or tab suspension pauses
  if (isNaN(delta) || delta <= 0 || delta > 1000) {
    delta = 16.67;
  }
  
  ctx.clearRect(0, 0, state.width, state.height);
  
  // Timeline State Engine
  if (state.timeline === 'GARDEN') {
    const elapsed = now - state.gardenStartTime;
    
    state.camera.targetScale = 1.45;
    state.camera.targetY = state.height * 0.51; // Center focus on head coordinates
    
    if (elapsed > 12000) { // 12 seconds zoom-out trigger (Snappier visual flow)
      state.timeline = 'ZOOM_OUT';
      
      const baseScale = Math.min(state.width / 360, state.height / 700);
      state.camera.targetScale = Math.max(0.55, Math.min(0.85, baseScale * 0.85)); // dynamically fit any phone screen!
      state.camera.targetY = state.height * 0.77; // Shift camera Y down to clear sky area for letter text
      
      setTimeout(() => {
        const overlay = document.getElementById('surprise-overlay');
        overlay.classList.remove('hidden');
        overlay.offsetWidth;
        overlay.classList.add('active');
        state.timeline = 'FINISHED';
        
        triggerHeartStorm();
      }, 4000);
    }
  }
  
  // Interpolate camera transforms smoothly
  if (state.timeline === 'ZOOM_OUT' || state.timeline === 'FINISHED' || state.timeline === 'GARDEN') {
    const damping = 0.015 * (delta / 16.67);
    state.camera.scale += (state.camera.targetScale - state.camera.scale) * damping;
    state.camera.y += (state.camera.targetY - state.camera.y) * damping;
  }
  
  // Render Scene (Under camera viewport projection matrix)
  ctx.save();
  
  // Center camera pivot transformations
  ctx.translate(state.width / 2, state.height * 0.5);
  ctx.scale(state.camera.scale, state.camera.scale);
  ctx.translate(-state.width / 2, -state.camera.y);
  
  // Draw Twinkling Stars
  for (let i = 0; i < stars.length; i++) {
    stars[i].draw(ctx, now);
  }
  
  // Draw God Rays
  drawGodRays(ctx, now);
  
  // Draw Clouds
  for (let i = 0; i < clouds.length; i++) {
    clouds[i].update(delta);
    clouds[i].draw(ctx);
  }
  
  // 1. Draw Single Sunflower
  if (singleSunflower) {
    singleSunflower.update(now, delta);
    singleSunflower.draw(ctx, now);
  }
  
  ctx.restore(); // Exit camera coordinates
  
  // 2. Draw butterflies
  for (let i = 0; i < butterflies.length; i++) {
    butterflies[i].update(now, delta);
    butterflies[i].draw(ctx, now);
  }
  
  // 3. Draw sunset particles
  for (let i = 0; i < particles.length; i++) {
    particles[i].update(now, delta);
    particles[i].draw(ctx);
  }
  
  // 4. Draw interactive floating hearts
  for (let i = hearts.length - 1; i >= 0; i--) {
    const alive = hearts[i].update(now, delta);
    if (alive) {
      hearts[i].draw(ctx);
    } else {
      hearts.splice(i, 1);
    }
  }
  
  requestAnimationFrame(tick);
}

// Generate storm of tiny hearts rising from bottom
function triggerHeartStorm() {
  const stormInterval = setInterval(() => {
    if (hearts.length > 250) return;
    
    const x = Math.random() * state.width;
    const y = state.height + 25;
    const size = 5 + Math.random() * 9;
    
    const r = Math.random();
    let col = 'rgba(255, 40, 95, 0.72)';
    if (r < 0.3) col = 'rgba(255, 110, 175, 0.72)';
    else if (r < 0.5) col = 'rgba(255, 205, 0, 0.72)';
    
    hearts.push(new Heart(x, y, size, col));
  }, 45);
  
  window.heartStormInterval = stormInterval;
}


// ==========================================================================
// INTRO ANIMATION TIMELINE SEQUENCER
// ==========================================================================

const INTRO_LINES = [
  { text: "Hi Nikku ❤️", wait: 1800 },
  { text: "I wanted to give you sunflowers...", wait: 2400 },
  { text: "But I thought...", wait: 1800 },
  { text: "Why give flowers that fade...", wait: 2400 },
  { text: "When I can code flowers that bloom forever?", wait: 3500 }
];

let lineIndex = 0;
let charIndex = 0;
let typewriterDiv;

function startIntro() {
  typewriterDiv = document.getElementById('typewriter-text');
  typewriterNextLine();
}

function typewriterNextLine() {
  if (lineIndex >= INTRO_LINES.length) {
    transitionToGarden();
    return;
  }
  
  typewriterDiv.innerHTML = "";
  charIndex = 0;
  
  const currentLine = INTRO_LINES[lineIndex];
  
  function typeChar() {
    if (state.timeline !== 'INTRO') return;
    
    if (charIndex < currentLine.text.length) {
      const char = currentLine.text.charAt(charIndex);
      
      typewriterDiv.innerHTML += char;
      charIndex++;
      
      const speed = 45 + Math.random() * 55;
      setTimeout(typeChar, speed);
    } else {
      setTimeout(() => {
        if (state.timeline !== 'INTRO') return;
        typewriterDiv.classList.add('hidden');
        
        setTimeout(() => {
          if (state.timeline !== 'INTRO') return;
          lineIndex++;
          typewriterDiv.classList.remove('hidden');
          typewriterNextLine();
        }, 800);
      }, currentLine.wait);
    }
  }
  
  typeChar();
}

function transitionToGarden() {
  if (state.timeline !== 'INTRO') return;
  state.timeline = 'GARDEN';
  state.gardenStartTime = performance.now();
  
  const introScreen = document.getElementById('intro-screen');
  introScreen.classList.remove('active');
  
  const gardenContainer = document.getElementById('garden-container');
  gardenContainer.classList.remove('hidden');
  gardenContainer.offsetWidth; // layout reflow
  gardenContainer.classList.add('visible');
  
  const now = performance.now();
  if (singleSunflower) {
    singleSunflower.growth = 0;
  }
}

function restartExperience() {
  clearInterval(window.heartStormInterval);
  clearTimeout(window.messageCardTimer);
  
  document.getElementById('surprise-overlay').classList.remove('active');
  document.getElementById('surprise-overlay').classList.add('hidden');
  document.getElementById('message-card').classList.remove('active');
  document.getElementById('intro-screen').classList.add('active');
  document.getElementById('garden-container').classList.remove('visible');
  document.getElementById('garden-container').classList.add('hidden');
  
  state.camera.scale = 1.5;
  state.camera.y = state.height * 0.51;
  state.camera.targetScale = 1.5;
  state.camera.targetY = state.height * 0.51;
  
  hearts.length = 0;
  if (singleSunflower) {
    singleSunflower.growth = 0;
    singleSunflower.scaleMultiplier = 1.0;
  }
  
  state.timeline = 'INTRO';
  lineIndex = 0;
  charIndex = 0;
  startIntro();
}

// ==========================================================================
// DOCUMENT LIFE EVENT BINDINGS
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
  initEngine();
  startIntro();
  requestAnimationFrame(tick);
  
  document.getElementById('skip-button').addEventListener('click', () => {
    transitionToGarden();
  });
  
  const musicToggle = document.getElementById('music-toggle');
  const playIcon = document.getElementById('play-icon');
  const pauseIcon = document.getElementById('pause-icon');
  
  musicToggle.addEventListener('click', () => {
    state.musicPlaying = !state.musicPlaying;
    
    if (state.musicPlaying) {
      playIcon.classList.add('hidden');
      pauseIcon.classList.remove('hidden');
      synthInstance.toggle(true);
    } else {
      playIcon.classList.remove('hidden');
      pauseIcon.classList.add('hidden');
      synthInstance.toggle(false);
    }
  });
  
  document.getElementById('replay-btn').addEventListener('click', () => {
    restartExperience();
  });
});
