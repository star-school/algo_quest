/**
 * はっけん！アルゴ・アトリエ 専用オーサリングツール (editor.js)
 * data/stages.json (v1) と data/scenario.json (v2 レベル制 / v1 互換読込) の
 * GUI 編集・盤面ペイント・ミニ試走・整合性検証・保存を行う
 */
(() => {
  "use strict";

  // ==================== 本編互換定数・定義 ====================
  const DIR_INFO = {
    0: { dx: 0, dy: -1, arrow: "⬆️", label: "0° (うえ)" },
    45: { dx: 1, dy: -1, arrow: "↗️", label: "45° (みぎうえ)" },
    90: { dx: 1, dy: 0, arrow: "➡️", label: "90° (みぎ)" },
    135: { dx: 1, dy: 1, arrow: "↘️", label: "135° (みぎした)" },
    180: { dx: 0, dy: 1, arrow: "⬇️", label: "180° (した)" },
    225: { dx: -1, dy: 1, arrow: "↙️", label: "225° (ひだりした)" },
    270: { dx: -1, dy: 0, arrow: "⬅️", label: "270° (ひだり)" },
    315: { dx: -1, dy: -1, arrow: "↖️", label: "315° (ひだりうえ)" },
  };

  const BLOCK_ORDER = [
    "up", "down", "left", "right",
    "forward", "backward", "turnLeft", "turnRight",
    "warpRel", "warpAbs",
    "jump", "spin", "sound", "paint",
  ];

  const BLOCK_META = {
    up: { icon: "⬆️", label: "うえ", cls: "block-move", isMove: true },
    down: { icon: "⬇️", label: "した", cls: "block-move", isMove: true },
    left: { icon: "⬅️", label: "ひだり", cls: "block-move", isMove: true },
    right: { icon: "➡️", label: "みぎ", cls: "block-move", isMove: true },
    forward: { icon: "👣", label: "まえへ すすむ", cls: "block-move", isMove: true, isRelativeMove: true },
    backward: { icon: "🔙", label: "うしろへ さがる", cls: "block-move", isMove: true, isRelativeMove: true },
    turnLeft: { icon: "↩️", label: "ひだりへ 45°", cls: "block-turn", isTurn: true },
    turnRight: { icon: "↪️", label: "みぎへ 45°", cls: "block-turn", isTurn: true },
    warpRel: { icon: "🪄", label: "さゆう・じょうげ ワープ", cls: "block-warp-rel", isWarpRel: true },
    warpAbs: { icon: "📍", label: "ざひょう(X,Y)へ", cls: "block-warp-abs", isWarpAbs: true },
    jump: { icon: "🦘", label: "ジャンプ", cls: "block-jump", isMove: false },
    spin: { icon: "🌀", label: "くるっ", cls: "block-spin", isMove: false },
    sound: { icon: "🎵", label: "おと", cls: "block-sound", isMove: false },
    paint: { icon: "🎨", label: "おはな", cls: "block-paint", isMove: false },
  };

  const ACCENT_BY_CHAR = {
    piyo: "#ffbe0b",
    robo: "#4bcffa",
    kani: "#ff6348",
    ninja: "#8854d0",
    warp: "#e84393",
    astro: "#0984e3",
  };

  const CHARACTER_PROFILES = {
    piyo: {
      id: "piyo",
      name: "ピヨ",
      speakerName: "ひよこの ピヨ",
      icon: "🐣",
      summary: "🐣 ひよこの ピヨ：⬆️⬇️⬅️➡️ の 4つの むきに まっすぐ あるくよ！（むきは かわらないよ）",
      moveBlocks: ["up", "down", "left", "right"],
      hasHeading: false,
      lateralUsesHeading: true,
      turnStepDeg: 0,
      maxTurnSteps: 0,
      allowDiagonal: false,
      defaultMaxTotalBlocks: 16,
    },
    robo: {
      id: "robo",
      name: "ロボ",
      speakerName: "ロボットの ロボ",
      icon: "🤖",
      summary: "🤖 ロボットの ロボ：まえ・うしろ にだけ うごくよ！ ちょっかく（90°）ずつ むきを かえて すすめ！",
      moveBlocks: ["forward", "backward", "turnLeft", "turnRight"],
      hasHeading: true,
      turnStepDeg: 90,
      maxTurnSteps: 2,
      allowDiagonal: false,
      defaultMaxTotalBlocks: 16,
    },
    kani: {
      id: "kani",
      name: "チョキ",
      speakerName: "カニの チョキ",
      icon: "🦀",
      summary: "🦀 カニの チョキ：⬅️➡️ の よこあるきだけ！ 45°ずつ むきを かえて ななめにも すすもう！",
      moveBlocks: ["left", "right", "turnLeft", "turnRight"],
      hasHeading: true,
      lateralUsesHeading: true,
      turnStepDeg: 45,
      maxTurnSteps: 4,
      allowDiagonal: true,
      ringClass: "ring-crab",
      defaultMaxTotalBlocks: 16,
    },
    ninja: {
      id: "ninja",
      name: "コン",
      speakerName: "ニンジャの コン",
      icon: "🦊",
      summary: "🦊 ニンジャの コン：すべての うごきが つかえるよ！ ただし おける ブロックのかずに せいげんが あるよ！",
      moveBlocks: [
        "up", "down", "left", "right",
        "forward", "backward",
        "turnLeft", "turnRight",
      ],
      hasHeading: true,
      lateralUsesHeading: false,
      turnStepDeg: 45,
      maxTurnSteps: 4,
      allowDiagonal: true,
      defaultMaxTotalBlocks: 4,
    },
    warp: {
      id: "warp",
      name: "ルナ",
      speakerName: "まほうつかいの ルナ",
      icon: "🧙",
      summary: "🧙 まほうつかいの ルナ：いまの ばしょから 「さゆう・じょうげ」に どれだけ うごくか きめて ワープするよ！（いわや 川も とびこえるよ！）",
      moveBlocks: ["warpRel"],
      hasHeading: false,
      turnStepDeg: 0,
      maxTurnSteps: 0,
      allowDiagonal: false,
      isWarp: true,
      defaultMaxTotalBlocks: 16,
    },
    astro: {
      id: "astro",
      name: "ソラ",
      speakerName: "うちゅうの ソラ",
      icon: "🚀",
      summary: "🚀 うちゅうの ソラ：まんなか (0, 0) からの ばしょ（X, Y）を よみとって、その ざひょうへ いっきに とぶよ！",
      moveBlocks: ["warpAbs"],
      hasHeading: false,
      turnStepDeg: 0,
      maxTurnSteps: 0,
      allowDiagonal: false,
      isWarp: true,
      showCoords: true,
      defaultMaxTotalBlocks: 16,
    },
  };

  function getTurnStepDeg(charId = state.playtest.characterId) {
    return (CHARACTER_PROFILES[charId] && CHARACTER_PROFILES[charId].turnStepDeg) || 45;
  }

  function getMaxTurnSteps(charId = state.playtest.characterId) {
    return (CHARACTER_PROFILES[charId] && CHARACTER_PROFILES[charId].maxTurnSteps) || 4;
  }

  function getBlockLabel(type, charId = state.playtest.characterId) {
    if (type === "turnLeft") return `ひだりへ ${getTurnStepDeg(charId)}°`;
    if (type === "turnRight") return `みぎへ ${getTurnStepDeg(charId)}°`;
    return (BLOCK_META[type] && BLOCK_META[type].label) || type;
  }

  const TILE_META = {
    key: { icon: "🔑", name: "カギ", blocking: false },
    tree: { icon: "🍎", name: "りんごのき", blocking: false },
    pond: { icon: "🐸", name: "カエルのいけ", blocking: false },
    dandelion: { icon: "🌼", name: "たんぽぽ", blocking: false },
    stump: { icon: "🪵", name: "おんがく切り株", blocking: false },
    rainbow: { icon: "🎨", name: "にじいろ水たまり", blocking: false },
    box: { icon: "🎁", name: "びっくり箱", blocking: false },
    rock: { icon: "🪨", name: "いわ", blocking: true },
  };

  const STAMP_INFO = [
    { key: "goal", icon: "🚩", name: "ゴール" },
    { key: "clean", icon: "⚡", name: "すっきり" },
    { key: "discovery", icon: "🔍", name: "はっけん" },
    { key: "arrange", icon: "🌈", name: "アレンジ" },
  ];

  const DIAGRAM_TYPES = [
    { id: "cardinal_intro", label: "基本4方向・連結" },
    { id: "crab_sidewalk", label: "カニの横歩き" },
    { id: "robo_turn90", label: "ロボ90°直角" },
    { id: "robo_turn45", label: "ロボ45°斜め(旧)" },
    { id: "hand_puzzle", label: "手元パネル制限" },
    { id: "ninja_energy", label: "合計数制限" },
    { id: "tall_multiplier", label: "縦長盤面×倍率" },
    { id: "warp_relative", label: "ルナ相対ワープ" },
    { id: "coord_absolute", label: "ソラ絶対座標(X,Y)" },
  ];

  // ==================== 効果音エンジン ====================
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
    }

    ensureCtx() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    tone(freq, duration, type = "sine", volume = 0.14, delay = 0, slideTo = null) {
      if (!this.enabled) return;
      const ctx = this.ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playAddBlock() { this.tone(523.25, 0.08, "triangle", 0.12, 0, 660); }
    playClick() { this.tone(440, 0.05, "sine", 0.08, 0, 520); }
    playStep() { this.tone(320, 0.07, "triangle", 0.1, 0, 390); }
    playTurn() { this.tone(480, 0.06, "triangle", 0.1, 0, 620); }
    playJump() { this.tone(330, 0.16, "sine", 0.14, 0, 740); }
    playSpin() {
      this.tone(523.25, 0.07, "sine", 0.1, 0);
      this.tone(659.25, 0.07, "sine", 0.1, 0.05);
      this.tone(783.99, 0.1, "triangle", 0.12, 0.1);
    }
    playPaint() {
      this.tone(587.33, 0.08, "triangle", 0.12, 0);
      this.tone(880, 0.12, "sine", 0.12, 0.06);
    }
    playBump() { this.tone(180, 0.14, "sawtooth", 0.08, 0, 110); }
    playWarp() {
      this.tone(440, 0.1, "sine", 0.12, 0, 880);
      this.tone(659.25, 0.1, "triangle", 0.12, 0.06, 1046.5);
      this.tone(987.77, 0.16, "sine", 0.12, 0.12, 1318.5);
    }
    playKeyGet() {
      this.tone(659.25, 0.09, "triangle", 0.13, 0);
      this.tone(987.77, 0.12, "triangle", 0.14, 0.07);
      this.tone(1318.51, 0.2, "sine", 0.14, 0.14);
    }
    playDiscover() {
      this.tone(523.25, 0.09, "triangle", 0.13, 0);
      this.tone(659.25, 0.09, "triangle", 0.13, 0.07);
      this.tone(1046.5, 0.2, "sine", 0.15, 0.15);
    }
    playCustomSound() {
      this.tone(523.25, 0.14, "triangle", 0.14, 0);
      this.tone(659.25, 0.16, "triangle", 0.13, 0.08);
      this.tone(783.99, 0.22, "sine", 0.13, 0.16);
    }
    playFanfare() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        this.tone(f, idx === 3 ? 0.3 : 0.1, "triangle", 0.15, idx * 0.1);
      });
    }
  }

  const sound = new SoundEngine();

  // ==================== SVG・図解・本編共通ヘルパー ====================
  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getCharacterSvg(charId) {
    if (charId === "robo") {
      return `
        <svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
          <line x1="32" y1="14" x2="32" y2="6" stroke="#2f3542" stroke-width="3" stroke-linecap="round"/>
          <circle cx="32" cy="6" r="4" fill="#ff5e57" stroke="#2f3542" stroke-width="2"/>
          <rect x="12" y="15" width="40" height="36" rx="9" fill="#4bcffa" stroke="#0984e3" stroke-width="3"/>
          <circle cx="23" cy="30" r="5" fill="#ffe066" stroke="#2f3542" stroke-width="2"/>
          <circle cx="41" cy="30" r="5" fill="#ffe066" stroke="#2f3542" stroke-width="2"/>
          <rect x="21" y="40" width="22" height="6" rx="3" fill="#ffffff" stroke="#2f3542" stroke-width="2"/>
        </svg>`;
    }
    if (charId === "kani") {
      return `
        <svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
          <circle cx="13" cy="18" r="8" fill="#ff6348" stroke="#b32d17" stroke-width="2.5"/>
          <circle cx="51" cy="18" r="8" fill="#ff6348" stroke="#b32d17" stroke-width="2.5"/>
          <path d="M10 12 L15 19 L19 11" fill="#ffffff" stroke="#b32d17" stroke-width="2"/>
          <path d="M45 11 L49 19 L54 12" fill="#ffffff" stroke="#b32d17" stroke-width="2"/>
          <ellipse cx="32" cy="38" rx="22" ry="16" fill="#ff6348" stroke="#b32d17" stroke-width="3"/>
          <circle cx="23" cy="24" r="4.5" fill="#ffffff" stroke="#2f3542" stroke-width="2"/>
          <circle cx="41" cy="24" r="4.5" fill="#ffffff" stroke="#2f3542" stroke-width="2"/>
          <circle cx="23" cy="24" r="2" fill="#2f3542"/>
          <circle cx="41" cy="24" r="2" fill="#2f3542"/>
          <path d="M24 40 Q32 46 40 40" fill="none" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round"/>
        </svg>`;
    }
    if (charId === "ninja") {
      return `
        <svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
          <polygon points="14,26 16,8 28,20" fill="#8854d0" stroke="#4b2980" stroke-width="2.5" stroke-linejoin="round"/>
          <polygon points="50,26 48,8 36,20" fill="#8854d0" stroke="#4b2980" stroke-width="2.5" stroke-linejoin="round"/>
          <circle cx="32" cy="36" r="20" fill="#8854d0" stroke="#4b2980" stroke-width="3"/>
          <rect x="16" y="27" width="32" height="14" rx="7" fill="#ffeaa7" stroke="#4b2980" stroke-width="2"/>
          <circle cx="24" cy="34" r="3.2" fill="#2f3542"/>
          <circle cx="40" cy="34" r="3.2" fill="#2f3542"/>
          <path d="M14 44 L50 44 L44 54 L20 54 Z" fill="#ff5e57" stroke="#b32d17" stroke-width="2"/>
        </svg>`;
    }
    if (charId === "warp") {
      return `
        <svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
          <circle cx="32" cy="39" r="18" fill="#ffe0bd" stroke="#6c2b59" stroke-width="2.8"/>
          <path d="M11 26 L53 26 L32 4 Z" fill="#e84393" stroke="#6c2b59" stroke-width="2.8" stroke-linejoin="round"/>
          <ellipse cx="32" cy="26" rx="24" ry="5" fill="#fd79a8" stroke="#6c2b59" stroke-width="2.5"/>
          <polygon points="32,12 34,17 39,17 35,20 36,25 32,22 28,25 29,20 25,17 30,17" fill="#ffe066"/>
          <circle cx="25" cy="38" r="3.2" fill="#2f3542"/>
          <circle cx="39" cy="38" r="3.2" fill="#2f3542"/>
          <path d="M27 46 Q32 50 37 46" fill="none" stroke="#c0392b" stroke-width="2.4" stroke-linecap="round"/>
          <circle cx="19" cy="43" r="3" fill="#ff9ff3" opacity="0.75"/>
          <circle cx="45" cy="43" r="3" fill="#ff9ff3" opacity="0.75"/>
        </svg>`;
    }
    if (charId === "astro") {
      return `
        <svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
          <circle cx="32" cy="34" r="22" fill="#ffffff" stroke="#0984e3" stroke-width="3.2"/>
          <rect x="15" y="21" width="34" height="22" rx="11" fill="#1e272e" stroke="#4bcffa" stroke-width="2.4"/>
          <circle cx="25" cy="32" r="3.8" fill="#ffe066"/>
          <circle cx="39" cy="32" r="3.8" fill="#ffe066"/>
          <path d="M26 38 Q32 42 38 38" fill="none" stroke="#4bcffa" stroke-width="2.2" stroke-linecap="round"/>
          <rect x="20" y="9" width="24" height="6" rx="3" fill="#ff9f1a" stroke="#d97818" stroke-width="1.8"/>
          <circle cx="10" cy="34" r="4" fill="#74b9ff" stroke="#0984e3" stroke-width="2"/>
          <circle cx="54" cy="34" r="4" fill="#74b9ff" stroke="#0984e3" stroke-width="2"/>
        </svg>`;
    }
    return `
      <svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
        <circle cx="32" cy="35" r="21" fill="#ffe066" stroke="#e6a700" stroke-width="3"/>
        <path d="M26 15 Q32 6 38 15" fill="#ffe066" stroke="#e6a700" stroke-width="3" stroke-linecap="round"/>
        <circle cx="24" cy="32" r="3.6" fill="#2f3542"/>
        <circle cx="40" cy="32" r="3.6" fill="#2f3542"/>
        <circle cx="25" cy="31" r="1.2" fill="#ffffff"/>
        <circle cx="41" cy="31" r="1.2" fill="#ffffff"/>
        <polygon points="28,38 36,38 32,44" fill="#ff7f50" stroke="#d95b2b" stroke-width="1.5" stroke-linejoin="round"/>
        <circle cx="18" cy="38" r="3.8" fill="#ff9ff3" opacity="0.75"/>
        <circle cx="46" cy="38" r="3.8" fill="#ff9ff3" opacity="0.75"/>
      </svg>`;
  }

  function getRockObstacleSvg() {
    return `
      <svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M10 52 L8 34 L18 16 L35 11 L51 18 L57 35 L54 52 Z"
              fill="#7f8c8d" stroke="#2c3e50" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M16 32 L23 19 L36 16 L43 24 L27 33 Z" fill="#b2bec3" opacity="0.85"/>
        <path d="M32 50 L36 33 L51 29 L53 49 Z" fill="#576574" opacity="0.75"/>
        <g stroke="#5d3a1a" stroke-width="2.2" stroke-linejoin="round">
          <rect x="13" y="29" width="38" height="8" rx="3" fill="#d98841" transform="rotate(-24 32 33)"/>
          <rect x="13" y="29" width="38" height="8" rx="3" fill="#e59850" transform="rotate(24 32 33)"/>
        </g>
        <circle cx="32" cy="33" r="2.2" fill="#ffe066" stroke="#5d3a1a" stroke-width="1.2"/>
      </svg>`;
  }

  function getGuideDiagramHtml(diagramType) {
    if (diagramType === "crab_sidewalk") {
      return `
        <svg viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
          <rect x="6" y="6" width="168" height="108" rx="14" fill="#fff8f6" stroke="#ffb8aa" stroke-width="2"/>
          <circle cx="90" cy="60" r="24" fill="#ff6348" stroke="#b32d17" stroke-width="2.5"/>
          <text x="90" y="67" text-anchor="middle" font-size="22">🦀</text>
          <path d="M90 28 L90 14" stroke="#b2bec3" stroke-width="3" stroke-dasharray="4 3"/>
          <text x="90" y="18" text-anchor="middle" font-size="13" fill="#d63031">✖ まえ</text>
          <path d="M58 60 L22 60" stroke="#ff4757" stroke-width="4" stroke-linecap="round"/>
          <polygon points="18,60 28,53 28,67" fill="#ff4757"/>
          <path d="M122 60 L158 60" stroke="#ff4757" stroke-width="4" stroke-linecap="round"/>
          <polygon points="162,60 152,53 152,67" fill="#ff4757"/>
          <text x="90" y="104" text-anchor="middle" font-size="9.2" font-weight="bold" fill="#2f3542">45°まわって ななめよこあるき OK！</text>
        </svg>`;
    }
    if (diagramType === "robo_turn90") {
      return `
        <svg viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
          <rect x="6" y="6" width="168" height="108" rx="14" fill="#f0faff" stroke="#9be0ff" stroke-width="2"/>
          <rect x="26" y="68" width="28" height="28" rx="6" fill="#dff7cf" stroke="#78c456" stroke-width="2"/>
          <rect x="26" y="20" width="28" height="28" rx="6" fill="#dff7cf" stroke="#78c456" stroke-width="2"/>
          <rect x="122" y="20" width="28" height="28" rx="6" fill="#fff3cd" stroke="#ffa801" stroke-width="2"/>
          <text x="40" y="88" text-anchor="middle" font-size="18">🤖</text>
          <text x="136" y="40" text-anchor="middle" font-size="16">🚩</text>
          <path d="M40 66 L40 34 L118 34" fill="none" stroke="#00b894" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
          <polygon points="120,34 110,28 110,40" fill="#00b894"/>
          <text x="94" y="68" text-anchor="middle" font-size="13" font-weight="bold" fill="#008f72">90° ちょっかく！</text>
          <text x="90" y="108" text-anchor="middle" font-size="10.5" font-weight="bold" fill="#006b56">90° まわって まえ・うしろ に すすめ！</text>
        </svg>`;
    }
    if (diagramType === "robo_turn45") {
      return `
        <svg viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
          <rect x="6" y="6" width="168" height="108" rx="14" fill="#f0faff" stroke="#9be0ff" stroke-width="2"/>
          <rect x="24" y="72" width="28" height="28" rx="6" fill="#dff7cf" stroke="#78c456" stroke-width="2"/>
          <rect x="74" y="44" width="28" height="28" rx="6" fill="#dff7cf" stroke="#78c456" stroke-width="2"/>
          <rect x="124" y="16" width="28" height="28" rx="6" fill="#fff3cd" stroke="#ffa801" stroke-width="2"/>
          <text x="38" y="92" text-anchor="middle" font-size="18">🤖</text>
          <text x="138" y="36" text-anchor="middle" font-size="16">🚩</text>
          <path d="M52 74 L120 34" stroke="#00b894" stroke-width="4" stroke-dasharray="6 4" stroke-linecap="round"/>
          <text x="90" y="106" text-anchor="middle" font-size="11" font-weight="bold" fill="#006b56">45° まわって ななめ へ！</text>
        </svg>`;
    }
    if (diagramType === "hand_puzzle") {
      return `
        <svg viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
          <rect x="6" y="6" width="168" height="108" rx="14" fill="#fffaf0" stroke="#ffd580" stroke-width="2"/>
          <rect x="20" y="20" width="44" height="34" rx="8" fill="#3b9eff"/>
          <text x="42" y="43" text-anchor="middle" font-size="16" fill="#fff">⬆️×3</text>
          <rect x="74" y="20" width="44" height="34" rx="8" fill="#3b9eff"/>
          <text x="96" y="43" text-anchor="middle" font-size="16" fill="#fff">➡️×4</text>
          <rect x="128" y="20" width="32" height="34" rx="8" fill="#b2bec3"/>
          <text x="144" y="43" text-anchor="middle" font-size="14" fill="#fff">🔒</text>
          <text x="90" y="84" text-anchor="middle" font-size="13" font-weight="bold" fill="#594100">1まい ＝ 1ぽ（×1 こてい）</text>
          <text x="90" y="103" text-anchor="middle" font-size="11" font-weight="bold" fill="#7c4a00">て元の パネルの じゅんばんが カギ！</text>
        </svg>`;
    }
    if (diagramType === "ninja_energy") {
      return `
        <svg viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
          <rect x="6" y="6" width="168" height="108" rx="14" fill="#f7f1ff" stroke="#c7a8ff" stroke-width="2"/>
          <rect x="20" y="18" width="140" height="26" rx="13" fill="#8854d0"/>
          <text x="90" y="36" text-anchor="middle" font-size="12" font-weight="bold" fill="#fff">⚡ ブロックは ごうけい 4コ まで</text>
          <rect x="38" y="54" width="44" height="36" rx="8" fill="#00b894"/>
          <text x="60" y="74" text-anchor="middle" font-size="15" fill="#fff">↪️45°</text>
          <text x="90" y="76" text-anchor="middle" font-size="16" font-weight="bold" fill="#2f3542">＋</text>
          <rect x="98" y="54" width="44" height="36" rx="8" fill="#3b9eff"/>
          <text x="120" y="74" text-anchor="middle" font-size="15" fill="#fff">👣×4</text>
          <text x="90" y="107" text-anchor="middle" font-size="11" font-weight="bold" fill="#4b2980">2コで すっきり ゴールも できる！</text>
        </svg>`;
    }
    if (diagramType === "tall_multiplier") {
      return `
        <svg viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
          <rect x="6" y="6" width="168" height="108" rx="14" fill="#eefaff" stroke="#74b9ff" stroke-width="2"/>
          <rect x="34" y="14" width="44" height="92" rx="8" fill="#dff7cf" stroke="#6ab04c" stroke-width="2"/>
          <text x="56" y="32" text-anchor="middle" font-size="15">🚩</text>
          <text x="56" y="96" text-anchor="middle" font-size="16">🦀</text>
          <path d="M56 78 L56 40" stroke="#ff6348" stroke-width="4" stroke-linecap="round"/>
          <polygon points="56,36 50,46 62,46" fill="#ff6348"/>
          <rect x="92" y="34" width="68" height="36" rx="10" fill="#ff6348"/>
          <text x="126" y="57" text-anchor="middle" font-size="15" font-weight="bold" fill="#fff">➡️ ×6</text>
          <text x="125" y="92" text-anchor="middle" font-size="11" font-weight="bold" fill="#1e4ea8">ながい かわを</text>
          <text x="125" y="105" text-anchor="middle" font-size="11" font-weight="bold" fill="#1e4ea8">いっきに のぼろう！</text>
        </svg>`;
    }
    if (diagramType === "warp_relative") {
      return `
        <svg viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
          <rect x="6" y="6" width="168" height="108" rx="14" fill="#fff5fa" stroke="#f78fb3" stroke-width="2"/>
          <rect x="20" y="68" width="32" height="32" rx="7" fill="#dff7cf" stroke="#78c456" stroke-width="2"/>
          <rect x="74" y="18" width="32" height="82" rx="6" fill="#74b9ff" opacity="0.65"/>
          <text x="90" y="64" text-anchor="middle" font-size="14" fill="#ffffff" font-weight="bold">💧</text>
          <rect x="126" y="20" width="32" height="32" rx="7" fill="#fff3cd" stroke="#ffa801" stroke-width="2"/>
          <text x="36" y="90" text-anchor="middle" font-size="18">🧙</text>
          <text x="142" y="42" text-anchor="middle" font-size="16">🚩</text>
          <path d="M40 66 Q90 12 136 32" fill="none" stroke="#e84393" stroke-width="4" stroke-dasharray="5 4" stroke-linecap="round"/>
          <polygon points="140,34 129,26 132,37" fill="#e84393"/>
          <text x="90" y="109" text-anchor="middle" font-size="10.5" font-weight="bold" fill="#9c1458">さゆう・じょうげ を きめて ワープ！</text>
        </svg>`;
    }
    if (diagramType === "coord_absolute") {
      return `
        <svg viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
          <rect x="6" y="6" width="168" height="108" rx="14" fill="#eef8ff" stroke="#74b9ff" stroke-width="2"/>
          <line x1="20" y1="56" x2="160" y2="56" stroke="#ff9f1a" stroke-width="2.5"/>
          <line x1="90" y1="14" x2="90" y2="96" stroke="#0984e3" stroke-width="2.5"/>
          <circle cx="90" cy="56" r="10" fill="#fff3cd" stroke="#ffa801" stroke-width="2"/>
          <text x="90" y="60" text-anchor="middle" font-size="8.5" font-weight="bold" fill="#7c4a00">0,0</text>
          <text x="155" y="51" text-anchor="end" font-size="9" font-weight="bold" fill="#e67e22">X+</text>
          <text x="96" y="23" text-anchor="start" font-size="9" font-weight="bold" fill="#0984e3">Y+</text>
          <text x="48" y="42" text-anchor="middle" font-size="15">🔑</text>
          <text x="134" y="34" text-anchor="middle" font-size="15">🚩</text>
          <text x="42" y="84" text-anchor="middle" font-size="16">🚀</text>
          <path d="M46 72 L48 48 L124 34" fill="none" stroke="#00b894" stroke-width="2.5" stroke-dasharray="4 3"/>
          <text x="90" y="108" text-anchor="middle" font-size="10.5" font-weight="bold" fill="#065c9e">まんなか (0,0) の ざひょう (X, Y) へ！</text>
        </svg>`;
    }
    return `
      <svg viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
        <rect x="6" y="6" width="168" height="108" rx="14" fill="#fffdf2" stroke="#ffd32a" stroke-width="2"/>
        <rect x="22" y="22" width="38" height="38" rx="8" fill="#3b9eff"/>
        <text x="41" y="47" text-anchor="middle" font-size="18" fill="#fff">⬆️</text>
        <text x="68" y="46" text-anchor="middle" font-size="14" font-weight="bold" fill="#2f3542">＋</text>
        <rect x="76" y="22" width="38" height="38" rx="8" fill="#3b9eff"/>
        <text x="95" y="47" text-anchor="middle" font-size="18" fill="#fff">➡️</text>
        <text x="122" y="46" text-anchor="middle" font-size="14" font-weight="bold" fill="#2f3542">＋</text>
        <rect x="130" y="22" width="32" height="38" rx="8" fill="#ff9f1a"/>
        <text x="146" y="47" text-anchor="middle" font-size="16" fill="#fff">🦘</text>
        <text x="90" y="84" text-anchor="middle" font-size="12" font-weight="bold" fill="#2f3542">よこに ならべて ▶️うごかす！</text>
        <text x="90" y="103" text-anchor="middle" font-size="11" font-weight="bold" fill="#e67e22">「×1」で すすむ かずを ふやせるよ</text>
      </svg>`;
  }

  function generateShapeVoids(shapeKey, cols, rows) {
    const voids = [];
    if (shapeKey === "full") return voids;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (shapeKey === "lshape") {
          const cutX = Math.max(1, cols - 2);
          const cutY = Math.max(1, rows - 2);
          if (x < cutX && y < cutY) voids.push({ x, y });
        } else if (shapeKey === "bridge") {
          const midY = Math.floor(rows / 2);
          if (x > 0 && x < cols - 1 && y !== midY) voids.push({ x, y });
        } else if (shapeKey === "donut") {
          if (x > 0 && x < cols - 1 && y > 0 && y < rows - 1) voids.push({ x, y });
        }
      }
    }
    return voids;
  }

  function getStageDiscoveryCatalog(stage) {
    const catalog = [];
    const typesPresent = new Set((stage.tiles || []).map((t) => t.type));
    if (typesPresent.has("tree")) {
      catalog.push({ key: "tree_squirrel", icon: "🐿️", label: "りんごのきの リスさん（きに ちかづく）", tileType: "tree" });
      catalog.push({ key: "tree_golden", icon: "🍎", label: "ゴールデンりんご（きのそばで ジャンプ）", tileType: "tree" });
    }
    if (typesPresent.has("pond")) {
      catalog.push({ key: "pond_frog", icon: "🐸", label: "カエルのがっしょう（いけに はいる）", tileType: "pond" });
    }
    if (typesPresent.has("dandelion")) {
      catalog.push({ key: "dandelion_fluff", icon: "🌼", label: "わたげが ふわっ（たんぽぽで ジャンプか くるっ）", tileType: "dandelion" });
    }
    if (typesPresent.has("stump")) {
      catalog.push({ key: "stump_concert", icon: "🦉", label: "もりの おんがくかい（きりかぶで おとを ならす）", tileType: "stump" });
    }
    if (typesPresent.has("rainbow")) {
      catalog.push({ key: "rainbow_trail", icon: "🌈", label: "にじいろ あしあと（水たまりを とおる）", tileType: "rainbow" });
    }
    if (typesPresent.has("box")) {
      catalog.push({ key: "surprise_box", icon: "🎁", label: "びっくり箱の たから（はこを あける）", tileType: "box" });
    }
    if (catalog.length === 0) {
      catalog.push({ key: "free_arrange", icon: "✨", label: "アクションで おはなや おんぷを だそう！", tileType: null });
    }
    return catalog;
  }

  // ==================== 座標軸・カギ共通ヘルパー（本編互換） ====================
  function shouldShowCoords(stage, charId = stage && stage.defaultChar) {
    if (!stage) return false;
    const prof = CHARACTER_PROFILES[charId];
    return Boolean(stage.showCoords || (prof && prof.showCoords));
  }

  function getCoordOrigin(stage) {
    return {
      ox: Math.floor((stage.cols || 5) / 2),
      oy: Math.floor((stage.rows || 5) / 2),
    };
  }

  function gridToCoord(stage, gx, gy) {
    const { ox, oy } = getCoordOrigin(stage);
    return { cx: gx - ox, cy: oy - gy };
  }

  function coordToGrid(stage, cx, cy) {
    const { ox, oy } = getCoordOrigin(stage);
    return { gx: ox + cx, gy: oy - cy };
  }

  function getCoordBounds(stage) {
    const cols = stage.cols || 5;
    const rows = stage.rows || 5;
    const { ox, oy } = getCoordOrigin(stage);
    return {
      minX: -ox,
      maxX: cols - 1 - ox,
      minY: oy - (rows - 1),
      maxY: oy,
    };
  }

  function formatSigned(n) {
    return n > 0 ? `+${n}` : String(n);
  }

  function getStageKeyTiles(stage) {
    return ((stage && stage.tiles) || []).filter((t) => t.type === "key");
  }

  function renderCoordAxesInto(shellEl, yAxisEl, xAxisEl, cornerEl, stage, show) {
    if (shellEl) shellEl.classList.toggle("has-coords", show);
    if (yAxisEl) yAxisEl.classList.toggle("hidden", !show);
    if (xAxisEl) xAxisEl.classList.toggle("hidden", !show);
    if (cornerEl) cornerEl.classList.toggle("hidden", !show);
    if (!show || !stage) return;

    const { ox, oy } = getCoordOrigin(stage);
    if (yAxisEl) {
      yAxisEl.innerHTML = "";
      for (let gy = 0; gy < stage.rows; gy++) {
        const cy = oy - gy;
        const tick = document.createElement("span");
        tick.className = `coord-tick ${cy === 0 ? "tick-zero" : ""}`;
        tick.dataset.coordY = String(cy);
        tick.textContent = formatSigned(cy);
        yAxisEl.appendChild(tick);
      }
    }
    if (xAxisEl) {
      xAxisEl.innerHTML = "";
      for (let gx = 0; gx < stage.cols; gx++) {
        const cx = gx - ox;
        const tick = document.createElement("span");
        tick.className = `coord-tick ${cx === 0 ? "tick-zero" : ""}`;
        tick.dataset.coordX = String(cx);
        tick.textContent = formatSigned(cx);
        xAxisEl.appendChild(tick);
      }
    }
  }

  function setCoordAxisHoverInto(xAxisEl, yAxisEl, cx, cy, active) {
    if (xAxisEl) {
      const xt = xAxisEl.querySelector(`.coord-tick[data-coord-x="${cx}"]`);
      if (xt) xt.classList.toggle("tick-hover", active);
    }
    if (yAxisEl) {
      const yt = yAxisEl.querySelector(`.coord-tick[data-coord-y="${cy}"]`);
      if (yt) yt.classList.toggle("tick-hover", active);
    }
  }

  // ==================== データ正規化＆テンプレート ====================
  function clampInt(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.round(n)));
  }

  function normalizeDir(deg) {
    const raw = Number(deg) || 0;
    const snapped = Math.round(raw / 45) * 45;
    return ((snapped % 360) + 360) % 360;
  }

  function createDefaultStage(id, title = "あたらしい コース", charId = "piyo") {
    const prof = CHARACTER_PROFILES[charId] || CHARACTER_PROFILES.piyo;
    return {
      id,
      title,
      cols: 5,
      rows: 5,
      defaultChar: prof.id,
      allowCharSwitch: false,
      showCoords: Boolean(prof.showCoords),
      targetBlocks: 4,
      maxMultiplier: 4,
      maxTotalBlocks: prof.id === "ninja" ? 4 : null,
      startDir: 0,
      blockLimits: {},
      intro: `${prof.icon} ${prof.name}と 🚩ゴール を めざそう！`,
      hintExtra: "🌼たんぽぽ で 🦘ジャンプ してみよう！",
      start: { x: 0, y: 4 },
      goal: { x: 4, y: 0 },
      voidCells: [],
      tiles: [{ x: 2, y: 2, type: "dandelion" }],
    };
  }

  function createDefaultSlide(type = "dialogue", charId = "piyo") {
    const prof = CHARACTER_PROFILES[charId] || CHARACTER_PROFILES.piyo;
    if (type === "guide") {
      const defaultDiagramByChar = {
        warp: "warp_relative",
        astro: "coord_absolute",
        robo: "robo_turn90",
        kani: "crab_sidewalk",
        ninja: "ninja_energy",
      };
      return {
        type: "guide",
        title: "あそびかた：ポイントを チェックしよう！",
        diagramType: defaultDiagramByChar[prof.id] || "cardinal_intro",
        featuredBlocks: prof.moveBlocks.slice(0, 3),
        points: [
          "ブロックを よこに ならべて ▶️うごかす を おそう！",
          "🚩ゴール を めざして すすもう！",
        ],
      };
    }
    return {
      type: "dialogue",
      speaker: prof.id,
      speakerName: prof.speakerName,
      title: "ようこそ！",
      text: "いっしょに 🚩ゴール を めざそう！",
    };
  }

  function createDefaultScene(kind, levelNum = 1, charId = "piyo", title = "あたらしい レベル") {
    const prof = CHARACTER_PROFILES[charId] || CHARACTER_PROFILES.piyo;
    if (kind === "review") {
      return {
        tag: `🎊 レベル${levelNum} ふりかえりのおはなし`,
        showSummarySlide: true,
        slides: [
          {
            type: "dialogue",
            speaker: prof.id,
            speakerName: prof.speakerName,
            title: `レベル${levelNum} クリア おめでとう！`,
            text: `『${title}』の もんだいを ばっちり ゴールできたね！\nまだ とっていない スタンプや ひみつ が あったら、あとから また ちょうせんできるよ。`,
          },
        ],
      };
    }
    return {
      tag: `📖 レベル${levelNum} はじまりのおはなし`,
      slides: [
        {
          type: "dialogue",
          speaker: prof.id,
          speakerName: prof.speakerName,
          title: `${title}へ ようこそ！`,
          text: `${prof.icon} ${prof.name}と いっしょに 🚩ゴールを めざそう！`,
        },
        createDefaultSlide("guide", prof.id),
      ],
    };
  }

  function normalizeStage(raw, idx = 0) {
    const cols = clampInt(raw && raw.cols, 3, 10, 5);
    const rows = clampInt(raw && raw.rows, 3, 10, 5);
    const defaultChar = raw && CHARACTER_PROFILES[raw.defaultChar] ? raw.defaultChar : "piyo";
    const start = {
      x: clampInt(raw && raw.start && raw.start.x, 0, cols - 1, 0),
      y: clampInt(raw && raw.start && raw.start.y, 0, rows - 1, rows - 1),
    };
    const goal = {
      x: clampInt(raw && raw.goal && raw.goal.x, 0, cols - 1, cols - 1),
      y: clampInt(raw && raw.goal && raw.goal.y, 0, rows - 1, 0),
    };
    const blockLimits = {};
    if (raw && raw.blockLimits && typeof raw.blockLimits === "object") {
      BLOCK_ORDER.forEach((b) => {
        if (Object.prototype.hasOwnProperty.call(raw.blockLimits, b)) {
          const v = raw.blockLimits[b];
          if (typeof v === "number" && Number.isFinite(v) && v >= 0) {
            blockLimits[b] = Math.round(v);
          }
        }
      });
    }
    const voidCells = Array.isArray(raw && raw.voidCells)
      ? raw.voidCells
          .filter((v) => v && Number.isFinite(Number(v.x)) && Number.isFinite(Number(v.y)))
          .map((v) => ({ x: Number(v.x), y: Number(v.y) }))
      : [];
    const tiles = Array.isArray(raw && raw.tiles)
      ? raw.tiles
          .filter((t) => t && TILE_META[t.type] && Number.isFinite(Number(t.x)) && Number.isFinite(Number(t.y)))
          .map((t) => ({ x: Number(t.x), y: Number(t.y), type: t.type }))
      : [];

    return {
      id: typeof (raw && raw.id) === "string" ? raw.id : `stage${idx + 1}`,
      title: typeof (raw && raw.title) === "string" ? raw.title : `もんだい ${idx + 1}`,
      cols,
      rows,
      defaultChar,
      allowCharSwitch: Boolean(raw && raw.allowCharSwitch),
      showCoords: Boolean(raw && raw.showCoords),
      targetBlocks: clampInt(raw && raw.targetBlocks, 1, 16, 4),
      maxMultiplier: Number(raw && raw.maxMultiplier) === 1 ? 1 : 4,
      maxTotalBlocks:
        raw && typeof raw.maxTotalBlocks === "number" && Number.isFinite(raw.maxTotalBlocks)
          ? clampInt(raw.maxTotalBlocks, 1, 16, 4)
          : null,
      startDir: normalizeDir(raw && raw.startDir),
      blockLimits,
      intro: typeof (raw && raw.intro) === "string" ? raw.intro : "",
      hintExtra: typeof (raw && raw.hintExtra) === "string" ? raw.hintExtra : "",
      start,
      goal,
      voidCells,
      tiles,
    };
  }

  function normalizeSlide(raw) {
    if (raw && raw.type === "guide") {
      const validDiagram = DIAGRAM_TYPES.some((d) => d.id === raw.diagramType)
        ? raw.diagramType
        : "cardinal_intro";
      return {
        type: "guide",
        title: typeof raw.title === "string" ? raw.title : "",
        diagramType: validDiagram,
        featuredBlocks: Array.isArray(raw.featuredBlocks)
          ? raw.featuredBlocks.filter((b) => Boolean(BLOCK_META[b]))
          : [],
        points: Array.isArray(raw.points) ? raw.points.map((p) => String(p ?? "")) : [],
      };
    }
    const speaker = raw && CHARACTER_PROFILES[raw.speaker] ? raw.speaker : "piyo";
    return {
      type: "dialogue",
      speaker,
      speakerName:
        typeof (raw && raw.speakerName) === "string"
          ? raw.speakerName
          : CHARACTER_PROFILES[speaker].speakerName,
      title: typeof (raw && raw.title) === "string" ? raw.title : "",
      text: typeof (raw && raw.text) === "string" ? raw.text : "",
    };
  }

  function normalizeScene(raw, isReview = false) {
    if (!raw || typeof raw !== "object") return null;
    const out = {
      tag: typeof raw.tag === "string" ? raw.tag : "",
      slides: Array.isArray(raw.slides) ? raw.slides.map(normalizeSlide) : [],
    };
    if (isReview) {
      out.showSummarySlide = raw.showSummarySlide !== false;
    }
    return out;
  }

  function normalizeLevel(raw, idx = 0) {
    const heroChar = raw && CHARACTER_PROFILES[raw.heroChar] ? raw.heroChar : "piyo";
    const accentColor =
      typeof (raw && raw.accentColor) === "string" && /^#[0-9a-fA-F]{6}$/.test(raw.accentColor)
        ? raw.accentColor
        : ACCENT_BY_CHAR[heroChar] || "#ffbe0b";
    return {
      id: typeof (raw && raw.id) === "string" ? raw.id : `level${idx + 1}`,
      levelNum: clampInt(raw && raw.levelNum, 1, 99, idx + 1),
      title: typeof (raw && raw.title) === "string" ? raw.title : `レベル ${idx + 1}`,
      subtitle: typeof (raw && raw.subtitle) === "string" ? raw.subtitle : "",
      heroChar,
      accentColor,
      stageIds: Array.isArray(raw && raw.stageIds) ? raw.stageIds.map((id) => String(id)) : [],
      introScene: normalizeScene(raw && raw.introScene, false),
      reviewScene: normalizeScene(raw && raw.reviewScene, true),
    };
  }

  function serializeStage(stage) {
    const limitEntries = BLOCK_ORDER.filter((k) =>
      stage.blockLimits && typeof stage.blockLimits[k] === "number" && stage.blockLimits[k] >= 0
    ).map((k) => [k, stage.blockLimits[k]]);
    const blockLimits = limitEntries.length > 0 ? Object.fromEntries(limitEntries) : null;

    const out = {
      id: stage.id,
      title: stage.title,
      cols: stage.cols,
      rows: stage.rows,
      defaultChar: stage.defaultChar,
    };
    if (stage.allowCharSwitch) {
      out.allowCharSwitch = true;
    }
    if (stage.showCoords) {
      out.showCoords = true;
    }
    out.startDir = stage.startDir || 0;
    out.targetBlocks = stage.targetBlocks;
    out.maxMultiplier = stage.maxMultiplier;
    if (typeof stage.maxTotalBlocks === "number") {
      out.maxTotalBlocks = stage.maxTotalBlocks;
    }
    out.blockLimits = blockLimits;
    out.intro = stage.intro;
    out.hintExtra = stage.hintExtra;
    out.start = { x: stage.start.x, y: stage.start.y };
    out.goal = { x: stage.goal.x, y: stage.goal.y };
    out.voidCells = (stage.voidCells || []).map((v) => ({ x: v.x, y: v.y }));
    out.tiles = (stage.tiles || []).map((t) => ({ x: t.x, y: t.y, type: t.type }));
    return out;
  }

  function serializeScene(scene, isReview = false) {
    if (!scene) return null;
    const out = {
      tag: scene.tag || "",
    };
    if (isReview) {
      out.showSummarySlide = scene.showSummarySlide !== false;
    }
    out.slides = (scene.slides || []).map((s) => {
      if (s.type === "guide") {
        return {
          type: "guide",
          title: s.title || "",
          diagramType: s.diagramType || "cardinal_intro",
          featuredBlocks: [...(s.featuredBlocks || [])],
          points: [...(s.points || [])],
        };
      }
      return {
        type: "dialogue",
        speaker: s.speaker || "piyo",
        speakerName: s.speakerName || "",
        title: s.title || "",
        text: s.text || "",
      };
    });
    return out;
  }

  function buildExportStagesJson() {
    return {
      version: 1,
      stages: state.stagesData.stages.map(serializeStage),
    };
  }

  function buildExportScenarioJson() {
    return {
      version: 2,
      progressionMode: state.scenarioData.progressionMode || "step-up",
      levels: state.scenarioData.levels.map((lv) => ({
        id: lv.id,
        levelNum: lv.levelNum,
        title: lv.title,
        subtitle: lv.subtitle,
        heroChar: lv.heroChar,
        accentColor: lv.accentColor,
        stageIds: [...(lv.stageIds || [])],
        introScene: serializeScene(lv.introScene, false),
        reviewScene: serializeScene(lv.reviewScene, true),
      })),
    };
  }

  // ==================== アプリケーション状態 ====================
  const state = {
    stagesData: { version: 1, stages: [] },
    scenarioData: { version: 2, progressionMode: "step-up", levels: [] },
    selection: { kind: "level", levelIndex: 0, problemIndex: 0 }, // | { kind: "orphanStage", stageId } | null
    activeTab: "stage", // "stage" | "playtest" | "scenario"
    scenarioSubTab: "intro", // "intro" | "review"
    selectedSlideIndex: 0,
    previewSlideIndex: 0,
    paintTool: "start",
    showCoords: true,
    showBfsPath: true,
    syncStageId: true,
    isDirty: false,
    dataDirHandle: null,
    sceneCache: new WeakMap(),
    history: {
      past: [],
      future: [],
      max: 60,
      textBatchKey: null,
      textBatchTimer: null,
    },
    validation: {
      errors: [],
      warnings: [],
    },
    playtest: {
      characterId: "piyo",
      tileScalePercent: 100,
      tilePx: 60,
      fastSpeed: false,
      isRunning: false,
      runToken: 0,
      insertIndex: null,
      programsByStageId: {},
      stamps: { goal: false, clean: false, discovery: false, arrange: false },
      discoveries: new Set(),
      charPos: { x: 0, y: 0 },
      charDir: 0,
      charVisualDeg: 0,
      rainbowMode: false,
      collectedKeys: new Set(),
    },
  };

  // ==================== DOM 参照 ====================
  const $ = (id) => document.getElementById(id);
  const dom = {
    dataStatusBadge: $("data-status-badge"),
    folderStatusBadge: $("folder-status-badge"),
    dirtyBadge: $("dirty-badge"),
    btnUndo: $("btn-undo"),
    btnRedo: $("btn-redo"),
    btnConnectFolder: $("btn-connect-folder"),
    btnSaveFolder: $("btn-save-folder"),
    dropdownWrap: $("download-dropdown"),
    btnDownloadMenu: $("btn-download-menu"),
    downloadMenuList: $("download-menu-list"),
    btnDlStages: $("btn-dl-stages"),
    btnDlScenario: $("btn-dl-scenario"),
    btnDlBoth: $("btn-dl-both"),
    btnImportJson: $("btn-import-json"),
    fileImportInput: $("file-import-input"),
    btnOpenJsonModal: $("btn-open-json-modal"),
    btnOpenValidation: $("btn-open-validation"),
    validationSummaryBadge: $("validation-summary-badge"),

    fileModeBanner: $("file-mode-banner"),
    btnBannerFolder: $("btn-banner-folder"),
    btnBannerImport: $("btn-banner-import"),
    btnBannerClose: $("btn-banner-close"),

    levelCountBadge: $("level-count-badge"),
    btnAddLevelWithScene: $("btn-add-level-with-scene"),
    btnAddLevelPlain: $("btn-add-level-plain"),
    levelTreeList: $("level-tree-list"),
    orphanCountBadge: $("orphan-count-badge"),
    btnAddOrphanStage: $("btn-add-orphan-stage"),
    orphanStageList: $("orphan-stage-list"),
    inputProgressionMode: $("input-progression-mode"),

    selectionKindBadge: $("selection-kind-badge"),
    selectionTitleText: $("selection-title-text"),
    selectionIdCode: $("selection-id-code"),
    tabBtnStage: $("tab-btn-stage"),
    tabBtnPlaytest: $("tab-btn-playtest"),
    tabBtnScenario: $("tab-btn-scenario"),

    emptySelectionCard: $("empty-selection-card"),
    missingStageCard: $("missing-stage-card"),
    missingStageIdLabel: $("missing-stage-id-label"),
    btnCreateMissingStage: $("btn-create-missing-stage"),
    btnJumpToScenarioLink: $("btn-jump-to-scenario-link"),

    panelStage: $("panel-stage"),
    panelPlaytest: $("panel-playtest"),
    panelScenario: $("panel-scenario"),

    // パネル1: 盤面＆問題
    chkShowCoords: $("chk-show-coords"),
    hoverCoordLabel: $("hover-coord-label"),
    paintTools: document.querySelectorAll(".paint-tool-btn"),
    btnEdColsDec: $("btn-ed-cols-dec"),
    edColsVal: $("ed-cols-val"),
    btnEdColsInc: $("btn-ed-cols-inc"),
    btnEdRowsDec: $("btn-ed-rows-dec"),
    edRowsVal: $("ed-rows-val"),
    btnEdRowsInc: $("btn-ed-rows-inc"),
    sizePresetBtns: document.querySelectorAll(".size-preset-btn"),
    shapePresetBtns: document.querySelectorAll(".shape-preset-btn"),
    edCoordShell: $("ed-coord-shell"),
    edCoordYAxis: $("ed-coord-y-axis"),
    edCoordXAxis: $("ed-coord-x-axis"),
    edCoordCorner: $("ed-coord-corner"),
    stageEditorBoard: $("stage-editor-board"),
    reachStatusBadge: $("reach-status-badge"),
    reachDetailText: $("reach-detail-text"),
    chkShowBfs: $("chk-show-bfs"),
    stageDiscoveryCount: $("stage-discovery-count"),
    stageDiscoveryPreview: $("stage-discovery-preview"),

    inputStageId: $("input-stage-id"),
    chkSyncStageId: $("chk-sync-stage-id"),
    inputStageTitle: $("input-stage-title"),
    chkAllowCharSwitch: $("chk-allow-char-switch"),
    chkStageShowCoords: $("chk-stage-show-coords"),
    stageCharBtns: document.querySelectorAll("#stage-char-selector .char-card"),
    stageDirBtns: document.querySelectorAll("#stage-dir-picker .dir-btn"),
    dirCenterLabel: $("dir-center-label"),
    inputTargetBlocks: $("input-target-blocks"),
    stageMultBtns: document.querySelectorAll("#stage-multiplier-selector .seg-btn"),
    effectiveMaxMultNote: $("effective-max-mult-note"),
    chkTotalLimit: $("chk-total-limit"),
    inputTotalLimit: $("input-total-limit"),
    ninjaLimitNote: $("ninja-limit-note"),
    blockLimitsGrid: $("block-limits-grid"),
    btnResetBlockLimits: $("btn-reset-block-limits"),
    inputStageIntro: $("input-stage-intro"),
    previewNarratorFace: $("preview-narrator-face"),
    previewNarratorIntro: $("preview-narrator-intro"),
    inputStageHintExtra: $("input-stage-hint-extra"),
    previewNarratorHint: $("preview-narrator-hint"),

    // パネル2: ミニ試走
    ptCharBtns: document.querySelectorAll(".pt-char-btn"),
    btnPtResetChar: $("btn-pt-reset-char"),
    btnPtSpeed: $("btn-pt-speed"),
    btnPtSound: $("btn-pt-sound"),
    ptNarratorFace: $("pt-narrator-face"),
    ptNarratorText: $("pt-narrator-text"),
    ptBoardSizeLabel: $("pt-board-size-label"),
    ptHeadingBadge: $("pt-heading-badge"),
    ptHeadingText: $("pt-heading-text"),
    ptKeyBadge: $("pt-key-badge"),
    ptKeyText: $("pt-key-text"),
    ptScaleDown: $("pt-scale-down"),
    ptScaleReset: $("pt-scale-reset"),
    ptScaleUp: $("pt-scale-up"),
    ptCoordShell: $("pt-coord-shell"),
    ptCoordYAxis: $("pt-coord-y-axis"),
    ptCoordXAxis: $("pt-coord-x-axis"),
    ptCoordCorner: $("pt-coord-corner"),
    ptGridWrapper: $("pt-grid-wrapper"),
    ptGridBoard: $("pt-grid-board"),
    ptFxLayer: $("pt-fx-layer"),
    ptCharSprite: $("pt-char-sprite"),
    ptDiscoveryToast: $("pt-discovery-toast"),
    ptConfettiLayer: $("pt-confetti-layer"),
    ptStageGoalInfo: $("pt-stage-goal-info"),
    ptStampSlots: {
      goal: $("pt-stamp-goal"),
      clean: $("pt-stamp-clean"),
      discovery: $("pt-stamp-discovery"),
      arrange: $("pt-stamp-arrange"),
    },
    ptDiscoveryCount: $("pt-discovery-count"),
    ptDiscoveryList: $("pt-discovery-list"),
    ptTotalLimitBadge: $("pt-total-limit-badge"),
    ptTotalRemaining: $("pt-total-remaining"),
    ptTotalMax: $("pt-total-max"),
    ptRailScrollArea: $("pt-rail-scroll-area"),
    ptProgramRail: $("pt-program-rail"),
    ptRailDropHint: $("pt-rail-drop-hint"),
    ptBtnRun: $("pt-btn-run"),
    ptBtnReset: $("pt-btn-reset"),
    ptBtnClear: $("pt-btn-clear"),
    ptPaletteMoveGroup: $("pt-palette-move-group"),
    ptPaletteBlocks: document.querySelectorAll(".pt-palette-block"),

    // パネル3: レベル＆シナリオ
    orphanScenarioNotice: $("orphan-scenario-notice"),
    btnPromoteIntoLevel: $("btn-promote-into-level"),
    btnPromoteWithScene: $("btn-promote-with-scene"),
    btnPromotePlain: $("btn-promote-plain"),
    scenarioEditorBody: $("scenario-editor-body"),
    inputLevelId: $("input-level-id"),
    inputLevelNum: $("input-level-num"),
    inputLevelTitle: $("input-level-title"),
    inputLevelSubtitle: $("input-level-subtitle"),
    levelHeroBtns: document.querySelectorAll("#level-hero-picker .speaker-card"),
    inputLevelAccent: $("input-level-accent"),
    accentSwatchBtns: document.querySelectorAll("#accent-swatch-row .accent-swatch"),
    levelProblemsList: $("level-problems-list"),
    selectAddExistingStage: $("select-add-existing-stage"),
    btnAddExistingStageToLevel: $("btn-add-existing-stage-to-level"),
    btnCreateStageInLevel: $("btn-create-stage-in-level"),

    btnSceneIntro: $("btn-scene-intro"),
    btnSceneClear: $("btn-scene-clear"),
    chkSceneEnabled: $("chk-scene-enabled"),
    sceneEnabledText: $("scene-enabled-text"),
    sceneDisabledCard: $("scene-disabled-card"),
    btnEnableSceneQuick: $("btn-enable-scene-quick"),
    sceneEnabledCard: $("scene-enabled-card"),
    rowShowSummarySlide: $("row-show-summary-slide"),
    chkShowSummarySlide: $("chk-show-summary-slide"),
    inputSceneTag: $("input-scene-tag"),
    btnAutoSceneTag: $("btn-auto-scene-tag"),
    btnAddDialogueSlide: $("btn-add-dialogue-slide"),
    btnAddGuideSlide: $("btn-add-guide-slide"),
    slideList: $("slide-list"),
    slideEditorForm: $("slide-editor-form"),
    slideFormBadge: $("slide-form-badge"),
    btnToggleSlideType: $("btn-toggle-slide-type"),
    slideDialogueFields: $("slide-dialogue-fields"),
    speakerCards: document.querySelectorAll("#slide-speaker-picker .speaker-card"),
    inputDialogueSpeakerName: $("input-dialogue-speaker-name"),
    btnAutoSpeakerName: $("btn-auto-speaker-name"),
    inputDialogueTitle: $("input-dialogue-title"),
    emojiQuickBar: $("emoji-quick-bar"),
    inputDialogueText: $("input-dialogue-text"),
    slideGuideFields: $("slide-guide-fields"),
    inputGuideTitle: $("input-guide-title"),
    guideDiagramPicker: $("guide-diagram-picker"),
    guideFeaturedBlocks: $("guide-featured-blocks"),
    btnAddGuidePoint: $("btn-add-guide-point"),
    guidePointsList: $("guide-points-list"),

    levelCardPreview: $("level-card-preview"),
    previewLevelBadge: $("preview-level-badge"),
    previewSlideCounter: $("preview-slide-counter"),
    storyPreviewWarning: $("story-preview-warning"),
    storyPreviewTag: $("story-preview-tag"),
    storyPreviewBody: $("story-preview-body"),
    btnPreviewPrev: $("btn-preview-prev"),
    storyPreviewDots: $("story-preview-dots"),
    btnPreviewNext: $("btn-preview-next"),

    // モーダル＆トースト
    validationModal: $("validation-modal"),
    btnValidationClose: $("btn-validation-close"),
    btnValidationOk: $("btn-validation-ok"),
    validationModalBody: $("validation-modal-body"),

    jsonModal: $("json-modal"),
    btnJsonClose: $("btn-json-close"),
    btnJsonTabStages: $("btn-json-tab-stages"),
    btnJsonTabScenario: $("btn-json-tab-scenario"),
    jsonModalTextarea: $("json-modal-textarea"),
    jsonModalStatus: $("json-modal-status"),
    btnJsonCopy: $("btn-json-copy"),
    btnJsonDownloadCurrent: $("btn-json-download-current"),
    btnJsonApply: $("btn-json-apply"),

    editorToast: $("editor-toast"),
  };

  // ==================== 選択・検索ヘルパー ====================
  function findStageById(id) {
    return state.stagesData.stages.find((s) => s.id === id) || null;
  }

  function getSelectedLevel() {
    if (!state.selection || state.selection.kind !== "level") return null;
    return state.scenarioData.levels[state.selection.levelIndex] || null;
  }

  function getSelectedStageId() {
    if (!state.selection) return null;
    if (state.selection.kind === "orphanStage") return state.selection.stageId;
    const lv = getSelectedLevel();
    if (!lv || !Array.isArray(lv.stageIds) || lv.stageIds.length === 0) return null;
    const pIdx = state.selection.problemIndex;
    if (pIdx === null || pIdx === undefined) return lv.stageIds[0] || null;
    return lv.stageIds[pIdx] || null;
  }

  function getSelectedStage() {
    const id = getSelectedStageId();
    return id ? findStageById(id) : null;
  }

  function getOrphanStages() {
    const usedIds = new Set();
    state.scenarioData.levels.forEach((lv) => {
      (lv.stageIds || []).forEach((sid) => usedIds.add(sid));
    });
    return state.stagesData.stages.filter((s) => !usedIds.has(s.id));
  }

  function generateUniqueStageId(base = "stage") {
    const existing = new Set(state.stagesData.stages.map((s) => s.id));
    let n = state.stagesData.stages.length + 1;
    while (existing.has(`${base}${n}`)) n++;
    return `${base}${n}`;
  }

  function generateUniqueLevelId(base = "level") {
    const existing = new Set(state.scenarioData.levels.map((l) => l.id));
    let n = state.scenarioData.levels.length + 1;
    while (existing.has(`${base}${n}`)) n++;
    return `${base}${n}`;
  }

  function ensureSelectionValid() {
    if (state.selection) {
      if (state.selection.kind === "level") {
        const lv = state.scenarioData.levels[state.selection.levelIndex];
        if (lv) {
          if (lv.stageIds.length === 0) {
            state.selection.problemIndex = null;
          } else if (
            state.selection.problemIndex === null ||
            state.selection.problemIndex < 0 ||
            state.selection.problemIndex >= lv.stageIds.length
          ) {
            state.selection.problemIndex = 0;
          }
          return;
        }
      } else if (state.selection.kind === "orphanStage") {
        if (findStageById(state.selection.stageId)) return;
      }
    }
    if (state.scenarioData.levels.length > 0) {
      const firstLv = state.scenarioData.levels[0];
      state.selection = {
        kind: "level",
        levelIndex: 0,
        problemIndex: firstLv.stageIds.length > 0 ? 0 : null,
      };
    } else if (state.stagesData.stages.length > 0) {
      state.selection = { kind: "orphanStage", stageId: state.stagesData.stages[0].id };
    } else {
      state.selection = null;
    }
  }

  let toastTimer = null;
  function showToast(msg) {
    dom.editorToast.textContent = msg;
    dom.editorToast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => dom.editorToast.classList.add("hidden"), 2800);
  }

  // ==================== Undo / Redo 履歴管理 ====================
  function cloneJson(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function captureSnapshot() {
    return {
      stagesData: cloneJson(state.stagesData),
      scenarioData: cloneJson(state.scenarioData),
      selection: state.selection ? { ...state.selection } : null,
      scenarioSubTab: state.scenarioSubTab,
      selectedSlideIndex: state.selectedSlideIndex,
    };
  }

  function restoreSnapshot(snap) {
    state.stagesData = cloneJson(snap.stagesData);
    state.scenarioData = cloneJson(snap.scenarioData);
    state.selection = snap.selection ? { ...snap.selection } : null;
    state.scenarioSubTab = snap.scenarioSubTab || "intro";
    state.selectedSlideIndex = snap.selectedSlideIndex || 0;
    state.previewSlideIndex = state.selectedSlideIndex;
    ensureSelectionValid();
    setDirty(true);
    playtestStopAndReset(true);
    renderAll();
  }

  function clearTextBatch() {
    state.history.textBatchKey = null;
    if (state.history.textBatchTimer) {
      clearTimeout(state.history.textBatchTimer);
      state.history.textBatchTimer = null;
    }
  }

  function pushSnapshotToPast(snap) {
    state.history.past.push(snap);
    if (state.history.past.length > state.history.max) {
      state.history.past.shift();
    }
    state.history.future = [];
    updateHistoryButtons();
  }

  function pushHistory() {
    clearTextBatch();
    pushSnapshotToPast(captureSnapshot());
    setDirty(true);
  }

  function beginTextHistoryBatch(groupKey) {
    if (state.history.textBatchKey !== groupKey) {
      pushSnapshotToPast(captureSnapshot());
      state.history.textBatchKey = groupKey;
    }
    setDirty(true);
    if (state.history.textBatchTimer) clearTimeout(state.history.textBatchTimer);
    state.history.textBatchTimer = setTimeout(() => {
      state.history.textBatchKey = null;
      state.history.textBatchTimer = null;
    }, 650);
  }

  function undo() {
    clearTextBatch();
    if (state.history.past.length === 0) return;
    const prev = state.history.past.pop();
    state.history.future.push(captureSnapshot());
    restoreSnapshot(prev);
    updateHistoryButtons();
    showToast("↩️ 元に戻しました");
  }

  function redo() {
    clearTextBatch();
    if (state.history.future.length === 0) return;
    const next = state.history.future.pop();
    state.history.past.push(captureSnapshot());
    restoreSnapshot(next);
    updateHistoryButtons();
    showToast("↪️ やり直しました");
  }

  function updateHistoryButtons() {
    dom.btnUndo.disabled = state.history.past.length === 0;
    dom.btnRedo.disabled = state.history.future.length === 0;
  }

  function setDirty(flag) {
    state.isDirty = flag;
    dom.dirtyBadge.classList.toggle("hidden", !flag);
  }

  // ==================== BFS 到達チェック & 整合性バリデーション ====================
  function isVoidCell(stage, x, y) {
    return Array.isArray(stage.voidCells) && stage.voidCells.some((v) => v.x === x && v.y === y);
  }

  function isRockCell(stage, x, y) {
    return Array.isArray(stage.tiles) && stage.tiles.some((t) => t.x === x && t.y === y && t.type === "rock");
  }

  function isPassable(stage, x, y) {
    if (x < 0 || x >= stage.cols || y < 0 || y >= stage.rows) return false;
    if (isVoidCell(stage, x, y) && !(stage.start.x === x && stage.start.y === y)) return false;
    if (isRockCell(stage, x, y)) return false;
    return true;
  }

  function analyzeStageReachability(stage) {
    const profile = CHARACTER_PROFILES[stage.defaultChar] || CHARACTER_PROFILES.piyo;
    const keyTiles = getStageKeyTiles(stage);

    if (profile.isWarp) {
      const unreachableKeys = keyTiles.filter((k) => !isPassable(stage, k.x, k.y));
      const startOk = isPassable(stage, stage.start.x, stage.start.y);
      const goalOk = isPassable(stage, stage.goal.x, stage.goal.y);
      const goalReachable = startOk && goalOk && unreachableKeys.length === 0;

      const path = [];
      if (goalReachable) {
        let cur = { x: stage.start.x, y: stage.start.y };
        path.push({ ...cur });
        const remaining = [...keyTiles];
        while (remaining.length > 0) {
          remaining.sort(
            (a, b) =>
              Math.abs(a.x - cur.x) + Math.abs(a.y - cur.y) - (Math.abs(b.x - cur.x) + Math.abs(b.y - cur.y))
          );
          const nextKey = remaining.shift();
          if (nextKey.x !== cur.x || nextKey.y !== cur.y) {
            cur = { x: nextKey.x, y: nextKey.y };
            path.push({ ...cur });
          }
        }
        if (stage.goal.x !== cur.x || stage.goal.y !== cur.y) {
          path.push({ x: stage.goal.x, y: stage.goal.y });
        }
      }

      const unreachableTiles = (stage.tiles || []).filter((t) => {
        if (t.type === "rock" || t.type === "key") return false;
        if (t.type === "tree") {
          const adj = [
            { x: t.x, y: t.y },
            { x: t.x + 1, y: t.y },
            { x: t.x - 1, y: t.y },
            { x: t.x, y: t.y + 1 },
            { x: t.x, y: t.y - 1 },
          ];
          return !adj.some((p) => isPassable(stage, p.x, p.y));
        }
        return !isPassable(stage, t.x, t.y);
      });

      return {
        allowDiag: false,
        isWarp: true,
        goalReachable,
        steps: goalReachable ? Math.max(0, path.length - 1) : -1,
        path,
        keyCount: keyTiles.length,
        unreachableKeys,
        unreachableTiles,
      };
    }

    const allowDiag = Boolean(profile.allowDiagonal);
    const dirs = allowDiag
      ? Object.values(DIR_INFO).map((d) => ({ dx: d.dx, dy: d.dy }))
      : [
          { dx: 0, dy: -1 },
          { dx: 0, dy: 1 },
          { dx: -1, dy: 0 },
          { dx: 1, dy: 0 },
        ];

    const startKey = `${stage.start.x},${stage.start.y}`;
    const goalKey = `${stage.goal.x},${stage.goal.y}`;
    const visited = new Set([startKey]);
    const parent = new Map();
    const queue = [{ x: stage.start.x, y: stage.start.y }];

    while (queue.length > 0) {
      const cur = queue.shift();
      for (const d of dirs) {
        const nx = cur.x + d.dx;
        const ny = cur.y + d.dy;
        const key = `${nx},${ny}`;
        if (visited.has(key)) continue;
        if (!isPassable(stage, nx, ny)) continue;
        visited.add(key);
        parent.set(key, `${cur.x},${cur.y}`);
        queue.push({ x: nx, y: ny });
      }
    }

    const unreachableKeys = keyTiles.filter((k) => !visited.has(`${k.x},${k.y}`));
    const goalReachable = visited.has(goalKey) && unreachableKeys.length === 0;
    const path = [];
    if (visited.has(goalKey)) {
      let curKey = goalKey;
      while (curKey) {
        const [px, py] = curKey.split(",").map(Number);
        path.unshift({ x: px, y: py });
        if (curKey === startKey) break;
        curKey = parent.get(curKey);
      }
    }

    const unreachableTiles = (stage.tiles || []).filter((t) => {
      if (t.type === "rock" || t.type === "key") return false;
      if (t.type === "tree") {
        const adj = [
          `${t.x},${t.y}`,
          `${t.x + 1},${t.y}`,
          `${t.x - 1},${t.y}`,
          `${t.x},${t.y + 1}`,
          `${t.x},${t.y - 1}`,
        ];
        return !adj.some((k) => visited.has(k));
      }
      return !visited.has(`${t.x},${t.y}`);
    });

    return {
      allowDiag,
      isWarp: false,
      goalReachable,
      steps: visited.has(goalKey) ? Math.max(0, path.length - 1) : -1,
      path,
      keyCount: keyTiles.length,
      unreachableKeys,
      unreachableTiles,
    };
  }

  function hasHtmlAngleBrackets(str) {
    return typeof str === "string" && (str.includes("<") || str.includes(">"));
  }

  function validateProject() {
    const errors = [];
    const warnings = [];

    const stageIdCounts = new Map();
    state.stagesData.stages.forEach((st) => {
      const k = (st.id || "").trim();
      stageIdCounts.set(k, (stageIdCounts.get(k) || 0) + 1);
    });

    const levelIdCounts = new Map();
    const firstLocationByStageId = new Map();
    const stageRefCounts = new Map();

    state.scenarioData.levels.forEach((lv, lIdx) => {
      const lk = (lv.id || "").trim();
      levelIdCounts.set(lk, (levelIdCounts.get(lk) || 0) + 1);
      (lv.stageIds || []).forEach((sid, pIdx) => {
        if (!firstLocationByStageId.has(sid)) {
          firstLocationByStageId.set(sid, { kind: "level", levelIndex: lIdx, problemIndex: pIdx });
        }
        stageRefCounts.set(sid, (stageRefCounts.get(sid) || 0) + 1);
      });
    });

    if (state.stagesData.stages.length === 0) {
      errors.push({ level: "error", message: "stages.json にステージ（問題）が1つもありません。", jump: null });
    }
    if (state.scenarioData.levels.length === 0) {
      warnings.push({ level: "warning", message: "scenario.json にレベルが1つもありません。", jump: null });
    }

    const selectionForStage = (stageId) =>
      firstLocationByStageId.get(stageId) || { kind: "orphanStage", stageId };

    // 各ステージ（問題）の検査
    state.stagesData.stages.forEach((stage) => {
      const sel = selectionForStage(stage.id);
      const label = `問題「${stage.title || stage.id || "無題"}」(${stage.id || "ID空"})`;

      if (!stage.id || !stage.id.trim()) {
        errors.push({ level: "error", message: `${label}: ステージ ID が空です。`, jump: { selection: sel, tab: "stage" } });
      } else if ((stageIdCounts.get(stage.id.trim()) || 0) > 1) {
        errors.push({ level: "error", message: `${label}: ステージ ID「${stage.id}」が重複しています。`, jump: { selection: sel, tab: "stage" } });
      }

      if (stage.start.x === stage.goal.x && stage.start.y === stage.goal.y) {
        errors.push({ level: "error", message: `${label}: スタートとゴールが同じマスにあります。`, jump: { selection: sel, tab: "stage" } });
      }
      if (isVoidCell(stage, stage.start.x, stage.start.y)) {
        errors.push({ level: "error", message: `${label}: スタートマスが水辺 (voidCells) になっています。`, jump: { selection: sel, tab: "stage" } });
      }
      if (isVoidCell(stage, stage.goal.x, stage.goal.y)) {
        errors.push({ level: "error", message: `${label}: ゴールマスが水辺 (voidCells) になっています。`, jump: { selection: sel, tab: "stage" } });
      }
      if (isRockCell(stage, stage.goal.x, stage.goal.y)) {
        errors.push({ level: "error", message: `${label}: ゴールマスに岩 (rock) が置かれています。`, jump: { selection: sel, tab: "stage" } });
      }

      const bfs = analyzeStageReachability(stage);
      if (bfs.unreachableKeys.length > 0) {
        errors.push({
          level: "error",
          message: `${label}: スタートから到達できない 🔑 カギ が ${bfs.unreachableKeys.length} 個あるためゴールロックを解除できません。`,
          jump: { selection: sel, tab: "stage" },
        });
      } else if (!bfs.goalReachable) {
        errors.push({
          level: "error",
          message: `${label}: 主役キャラ (${CHARACTER_PROFILES[stage.defaultChar]?.name || stage.defaultChar}) でスタートからゴールへ到達できません。`,
          jump: { selection: sel, tab: "stage" },
        });
      }

      const prof = CHARACTER_PROFILES[stage.defaultChar] || CHARACTER_PROFILES.piyo;
      const moveKeys = prof.moveBlocks.filter((k) => !BLOCK_META[k].isTurn);
      const allMoveLocked = moveKeys.every((k) => stage.blockLimits && stage.blockLimits[k] === 0);
      if (allMoveLocked) {
        errors.push({
          level: "error",
          message: `${label}: 主役キャラが移動するためのブロックがすべて使用禁止 (0) です。`,
          jump: { selection: sel, tab: "stage" },
        });
      }

      if (stage.maxMultiplier === 1 && bfs.goalReachable && !prof.isWarp) {
        const maxMoves = moveKeys.reduce((sum, k) => {
          const lim = stage.blockLimits ? stage.blockLimits[k] : undefined;
          return lim === undefined || lim === null ? sum + 999 : sum + lim;
        }, 0);
        const effTotal = typeof stage.maxTotalBlocks === "number" ? stage.maxTotalBlocks : prof.defaultMaxTotalBlocks;
        if (Math.min(maxMoves, effTotal) < bfs.steps) {
          warnings.push({
            level: "warning",
            message: `${label}: ×1固定なのに、ブロック上限 (${Math.min(maxMoves, effTotal)}) が最短手数 (${bfs.steps}歩) より少ない可能性があります。`,
            jump: { selection: sel, tab: "stage" },
          });
        }
      }

      if (prof.isWarp && bfs.goalReachable) {
        const warpKey = moveKeys[0];
        const warpLimit =
          stage.blockLimits && typeof stage.blockLimits[warpKey] === "number" ? stage.blockLimits[warpKey] : Infinity;
        const effTotal = typeof stage.maxTotalBlocks === "number" ? stage.maxTotalBlocks : prof.defaultMaxTotalBlocks;
        if (Math.min(warpLimit, effTotal) < bfs.steps) {
          warnings.push({
            level: "warning",
            message: `${label}: ワープ可能回数 (${Math.min(warpLimit, effTotal)}) が必要回数 (${bfs.steps}ワープ) より少ない可能性があります。`,
            jump: { selection: sel, tab: "stage" },
          });
        }
      }

      if (bfs.unreachableTiles.length > 0) {
        warnings.push({
          level: "warning",
          message: `${label}: スタートから到達できないギミックタイルが ${bfs.unreachableTiles.length} 件あります。`,
          jump: { selection: sel, tab: "stage" },
        });
      }

      const effMaxTotal = typeof stage.maxTotalBlocks === "number" ? stage.maxTotalBlocks : prof.defaultMaxTotalBlocks;
      if (stage.targetBlocks > effMaxTotal) {
        warnings.push({
          level: "warning",
          message: `${label}: すっきり目標 (${stage.targetBlocks}) が合計上限 (${effMaxTotal}) を超えています。`,
          jump: { selection: sel, tab: "stage" },
        });
      }

      if (!firstLocationByStageId.has(stage.id)) {
        warnings.push({
          level: "warning",
          message: `${label}: どのレベルにも割り当てられていない控えステージです。`,
          jump: { selection: { kind: "orphanStage", stageId: stage.id }, tab: "stage" },
        });
      }

      if (stage.defaultChar === "robo" && stage.startDir % 90 !== 0) {
        warnings.push({
          level: "warning",
          message: `${label}: ロボは90°回転のみのため、初期向きが斜め（${stage.startDir}°）だと直角方向へ戻れません。`,
          jump: { selection: sel, tab: "stage" },
        });
      }

      if (hasHtmlAngleBrackets(stage.intro) || hasHtmlAngleBrackets(stage.hintExtra)) {
        warnings.push({
          level: "warning",
          message: `${label}: intro / hintExtra に "<" または ">" が含まれています。`,
          jump: { selection: sel, tab: "stage" },
        });
      }
    });

    // 各レベルの検査
    state.scenarioData.levels.forEach((lv, lIdx) => {
      const sel = { kind: "level", levelIndex: lIdx, problemIndex: lv.stageIds.length > 0 ? 0 : null };
      const label = `レベル${lv.levelNum}「${lv.title || lv.id || "無題"}」`;

      if (!lv.id || !lv.id.trim()) {
        errors.push({ level: "error", message: `${label}: レベル ID が空です。`, jump: { selection: sel, tab: "scenario" } });
      } else if ((levelIdCounts.get(lv.id.trim()) || 0) > 1) {
        errors.push({ level: "error", message: `${label}: レベル ID「${lv.id}」が重複しています。`, jump: { selection: sel, tab: "scenario" } });
      }

      if (!Array.isArray(lv.stageIds) || lv.stageIds.length === 0) {
        warnings.push({
          level: "warning",
          message: `${label}: レベル内の問題 (stageIds) が0件です。`,
          jump: { selection: sel, tab: "scenario" },
        });
      } else {
        lv.stageIds.forEach((sid, pIdx) => {
          if (!findStageById(sid)) {
            errors.push({
              level: "error",
              message: `${label} (問題${pIdx + 1}): stageId「${sid}」が stages.json に存在しません（リンク切れ）。`,
              jump: { selection: { kind: "level", levelIndex: lIdx, problemIndex: pIdx }, tab: "scenario" },
            });
          } else if ((stageRefCounts.get(sid) || 0) > 1) {
            warnings.push({
              level: "warning",
              message: `${label}: stageId「${sid}」が複数回割り当てられています（本編進捗が共有されます）。`,
              jump: { selection: { kind: "level", levelIndex: lIdx, problemIndex: pIdx }, tab: "scenario" },
            });
          }
        });
      }

      if (hasHtmlAngleBrackets(lv.title) || hasHtmlAngleBrackets(lv.subtitle)) {
        warnings.push({
          level: "warning",
          message: `${label}: タイトル／サブタイトルに "<" または ">" が含まれています。`,
          jump: { selection: sel, tab: "scenario" },
        });
      }

      [["intro", lv.introScene, "導入シーン"], ["review", lv.reviewScene, "ふりかえりシーン"]].forEach(
        ([subKey, scene, sceneName]) => {
          if (!scene) return;
          const emptySlides = !Array.isArray(scene.slides) || scene.slides.length === 0;
          if (emptySlides && (subKey === "intro" || scene.showSummarySlide === false)) {
            warnings.push({
              level: "warning",
              message: `${label} (${sceneName}): シーンが有効ですがスライドが0枚です。`,
              jump: { selection: sel, tab: "scenario", sceneType: subKey, slideIndex: 0 },
            });
          }
          (scene.slides || []).forEach((sl, sIdx) => {
            if (sl.type === "dialogue") {
              if (!sl.text || !sl.text.trim()) {
                warnings.push({
                  level: "warning",
                  message: `${label} (${sceneName} #${sIdx + 1}): 会話のセリフ本文が空です。`,
                  jump: { selection: sel, tab: "scenario", sceneType: subKey, slideIndex: sIdx },
                });
              }
              if (hasHtmlAngleBrackets(sl.title) || hasHtmlAngleBrackets(sl.text) || hasHtmlAngleBrackets(sl.speakerName)) {
                warnings.push({
                  level: "warning",
                  message: `${label} (${sceneName} #${sIdx + 1}): テキストに "<" または ">" が含まれます（本編でタグ扱いされる恐れがあります）。`,
                  jump: { selection: sel, tab: "scenario", sceneType: subKey, slideIndex: sIdx },
                });
              }
            } else if (sl.type === "guide") {
              if (!Array.isArray(sl.points) || sl.points.length === 0) {
                warnings.push({
                  level: "warning",
                  message: `${label} (${sceneName} #${sIdx + 1}): 図解のポイント箇条書きが0件です。`,
                  jump: { selection: sel, tab: "scenario", sceneType: subKey, slideIndex: sIdx },
                });
              }
              if (hasHtmlAngleBrackets(sl.title) || (sl.points || []).some((pt) => hasHtmlAngleBrackets(pt))) {
                warnings.push({
                  level: "warning",
                  message: `${label} (${sceneName} #${sIdx + 1}): 図解テキストに "<" または ">" が含まれます（本編でタグ扱いされる恐れがあります）。`,
                  jump: { selection: sel, tab: "scenario", sceneType: subKey, slideIndex: sIdx },
                });
              }
            }
          });
        }
      );
    });

    state.validation = { errors, warnings };
    renderValidationSummaryBadge();
    return state.validation;
  }

  function renderValidationSummaryBadge() {
    const { errors, warnings } = state.validation;
    const el = dom.validationSummaryBadge;
    el.className = "val-pill";
    if (errors.length > 0) {
      el.classList.add("val-err");
      el.textContent = `🔴 ${errors.length}${warnings.length ? ` / 🟡 ${warnings.length}` : ""}`;
    } else if (warnings.length > 0) {
      el.classList.add("val-warn");
      el.textContent = `🟡 ${warnings.length}`;
    } else {
      el.classList.add("val-ok");
      el.textContent = "✅ OK";
    }
  }

  // ==================== 外部ファイル読込・フォルダ直接保存 ====================
  async function loadInitialData() {
    dom.dataStatusBadge.className = "status-badge status-loading";
    dom.dataStatusBadge.textContent = "読込中…";
    try {
      const [stRes, scRes] = await Promise.all([
        fetch("data/stages.json", { cache: "no-store" }),
        fetch("data/scenario.json", { cache: "no-store" }),
      ]);
      if (!stRes.ok || !scRes.ok) throw new Error("fetch failed");
      const [stJson, scJson] = await Promise.all([stRes.json(), scRes.json()]);
      applyLoadedStagesJson(stJson);
      applyLoadedScenarioJson(scJson);
      dom.dataStatusBadge.className = "status-badge status-ok";
      dom.dataStatusBadge.textContent = "🟢 data/*.json 自動読込済";
      dom.fileModeBanner.classList.add("hidden");
    } catch {
      const sample = createDefaultStage("stage1", "おはなばたけ", "piyo");
      state.stagesData = { version: 1, stages: [sample] };
      state.scenarioData = {
        version: 2,
        progressionMode: "step-up",
        levels: [
          {
            id: "level1",
            levelNum: 1,
            title: "ひよこの ぼうけん",
            subtitle: "⬆️⬇️⬅️➡️ で まっすぐ すすもう！",
            heroChar: "piyo",
            accentColor: "#ffbe0b",
            stageIds: ["stage1"],
            introScene: createDefaultScene("intro", 1, "piyo", "ひよこの ぼうけん"),
            reviewScene: createDefaultScene("review", 1, "piyo", "ひよこの ぼうけん"),
          },
        ],
      };
      dom.dataStatusBadge.className = "status-badge status-warn";
      dom.dataStatusBadge.textContent = "🟡 サンプル（未読込）";
      dom.fileModeBanner.classList.remove("hidden");
    }
    state.history.past = [];
    state.history.future = [];
    setDirty(false);
    ensureSelectionValid();
    renderAll();
    updateHistoryButtons();
  }

  function applyLoadedStagesJson(json) {
    if (!json || !Array.isArray(json.stages)) {
      throw new Error("stages 配列が見つかりません");
    }
    state.stagesData = {
      version: Number(json.version) || 1,
      stages: json.stages.map((s, idx) => normalizeStage(s, idx)),
    };
  }

  function applyLoadedScenarioJson(json) {
    if (!json || typeof json !== "object") {
      throw new Error("scenario JSON の形式が不正です");
    }
    if (Array.isArray(json.levels)) {
      state.scenarioData = {
        version: 2,
        progressionMode: typeof json.progressionMode === "string" ? json.progressionMode : "step-up",
        levels: json.levels.map((lv, idx) => normalizeLevel(lv, idx)),
      };
      return "v2";
    }
    // v1 (steps) 互換自動変換
    if (Array.isArray(json.steps)) {
      const converted = json.steps.map((step, idx) => {
        const st = findStageById(step.stageId);
        const heroChar = (st && st.defaultChar) || "piyo";
        return normalizeLevel(
          {
            id: `level${idx + 1}`,
            levelNum: idx + 1,
            title: step.tabTitle || (st && st.title) || `レベル ${idx + 1}`,
            subtitle: (st && st.intro) || "",
            heroChar,
            accentColor: ACCENT_BY_CHAR[heroChar] || "#ffbe0b",
            stageIds: [step.stageId],
            introScene: step.introScene || null,
            reviewScene: step.clearScene ? { ...step.clearScene, showSummarySlide: true } : null,
          },
          idx
        );
      });
      state.scenarioData = {
        version: 2,
        progressionMode: typeof json.progressionMode === "string" ? json.progressionMode : "step-up",
        levels: converted,
      };
      return "v1-converted";
    }
    throw new Error("levels 配列（または互換 steps 配列）が見つかりません");
  }

  async function resolveDataFolderHandle(pickedDir) {
    for (const fname of ["stages.json", "scenario.json"]) {
      try {
        await pickedDir.getFileHandle(fname, { create: false });
        return pickedDir;
      } catch {
        // continue
      }
    }
    try {
      return await pickedDir.getDirectoryHandle("data", { create: false });
    } catch {
      return pickedDir;
    }
  }

  async function readJsonFromDir(dirHandle, fileName) {
    try {
      const fh = await dirHandle.getFileHandle(fileName, { create: false });
      const file = await fh.getFile();
      return JSON.parse(await file.text());
    } catch {
      return null;
    }
  }

  async function writeJsonToDir(dirHandle, fileName, obj) {
    const fh = await dirHandle.getFileHandle(fileName, { create: true });
    const writable = await fh.createWritable();
    await writable.write(JSON.stringify(obj, null, 2) + "\n");
    await writable.close();
  }

  async function connectDataFolder() {
    if (typeof window.showDirectoryPicker !== "function") {
      showToast("⚠️ このブラウザはフォルダ直接保存に未対応です。「JSON保存／読込」をご利用ください。");
      return;
    }
    try {
      const picked = await window.showDirectoryPicker({ mode: "readwrite" });
      const targetDir = await resolveDataFolderHandle(picked);
      state.dataDirHandle = targetDir;

      dom.folderStatusBadge.className = "status-badge status-ok";
      dom.folderStatusBadge.textContent = `📂 連携中: ${targetDir.name}`;
      dom.folderStatusBadge.classList.remove("hidden");
      dom.btnSaveFolder.disabled = false;
      dom.fileModeBanner.classList.add("hidden");

      const [existingStages, existingScenario] = await Promise.all([
        readJsonFromDir(targetDir, "stages.json"),
        readJsonFromDir(targetDir, "scenario.json"),
      ]);

      if (existingStages || existingScenario) {
        const shouldLoad =
          !state.isDirty ||
          window.confirm(
            `フォルダ「${targetDir.name}」内の既存 JSON ファイルをエディタへ読み込みますか？\n（「キャンセル」すると現在の編集内容を保持したまま保存先として連携します）`
          );
        if (shouldLoad) {
          if (existingStages) applyLoadedStagesJson(existingStages);
          if (existingScenario) applyLoadedScenarioJson(existingScenario);
          state.history.past = [];
          state.history.future = [];
          setDirty(false);
          ensureSelectionValid();
          renderAll();
          updateHistoryButtons();
          dom.dataStatusBadge.className = "status-badge status-ok";
          dom.dataStatusBadge.textContent = `🟢 ${targetDir.name} から読込済`;
          showToast(`📂 フォルダ「${targetDir.name}」と連携し、既存データを読み込みました`);
          return;
        }
      }
      showToast(`📂 保存先フォルダ「${targetDir.name}」を連携しました`);
    } catch (err) {
      if (err && err.name !== "AbortError") {
        showToast(`⚠️ フォルダ連携に失敗しました: ${err.message}`);
      }
    }
  }

  async function saveToConnectedFolder() {
    if (!state.dataDirHandle) {
      await connectDataFolder();
      if (!state.dataDirHandle) return;
    }
    try {
      const perm = await state.dataDirHandle.requestPermission({ mode: "readwrite" });
      if (perm !== "granted") {
        showToast("⚠️ フォルダへの書き込み権限が許可されませんでした。");
        return;
      }
      await writeJsonToDir(state.dataDirHandle, "stages.json", buildExportStagesJson());
      await writeJsonToDir(state.dataDirHandle, "scenario.json", buildExportScenarioJson());
      setDirty(false);
      dom.dataStatusBadge.className = "status-badge status-ok";
      dom.dataStatusBadge.textContent = `💾 ${state.dataDirHandle.name} に保存済`;
      showToast("✅ stages.json と scenario.json をフォルダへ上書き保存しました！");
    } catch (err) {
      showToast(`⚠️ 上書き保存エラー: ${err.message}`);
    }
  }

  function downloadJsonFile(filename, dataObj) {
    const text = JSON.stringify(dataObj, null, 2) + "\n";
    const blob = new Blob([text], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importJsonFiles(fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    const snap = captureSnapshot();
    let loadedStages = false;
    let loadedScenarioMode = null;
    let addedSingle = 0;

    try {
      // stages.json を先に読む（v1変換時にdefaultChar等を参照できるため）
      const parsedFiles = [];
      for (const file of files) {
        parsedFiles.push({ name: file.name, json: JSON.parse(await file.text()) });
      }
      parsedFiles.sort((a, b) => {
        const aS = a.json && Array.isArray(a.json.stages) ? 0 : 1;
        const bS = b.json && Array.isArray(b.json.stages) ? 0 : 1;
        return aS - bS;
      });

      for (const { name, json } of parsedFiles) {
        if (json && Array.isArray(json.stages)) {
          applyLoadedStagesJson(json);
          loadedStages = true;
        } else if (json && (Array.isArray(json.levels) || Array.isArray(json.steps))) {
          loadedScenarioMode = applyLoadedScenarioJson(json);
        } else if (json && typeof json === "object" && json.start && json.goal) {
          const newId = json.id && !findStageById(json.id) ? json.id : generateUniqueStageId("custom");
          const norm = normalizeStage({ ...json, id: newId }, state.stagesData.stages.length);
          state.stagesData.stages.push(norm);
          state.selection = { kind: "orphanStage", stageId: norm.id };
          addedSingle++;
        } else {
          throw new Error(`「${name}」は非対応の JSON 形式です`);
        }
      }

      pushSnapshotToPast(snap);
      if (loadedStages || loadedScenarioMode) {
        setDirty(loadedScenarioMode === "v1-converted");
        dom.fileModeBanner.classList.add("hidden");
        dom.dataStatusBadge.className = "status-badge status-ok";
        dom.dataStatusBadge.textContent = "📥 ローカルJSON読込済";
      } else {
        setDirty(true);
      }
      ensureSelectionValid();
      playtestStopAndReset(true);
      renderAll();

      const parts = [
        loadedStages ? "stages.json" : "",
        loadedScenarioMode === "v2"
          ? "scenario.json (v2)"
          : loadedScenarioMode === "v1-converted"
          ? "scenario.json (v1→v2変換)"
          : "",
        addedSingle > 0 ? `単体コース ${addedSingle}件` : "",
      ].filter(Boolean);
      showToast(`📥 読み込み完了: ${parts.join(" / ")}`);
    } catch (err) {
      showToast(`⚠️ JSON読込エラー: ${err.message}`);
    }
  }

  // ==================== サイドバー（レベル＆問題2階層ツリー） ====================
  let dragLevelIndex = null;

  function renderSidebar() {
    const levels = state.scenarioData.levels;
    const orphans = getOrphanStages();
    dom.levelCountBadge.textContent = String(levels.length);
    dom.orphanCountBadge.textContent = String(orphans.length);

    const progVal = state.scenarioData.progressionMode || "step-up";
    if (![...dom.inputProgressionMode.options].some((o) => o.value === progVal)) {
      const opt = document.createElement("option");
      opt.value = progVal;
      opt.textContent = progVal;
      dom.inputProgressionMode.appendChild(opt);
    }
    dom.inputProgressionMode.value = progVal;

    dom.levelTreeList.innerHTML = "";
    if (levels.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty-list-note";
      empty.textContent = "レベルがありません。上のボタンから追加してください。";
      dom.levelTreeList.appendChild(empty);
    } else {
      levels.forEach((lv, lIdx) => {
        const prof = CHARACTER_PROFILES[lv.heroChar] || CHARACTER_PROFILES.piyo;
        const isLevelActive =
          state.selection && state.selection.kind === "level" && state.selection.levelIndex === lIdx;

        const li = document.createElement("li");
        li.className = `level-group ${isLevelActive ? "active-level" : ""}`;
        li.style.setProperty("--lv-accent", lv.accentColor || "#ffbe0b");
        li.draggable = true;

        const introCount = lv.introScene ? lv.introScene.slides.length : null;
        const reviewSlides = lv.reviewScene ? lv.reviewScene.slides.length : null;
        const hasSummary = lv.reviewScene && lv.reviewScene.showSummarySlide !== false;

        const head = document.createElement("div");
        head.className = "level-group-head";
        head.innerHTML = `
          <div class="level-head-top">
            <span class="level-drag-handle" title="ドラッグしてレベル順を入れ替え" aria-label="ドラッグしてレベル順を入れ替え">
              <svg width="10" height="14" viewBox="0 0 10 14" aria-hidden="true">
                <circle cx="3" cy="2.5" r="1.2" fill="currentColor"></circle>
                <circle cx="7" cy="2.5" r="1.2" fill="currentColor"></circle>
                <circle cx="3" cy="7" r="1.2" fill="currentColor"></circle>
                <circle cx="7" cy="7" r="1.2" fill="currentColor"></circle>
                <circle cx="3" cy="11.5" r="1.2" fill="currentColor"></circle>
                <circle cx="7" cy="11.5" r="1.2" fill="currentColor"></circle>
              </svg>
            </span>
            <span class="level-num-badge">Lv.${lv.levelNum}</span>
            <span class="step-char-ico">${prof.icon}</span>
            <span class="level-group-title">${escapeHtml(lv.title || "無題のレベル")}</span>
          </div>
          <div class="level-head-meta-row">
            <div class="step-badges-row">
              <span class="mini-badge ${introCount !== null ? "mini-badge-on" : "mini-badge-off"}">
                ${introCount !== null ? `📖 導入${introCount}` : "📖 なし"}
              </span>
              <span class="mini-badge ${reviewSlides !== null ? "mini-badge-on" : "mini-badge-off"}">
                ${
                  reviewSlides !== null
                    ? `🎊 振返${reviewSlides}${hasSummary ? "+まと" : ""}`
                    : "🎊 なし"
                }
              </span>
            </div>
            <div class="step-actions-row">
              <button type="button" class="mini-act-btn" data-lact="dup">複製</button>
              <button type="button" class="mini-act-btn danger" data-lact="del">削除</button>
            </div>
          </div>
        `;

        head.addEventListener("click", (e) => {
          const btn = e.target.closest("[data-lact]");
          if (btn) {
            e.stopPropagation();
            handleLevelAction(lIdx, btn.dataset.lact);
            return;
          }
          selectLevel(lIdx);
        });

        // 問題リスト
        const probUl = document.createElement("ul");
        probUl.className = "level-problem-sublist";

        const stageIds = lv.stageIds || [];
        stageIds.forEach((sid, pIdx) => {
          const st = findStageById(sid);
          const sProf = st ? CHARACTER_PROFILES[st.defaultChar] || CHARACTER_PROFILES.piyo : null;
          const isProbActive = isLevelActive && state.selection.problemIndex === pIdx;
          const reachableOk = st ? analyzeStageReachability(st).goalReachable : false;

          const pLi = document.createElement("li");
          pLi.className = `level-problem-item ${isProbActive ? "active" : ""}`;
          pLi.innerHTML = `
            <div class="level-prob-main">
              <span class="level-prob-ico">${sProf ? sProf.icon : "⚠️"}</span>
              <span class="level-prob-name" title="${escapeHtml((st && st.title) || sid)}">${pIdx + 1}. ${escapeHtml((st && st.title) || sid)}</span>
            </div>
            <div class="level-prob-right">
              <span class="level-prob-meta ${!st || !reachableOk ? "is-err" : ""}">${
                !st ? "🔴切れ" : !reachableOk ? "🔴不可" : `${st.cols}×${st.rows}`
              }</span>
              <div class="level-prob-move-btns">
                <button type="button" class="mini-act-btn prob-move-btn" data-prob-act="up" title="問題を1つ上へ" aria-label="問題を1つ上へ" ${pIdx === 0 ? "disabled" : ""}>↑</button>
                <button type="button" class="mini-act-btn prob-move-btn" data-prob-act="down" title="問題を1つ下へ" aria-label="問題を1つ下へ" ${pIdx === stageIds.length - 1 ? "disabled" : ""}>↓</button>
              </div>
            </div>
          `;
          pLi.addEventListener("click", (e) => {
            const moveBtn = e.target.closest("[data-prob-act]");
            if (moveBtn) {
              e.stopPropagation();
              if (moveBtn.disabled) return;
              const delta = moveBtn.dataset.probAct === "up" ? -1 : 1;
              moveProblemInLevel(lIdx, pIdx, pIdx + delta);
              return;
            }
            e.stopPropagation();
            selectProblem(lIdx, pIdx);
          });
          probUl.appendChild(pLi);
        });

        const addProbBtn = document.createElement("button");
        addProbBtn.type = "button";
        addProbBtn.className = "btn-level-add-prob";
        addProbBtn.textContent = "＋ このレベルに問題を追加";
        addProbBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          createStageInsideLevel(lIdx);
        });

        li.append(head, probUl, addProbBtn);

        // レベルの D&D 並び替え（問題リストやボタン操作での誤ドラッグを防止）
        let canStartLevelDrag = true;
        const updateDragGuard = (e) => {
          canStartLevelDrag = !e.target.closest(".level-problem-sublist, button, .btn-level-add-prob");
        };
        li.addEventListener("pointerdown", updateDragGuard);
        li.addEventListener("mousedown", updateDragGuard);
        li.addEventListener("pointerup", () => {
          canStartLevelDrag = true;
        });

        li.addEventListener("dragstart", (e) => {
          if (!canStartLevelDrag) {
            e.preventDefault();
            return;
          }
          dragLevelIndex = lIdx;
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", `level:${lIdx}`);
          requestAnimationFrame(() => li.classList.add("dragging"));
        });
        li.addEventListener("dragover", (e) => {
          if (dragLevelIndex === null || dragLevelIndex === lIdx) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          const rect = li.getBoundingClientRect();
          const top = e.clientY < rect.top + rect.height / 2;
          li.classList.toggle("drag-over-top", top);
          li.classList.toggle("drag-over-bottom", !top);
        });
        li.addEventListener("dragleave", (e) => {
          if (e.relatedTarget && li.contains(e.relatedTarget)) return;
          li.classList.remove("drag-over-top", "drag-over-bottom");
        });
        li.addEventListener("drop", (e) => {
          e.preventDefault();
          const rect = li.getBoundingClientRect();
          const top =
            li.classList.contains("drag-over-top") ||
            (!li.classList.contains("drag-over-bottom") && e.clientY < rect.top + rect.height / 2);
          li.classList.remove("drag-over-top", "drag-over-bottom");
          if (dragLevelIndex === null || dragLevelIndex === lIdx) return;
          let toIdx = top ? lIdx : lIdx + 1;
          if (dragLevelIndex < toIdx) toIdx--;
          const fromIdx = dragLevelIndex;
          dragLevelIndex = null;
          moveLevel(fromIdx, toIdx);
        });
        li.addEventListener("dragend", () => {
          canStartLevelDrag = true;
          dragLevelIndex = null;
          dom.levelTreeList.querySelectorAll(".level-group").forEach((el) => {
            el.classList.remove("dragging", "drag-over-top", "drag-over-bottom");
          });
        });

        dom.levelTreeList.appendChild(li);
      });
    }

    // 控えステージ一覧
    dom.orphanStageList.innerHTML = "";
    if (orphans.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty-list-note";
      empty.textContent = "控えステージはありません";
      dom.orphanStageList.appendChild(empty);
    } else {
      orphans.forEach((stage) => {
        const prof = CHARACTER_PROFILES[stage.defaultChar] || CHARACTER_PROFILES.piyo;
        const isActive =
          state.selection && state.selection.kind === "orphanStage" && state.selection.stageId === stage.id;
        const li = document.createElement("li");
        li.className = `orphan-card ${isActive ? "active" : ""}`;
        li.innerHTML = `
          <div class="step-card-top">
            <span class="step-char-ico">${prof.icon}</span>
            <div class="step-title-col">
              <div class="step-title-main">${escapeHtml(stage.title || stage.id)}</div>
              <div class="step-meta-sub"><code>${escapeHtml(stage.id)}</code> <span>${stage.cols}×${stage.rows}</span></div>
            </div>
          </div>
          <div class="step-actions-row">
            <button type="button" class="mini-act-btn" data-oact="into-level">＋レベルへ</button>
            <button type="button" class="mini-act-btn" data-oact="new-level">新レベル化</button>
            <button type="button" class="mini-act-btn danger" data-oact="delete">削除</button>
          </div>
        `;
        li.addEventListener("click", (e) => {
          const btn = e.target.closest("[data-oact]");
          if (btn) {
            e.stopPropagation();
            handleOrphanAction(stage.id, btn.dataset.oact);
            return;
          }
          selectOrphanStage(stage.id);
        });
        dom.orphanStageList.appendChild(li);
      });
    }
  }

  function selectLevel(levelIndex) {
    const lv = state.scenarioData.levels[levelIndex];
    if (!lv) return;
    state.selection = {
      kind: "level",
      levelIndex,
      problemIndex: lv.stageIds.length > 0 ? 0 : null,
    };
    state.activeTab = "scenario";
    state.selectedSlideIndex = 0;
    state.previewSlideIndex = 0;
    playtestSyncToStage(true);
    renderAll();
  }

  function selectProblem(levelIndex, problemIndex) {
    const lv = state.scenarioData.levels[levelIndex];
    if (!lv) return;
    state.selection = { kind: "level", levelIndex, problemIndex };
    if (state.activeTab === "scenario") {
      state.activeTab = "stage";
    }
    state.selectedSlideIndex = 0;
    state.previewSlideIndex = 0;
    playtestSyncToStage(true);
    renderAll();
  }

  function selectOrphanStage(stageId) {
    if (!findStageById(stageId)) return;
    state.selection = { kind: "orphanStage", stageId };
    if (state.activeTab === "scenario") {
      state.activeTab = "stage";
    }
    playtestSyncToStage(true);
    renderAll();
  }

  function renumberLevels() {
    state.scenarioData.levels.forEach((lv, i) => {
      lv.levelNum = i + 1;
    });
  }

  function moveLevel(fromIdx, toIdx) {
    const levels = state.scenarioData.levels;
    if (fromIdx < 0 || fromIdx >= levels.length || toIdx < 0 || toIdx >= levels.length || fromIdx === toIdx) return;
    pushHistory();
    const [moved] = levels.splice(fromIdx, 1);
    levels.splice(toIdx, 0, moved);
    renumberLevels();
    if (state.selection && state.selection.kind === "level") {
      if (state.selection.levelIndex === fromIdx) state.selection.levelIndex = toIdx;
      else if (fromIdx < state.selection.levelIndex && state.selection.levelIndex <= toIdx) state.selection.levelIndex--;
      else if (toIdx <= state.selection.levelIndex && state.selection.levelIndex < fromIdx) state.selection.levelIndex++;
    }
    renderAll();
  }

  function moveProblemInLevel(levelIndex, fromIdx, toIdx) {
    const lv = state.scenarioData.levels[levelIndex];
    if (!lv || !Array.isArray(lv.stageIds)) return;
    const ids = lv.stageIds;
    if (fromIdx < 0 || fromIdx >= ids.length || toIdx < 0 || toIdx >= ids.length || fromIdx === toIdx) return;
    pushHistory();
    const [moved] = ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, moved);
    if (
      state.selection &&
      state.selection.kind === "level" &&
      state.selection.levelIndex === levelIndex &&
      typeof state.selection.problemIndex === "number"
    ) {
      if (state.selection.problemIndex === fromIdx) state.selection.problemIndex = toIdx;
      else if (fromIdx < state.selection.problemIndex && state.selection.problemIndex <= toIdx) {
        state.selection.problemIndex--;
      } else if (toIdx <= state.selection.problemIndex && state.selection.problemIndex < fromIdx) {
        state.selection.problemIndex++;
      }
    }
    renderAll();
  }

  function handleLevelAction(lIdx, act) {
    const levels = state.scenarioData.levels;
    const lv = levels[lIdx];
    if (!lv) return;

    if (act === "dup") {
      pushHistory();
      const newLvId = generateUniqueLevelId("level");
      const clonedLv = cloneJson(lv);
      clonedLv.id = newLvId;
      clonedLv.title = `${lv.title} (コピー)`;
      clonedLv.stageIds = (lv.stageIds || []).map((sid) => {
        const orig = findStageById(sid);
        if (!orig) return sid;
        const copyId = generateUniqueStageId("stage");
        const copyStage = cloneJson(orig);
        copyStage.id = copyId;
        copyStage.title = `${orig.title} (コピー)`;
        state.stagesData.stages.push(copyStage);
        return copyId;
      });
      levels.splice(lIdx + 1, 0, clonedLv);
      renumberLevels();
      state.selection = {
        kind: "level",
        levelIndex: lIdx + 1,
        problemIndex: clonedLv.stageIds.length > 0 ? 0 : null,
      };
      renderAll();
      showToast("📋 レベルと配下の問題を複製しました");
    } else if (act === "del") {
      if (!window.confirm(`レベル「${lv.title || lv.id}」を削除しますか？\n（※配下の問題ステージは「控えステージ」に残ります）`)) return;
      pushHistory();
      levels.splice(lIdx, 1);
      renumberLevels();
      ensureSelectionValid();
      playtestStopAndReset(true);
      renderAll();
      showToast("🗑️ レベルを削除しました（問題ステージは控えに残っています）");
    }
  }

  function handleOrphanAction(stageId, act) {
    const stage = findStageById(stageId);
    if (!stage) return;
    if (act === "delete") {
      if (!window.confirm(`控えステージ「${stage.title || stage.id}」を完全に削除しますか？`)) return;
      pushHistory();
      state.stagesData.stages = state.stagesData.stages.filter((s) => s.id !== stageId);
      ensureSelectionValid();
      renderAll();
      showToast("🗑️ 控えステージを削除しました");
    } else if (act === "into-level") {
      addExistingStageToTargetLevel(stage);
    } else if (act === "new-level") {
      promoteStageToNewLevel(stage, true);
    }
  }

  function addExistingStageToTargetLevel(stage, targetLevelIndex = null) {
    if (state.scenarioData.levels.length === 0) {
      promoteStageToNewLevel(stage, true);
      return;
    }
    const lIdx =
      targetLevelIndex !== null && state.scenarioData.levels[targetLevelIndex]
        ? targetLevelIndex
        : state.selection && state.selection.kind === "level"
        ? state.selection.levelIndex
        : state.scenarioData.levels.length - 1;
    const lv = state.scenarioData.levels[lIdx];
    pushHistory();
    lv.stageIds.push(stage.id);
    state.selection = { kind: "level", levelIndex: lIdx, problemIndex: lv.stageIds.length - 1 };
    renderAll();
    showToast(`📥 レベル${lv.levelNum} に「${stage.title || stage.id}」を追加しました`);
  }

  function promoteStageToNewLevel(stage, withScene) {
    pushHistory();
    const lvNum = state.scenarioData.levels.length + 1;
    const lvId = generateUniqueLevelId("level");
    const heroChar = stage.defaultChar || "piyo";
    const newLv = normalizeLevel(
      {
        id: lvId,
        levelNum: lvNum,
        title: stage.title || `レベル ${lvNum}`,
        subtitle: stage.intro || "",
        heroChar,
        accentColor: ACCENT_BY_CHAR[heroChar] || "#ffbe0b",
        stageIds: [stage.id],
        introScene: withScene ? createDefaultScene("intro", lvNum, heroChar, stage.title) : null,
        reviewScene: withScene ? createDefaultScene("review", lvNum, heroChar, stage.title) : null,
      },
      lvNum - 1
    );
    state.scenarioData.levels.push(newLv);
    state.selection = { kind: "level", levelIndex: state.scenarioData.levels.length - 1, problemIndex: 0 };
    state.selectedSlideIndex = 0;
    state.previewSlideIndex = 0;
    renderAll();
    showToast(`📚 新レベル「レベル${lvNum}」を作成して割り当てました`);
  }

  function createStageInsideLevel(lIdx) {
    const lv = state.scenarioData.levels[lIdx];
    if (!lv) return;
    pushHistory();
    const num = state.stagesData.stages.length + 1;
    const newId = generateUniqueStageId("stage");
    const newStage = createDefaultStage(newId, `あたらしい もんだい ${num}`, lv.heroChar || "piyo");
    state.stagesData.stages.push(newStage);
    lv.stageIds.push(newId);
    state.selection = { kind: "level", levelIndex: lIdx, problemIndex: lv.stageIds.length - 1 };
    state.activeTab = "stage";
    playtestSyncToStage(true);
    renderAll();
    showToast(`✨ レベル${lv.levelNum} に新しい問題を追加しました`);
  }

  function addNewLevelWithProblem(withScene) {
    pushHistory();
    const lvNum = state.scenarioData.levels.length + 1;
    const lvId = generateUniqueLevelId("level");
    const stId = generateUniqueStageId("stage");
    const stTitle = `あたらしい もんだい ${state.stagesData.stages.length + 1}`;
    const lvTitle = `あたらしい レベル ${lvNum}`;
    const newStage = createDefaultStage(stId, stTitle, "piyo");
    state.stagesData.stages.push(newStage);

    const newLv = normalizeLevel(
      {
        id: lvId,
        levelNum: lvNum,
        title: lvTitle,
        subtitle: "⬆️⬇️⬅️➡️ で まっすぐ すすもう！",
        heroChar: "piyo",
        accentColor: "#ffbe0b",
        stageIds: [stId],
        introScene: withScene ? createDefaultScene("intro", lvNum, "piyo", lvTitle) : null,
        reviewScene: withScene ? createDefaultScene("review", lvNum, "piyo", lvTitle) : null,
      },
      lvNum - 1
    );
    state.scenarioData.levels.push(newLv);
    state.selection = { kind: "level", levelIndex: state.scenarioData.levels.length - 1, problemIndex: 0 };
    state.selectedSlideIndex = 0;
    state.previewSlideIndex = 0;
    playtestSyncToStage(true);
    renderAll();
    showToast(withScene ? "✨ シナリオ付きで新しいレベルを追加しました" : "✨ シナリオなしで新しいレベルを追加しました");
  }

  function addNewOrphanStage() {
    pushHistory();
    const num = state.stagesData.stages.length + 1;
    const newId = generateUniqueStageId("stage");
    const stage = createDefaultStage(newId, `ひかえコース ${num}`);
    state.stagesData.stages.push(stage);
    state.selection = { kind: "orphanStage", stageId: newId };
    state.activeTab = "stage";
    playtestSyncToStage(true);
    renderAll();
    showToast("📦 控えステージを追加しました");
  }

  // ==================== メイン描画＆タブ制御 ====================
  function renderTopbarAndPanels() {
    ensureSelectionValid();

    const lv = getSelectedLevel();
    const stage = getSelectedStage();
    const stageId = getSelectedStageId();

    if (!state.selection) {
      dom.selectionKindBadge.textContent = "-";
      dom.selectionTitleText.textContent = "未選択";
      dom.selectionIdCode.textContent = "-";
      dom.emptySelectionCard.classList.remove("hidden");
      dom.missingStageCard.classList.add("hidden");
      dom.panelStage.classList.add("hidden");
      dom.panelPlaytest.classList.add("hidden");
      dom.panelScenario.classList.add("hidden");
      return;
    }

    dom.emptySelectionCard.classList.add("hidden");

    if (state.selection.kind === "level" && lv) {
      if (state.activeTab === "scenario" || state.selection.problemIndex === null) {
        dom.selectionKindBadge.textContent = `レベル ${lv.levelNum}`;
        dom.selectionTitleText.textContent = lv.title || "無題";
        dom.selectionIdCode.textContent = lv.id;
      } else {
        dom.selectionKindBadge.textContent = `Lv.${lv.levelNum} もんだい${state.selection.problemIndex + 1}`;
        dom.selectionTitleText.textContent = (stage && stage.title) || stageId || "未設定";
        dom.selectionIdCode.textContent = stageId || "-";
      }
    } else {
      dom.selectionKindBadge.textContent = "控えステージ";
      dom.selectionTitleText.textContent = stage ? stage.title : "-";
      dom.selectionIdCode.textContent = stage ? stage.id : "-";
    }

    [
      [dom.tabBtnStage, "stage"],
      [dom.tabBtnPlaytest, "playtest"],
      [dom.tabBtnScenario, "scenario"],
    ].forEach(([btn, key]) => {
      const active = state.activeTab === key;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });

    const missingStage = !stage && (state.activeTab === "stage" || state.activeTab === "playtest");
    dom.missingStageCard.classList.toggle("hidden", !missingStage);
    if (missingStage) {
      dom.missingStageIdLabel.textContent = stageId || "（未登録）";
      dom.btnCreateMissingStage.classList.toggle("hidden", !stageId);
    }

    dom.panelStage.classList.toggle("hidden", state.activeTab !== "stage" || missingStage);
    dom.panelPlaytest.classList.toggle("hidden", state.activeTab !== "playtest" || missingStage);
    dom.panelScenario.classList.toggle("hidden", state.activeTab !== "scenario");
  }

  function renderAll() {
    validateProject();
    renderSidebar();
    renderTopbarAndPanels();
    if (state.activeTab === "stage") {
      renderStagePanel();
    } else if (state.activeTab === "playtest") {
      renderPlaytestPanel();
    } else if (state.activeTab === "scenario") {
      renderScenarioPanel();
    }
  }

  // ==================== パネル1: 問題・盤面エディタ ====================
  function renderStagePanel() {
    const stage = getSelectedStage();
    if (!stage) return;

    dom.edColsVal.textContent = String(stage.cols);
    dom.edRowsVal.textContent = String(stage.rows);
    dom.sizePresetBtns.forEach((btn) => {
      btn.classList.toggle(
        "active",
        Number(btn.dataset.cols) === stage.cols && Number(btn.dataset.rows) === stage.rows
      );
    });

    renderStageBoard(stage);
    renderStageDiscoveryPreview(stage);

    if (document.activeElement !== dom.inputStageId) {
      dom.inputStageId.value = stage.id;
    }
    dom.chkSyncStageId.checked = state.syncStageId;
    if (document.activeElement !== dom.inputStageTitle) {
      dom.inputStageTitle.value = stage.title;
    }
    dom.chkAllowCharSwitch.checked = Boolean(stage.allowCharSwitch);
    dom.chkStageShowCoords.checked = Boolean(stage.showCoords);

    dom.stageCharBtns.forEach((btn) => {
      const cid = btn.dataset.char;
      btn.classList.toggle("active", cid === stage.defaultChar);
      const svgHost = btn.querySelector("[data-char-svg]");
      if (svgHost && !svgHost.innerHTML) svgHost.innerHTML = getCharacterSvg(cid);
    });

    const curDir = normalizeDir(stage.startDir);
    const isRobo = stage.defaultChar === "robo";
    dom.stageDirBtns.forEach((btn) => {
      const d = Number(btn.dataset.dir);
      if (!btn.dataset.baseTitle) btn.dataset.baseTitle = btn.title || "";
      const isNonOrtho = d % 90 !== 0;
      btn.classList.toggle("active", d === curDir);
      btn.classList.toggle("dir-non-ortho", isRobo && isNonOrtho);
      btn.title = isRobo && isNonOrtho ? `${btn.dataset.baseTitle}（ロボは直角90°推奨）` : btn.dataset.baseTitle;
    });
    dom.dirCenterLabel.textContent = `${curDir}°`;

    if (document.activeElement !== dom.inputTargetBlocks) {
      dom.inputTargetBlocks.value = String(stage.targetBlocks);
    }

    dom.stageMultBtns.forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.mult) === (stage.maxMultiplier === 1 ? 1 : 4));
    });
    const effMaxMult = stage.maxMultiplier === 1 ? 1 : Math.max(4, Math.max(stage.cols, stage.rows) - 1);
    const turnStep = getTurnStepDeg(stage.defaultChar);
    const maxTurn = getMaxTurnSteps(stage.defaultChar);
    const curProf = CHARACTER_PROFILES[stage.defaultChar] || CHARACTER_PROFILES.piyo;
    const hasHeading = Boolean(curProf.hasHeading);
    if (curProf.isWarp) {
      dom.effectiveMaxMultNote.textContent =
        "本編動作：ワープブロックはブロック内で距離・座標を直接指定します（回数バッジはアクションブロックのみ対象）。";
    } else if (stage.maxMultiplier === 1) {
      dom.effectiveMaxMultNote.textContent = hasHeading
        ? `本編動作：すべてのブロックが「×1（回転は${turnStep}°）」固定になります。`
        : "本編動作：すべてのブロックが「×1」固定になります。";
    } else {
      dom.effectiveMaxMultNote.textContent = hasHeading
        ? `本編動作：盤面サイズ連動で最大「×${effMaxMult}」（回転は${turnStep}°刻み・最大${turnStep * maxTurn}°）まで選択できます。`
        : `本編動作：盤面サイズ連動で最大「×${effMaxMult}」まで選択できます。`;
    }

    const hasTotalLimit = typeof stage.maxTotalBlocks === "number";
    dom.chkTotalLimit.checked = hasTotalLimit;
    dom.inputTotalLimit.disabled = !hasTotalLimit;
    if (document.activeElement !== dom.inputTotalLimit) {
      dom.inputTotalLimit.value = String(hasTotalLimit ? stage.maxTotalBlocks : stage.defaultChar === "ninja" ? 4 : 8);
    }
    const prof = CHARACTER_PROFILES[stage.defaultChar] || CHARACTER_PROFILES.piyo;
    dom.ninjaLimitNote.textContent = hasTotalLimit
      ? `本編ではレールに最大 ${stage.maxTotalBlocks} コまで配置できます。`
      : stage.defaultChar === "ninja"
      ? "⚠️ ニンジャは上限未指定（null）でも本編仕様により自動で「4コまで」になります。"
      : `未指定の場合、${prof.name}の既定上限（${prof.defaultMaxTotalBlocks}コ）が適用されます。`;

    renderBlockLimitsGrid(stage);

    if (document.activeElement !== dom.inputStageIntro) {
      dom.inputStageIntro.value = stage.intro;
    }
    if (document.activeElement !== dom.inputStageHintExtra) {
      dom.inputStageHintExtra.value = stage.hintExtra;
    }
    dom.previewNarratorFace.textContent = prof.icon;
    dom.previewNarratorIntro.textContent = stage.intro || "（未入力）";
    dom.previewNarratorHint.textContent = `🎉 ゴール おめでとう！ こんどは ${stage.hintExtra || "…"}`;
  }

  function renderStageBoard(stage) {
    const showAxisCoords = shouldShowCoords(stage, stage.defaultChar);
    const basePx = showAxisCoords
      ? Math.max(28, Math.min(58, Math.floor(Math.min(390 / stage.cols, 340 / stage.rows))))
      : Math.max(30, Math.min(64, Math.floor(Math.min(440 / stage.cols, 380 / stage.rows))));
    document.documentElement.style.setProperty("--ed-cols", String(stage.cols));
    document.documentElement.style.setProperty("--ed-rows", String(stage.rows));
    document.documentElement.style.setProperty("--ed-tile-size", `${basePx}px`);
    renderCoordAxesInto(dom.edCoordShell, dom.edCoordYAxis, dom.edCoordXAxis, dom.edCoordCorner, stage, showAxisCoords);

    const bfs = analyzeStageReachability(stage);
    const modeLabelMap = {
      piyo: "上下左右のみ",
      robo: "直角90°・上下左右のみ",
      kani: "よこあるき・45°斜めOK",
      ninja: "全方向・45°斜めOK",
      warp: "相対ワープ・川/岩とびこえOK",
      astro: "絶対座標(X,Y)・川/岩とびこえOK",
    };
    dom.reachStatusBadge.className = `reach-badge ${bfs.goalReachable ? "reach-ok" : "reach-err"}`;
    dom.reachStatusBadge.textContent = bfs.goalReachable ? "✅ ゴール到達可能" : "⛔ ゴール到達不能";
    if (bfs.isWarp) {
      dom.reachDetailText.textContent = bfs.goalReachable
        ? `最短 ${bfs.steps} ワープ（${bfs.keyCount > 0 ? `🔑×${bfs.keyCount}経由・` : ""}${modeLabelMap[stage.defaultChar]}）`
        : bfs.unreachableKeys.length > 0
        ? "🔑 カギに到達できないためゴールロック解除不可"
        : "ゴールが岩・水辺で着地できません";
    } else {
      dom.reachDetailText.textContent = bfs.goalReachable
        ? `最短 ${bfs.steps} 歩（${modeLabelMap[stage.defaultChar] || (bfs.allowDiag ? "8方向/斜めOK" : "上下左右のみ")}）`
        : bfs.unreachableKeys.length > 0
        ? "🔑 カギに到達できないためゴールロック解除不可"
        : "スタートからゴールへの道がありません";
    }

    const pathIndexMap = new Map();
    if (state.showBfsPath && bfs.goalReachable) {
      bfs.path.forEach((p, idx) => pathIndexMap.set(`${p.x},${p.y}`, idx));
    }

    const prof = CHARACTER_PROFILES[stage.defaultChar] || CHARACTER_PROFILES.piyo;
    const hasKeys = getStageKeyTiles(stage).length > 0;
    dom.stageEditorBoard.innerHTML = "";

    for (let y = 0; y < stage.rows; y++) {
      for (let x = 0; x < stage.cols; x++) {
        const cell = document.createElement("div");
        const isStart = stage.start.x === x && stage.start.y === y;
        const isGoal = stage.goal.x === x && stage.goal.y === y;
        const isVoid = !isStart && !isGoal && isVoidCell(stage, x, y);
        const tile = stage.tiles.find((t) => t.x === x && t.y === y);

        cell.className = `ed-cell ${(x + y) % 2 === 0 ? "cell-even" : "cell-odd"}`;
        if (isVoid) {
          cell.classList.remove("cell-even", "cell-odd");
          cell.classList.add("cell-void");
        } else if (tile && tile.type === "rock" && !isGoal) {
          cell.classList.add("cell-blocked");
        }

        const key = `${x},${y}`;
        if (pathIndexMap.has(key)) {
          cell.classList.add("cell-bfs-path");
          const stepNum = document.createElement("span");
          stepNum.className = "bfs-step-num";
          stepNum.textContent = String(pathIndexMap.get(key));
          cell.appendChild(stepNum);
        }

        cell.dataset.x = String(x);
        cell.dataset.y = String(y);

        let coordLabel = `${x},${y}`;
        if (showAxisCoords) {
          const { cx, cy } = gridToCoord(stage, x, y);
          cell.dataset.cx = String(cx);
          cell.dataset.cy = String(cy);
          if (cy === 0) cell.classList.add("cell-axis-x");
          if (cx === 0) cell.classList.add("cell-axis-y");
          if (cx === 0 && cy === 0) cell.classList.add("cell-origin");
          cell.addEventListener("pointerenter", () => setCoordAxisHoverInto(dom.edCoordXAxis, dom.edCoordYAxis, cx, cy, true));
          cell.addEventListener("pointerleave", () => setCoordAxisHoverInto(dom.edCoordXAxis, dom.edCoordYAxis, cx, cy, false));
          coordLabel = cx === 0 && cy === 0 ? "0,0" : `${formatSigned(cx)},${formatSigned(cy)}`;
          if (!state.showCoords && cx === 0 && cy === 0) {
            const originMark = document.createElement("span");
            originMark.className = "origin-mark";
            originMark.textContent = "0,0";
            originMark.setAttribute("aria-hidden", "true");
            cell.appendChild(originMark);
          }
        }

        if (state.showCoords) {
          const coord = document.createElement("span");
          coord.className = "ed-coord";
          coord.textContent = coordLabel;
          cell.appendChild(coord);
        }

        if (isGoal) {
          if (hasKeys) cell.classList.add("cell-goal-locked");
          const item = document.createElement("span");
          item.className = "tile-item";
          item.textContent = "🚩";
          cell.appendChild(item);
          if (hasKeys) {
            const lockBadge = document.createElement("span");
            lockBadge.className = "goal-lock-badge";
            lockBadge.textContent = "🔒";
            lockBadge.setAttribute("aria-hidden", "true");
            cell.appendChild(lockBadge);
          }
        } else if (!isVoid && tile && TILE_META[tile.type]) {
          if (tile.type === "rock") {
            const rockWrap = document.createElement("div");
            rockWrap.className = "rock-obstacle";
            rockWrap.innerHTML = getRockObstacleSvg();
            const badge = document.createElement("span");
            badge.className = "blocked-badge";
            badge.textContent = "⛔";
            cell.append(rockWrap, badge);
          } else {
            if (tile.type === "key") cell.classList.add("cell-key");
            const item = document.createElement("span");
            item.className = "tile-item";
            item.textContent = TILE_META[tile.type].icon;
            cell.appendChild(item);
          }
        }

        if (isStart) {
          const ghost = document.createElement("div");
          ghost.className = "ed-char-ghost";
          ghost.innerHTML = getCharacterSvg(stage.defaultChar);
          if (prof.hasHeading) {
            const ring = document.createElement("div");
            ring.className = `char-heading-ring ${prof.ringClass || ""}`;
            ring.style.setProperty("--char-dir", `${stage.startDir || 0}deg`);
            ghost.appendChild(ring);
          }
          const sb = document.createElement("span");
          sb.className = "ed-start-badge";
          sb.textContent = "START";
          cell.append(ghost, sb);
        }

        dom.stageEditorBoard.appendChild(cell);
      }
    }
  }

  function renderStageDiscoveryPreview(stage) {
    const catalog = getStageDiscoveryCatalog(stage);
    const bfs = analyzeStageReachability(stage);
    const unreachableTypes = new Set(bfs.unreachableTiles.map((t) => t.type));

    dom.stageDiscoveryCount.textContent = `${catalog.length}件`;
    dom.stageDiscoveryPreview.innerHTML = "";
    catalog.forEach((entry) => {
      const warn = entry.tileType && unreachableTypes.has(entry.tileType);
      const li = document.createElement("li");
      li.className = `discovery-preview-item ${warn ? "warn-unreachable" : ""}`;
      li.innerHTML = `
        <span>${entry.icon}</span>
        <span>${escapeHtml(entry.label)}</span>
        ${warn ? `<span class="mini-badge mini-badge-warn">到達不能</span>` : ""}
      `;
      dom.stageDiscoveryPreview.appendChild(li);
    });
  }

  function renderBlockLimitsGrid(stage) {
    const prof = CHARACTER_PROFILES[stage.defaultChar] || CHARACTER_PROFILES.piyo;
    dom.blockLimitsGrid.innerHTML = "";

    BLOCK_ORDER.forEach((type) => {
      const meta = BLOCK_META[type];
      const hasVal = stage.blockLimits && Object.prototype.hasOwnProperty.call(stage.blockLimits, type);
      const val = hasVal ? stage.blockLimits[type] : null;
      const isRelevant =
        !meta.isMove && !meta.isTurn && !meta.isWarpRel && !meta.isWarpAbs ? true : prof.moveBlocks.includes(type);

      const chip = document.createElement("div");
      chip.className = `limit-chip ${val === 0 ? "state-locked" : typeof val === "number" ? "state-limited" : ""}`;
      if (!isRelevant) {
        chip.title = `※現在の主役(${prof.name})のパレットには表示されません`;
        chip.style.opacity = "0.72";
      }

      const labelWrap = document.createElement("div");
      labelWrap.className = "limit-chip-label";
      labelWrap.innerHTML = `<span>${meta.icon}</span><span>${escapeHtml(getBlockLabel(type, stage.defaultChar))}</span>`;

      const ctrl = document.createElement("div");
      ctrl.className = "limit-chip-ctrl";

      const cycleBtn = document.createElement("button");
      cycleBtn.type = "button";
      cycleBtn.className = "limit-cycle-btn";
      cycleBtn.title = "クリックで ∞ → 1 → 2 → 3 → 4 → 🔒(0) を切り替え";
      cycleBtn.textContent = val === null ? "∞" : val === 0 ? "🔒0" : `${val}個`;

      cycleBtn.addEventListener("click", () => {
        pushHistory();
        const cycle = [null, 1, 2, 3, 4, 0];
        const curIdx = cycle.indexOf(val === null ? null : val);
        const next = curIdx >= 0 ? cycle[(curIdx + 1) % cycle.length] : null;
        if (!stage.blockLimits) stage.blockLimits = {};
        if (next === null) delete stage.blockLimits[type];
        else stage.blockLimits[type] = next;
        renderAll();
      });

      const numInput = document.createElement("input");
      numInput.type = "number";
      numInput.className = "limit-num-input";
      numInput.min = "0";
      numInput.max = "16";
      numInput.placeholder = "∞";
      numInput.value = val === null ? "" : String(val);
      numInput.title = "数値直接入力（空欄で無制限、0で使用禁止）";

      numInput.addEventListener("change", () => {
        pushHistory();
        if (!stage.blockLimits) stage.blockLimits = {};
        if (numInput.value.trim() === "") {
          delete stage.blockLimits[type];
        } else {
          stage.blockLimits[type] = clampInt(numInput.value, 0, 16, 1);
        }
        renderAll();
      });

      ctrl.append(cycleBtn, numInput);
      chip.append(labelWrap, ctrl);
      dom.blockLimitsGrid.appendChild(chip);
    });
  }

  // ==================== 盤面ドラッグ連続ペイント & 右クリック消しゴム ====================
  const paintSession = {
    active: false,
    isEraseDrag: false,
    voidMode: "void",
    snapshot: null,
    changed: false,
    lastKey: null,
  };

  function applyPaintAtCell(stage, x, y, isErase) {
    if (x < 0 || x >= stage.cols || y < 0 || y >= stage.rows) return false;
    const isStart = stage.start.x === x && stage.start.y === y;
    const isGoal = stage.goal.x === x && stage.goal.y === y;

    if (isErase) {
      const hadTile = stage.tiles.some((t) => t.x === x && t.y === y);
      const hadVoid = isVoidCell(stage, x, y);
      if (hadTile) {
        stage.tiles = stage.tiles.filter((t) => !(t.x === x && t.y === y));
        return true;
      }
      if (hadVoid) {
        stage.voidCells = stage.voidCells.filter((v) => !(v.x === x && v.y === y));
        return true;
      }
      return false;
    }

    const tool = state.paintTool;
    if (tool === "start") {
      if (isGoal) {
        showToast("⚠️ ゴールと同じマスにはスタートを置けません");
        return false;
      }
      if (isStart) return false;
      stage.voidCells = stage.voidCells.filter((v) => !(v.x === x && v.y === y));
      stage.tiles = stage.tiles.filter((t) => !(t.x === x && t.y === y));
      stage.start = { x, y };
      return true;
    }
    if (tool === "goal") {
      if (isStart) {
        showToast("⚠️ スタートと同じマスにはゴールを置けません");
        return false;
      }
      if (isGoal) return false;
      stage.voidCells = stage.voidCells.filter((v) => !(v.x === x && v.y === y));
      stage.tiles = stage.tiles.filter((t) => !(t.x === x && t.y === y));
      stage.goal = { x, y };
      return true;
    }
    if (tool === "void") {
      if (isStart || isGoal) return false;
      const currentlyVoid = isVoidCell(stage, x, y);
      if (paintSession.voidMode === "void" && !currentlyVoid) {
        stage.tiles = stage.tiles.filter((t) => !(t.x === x && t.y === y));
        stage.voidCells.push({ x, y });
        return true;
      }
      if (paintSession.voidMode === "fill" && currentlyVoid) {
        stage.voidCells = stage.voidCells.filter((v) => !(v.x === x && v.y === y));
        return true;
      }
      return false;
    }
    if (tool === "erase") {
      return applyPaintAtCell(stage, x, y, true);
    }

    if (isStart || isGoal) return false;
    const existing = stage.tiles.find((t) => t.x === x && t.y === y);
    if (existing && existing.type === tool && !isVoidCell(stage, x, y)) return false;
    stage.voidCells = stage.voidCells.filter((v) => !(v.x === x && v.y === y));
    stage.tiles = stage.tiles.filter((t) => !(t.x === x && t.y === y));
    stage.tiles.push({ x, y, type: tool });
    return true;
  }

  function resizeStageGrid(stage, newCols, newRows, resetEndpoints = false) {
    pushHistory();
    const cols = clampInt(newCols, 3, 10, stage.cols);
    const rows = clampInt(newRows, 3, 10, stage.rows);
    stage.cols = cols;
    stage.rows = rows;

    if (resetEndpoints) {
      stage.start = { x: 0, y: rows - 1 };
      stage.goal = { x: cols - 1, y: 0 };
    } else {
      stage.start = { x: Math.min(stage.start.x, cols - 1), y: Math.min(stage.start.y, rows - 1) };
      stage.goal = { x: Math.min(stage.goal.x, cols - 1), y: Math.min(stage.goal.y, rows - 1) };
      if (stage.start.x === stage.goal.x && stage.start.y === stage.goal.y) {
        stage.goal = { x: stage.start.x === 0 ? cols - 1 : 0, y: stage.start.y === 0 ? rows - 1 : 0 };
      }
    }

    stage.voidCells = (stage.voidCells || []).filter(
      (v) =>
        v.x >= 0 && v.x < cols && v.y >= 0 && v.y < rows &&
        !(v.x === stage.start.x && v.y === stage.start.y) &&
        !(v.x === stage.goal.x && v.y === stage.goal.y)
    );
    stage.tiles = (stage.tiles || []).filter(
      (t) =>
        t.x >= 0 && t.x < cols && t.y >= 0 && t.y < rows &&
        !(t.x === stage.start.x && t.y === stage.start.y) &&
        !(t.x === stage.goal.x && t.y === stage.goal.y) &&
        !isVoidCell(stage, t.x, t.y)
    );
    playtestStopAndReset(true);
    renderAll();
  }

  // ==================== パネル2: エディタ内ミニ試走テスト ====================
  function getPlaytestProgram() {
    const stage = getSelectedStage();
    const key = stage ? stage.id : "__none__";
    if (!state.playtest.programsByStageId[key]) state.playtest.programsByStageId[key] = [];
    return state.playtest.programsByStageId[key];
  }

  function playtestSyncToStage(resetChar = false) {
    const stage = getSelectedStage();
    if (!stage) return;
    if (resetChar || !CHARACTER_PROFILES[state.playtest.characterId]) {
      state.playtest.characterId = stage.defaultChar || "piyo";
    }
    state.playtest.charPos = { ...stage.start };
    state.playtest.charDir = stage.startDir || 0;
    state.playtest.charVisualDeg = stage.startDir || 0;
    state.playtest.rainbowMode = false;
    state.playtest.collectedKeys = new Set();
    state.playtest.insertIndex = null;
  }

  function playtestGetLimit(stage, type) {
    if (stage && stage.blockLimits && Object.prototype.hasOwnProperty.call(stage.blockLimits, type)) {
      return stage.blockLimits[type];
    }
    return null;
  }

  function playtestGetRemainingStock(stage, type) {
    const lim = playtestGetLimit(stage, type);
    if (lim === null || lim === undefined) return Infinity;
    const used = getPlaytestProgram().filter((s) => s.type === type).length;
    return Math.max(0, lim - used);
  }

  function playtestGetEffectiveMaxTotal(stage) {
    if (stage && typeof stage.maxTotalBlocks === "number") return stage.maxTotalBlocks;
    const prof = CHARACTER_PROFILES[state.playtest.characterId] || CHARACTER_PROFILES.piyo;
    return prof.defaultMaxTotalBlocks || 16;
  }

  function playtestSetNarrator(text, face = "🐣") {
    dom.ptNarratorFace.textContent = face;
    dom.ptNarratorText.textContent = text;
  }

  function playtestRenderKeyStatus(stage) {
    const totalKeys = getStageKeyTiles(stage).length;
    const collectedCount = state.playtest.collectedKeys.size;
    if (dom.ptKeyBadge) {
      dom.ptKeyBadge.classList.toggle("hidden", totalKeys === 0);
      dom.ptKeyBadge.classList.toggle("keys-ready", totalKeys > 0 && collectedCount >= totalKeys);
    }
    if (dom.ptKeyText && totalKeys > 0) {
      dom.ptKeyText.textContent =
        collectedCount >= totalKeys ? `${collectedCount} / ${totalKeys} OK!` : `${collectedCount} / ${totalKeys}`;
    }

    const goalCell = ptCellAt(stage.goal.x, stage.goal.y);
    if (goalCell) {
      const isLocked = totalKeys > 0 && collectedCount < totalKeys;
      goalCell.classList.toggle("cell-goal-locked", isLocked);
      goalCell.classList.toggle("cell-goal-unlocked", totalKeys > 0 && !isLocked);
      let badge = goalCell.querySelector(".goal-lock-badge");
      if (isLocked) {
        if (!badge) {
          badge = document.createElement("span");
          badge.className = "goal-lock-badge";
          badge.textContent = "🔒";
          badge.setAttribute("aria-hidden", "true");
          goalCell.appendChild(badge);
        }
      } else if (badge) {
        badge.remove();
      }
    }
  }

  function playtestUpdateGridMetrics(stage) {
    const showCoords = shouldShowCoords(stage, state.playtest.characterId);
    const basePx = showCoords
      ? Math.max(24, Math.min(60, Math.floor(Math.min(370 / stage.cols, 300 / stage.rows))))
      : Math.max(26, Math.min(64, Math.floor(Math.min(420 / stage.cols, 340 / stage.rows))));
    const scaledPx = Math.max(20, Math.round((basePx * state.playtest.tileScalePercent) / 100));
    state.playtest.tilePx = scaledPx;
    document.documentElement.style.setProperty("--pt-cols", String(stage.cols));
    document.documentElement.style.setProperty("--pt-rows", String(stage.rows));
    document.documentElement.style.setProperty("--pt-tile-size", `${scaledPx}px`);
    dom.ptBoardSizeLabel.textContent = `📐 ${stage.cols}×${stage.rows} マス`;
    dom.ptScaleReset.textContent = `${state.playtest.tileScalePercent}%`;
    playtestUpdateCharPosition(state.playtest.charPos.x, state.playtest.charPos.y);
  }

  function playtestUpdateCharPosition(x, y) {
    state.playtest.charPos = { x, y };
    const sz = state.playtest.tilePx || 60;
    dom.ptCharSprite.style.transform = `translate(${x * sz}px, ${y * sz}px)`;
  }

  function playtestUpdateHeadingUi() {
    const prof = CHARACTER_PROFILES[state.playtest.characterId] || CHARACTER_PROFILES.piyo;
    const hasHeading = Boolean(prof.hasHeading);
    const ring = dom.ptCharSprite.querySelector(".char-heading-ring");
    if (ring) {
      ring.style.setProperty("--char-dir", `${state.playtest.charVisualDeg}deg`);
      ring.classList.toggle("hidden", !hasHeading);
      ring.classList.toggle("ring-crab", prof.ringClass === "ring-crab");
    }
    dom.ptHeadingBadge.classList.toggle("hidden", !hasHeading);
    const info = DIR_INFO[state.playtest.charDir] || DIR_INFO[0];
    if (prof.id === "kani") {
      dom.ptHeadingText.textContent = `${info.arrow} ${state.playtest.charDir}° (よこあるき・45°)`;
    } else if (prof.id === "robo") {
      dom.ptHeadingText.textContent = `${info.arrow} ${state.playtest.charDir}° (ちょっかく90°)`;
    } else {
      dom.ptHeadingText.textContent = `${info.arrow} ${state.playtest.charDir}°`;
    }
  }

  function playtestRenderCharSprite() {
    const inner = document.createElement("div");
    inner.className = "character-inner";
    if (state.playtest.rainbowMode) inner.classList.add("rainbow-aura");
    inner.innerHTML = getCharacterSvg(state.playtest.characterId);

    const ring = document.createElement("div");
    ring.className = "char-heading-ring";

    dom.ptCharSprite.innerHTML = "";
    dom.ptCharSprite.append(ring, inner);
    playtestUpdateHeadingUi();
  }

  function playtestRenderBoard(stage) {
    const showCoords = shouldShowCoords(stage, state.playtest.characterId);
    state.playtest.collectedKeys = new Set();
    playtestUpdateGridMetrics(stage);
    renderCoordAxesInto(dom.ptCoordShell, dom.ptCoordYAxis, dom.ptCoordXAxis, dom.ptCoordCorner, stage, showCoords);
    dom.ptGridBoard.innerHTML = "";
    dom.ptFxLayer.innerHTML = "";

    for (let y = 0; y < stage.rows; y++) {
      for (let x = 0; x < stage.cols; x++) {
        const cell = document.createElement("div");
        cell.className = `pt-cell ${(x + y) % 2 === 0 ? "cell-even" : "cell-odd"}`;
        cell.dataset.x = String(x);
        cell.dataset.y = String(y);

        if (showCoords) {
          const { cx, cy } = gridToCoord(stage, x, y);
          cell.dataset.cx = String(cx);
          cell.dataset.cy = String(cy);
          if (cy === 0) cell.classList.add("cell-axis-x");
          if (cx === 0) cell.classList.add("cell-axis-y");
          if (cx === 0 && cy === 0) {
            cell.classList.add("cell-origin");
            const originMark = document.createElement("span");
            originMark.className = "origin-mark";
            originMark.textContent = "0,0";
            originMark.setAttribute("aria-hidden", "true");
            cell.appendChild(originMark);
          }
          cell.addEventListener("pointerenter", () => setCoordAxisHoverInto(dom.ptCoordXAxis, dom.ptCoordYAxis, cx, cy, true));
          cell.addEventListener("pointerleave", () => setCoordAxisHoverInto(dom.ptCoordXAxis, dom.ptCoordYAxis, cx, cy, false));
        }

        if (stage.goal.x === x && stage.goal.y === y) {
          const item = document.createElement("span");
          item.className = "tile-item";
          item.textContent = "🚩";
          cell.appendChild(item);
        } else if (isVoidCell(stage, x, y) && !(stage.start.x === x && stage.start.y === y)) {
          cell.classList.remove("cell-even", "cell-odd");
          cell.classList.add("cell-void");
        } else {
          const tile = stage.tiles.find((t) => t.x === x && t.y === y);
          if (tile && TILE_META[tile.type]) {
            if (tile.type === "rock") {
              cell.classList.add("cell-blocked");
              const rw = document.createElement("div");
              rw.className = "rock-obstacle";
              rw.innerHTML = getRockObstacleSvg();
              const badge = document.createElement("span");
              badge.className = "blocked-badge";
              badge.textContent = "⛔";
              cell.append(rw, badge);
            } else {
              if (tile.type === "key") cell.classList.add("cell-key");
              const item = document.createElement("span");
              item.className = "tile-item";
              item.textContent = TILE_META[tile.type].icon;
              cell.appendChild(item);
            }
          }
        }
        dom.ptGridBoard.appendChild(cell);
      }
    }

    state.playtest.rainbowMode = false;
    state.playtest.charVisualDeg = stage.startDir || 0;
    state.playtest.charDir = normalizeDir(stage.startDir || 0);
    playtestRenderCharSprite();
    playtestUpdateCharPosition(stage.start.x, stage.start.y);
    playtestRenderKeyStatus(stage);
  }

  function playtestRenderSidePanel(stage) {
    dom.ptStageGoalInfo.textContent = `めやす：${stage.targetBlocks}コ`;
    Object.entries(dom.ptStampSlots).forEach(([k, el]) => {
      el.classList.toggle("earned", Boolean(state.playtest.stamps[k]));
    });

    const catalog = getStageDiscoveryCatalog(stage);
    let found = 0;
    dom.ptDiscoveryList.innerHTML = "";
    catalog.forEach((entry) => {
      const ok = state.playtest.discoveries.has(entry.key);
      if (ok) found++;
      const li = document.createElement("li");
      li.className = `pt-discovery-item ${ok ? "found" : ""}`;
      li.innerHTML = `<span>${ok ? entry.icon : "❔"}</span><span>${escapeHtml(ok ? entry.label : "ひみつ の はっけん")}</span>`;
      dom.ptDiscoveryList.appendChild(li);
    });
    dom.ptDiscoveryCount.textContent = `${found} / ${catalog.length}`;
  }

  function playtestRenderPaletteStock(stage) {
    const prof = CHARACTER_PROFILES[state.playtest.characterId] || CHARACTER_PROFILES.piyo;
    dom.ptPaletteMoveGroup.querySelectorAll(".pt-palette-block").forEach((btn) => {
      const bType = btn.dataset.type;
      btn.classList.toggle("hidden", !prof.moveBlocks.includes(bType));
      const lbl = btn.querySelector(".pt-block-label");
      if (lbl) lbl.textContent = getBlockLabel(bType, prof.id);
    });

    dom.ptPaletteBlocks.forEach((btn) => {
      const type = btn.dataset.type;
      const limit = playtestGetLimit(stage, type);
      const rem = playtestGetRemainingStock(stage, type);
      const badge = btn.querySelector(".pt-stock-badge");
      btn.classList.remove("palette-exhausted", "palette-locked");
      badge.classList.remove("badge-limited", "badge-empty");

      if (limit === 0) {
        btn.classList.add("palette-locked");
        badge.classList.add("badge-empty");
        badge.textContent = "🔒";
        btn.draggable = false;
      } else if (limit !== null && limit !== undefined) {
        if (rem === 0) {
          btn.classList.add("palette-exhausted");
          badge.classList.add("badge-empty");
          badge.textContent = "0";
          btn.draggable = false;
        } else {
          badge.classList.add("badge-limited");
          badge.textContent = `あと${rem}`;
          btn.draggable = true;
        }
      } else {
        badge.textContent = "∞";
        btn.draggable = true;
      }
    });

    const maxTotal = playtestGetEffectiveMaxTotal(stage);
    const used = getPlaytestProgram().length;
    const show = maxTotal < 16;
    dom.ptTotalLimitBadge.classList.toggle("hidden", !show);
    if (show) {
      const rem = Math.max(0, maxTotal - used);
      dom.ptTotalRemaining.textContent = String(rem);
      dom.ptTotalMax.textContent = String(maxTotal);
      dom.ptTotalLimitBadge.classList.toggle("limit-full", rem === 0);
    }
  }

  function playtestCreateInsertSlot(slotIndex) {
    const slot = document.createElement("button");
    slot.type = "button";
    slot.className = `rail-insert-slot ${state.playtest.insertIndex === slotIndex ? "active-slot" : ""}`;
    slot.dataset.insertIndex = String(slotIndex);
    slot.innerHTML = `<span class="slot-plus">＋</span><span class="slot-sub">ここ</span>`;
    slot.addEventListener("click", () => {
      if (state.playtest.isRunning) return;
      sound.playClick();
      state.playtest.insertIndex = state.playtest.insertIndex === slotIndex ? null : slotIndex;
      playtestRenderRail();
    });
    return slot;
  }

  function playtestRenderRail(activeIndex = -1) {
    const stage = getSelectedStage();
    if (!stage) return;
    const program = getPlaytestProgram();
    const stageMaxMult = stage.maxMultiplier === 1 ? 1 : Math.max(4, Math.max(stage.cols, stage.rows) - 1);
    const turnStep = getTurnStepDeg(state.playtest.characterId);
    const maxTurn = getMaxTurnSteps(state.playtest.characterId);

    if (state.playtest.insertIndex !== null && state.playtest.insertIndex > program.length) {
      state.playtest.insertIndex = null;
    }

    dom.ptProgramRail.querySelectorAll(".pt-block-step, .rail-insert-slot").forEach((el) => el.remove());
    dom.ptRailDropHint.classList.toggle("hidden", program.length > 0);
    dom.ptProgramRail.insertBefore(playtestCreateInsertSlot(0), dom.ptRailDropHint);

    const stepMult = (step, meta) => {
      if (state.playtest.isRunning) return;
      if (stageMaxMult <= 1) {
        sound.playBump();
        playtestSetNarrator("🔒 このステージは ×1 固定パズルです！", "🔒");
        return;
      }
      sound.playClick();
      const maxM = meta.isTurn ? maxTurn : stageMaxMult;
      step.count = (step.count % maxM) + 1;
      playtestRenderRail();
    };

    const buildParamDirBtn = (emoji, isZero, title, onClick) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `param-dir-btn${isZero ? " is-zero" : ""}`;
      btn.title = title;
      btn.textContent = emoji;
      btn.addEventListener("pointerdown", (e) => e.stopPropagation());
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (state.playtest.isRunning) return;
        sound.playClick();
        onClick();
        playtestRenderRail();
      });
      return btn;
    };

    const buildParamStepper = (valText, canDec, canInc, onDec, onInc) => {
      const wrap = document.createElement("div");
      wrap.className = "param-stepper";

      const decBtn = document.createElement("button");
      decBtn.type = "button";
      decBtn.className = "param-step-btn";
      decBtn.textContent = "−";
      decBtn.disabled = !canDec;
      decBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
      decBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (state.playtest.isRunning || !canDec) return;
        sound.playClick();
        onDec();
        playtestRenderRail();
      });

      const valEl = document.createElement("span");
      valEl.className = "param-val";
      valEl.textContent = valText;

      const incBtn = document.createElement("button");
      incBtn.type = "button";
      incBtn.className = "param-step-btn";
      incBtn.textContent = "＋";
      incBtn.disabled = !canInc;
      incBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
      incBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (state.playtest.isRunning || !canInc) return;
        sound.playClick();
        onInc();
        playtestRenderRail();
      });

      wrap.append(decBtn, valEl, incBtn);
      return wrap;
    };

    program.forEach((step, idx) => {
      const meta = BLOCK_META[step.type];
      if (!meta) return;
      const isParamBlock = Boolean(meta.isWarpRel || meta.isWarpAbs);
      if (isParamBlock) {
        step.count = 1;
      } else {
        const maxM = stageMaxMult === 1 ? 1 : meta.isTurn ? maxTurn : stageMaxMult;
        if (step.count > maxM) step.count = maxM;
      }

      const el = document.createElement("div");
      el.className = `pt-block pt-block-step pt-${meta.cls}${isParamBlock ? " block-param-wide" : ""} ${
        idx === activeIndex ? "block-active" : ""
      }`;
      el.dataset.index = String(idx);
      el.draggable = true;

      if (meta.isWarpRel) {
        const maxXStep = Math.max(0, stage.cols - 1);
        const maxYStep = Math.max(0, stage.rows - 1);
        if (step.xDir !== "left" && step.xDir !== "right") step.xDir = "right";
        if (step.yDir !== "up" && step.yDir !== "down") step.yDir = "up";
        step.xVal = Math.max(0, Math.min(maxXStep, Number(step.xVal) || 0));
        step.yVal = Math.max(0, Math.min(maxYStep, Number(step.yVal) || 0));

        const headerBadge = document.createElement("div");
        headerBadge.className = "param-header-badge";
        headerBadge.innerHTML = `<span>${meta.icon}</span><span>ワープ</span>`;

        const xRow = document.createElement("div");
        xRow.className = "param-row";
        const xArrow = step.xDir === "left" ? "⬅️" : "➡️";
        const xDirBtn = buildParamDirBtn(xArrow, step.xVal === 0, "ひだり・みぎを きりかえ", () => {
          step.xDir = step.xDir === "left" ? "right" : "left";
        });
        const xStepper = buildParamStepper(
          `${step.xVal}`,
          step.xVal > 0,
          step.xVal < maxXStep,
          () => {
            step.xVal = Math.max(0, step.xVal - 1);
          },
          () => {
            step.xVal = Math.min(maxXStep, step.xVal + 1);
          }
        );
        xRow.append(xDirBtn, xStepper);

        const yRow = document.createElement("div");
        yRow.className = "param-row";
        const yArrow = step.yDir === "up" ? "⬆️" : "⬇️";
        const yDirBtn = buildParamDirBtn(yArrow, step.yVal === 0, "うえ・したを きりかえ", () => {
          step.yDir = step.yDir === "up" ? "down" : "up";
        });
        const yStepper = buildParamStepper(
          `${step.yVal}`,
          step.yVal > 0,
          step.yVal < maxYStep,
          () => {
            step.yVal = Math.max(0, step.yVal - 1);
          },
          () => {
            step.yVal = Math.min(maxYStep, step.yVal + 1);
          }
        );
        yRow.append(yDirBtn, yStepper);

        const labelSpan = document.createElement("span");
        labelSpan.className = "pt-block-label";
        const xSummary = step.xVal === 0 ? "よこ0" : `${xArrow}${step.xVal}`;
        const ySummary = step.yVal === 0 ? "たて0" : `${yArrow}${step.yVal}`;
        labelSpan.textContent = `${xSummary}  ${ySummary}`;

        el.append(headerBadge, xRow, yRow, labelSpan);
      } else if (meta.isWarpAbs) {
        const bounds = getCoordBounds(stage);
        step.targetX = Math.max(bounds.minX, Math.min(bounds.maxX, Number(step.targetX) || 0));
        step.targetY = Math.max(bounds.minY, Math.min(bounds.maxY, Number(step.targetY) || 0));

        const headerBadge = document.createElement("div");
        headerBadge.className = "param-header-badge";
        headerBadge.innerHTML = `<span>${meta.icon}</span><span>ざひょう</span>`;

        const xRow = document.createElement("div");
        xRow.className = "param-row";
        const xTag = document.createElement("span");
        xTag.className = "param-axis-tag";
        xTag.textContent = "X";
        const xStepper = buildParamStepper(
          formatSigned(step.targetX),
          step.targetX > bounds.minX,
          step.targetX < bounds.maxX,
          () => {
            step.targetX = Math.max(bounds.minX, step.targetX - 1);
          },
          () => {
            step.targetX = Math.min(bounds.maxX, step.targetX + 1);
          }
        );
        xRow.append(xTag, xStepper);

        const yRow = document.createElement("div");
        yRow.className = "param-row";
        const yTag = document.createElement("span");
        yTag.className = "param-axis-tag";
        yTag.textContent = "Y";
        const yStepper = buildParamStepper(
          formatSigned(step.targetY),
          step.targetY > bounds.minY,
          step.targetY < bounds.maxY,
          () => {
            step.targetY = Math.max(bounds.minY, step.targetY - 1);
          },
          () => {
            step.targetY = Math.min(bounds.maxY, step.targetY + 1);
          }
        );
        yRow.append(yTag, yStepper);

        const labelSpan = document.createElement("span");
        labelSpan.className = "pt-block-label";
        labelSpan.textContent = `(${formatSigned(step.targetX)}, ${formatSigned(step.targetY)})`;

        el.append(headerBadge, xRow, yRow, labelSpan);
      } else {
        const iconSpan = document.createElement("span");
        iconSpan.className = "pt-block-icon";
        iconSpan.textContent = meta.icon;

        const labelSpan = document.createElement("span");
        labelSpan.className = "pt-block-label";
        labelSpan.textContent = getBlockLabel(step.type, state.playtest.characterId);

        const countBtn = document.createElement("button");
        countBtn.type = "button";
        countBtn.className = `block-count-badge ${stageMaxMult <= 1 ? "badge-locked" : ""}`;
        countBtn.textContent = meta.isTurn ? `${step.count * turnStep}°` : `×${step.count}`;
        countBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          stepMult(step, meta);
        });

        el.append(iconSpan, labelSpan, countBtn);
      }

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "block-remove-btn";
      removeBtn.textContent = "✕";
      removeBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
      removeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (state.playtest.isRunning) return;
        sound.playClick();
        program.splice(idx, 1);
        if (state.playtest.insertIndex !== null && idx < state.playtest.insertIndex) {
          state.playtest.insertIndex--;
        }
        playtestRenderRail();
      });

      el.appendChild(removeBtn);
      el.addEventListener("click", () => {
        if (isParamBlock) return;
        stepMult(step, meta);
      });
      el.addEventListener("dragstart", (e) => {
        if (state.playtest.isRunning) {
          e.preventDefault();
          return;
        }
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("application/json", JSON.stringify({ source: "pt-rail", fromIndex: idx }));
      });

      dom.ptProgramRail.insertBefore(el, dom.ptRailDropHint);
      dom.ptProgramRail.insertBefore(playtestCreateInsertSlot(idx + 1), dom.ptRailDropHint);
    });

    playtestRenderPaletteStock(stage);
  }

  function playtestAddBlock(type, targetIndex = state.playtest.insertIndex, keepInsert = true) {
    if (state.playtest.isRunning || !BLOCK_META[type]) return;
    const stage = getSelectedStage();
    if (!stage) return;

    if (playtestGetRemainingStock(stage, type) <= 0) {
      sound.playBump();
      playtestSetNarrator(`🔒 「${getBlockLabel(type, state.playtest.characterId)}」は上限に達しています`, "✋");
      return;
    }
    const program = getPlaytestProgram();
    const maxTotal = playtestGetEffectiveMaxTotal(stage);
    if (program.length >= maxTotal) {
      sound.playBump();
      playtestSetNarrator(`⚡ 合計上限（${maxTotal}コ）に達しています`, "⚡");
      return;
    }

    sound.playAddBlock();
    let block = { type, count: 1 };
    if (type === "warpRel") {
      block = {
        type,
        count: 1,
        xDir: "right",
        xVal: Math.min(1, Math.max(0, stage.cols - 1)),
        yDir: "up",
        yVal: 0,
      };
    } else if (type === "warpAbs") {
      block = {
        type,
        count: 1,
        targetX: 0,
        targetY: 0,
      };
    }
    if (targetIndex !== null && targetIndex >= 0 && targetIndex <= program.length) {
      program.splice(targetIndex, 0, block);
      state.playtest.insertIndex = keepInsert && targetIndex < program.length - 1 ? targetIndex + 1 : null;
    } else {
      program.push(block);
      state.playtest.insertIndex = null;
    }
    playtestRenderRail();
  }

  function renderPlaytestPanel() {
    const stage = getSelectedStage();
    if (!stage) return;
    if (!CHARACTER_PROFILES[state.playtest.characterId]) {
      state.playtest.characterId = stage.defaultChar || "piyo";
    }
    dom.ptCharBtns.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.char === state.playtest.characterId);
    });
    dom.btnPtSpeed.textContent = state.playtest.fastSpeed ? "⏱️ 速度：はやい" : "⏱️ 速度：ふつう";
    dom.btnPtSound.textContent = sound.enabled ? "🔊 効果音 ON" : "🔇 効果音 OFF";

    playtestRenderBoard(stage);
    playtestRenderSidePanel(stage);
    playtestRenderRail();
    const prof = CHARACTER_PROFILES[state.playtest.characterId] || CHARACTER_PROFILES.piyo;
    playtestSetNarrator(stage.intro || prof.summary, prof.icon);
  }

  function playtestStopAndReset(silent = false) {
    state.playtest.runToken++;
    state.playtest.isRunning = false;
    dom.ptBtnRun.textContent = "▶️ うごかす";
    dom.ptBtnRun.classList.remove("running");
    const stage = getSelectedStage();
    if (!stage) return;
    if (silent || state.activeTab === "playtest") {
      playtestSyncToStage(false);
    }
    if (state.activeTab === "playtest") {
      playtestRenderBoard(stage);
      playtestRenderRail(-1);
      const prof = CHARACTER_PROFILES[state.playtest.characterId] || CHARACTER_PROFILES.piyo;
      playtestSetNarrator(stage.intro || prof.summary, prof.icon);
    }
  }

  function ptCellAt(x, y) {
    return dom.ptGridBoard.querySelector(`.pt-cell[data-x="${x}"][data-y="${y}"]`);
  }

  function ptSpawnFx(x, y, emoji) {
    const sz = state.playtest.tilePx || 60;
    const el = document.createElement("div");
    el.className = "fx-particle";
    el.textContent = emoji;
    el.style.left = `${x * sz + sz / 2}px`;
    el.style.top = `${y * sz + sz / 2}px`;
    dom.ptFxLayer.appendChild(el);
    setTimeout(() => el.remove(), 1000);
  }

  let ptToastTimer = null;
  function ptShowDiscoveryToast(msg) {
    dom.ptDiscoveryToast.textContent = msg;
    dom.ptDiscoveryToast.classList.remove("hidden");
    clearTimeout(ptToastTimer);
    ptToastTimer = setTimeout(() => dom.ptDiscoveryToast.classList.add("hidden"), 2400);
  }

  function ptTriggerAnim(cls, dur = 440) {
    const inner = dom.ptCharSprite.querySelector(".character-inner");
    if (!inner) return;
    inner.classList.remove("anim-jump", "anim-spin", "anim-bump", "anim-happy", "anim-warp");
    void inner.offsetWidth;
    inner.classList.add(cls);
    if (cls !== "anim-happy") {
      setTimeout(() => inner.classList.remove(cls), dur);
    }
  }

  function ptPaintTrail(x, y) {
    const cell = ptCellAt(x, y);
    if (!cell) return;
    cell.classList.add(state.playtest.rainbowMode ? "trail-rainbow" : "trail-normal");
  }

  function ptMarkSubBadge(x, y, emoji) {
    const cell = ptCellAt(x, y);
    if (!cell) return;
    const prev = cell.querySelector(".tile-sub-badge");
    if (prev) prev.remove();
    const b = document.createElement("span");
    b.className = "tile-sub-badge";
    b.textContent = emoji;
    cell.appendChild(b);
  }

  function ptRecordDiscovery(stage, key, msg, face = "🔍") {
    state.playtest.discoveries.add(key);
    state.playtest.stamps.discovery = true;
    sound.playDiscover();
    ptShowDiscoveryToast(msg);
    playtestSetNarrator(msg, face);
    playtestRenderSidePanel(stage);
  }

  function ptCheckGimmick(stage, x, y, actionType) {
    const tileHere = stage.tiles.find((t) => t.x === x && t.y === y);
    let found = false;
    if (tileHere) {
      if (tileHere.type === "tree" && actionType === "move") {
        found = true;
        ptMarkSubBadge(x, y, "🐿️");
        ptSpawnFx(x, y, "🐿️");
        ptRecordDiscovery(stage, "tree_squirrel", "🐿️ はっけん！ りんごの きに リスさんが いたよ！", "🐿️");
      }
      if (tileHere.type === "pond" && actionType === "move") {
        found = true;
        ptMarkSubBadge(x, y, "🎶");
        ptSpawnFx(x, y, "🐸");
        ptRecordDiscovery(stage, "pond_frog", "🐸 はっけん！ カエルさんが ゲコゲコ うたったよ！", "🐸");
      }
      if (tileHere.type === "rainbow" && actionType === "move") {
        found = true;
        state.playtest.rainbowMode = true;
        playtestRenderCharSprite();
        ptPaintTrail(x, y);
        ptSpawnFx(x, y, "🌈");
        ptRecordDiscovery(stage, "rainbow_trail", "🌈 はっけん！ にじいろの あしあとが ついたよ！", "🌈");
      }
      if (tileHere.type === "box" && actionType === "move") {
        found = true;
        ptMarkSubBadge(x, y, "✨");
        ptSpawnFx(x, y, "💎");
        ptRecordDiscovery(stage, "surprise_box", "🎁 はっけん！ キラキラの たからものが でてきたよ！", "🎁");
      }
      if (tileHere.type === "dandelion" && (actionType === "jump" || actionType === "spin")) {
        found = true;
        ptMarkSubBadge(x, y, "☁️");
        ptSpawnFx(x, y, "☁️");
        ptRecordDiscovery(stage, "dandelion_fluff", "🌼 はっけん！ たんぽぽの わたげが ふわっと とんだよ！", "🌼");
      }
      if (tileHere.type === "stump" && actionType === "sound") {
        found = true;
        ptMarkSubBadge(x, y, "🦉");
        ptSpawnFx(x, y, "🦉");
        ptRecordDiscovery(stage, "stump_concert", "🐰🦉 はっけん！ もりの おんがくかいが はじまったよ！", "🎵");
      }
    }

    const neighbors = [
      { nx: x + 1, ny: y },
      { nx: x - 1, ny: y },
      { nx: x, ny: y + 1 },
      { nx: x, ny: y - 1 },
      { nx: x, ny: y },
    ];
    for (const { nx, ny } of neighbors) {
      const adj = stage.tiles.find((t) => t.x === nx && t.y === ny);
      if (adj && adj.type === "tree") {
        if (actionType === "move") {
          found = true;
          ptMarkSubBadge(nx, ny, "🐿️");
          ptSpawnFx(nx, ny, "🐿️");
          ptRecordDiscovery(stage, "tree_squirrel", "🐿️ はっけん！ りんごの きに リスさんが いたよ！", "🐿️");
        } else if (actionType === "jump") {
          found = true;
          ptMarkSubBadge(nx, ny, "✨");
          ptSpawnFx(nx, ny, "🍎");
          ptRecordDiscovery(stage, "tree_golden", "🍎 はっけん！ ゴールデンりんごが おちてきたよ！", "✨");
        }
      }
    }

    if (!found && actionType !== "move") {
      const cat = getStageDiscoveryCatalog(stage);
      if (cat.some((c) => c.key === "free_arrange")) {
        ptRecordDiscovery(stage, "free_arrange", "✨ すてきな アクション！", "🌈");
      }
    }
    return found;
  }

  function ptLaunchConfetti() {
    dom.ptConfettiLayer.innerHTML = "";
    const colors = ["#ff5e57", "#ffd32a", "#05c46b", "#0fbcf9", "#ff9ff3", "#ffa801"];
    for (let i = 0; i < 28; i++) {
      const p = document.createElement("div");
      p.className = "confetti-piece";
      p.style.left = `${Math.random() * 100}%`;
      p.style.background = colors[i % colors.length];
      p.style.animationDelay = `${Math.random() * 0.4}s`;
      dom.ptConfettiLayer.appendChild(p);
    }
    setTimeout(() => (dom.ptConfettiLayer.innerHTML = ""), 2200);
  }

  async function playtestRunProgram() {
    if (state.playtest.isRunning) {
      playtestStopAndReset();
      return;
    }
    const stage = getSelectedStage();
    if (!stage) return;
    const program = getPlaytestProgram();
    if (program.length === 0) {
      sound.playBump();
      playtestSetNarrator("まずは 下のブロックを ならべてみよう！", "💡");
      return;
    }

    sound.ensureCtx();
    state.playtest.insertIndex = null;
    state.playtest.isRunning = true;
    state.playtest.stamps = { goal: false, clean: false, discovery: false, arrange: false };
    state.playtest.discoveries = new Set();
    const myToken = ++state.playtest.runToken;
    const stepMs = state.playtest.fastSpeed ? 160 : 400;

    dom.ptBtnRun.textContent = "⏹️ とめる";
    dom.ptBtnRun.classList.add("running");

    playtestRenderBoard(stage);
    playtestRenderSidePanel(stage);

    let x = stage.start.x;
    let y = stage.start.y;
    ptPaintTrail(x, y);
    const prof = CHARACTER_PROFILES[state.playtest.characterId] || CHARACTER_PROFILES.piyo;
    const totalKeys = getStageKeyTiles(stage).length;
    let reachedGoal = x === stage.goal.x && y === stage.goal.y && totalKeys === 0;
    let usedAction = false;
    let hadWastedMove = false;

    const ptHandleArrival = (tx, ty, triggerMode = "move") => {
      const tileHere = (stage.tiles || []).find((t) => t.x === tx && t.y === ty);
      if (tileHere && tileHere.type === "key") {
        const kId = `${tx},${ty}`;
        if (!state.playtest.collectedKeys.has(kId)) {
          state.playtest.collectedKeys.add(kId);
          const keyCell = ptCellAt(tx, ty);
          if (keyCell) {
            const iconEl = keyCell.querySelector(".tile-item");
            if (iconEl) iconEl.classList.add("key-collected");
          }
          sound.playKeyGet();
          ptSpawnFx(tx, ty, "🔑");
          playtestRenderKeyStatus(stage);
          if (state.playtest.collectedKeys.size >= totalKeys) {
            ptSpawnFx(stage.goal.x, stage.goal.y, "🔓");
            playtestSetNarrator("🔑 カギを ぜんぶ あつめた！ ゴールの ロックが ひらいたよ！", "🔑");
          } else {
            playtestSetNarrator(
              `🔑 カギを ゲット！ （${state.playtest.collectedKeys.size} / ${totalKeys}） まだ カギが あるよ！`,
              "🔑"
            );
          }
        }
      }

      ptCheckGimmick(stage, tx, ty, triggerMode);

      if (tx === stage.goal.x && ty === stage.goal.y) {
        if (state.playtest.collectedKeys.size >= totalKeys) {
          reachedGoal = true;
          ptSpawnFx(tx, ty, "🚩");
        } else {
          hadWastedMove = true;
          sound.playBump();
          ptTriggerAnim("anim-bump", 360);
          ptSpawnFx(tx, ty, "🔒");
          playtestSetNarrator(
            `🔒 ゴールに カギが かかっているよ！ さきに 🔑 を ぜんぶ とろう！（あと ${
              totalKeys - state.playtest.collectedKeys.size
            }コ）`,
            "🔒"
          );
        }
      }
    };

    playtestSetNarrator("しゅっぱーつ！ 試走テスト実行中…", "🚀");
    await new Promise((r) => setTimeout(r, 180));

    for (let i = 0; i < program.length; i++) {
      if (myToken !== state.playtest.runToken) return;
      const step = program[i];
      playtestRenderRail(i);

      for (let c = 0; c < step.count; c++) {
        if (myToken !== state.playtest.runToken) return;
        const meta = BLOCK_META[step.type];

        if (meta.isTurn) {
          if (reachedGoal) hadWastedMove = true;
          const turnStep = getTurnStepDeg(state.playtest.characterId);
          const delta = step.type === "turnRight" ? turnStep : -turnStep;
          sound.playTurn();
          state.playtest.charVisualDeg += delta;
          state.playtest.charDir = ((state.playtest.charVisualDeg % 360) + 360) % 360;
          playtestUpdateHeadingUi();
          const dInfo = DIR_INFO[state.playtest.charDir] || DIR_INFO[0];
          ptSpawnFx(x, y, dInfo.arrow);
          playtestSetNarrator(`🧭 むきが ${dInfo.arrow} ${state.playtest.charDir}° に かわったよ！`, dInfo.arrow);
        } else if (meta.isMove) {
          if (reachedGoal) hadWastedMove = true;
          let nx = x;
          let ny = y;
          if (meta.isRelativeMove) {
            const md = step.type === "forward" ? state.playtest.charDir : (state.playtest.charDir + 180) % 360;
            const vec = DIR_INFO[md] || DIR_INFO[0];
            nx += vec.dx;
            ny += vec.dy;
          } else if ((step.type === "left" || step.type === "right") && prof.lateralUsesHeading) {
            const md = step.type === "right" ? (state.playtest.charDir + 90) % 360 : (state.playtest.charDir + 270) % 360;
            const vec = DIR_INFO[md] || DIR_INFO[0];
            nx += vec.dx;
            ny += vec.dy;
          } else {
            if (step.type === "up") ny--;
            if (step.type === "down") ny++;
            if (step.type === "left") nx--;
            if (step.type === "right") nx++;
          }

          const out = nx < 0 || nx >= stage.cols || ny < 0 || ny >= stage.rows;
          const hitRock = !out && isRockCell(stage, nx, ny);
          const hitVoid = !out && isVoidCell(stage, nx, ny) && !(stage.start.x === nx && stage.start.y === ny);

          if (out || hitRock || hitVoid) {
            hadWastedMove = true;
            sound.playBump();
            ptTriggerAnim("anim-bump", 360);
            if (hitRock) {
              const rc = ptCellAt(nx, ny);
              if (rc) {
                rc.classList.remove("rock-hit");
                void rc.offsetWidth;
                rc.classList.add("rock-hit");
              }
              ptSpawnFx(nx, ny, "⛔");
              playtestSetNarrator("⛔ いわに ぶつかったよ！", "⛔");
            } else if (hitVoid) {
              ptSpawnFx(nx, ny, "💧");
              playtestSetNarrator("💧 ゆかパネルが ないよ！", "💧");
            } else {
              ptSpawnFx(x, y, "💦");
              playtestSetNarrator("😮 盤面の そとには すすめないよ！", "😮");
            }
          } else {
            x = nx;
            y = ny;
            sound.playStep();
            playtestUpdateCharPosition(x, y);
            ptPaintTrail(x, y);
            ptHandleArrival(x, y, "move");
          }
        } else if (meta.isWarpRel || meta.isWarpAbs) {
          if (reachedGoal) hadWastedMove = true;
          let tx = x;
          let ty = y;
          let warpSummary = "";
          if (meta.isWarpRel) {
            const dx = (step.xDir === "left" ? -1 : 1) * (Number(step.xVal) || 0);
            const dy = (step.yDir === "up" ? -1 : 1) * (Number(step.yVal) || 0);
            tx = x + dx;
            ty = y + dy;
            const xText = dx === 0 ? "よこ0" : `${dx < 0 ? "⬅️" : "➡️"}${Math.abs(dx)}`;
            const yText = dy === 0 ? "たて0" : `${dy < 0 ? "⬆️" : "⬇️"}${Math.abs(dy)}`;
            warpSummary = `${xText} ${yText}`;
          } else {
            const { gx, gy } = coordToGrid(stage, Number(step.targetX) || 0, Number(step.targetY) || 0);
            tx = gx;
            ty = gy;
            warpSummary = `(${formatSigned(Number(step.targetX) || 0)}, ${formatSigned(Number(step.targetY) || 0)})`;
          }

          const out = tx < 0 || tx >= stage.cols || ty < 0 || ty >= stage.rows;
          const hitRock = !out && isRockCell(stage, tx, ty);
          const hitVoid = !out && isVoidCell(stage, tx, ty) && !(stage.start.x === tx && stage.start.y === ty);

          if (out || hitRock || hitVoid) {
            hadWastedMove = true;
            sound.playBump();
            ptTriggerAnim("anim-bump", 360);
            if (hitRock) {
              const rc = ptCellAt(tx, ty);
              if (rc) {
                rc.classList.remove("rock-hit");
                void rc.offsetWidth;
                rc.classList.add("rock-hit");
              }
              ptSpawnFx(tx, ty, "⛔");
              playtestSetNarrator("⛔ ワープさきに おおきな いわが あるよ！ ばしょを ずらそう！", "⛔");
            } else if (hitVoid) {
              ptSpawnFx(tx, ty, "💧");
              playtestSetNarrator("💧 ワープさきに ゆかパネルが ないよ！ パネルの うえへ ワープしよう！", "💧");
            } else {
              ptSpawnFx(x, y, "💦");
              playtestSetNarrator(`😮 ワープさき ${warpSummary} は マップの そとだよ！ かずを ちょうせいしよう！`, "😮");
            }
          } else {
            if (tx === x && ty === y) hadWastedMove = true;
            sound.playWarp();
            ptSpawnFx(x, y, "✨");
            ptTriggerAnim("anim-warp", 460);
            x = tx;
            y = ty;
            playtestUpdateCharPosition(x, y);
            ptPaintTrail(x, y);
            playtestSetNarrator(`🪄 ${warpSummary} へ ワープしたよ！`, "✨");
            ptHandleArrival(x, y, "move");
          }
        } else {
          usedAction = true;
          if (step.type === "jump") {
            sound.playJump();
            ptTriggerAnim("anim-jump");
            ptSpawnFx(x, y, "💨");
          } else if (step.type === "spin") {
            sound.playSpin();
            ptTriggerAnim("anim-spin");
            ptSpawnFx(x, y, "⭐");
          } else if (step.type === "sound") {
            sound.playCustomSound();
            ptTriggerAnim("anim-jump");
            ptSpawnFx(x, y, "🎵");
          } else if (step.type === "paint") {
            sound.playPaint();
            ptTriggerAnim("anim-spin");
            const cell = ptCellAt(x, y);
            if (cell && !cell.querySelector(".tile-flowers")) {
              const fl = document.createElement("span");
              fl.className = "tile-flowers";
              fl.textContent = ["🌸", "🌷", "🌺", "🌻"][(x + y) % 4];
              cell.appendChild(fl);
            }
            ptSpawnFx(x, y, "🌸");
          }
          ptCheckGimmick(stage, x, y, step.type);
        }

        await new Promise((r) => setTimeout(r, stepMs));
      }
    }

    if (myToken !== state.playtest.runToken) return;
    playtestRenderRail(-1);
    state.playtest.isRunning = false;
    dom.ptBtnRun.textContent = "▶️ うごかす";
    dom.ptBtnRun.classList.remove("running");

    if (usedAction) state.playtest.stamps.arrange = true;
    if (reachedGoal) {
      state.playtest.stamps.goal = true;
      const endedAtGoal = x === stage.goal.x && y === stage.goal.y;
      if (program.length <= stage.targetBlocks && !hadWastedMove && endedAtGoal) {
        state.playtest.stamps.clean = true;
      }
      sound.playFanfare();
      ptLaunchConfetti();
      ptTriggerAnim("anim-happy", 1000);
      if (program.length <= stage.targetBlocks && (hadWastedMove || !endedAtGoal)) {
        playtestSetNarrator("🎉 ゴール！（ぶつかり・通り過ぎがあったため ⚡すっきり 対象外）", "⚡");
      } else {
        playtestSetNarrator("🎉 ゴール達成！ スタンプの判定を確認してみよう！", "🎉");
      }
    } else if (
      x === stage.goal.x &&
      y === stage.goal.y &&
      totalKeys > 0 &&
      state.playtest.collectedKeys.size < totalKeys
    ) {
      playtestSetNarrator(
        `🔒 ゴールに カギが かかっているよ！ さきに 🔑 を ぜんぶ とってから ゴールへ いこう！（あと ${
          totalKeys - state.playtest.collectedKeys.size
        }コ）`,
        "🔒"
      );
    } else {
      const dist = Math.abs(stage.goal.x - x) + Math.abs(stage.goal.y - y);
      playtestSetNarrator(`おしい！ 🚩ゴール まで あと ${dist}マス です。`, "🤔");
    }
    playtestRenderSidePanel(stage);
  }

  // ==================== パネル3: レベル・シナリオ・図解エディタ ====================
  function getActiveScene(level) {
    if (!level) return null;
    return state.scenarioSubTab === "review" ? level.reviewScene : level.introScene;
  }

  function setActiveScene(level, nextScene) {
    if (state.scenarioSubTab === "review") level.reviewScene = nextScene;
    else level.introScene = nextScene;
  }

  function renderScenarioPanel() {
    if (!state.selection) return;
    const isOrphan = state.selection.kind === "orphanStage";
    dom.orphanScenarioNotice.classList.toggle("hidden", !isOrphan);
    dom.scenarioEditorBody.classList.toggle("hidden", isOrphan);
    if (isOrphan) {
      dom.btnPromoteIntoLevel.classList.toggle("hidden", state.scenarioData.levels.length === 0);
      return;
    }

    const level = getSelectedLevel();
    if (!level) return;

    // レベル基本情報
    if (document.activeElement !== dom.inputLevelId) dom.inputLevelId.value = level.id || "";
    if (document.activeElement !== dom.inputLevelNum) dom.inputLevelNum.value = String(level.levelNum || 1);
    if (document.activeElement !== dom.inputLevelTitle) dom.inputLevelTitle.value = level.title || "";
    if (document.activeElement !== dom.inputLevelSubtitle) dom.inputLevelSubtitle.value = level.subtitle || "";

    dom.levelHeroBtns.forEach((btn) => {
      const hc = btn.dataset.hero;
      btn.classList.toggle("active", hc === level.heroChar);
      const host = btn.querySelector("[data-char-svg]");
      if (host && !host.innerHTML) host.innerHTML = getCharacterSvg(hc);
    });

    dom.inputLevelAccent.value = level.accentColor || "#ffbe0b";
    dom.accentSwatchBtns.forEach((sw) => {
      sw.classList.toggle("active", sw.dataset.color.toLowerCase() === (level.accentColor || "").toLowerCase());
    });

    renderLevelProblemsManager(level);

    // シーン切替タブ
    dom.btnSceneIntro.classList.toggle("active", state.scenarioSubTab === "intro");
    dom.btnSceneClear.classList.toggle("active", state.scenarioSubTab === "review");

    const scene = getActiveScene(level);
    const enabled = Boolean(scene);
    dom.chkSceneEnabled.checked = enabled;
    dom.sceneEnabledText.textContent = enabled ? "あり" : "なし (null)";
    dom.sceneDisabledCard.classList.toggle("hidden", enabled);
    dom.sceneEnabledCard.classList.toggle("hidden", !enabled);

    if (enabled) {
      const isReview = state.scenarioSubTab === "review";
      dom.rowShowSummarySlide.classList.toggle("hidden", !isReview);
      if (isReview) {
        dom.chkShowSummarySlide.checked = scene.showSummarySlide !== false;
      }
      if (document.activeElement !== dom.inputSceneTag) {
        dom.inputSceneTag.value = scene.tag || "";
      }
      renderSlideList(scene);
      renderSlideForm(scene);
    }

    renderLevelCardPreview(level);
    renderStoryPreview(level, scene);
  }

  function renderLevelProblemsManager(level) {
    const ids = level.stageIds || [];
    dom.levelProblemsList.innerHTML = "";
    if (ids.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty-list-note";
      empty.textContent = "問題がありません。下のドロップダウンまたは「＋ 新規問題」から追加してください。";
      dom.levelProblemsList.appendChild(empty);
    } else {
      ids.forEach((sid, pIdx) => {
        const st = findStageById(sid);
        const prof = st ? CHARACTER_PROFILES[st.defaultChar] || CHARACTER_PROFILES.piyo : null;
        const li = document.createElement("li");
        li.className = "level-stage-row";
        li.innerHTML = `
          <div class="level-stage-row-info" title="クリックで盤面編集を開く">
            <span class="step-num">${pIdx + 1}</span>
            <span>${prof ? prof.icon : "⚠️"}</span>
            <strong>${escapeHtml((st && st.title) || sid)}</strong>
            <code>${escapeHtml(sid)}</code>
          </div>
          <div class="slide-item-actions">
            <button type="button" class="mini-act-btn" data-pact="up" ${pIdx === 0 ? "disabled" : ""}>↑</button>
            <button type="button" class="mini-act-btn" data-pact="down" ${pIdx === ids.length - 1 ? "disabled" : ""}>↓</button>
            <button type="button" class="mini-act-btn danger" data-pact="remove" title="レベルから外す">外す</button>
          </div>
        `;
        li.querySelector(".level-stage-row-info").addEventListener("click", () => {
          selectProblem(state.selection.levelIndex, pIdx);
        });
        li.querySelectorAll("[data-pact]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const act = btn.dataset.pact;
            const curLevelIdx = state.selection.levelIndex;
            if (act === "up") {
              moveProblemInLevel(curLevelIdx, pIdx, pIdx - 1);
            } else if (act === "down") {
              moveProblemInLevel(curLevelIdx, pIdx, pIdx + 1);
            } else if (act === "remove") {
              pushHistory();
              ids.splice(pIdx, 1);
              if (typeof state.selection.problemIndex === "number") {
                if (state.selection.problemIndex === pIdx) {
                  state.selection.problemIndex = ids.length > 0 ? Math.min(pIdx, ids.length - 1) : null;
                  playtestSyncToStage(true);
                } else if (state.selection.problemIndex > pIdx) {
                  state.selection.problemIndex--;
                }
              }
              renderAll();
            }
          });
        });
        dom.levelProblemsList.appendChild(li);
      });
    }

    // 既存ステージ追加セレクト
    dom.selectAddExistingStage.innerHTML = "";
    if (state.stagesData.stages.length === 0) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "（ステージがありません）";
      dom.selectAddExistingStage.appendChild(opt);
    } else {
      state.stagesData.stages.forEach((st) => {
        const opt = document.createElement("option");
        opt.value = st.id;
        opt.textContent = `${st.id} — ${st.title}`;
        dom.selectAddExistingStage.appendChild(opt);
      });
    }
  }

  function renderLevelCardPreview(level) {
    const prof = CHARACTER_PROFILES[level.heroChar] || CHARACTER_PROFILES.piyo;
    const probsHtml = (level.stageIds || [])
      .map((sid, idx) => {
        const st = findStageById(sid);
        return `
          <div class="lv-prev-prob-chip">
            <span>🔸 もんだい${idx + 1}：${escapeHtml((st && st.title) || sid)}</span>
            <span>🚩 ⚡ 🔍 🌈</span>
          </div>`;
      })
      .join("");

    dom.levelCardPreview.style.setProperty("--lv-accent", level.accentColor || "#ffbe0b");
    dom.levelCardPreview.innerHTML = `
      <div class="lv-prev-top">
        <div class="lv-prev-avatar">${getCharacterSvg(prof.id)}</div>
        <div class="lv-prev-head">
          <span class="lv-prev-num">レベル ${level.levelNum}</span>
          <div class="lv-prev-title">${escapeHtml(level.title || "（タイトル未入力）")}</div>
          <div class="lv-prev-sub">${escapeHtml(level.subtitle || "")}</div>
        </div>
      </div>
      <div class="lv-prev-probs">
        ${probsHtml || `<div class="empty-list-note">問題が未設定です</div>`}
      </div>
    `;
  }

  let dragSlideIndex = null;

  function renderSlideList(scene) {
    const slides = scene.slides || [];
    if (state.selectedSlideIndex >= slides.length) {
      state.selectedSlideIndex = Math.max(0, slides.length - 1);
    }
    dom.slideList.innerHTML = "";

    if (slides.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty-list-note";
      empty.textContent = "スライドがありません。「＋ 💬 会話」または「＋ 📊 図解」で追加してください。";
      dom.slideList.appendChild(empty);
      return;
    }

    const offset = state.scenarioSubTab === "review" && scene.showSummarySlide !== false ? 1 : 0;

    slides.forEach((sl, idx) => {
      const li = document.createElement("li");
      li.className = `slide-item ${idx === state.selectedSlideIndex ? "active" : ""}`;
      li.draggable = true;
      const badge = sl.type === "guide" ? "📊 図解" : `💬 ${(CHARACTER_PROFILES[sl.speaker]?.icon) || "🐣"}`;
      const summary = sl.title || (sl.type === "dialogue" ? sl.text : "") || "（タイトル未入力）";

      li.innerHTML = `
        <div class="slide-item-info">
          <span class="step-num">${idx + 1}</span>
          <span class="mini-badge mini-badge-on">${badge}</span>
          <span class="slide-item-title">${escapeHtml(summary)}</span>
        </div>
        <div class="slide-item-actions">
          <button type="button" class="mini-act-btn" data-sact="up" ${idx === 0 ? "disabled" : ""}>↑</button>
          <button type="button" class="mini-act-btn" data-sact="down" ${idx === slides.length - 1 ? "disabled" : ""}>↓</button>
          <button type="button" class="mini-act-btn" data-sact="dup">複製</button>
          <button type="button" class="mini-act-btn danger" data-sact="del">削除</button>
        </div>
      `;

      li.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-sact]");
        if (btn) {
          e.stopPropagation();
          handleSlideAction(scene, idx, btn.dataset.sact);
          return;
        }
        state.selectedSlideIndex = idx;
        state.previewSlideIndex = idx + offset;
        renderScenarioPanel();
      });

      li.addEventListener("dragstart", (e) => {
        dragSlideIndex = idx;
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", String(idx));
      });
      li.addEventListener("dragover", (e) => {
        if (dragSlideIndex === null || dragSlideIndex === idx) return;
        e.preventDefault();
        const top = e.clientY < li.getBoundingClientRect().top + li.getBoundingClientRect().height / 2;
        li.classList.toggle("drag-over-top", top);
        li.classList.toggle("drag-over-bottom", !top);
      });
      li.addEventListener("dragleave", () => li.classList.remove("drag-over-top", "drag-over-bottom"));
      li.addEventListener("drop", (e) => {
        e.preventDefault();
        const top = li.classList.contains("drag-over-top");
        li.classList.remove("drag-over-top", "drag-over-bottom");
        if (dragSlideIndex === null || dragSlideIndex === idx) return;
        let toIdx = top ? idx : idx + 1;
        if (dragSlideIndex < toIdx) toIdx--;
        if (toIdx !== dragSlideIndex) {
          pushHistory();
          const [moved] = scene.slides.splice(dragSlideIndex, 1);
          scene.slides.splice(toIdx, 0, moved);
          state.selectedSlideIndex = toIdx;
          state.previewSlideIndex = toIdx + offset;
          renderAll();
        }
        dragSlideIndex = null;
      });
      li.addEventListener("dragend", () => {
        dragSlideIndex = null;
        dom.slideList.querySelectorAll(".slide-item").forEach((el) => {
          el.classList.remove("drag-over-top", "drag-over-bottom");
        });
      });

      dom.slideList.appendChild(li);
    });
  }

  function handleSlideAction(scene, idx, act) {
    const slides = scene.slides;
    const offset = state.scenarioSubTab === "review" && scene.showSummarySlide !== false ? 1 : 0;
    if (act === "up" && idx > 0) {
      pushHistory();
      [slides[idx - 1], slides[idx]] = [slides[idx], slides[idx - 1]];
      state.selectedSlideIndex = idx - 1;
      state.previewSlideIndex = idx - 1 + offset;
    } else if (act === "down" && idx < slides.length - 1) {
      pushHistory();
      [slides[idx], slides[idx + 1]] = [slides[idx + 1], slides[idx]];
      state.selectedSlideIndex = idx + 1;
      state.previewSlideIndex = idx + 1 + offset;
    } else if (act === "dup") {
      pushHistory();
      slides.splice(idx + 1, 0, cloneJson(slides[idx]));
      state.selectedSlideIndex = idx + 1;
      state.previewSlideIndex = idx + 1 + offset;
    } else if (act === "del") {
      pushHistory();
      slides.splice(idx, 1);
      state.selectedSlideIndex = Math.max(0, Math.min(state.selectedSlideIndex, slides.length - 1));
      state.previewSlideIndex = state.selectedSlideIndex + offset;
    }
    renderAll();
  }

  function renderSlideForm(scene) {
    const slides = scene.slides || [];
    const slide = slides[state.selectedSlideIndex];
    dom.slideEditorForm.classList.toggle("hidden", !slide);
    if (!slide) return;

    const isGuide = slide.type === "guide";
    dom.slideFormBadge.textContent = isGuide ? "📊 図解スライド" : "💬 会話スライド";
    dom.slideDialogueFields.classList.toggle("hidden", isGuide);
    dom.slideGuideFields.classList.toggle("hidden", !isGuide);

    if (!isGuide) {
      dom.speakerCards.forEach((btn) => {
        const sp = btn.dataset.speaker;
        btn.classList.toggle("active", sp === (slide.speaker || "piyo"));
        const host = btn.querySelector("[data-char-svg]");
        if (host && !host.innerHTML) host.innerHTML = getCharacterSvg(sp);
      });
      if (document.activeElement !== dom.inputDialogueSpeakerName) {
        dom.inputDialogueSpeakerName.value = slide.speakerName || "";
      }
      if (document.activeElement !== dom.inputDialogueTitle) {
        dom.inputDialogueTitle.value = slide.title || "";
      }
      if (document.activeElement !== dom.inputDialogueText) {
        dom.inputDialogueText.value = slide.text || "";
      }
    } else {
      if (document.activeElement !== dom.inputGuideTitle) {
        dom.inputGuideTitle.value = slide.title || "";
      }
      renderGuideDiagramPicker(slide);
      renderGuideFeaturedBlocks(slide);
      renderGuidePointsEditor(slide);
    }
  }

  function renderGuideDiagramPicker(slide) {
    dom.guideDiagramPicker.innerHTML = "";
    DIAGRAM_TYPES.forEach((d) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `diagram-card-opt ${slide.diagramType === d.id ? "active" : ""}`;
      btn.innerHTML = `${getGuideDiagramHtml(d.id)}<span>${escapeHtml(d.label)}</span>`;
      btn.addEventListener("click", () => {
        pushHistory();
        slide.diagramType = d.id;
        renderAll();
      });
      dom.guideDiagramPicker.appendChild(btn);
    });
  }

  function renderGuideFeaturedBlocks(slide) {
    dom.guideFeaturedBlocks.innerHTML = "";
    const selected = slide.featuredBlocks || [];
    const lv = getSelectedLevel();
    const charId = (lv && lv.heroChar) || "piyo";
    BLOCK_ORDER.forEach((key) => {
      const m = BLOCK_META[key];
      const idx = selected.indexOf(key);
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = `featured-block-chip ${idx >= 0 ? "active" : ""}`;
      chip.textContent = `${m.icon} ${getBlockLabel(key, charId)}${idx >= 0 ? ` (${idx + 1})` : ""}`;
      chip.addEventListener("click", () => {
        pushHistory();
        if (!Array.isArray(slide.featuredBlocks)) slide.featuredBlocks = [];
        const i = slide.featuredBlocks.indexOf(key);
        if (i >= 0) slide.featuredBlocks.splice(i, 1);
        else slide.featuredBlocks.push(key);
        renderAll();
      });
      dom.guideFeaturedBlocks.appendChild(chip);
    });
  }

  function renderGuidePointsEditor(slide) {
    const points = slide.points || [];
    dom.guidePointsList.innerHTML = "";
    points.forEach((pt, idx) => {
      const li = document.createElement("li");
      li.className = "guide-point-row";

      const input = document.createElement("input");
      input.type = "text";
      input.value = pt;
      input.placeholder = `ポイント ${idx + 1}`;
      input.addEventListener("input", () => {
        beginTextHistoryBatch(`guide-pt-${idx}`);
        slide.points[idx] = input.value;
        validateProject();
        const lv = getSelectedLevel();
        renderStoryPreview(lv, getActiveScene(lv));
      });

      const upBtn = document.createElement("button");
      upBtn.type = "button";
      upBtn.className = "mini-act-btn";
      upBtn.textContent = "↑";
      upBtn.disabled = idx === 0;
      upBtn.addEventListener("click", () => {
        pushHistory();
        [slide.points[idx - 1], slide.points[idx]] = [slide.points[idx], slide.points[idx - 1]];
        renderAll();
      });

      const dnBtn = document.createElement("button");
      dnBtn.type = "button";
      dnBtn.className = "mini-act-btn";
      dnBtn.textContent = "↓";
      dnBtn.disabled = idx === points.length - 1;
      dnBtn.addEventListener("click", () => {
        pushHistory();
        [slide.points[idx], slide.points[idx + 1]] = [slide.points[idx + 1], slide.points[idx]];
        renderAll();
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "mini-act-btn danger";
      delBtn.textContent = "✕";
      delBtn.addEventListener("click", () => {
        pushHistory();
        slide.points.splice(idx, 1);
        renderAll();
      });

      li.append(input, upBtn, dnBtn, delBtn);
      dom.guidePointsList.appendChild(li);
    });
  }

  function buildPreviewSlides(scene) {
    if (!scene) return [];
    const list = [...(scene.slides || [])];
    if (state.scenarioSubTab === "review" && scene.showSummarySlide !== false) {
      return [{ type: "review_summary" }, ...list];
    }
    return list;
  }

  function renderReviewSummaryPreviewHtml(level) {
    const ids = level.stageIds || [];
    const cardsHtml = ids
      .map((sid, idx) => {
        const st = findStageById(sid);
        const pills = STAMP_INFO.map((i) => `<span class="review-stamp-pill">${i.icon} ${i.name}</span>`).join("");
        return `
          <div class="review-problem-card">
            <div class="review-problem-title">もんだい${idx + 1}：${escapeHtml((st && st.title) || sid)}</div>
            <div class="review-problem-stamps">${pills}</div>
          </div>`;
      })
      .join("");

    return `
      <div class="review-summary-box">
        <div class="review-banner">🎊 レベル${level.levelNum}「${escapeHtml(level.title || "")}」の とりくみ けっか！</div>
        <div class="review-totals">
          <span class="review-total-chip">🏆 スタンプ：${ids.length * 4} / ${ids.length * 4}</span>
          <span class="review-total-chip">🔍 ひみつ：サンプル表示</span>
        </div>
        <div class="review-problem-list">${cardsHtml || `<div class="empty-list-note">問題なし</div>`}</div>
        <div class="review-unlock-banner">✨（本編ではここに次レベル解放バナーが表示されます）</div>
      </div>`;
  }

  function renderStoryPreview(level, scene) {
    dom.previewLevelBadge.textContent = `レベル${level.levelNum}：${level.title || ""}`;
    const slides = buildPreviewSlides(scene);

    if (!scene || slides.length === 0) {
      dom.previewSlideCounter.textContent = "0 / 0";
      dom.storyPreviewTag.textContent = scene ? scene.tag || "📖 おはなし" : "🔕 シーンなし (null)";
      dom.storyPreviewBody.innerHTML = `<div class="empty-list-note">${
        scene ? "スライドを追加するとここに本編と同じ見た目で表示されます。" : "このシーンは「なし (null)」のため本編ではスキップされます。"
      }</div>`;
      dom.storyPreviewDots.innerHTML = "";
      dom.btnPreviewPrev.disabled = true;
      dom.btnPreviewNext.disabled = true;
      dom.storyPreviewWarning.classList.add("hidden");
      return;
    }

    const idx = Math.max(0, Math.min(state.previewSlideIndex, slides.length - 1));
    state.previewSlideIndex = idx;
    const slide = slides[idx];

    dom.previewSlideCounter.textContent = `${idx + 1} / ${slides.length}`;
    dom.storyPreviewTag.textContent = scene.tag || "📖 おはなし・ふりかえり";

    const warnAngle =
      slide.type !== "review_summary" &&
      (hasHtmlAngleBrackets(scene.tag) ||
        hasHtmlAngleBrackets(slide.title) ||
        hasHtmlAngleBrackets(slide.text) ||
        hasHtmlAngleBrackets(slide.speakerName) ||
        (slide.points || []).some((p) => hasHtmlAngleBrackets(p)));
    dom.storyPreviewWarning.classList.toggle("hidden", !warnAngle);
    if (warnAngle) {
      dom.storyPreviewWarning.textContent =
        "⚠️ テキストに '<' や '>' が含まれています。本編では HTML として解釈される恐れがあります。";
    }

    if (slide.type === "review_summary") {
      dom.storyPreviewBody.innerHTML = renderReviewSummaryPreviewHtml(level);
    } else if (slide.type === "guide") {
      const blocksHtml = (slide.featuredBlocks || [])
        .map((bKey) => {
          const m = BLOCK_META[bKey];
          return m ? `<span class="story-mini-block ${m.cls}">${m.icon} ${escapeHtml(getBlockLabel(bKey, level.heroChar))}</span>` : "";
        })
        .join("");
      const pointsHtml = (slide.points || []).map((pt) => `<li>✨ ${escapeHtml(pt)}</li>`).join("");

      dom.storyPreviewBody.innerHTML = `
        <div class="story-guide-box">
          <div class="story-guide-title">${escapeHtml(slide.title || "あそびかた ガイド")}</div>
          <div class="story-guide-content">
            <div class="story-diagram-card">
              ${getGuideDiagramHtml(slide.diagramType)}
              <div class="story-featured-blocks">${blocksHtml}</div>
            </div>
            <ul class="story-points">${pointsHtml}</ul>
          </div>
        </div>`;
    } else {
      const speakerId = slide.speaker || level.heroChar || "piyo";
      dom.storyPreviewBody.innerHTML = `
        <div class="story-dialogue-box">
          <div class="story-speaker-col">
            <div class="story-speaker-avatar">${getCharacterSvg(speakerId)}</div>
            <div class="story-speaker-name">${escapeHtml(slide.speakerName || "")}</div>
          </div>
          <div class="story-speech-bubble">
            <div class="story-speech-title">${escapeHtml(slide.title || "")}</div>
            <p class="story-speech-text">${escapeHtml(slide.text || "")}</p>
          </div>
        </div>`;
    }

    dom.storyPreviewDots.innerHTML = slides
      .map((_, i) => `<span class="story-dot ${i === idx ? "active" : ""}"></span>`)
      .join("");
    dom.btnPreviewPrev.disabled = idx === 0;
    dom.btnPreviewNext.disabled = false;
    dom.btnPreviewNext.textContent =
      idx >= slides.length - 1
        ? state.scenarioSubTab === "review"
          ? "🗺️ ステージえらび へ すすむ"
          : "🚀 もんだい 1 へ すすむ！"
        : "つぎへ ➡️";
  }

  // ==================== モーダル制御（チェック・JSON確認） ====================
  function openValidationModal() {
    const { errors, warnings } = validateProject();
    dom.validationModalBody.innerHTML = "";
    const all = [...errors, ...warnings];
    if (all.length === 0) {
      dom.validationModalBody.innerHTML =
        `<div class="val-item" style="background:var(--ok-bg);color:var(--ok-text);">✅ エラーや警告はありません！このまま JSON 保存できます。</div>`;
    } else {
      all.forEach((item) => {
        const div = document.createElement("div");
        div.className = `val-item ${item.level === "error" ? "is-error" : "is-warning"}`;
        const span = document.createElement("span");
        span.textContent = `${item.level === "error" ? "🔴" : "🟡"} ${item.message}`;
        div.appendChild(span);

        if (item.jump) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "btn-tiny";
          btn.textContent = "移動 →";
          btn.addEventListener("click", () => {
            dom.validationModal.classList.add("hidden");
            state.selection = { ...item.jump.selection };
            state.activeTab = item.jump.tab || "stage";
            if (item.jump.sceneType) state.scenarioSubTab = item.jump.sceneType;
            if (typeof item.jump.slideIndex === "number") {
              state.selectedSlideIndex = item.jump.slideIndex;
              const lv = getSelectedLevel();
              const sc = lv ? getActiveScene(lv) : null;
              const offset = state.scenarioSubTab === "review" && sc && sc.showSummarySlide !== false ? 1 : 0;
              state.previewSlideIndex = item.jump.slideIndex + offset;
            }
            playtestSyncToStage(true);
            renderAll();
          });
          div.appendChild(btn);
        }
        dom.validationModalBody.appendChild(div);
      });
    }
    dom.validationModal.classList.remove("hidden");
  }

  let activeJsonTab = "stages";

  function refreshJsonModalContent() {
    dom.btnJsonTabStages.classList.toggle("active", activeJsonTab === "stages");
    dom.btnJsonTabScenario.classList.toggle("active", activeJsonTab === "scenario");
    const obj = activeJsonTab === "stages" ? buildExportStagesJson() : buildExportScenarioJson();
    dom.jsonModalTextarea.value = JSON.stringify(obj, null, 2);
    dom.jsonModalStatus.classList.add("hidden");
  }

  function openJsonModal() {
    activeJsonTab = state.activeTab === "scenario" ? "scenario" : "stages";
    refreshJsonModalContent();
    dom.jsonModal.classList.remove("hidden");
  }

  // ==================== イベント紐付け ====================
  function bindEvents() {
    dom.btnUndo.addEventListener("click", undo);
    dom.btnRedo.addEventListener("click", redo);
    dom.btnConnectFolder.addEventListener("click", connectDataFolder);
    dom.btnSaveFolder.addEventListener("click", saveToConnectedFolder);
    dom.btnBannerFolder.addEventListener("click", connectDataFolder);
    dom.btnBannerImport.addEventListener("click", () => dom.fileImportInput.click());
    dom.btnBannerClose.addEventListener("click", () => dom.fileModeBanner.classList.add("hidden"));

    dom.btnDownloadMenu.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = dom.downloadMenuList.classList.toggle("hidden");
      dom.btnDownloadMenu.setAttribute("aria-expanded", String(!open));
    });
    document.addEventListener("click", (e) => {
      if (!dom.dropdownWrap.contains(e.target)) {
        dom.downloadMenuList.classList.add("hidden");
        dom.btnDownloadMenu.setAttribute("aria-expanded", "false");
      }
    });

    dom.btnDlStages.addEventListener("click", () => {
      downloadJsonFile("stages.json", buildExportStagesJson());
      dom.downloadMenuList.classList.add("hidden");
      showToast("⬇️ stages.json を保存しました");
    });
    dom.btnDlScenario.addEventListener("click", () => {
      downloadJsonFile("scenario.json", buildExportScenarioJson());
      dom.downloadMenuList.classList.add("hidden");
      showToast("⬇️ scenario.json を保存しました");
    });
    dom.btnDlBoth.addEventListener("click", () => {
      downloadJsonFile("stages.json", buildExportStagesJson());
      setTimeout(() => downloadJsonFile("scenario.json", buildExportScenarioJson()), 200);
      dom.downloadMenuList.classList.add("hidden");
      showToast("📦 stages.json と scenario.json を保存しました");
    });

    dom.btnImportJson.addEventListener("click", () => dom.fileImportInput.click());
    dom.fileImportInput.addEventListener("change", (e) => {
      importJsonFiles(e.target.files);
      e.target.value = "";
    });

    window.addEventListener("dragover", (e) => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types).includes("Files")) {
        e.preventDefault();
      }
    });
    window.addEventListener("drop", (e) => {
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        e.preventDefault();
        importJsonFiles(e.dataTransfer.files);
      }
    });

    window.addEventListener("keydown", (e) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      if (e.key.toLowerCase() === "z" && !e.shiftKey) {
        if (document.activeElement && ["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) return;
        e.preventDefault();
        undo();
      } else if (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey)) {
        if (document.activeElement && ["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) return;
        e.preventDefault();
        redo();
      } else if (e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (state.dataDirHandle) saveToConnectedFolder();
        else downloadJsonFile("stages.json", buildExportStagesJson());
      }
    });

    window.addEventListener("beforeunload", (e) => {
      if (state.isDirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    });

    // サイドバー追加＆全体設定
    dom.btnAddLevelWithScene.addEventListener("click", () => addNewLevelWithProblem(true));
    dom.btnAddLevelPlain.addEventListener("click", () => addNewLevelWithProblem(false));
    dom.btnAddOrphanStage.addEventListener("click", addNewOrphanStage);
    dom.inputProgressionMode.addEventListener("change", () => {
      pushHistory();
      state.scenarioData.progressionMode = dom.inputProgressionMode.value;
      renderAll();
    });

    // モードタブ切替
    [
      [dom.tabBtnStage, "stage"],
      [dom.tabBtnPlaytest, "playtest"],
      [dom.tabBtnScenario, "scenario"],
    ].forEach(([btn, key]) => {
      btn.addEventListener("click", () => {
        if (state.activeTab === "playtest" && key !== "playtest") {
          playtestStopAndReset(true);
        }
        state.activeTab = key;
        if (key === "playtest") playtestSyncToStage(false);
        renderAll();
      });
    });

    // リンク切れリカバリ
    dom.btnCreateMissingStage.addEventListener("click", () => {
      const sid = getSelectedStageId();
      if (!sid) return;
      pushHistory();
      const lv = getSelectedLevel();
      state.stagesData.stages.push(createDefaultStage(sid, sid, lv ? lv.heroChar : "piyo"));
      playtestSyncToStage(true);
      renderAll();
      showToast(`✨ ステージ「${sid}」を作成しました`);
    });
    dom.btnJumpToScenarioLink.addEventListener("click", () => {
      state.activeTab = "scenario";
      renderAll();
    });

    // ==================== パネル1: 盤面ペイント＆フォーム ====================
    dom.paintTools.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.paintTool = btn.dataset.tool;
        dom.paintTools.forEach((b) => b.classList.toggle("active", b === btn));
      });
    });

    dom.chkShowCoords.addEventListener("change", () => {
      state.showCoords = dom.chkShowCoords.checked;
      const stage = getSelectedStage();
      if (stage) renderStageBoard(stage);
    });
    dom.chkShowBfs.addEventListener("change", () => {
      state.showBfsPath = dom.chkShowBfs.checked;
      const stage = getSelectedStage();
      if (stage) renderStageBoard(stage);
    });

    dom.stageEditorBoard.addEventListener("contextmenu", (e) => e.preventDefault());
    dom.stageEditorBoard.addEventListener("pointerdown", (e) => {
      const cell = e.target.closest(".ed-cell");
      const stage = getSelectedStage();
      if (!cell || !stage) return;
      e.preventDefault();
      const x = Number(cell.dataset.x);
      const y = Number(cell.dataset.y);
      const isRight = e.button === 2;

      paintSession.active = true;
      paintSession.isEraseDrag = isRight;
      paintSession.snapshot = captureSnapshot();
      paintSession.changed = false;
      paintSession.lastKey = `${x},${y}`;
      paintSession.voidMode = isVoidCell(stage, x, y) ? "fill" : "void";

      if (applyPaintAtCell(stage, x, y, isRight)) {
        paintSession.changed = true;
        renderStageBoard(stage);
        renderStageDiscoveryPreview(stage);
      }
    });

    window.addEventListener("pointermove", (e) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const cell = el && el.closest ? el.closest("#stage-editor-board .ed-cell") : null;
      const curStage = getSelectedStage();
      if (cell) {
        const gx = Number(cell.dataset.x);
        const gy = Number(cell.dataset.y);
        if (curStage && shouldShowCoords(curStage, curStage.defaultChar)) {
          const { cx, cy } = gridToCoord(curStage, gx, gy);
          dom.hoverCoordLabel.textContent = `座標: (${formatSigned(cx)}, ${formatSigned(cy)}) [${gx},${gy}]`;
        } else {
          dom.hoverCoordLabel.textContent = `マス: (${gx}, ${gy})`;
        }
      } else if (!paintSession.active) {
        dom.hoverCoordLabel.textContent =
          curStage && shouldShowCoords(curStage, curStage.defaultChar) ? "座標: -" : "マス: -";
      }

      if (!paintSession.active || !cell) return;
      const stage = getSelectedStage();
      if (!stage) return;
      const x = Number(cell.dataset.x);
      const y = Number(cell.dataset.y);
      const key = `${x},${y}`;
      if (paintSession.lastKey === key) return;
      paintSession.lastKey = key;

      if (applyPaintAtCell(stage, x, y, paintSession.isEraseDrag)) {
        paintSession.changed = true;
        renderStageBoard(stage);
        renderStageDiscoveryPreview(stage);
      }
    });

    const finishPaintSession = () => {
      if (!paintSession.active) return;
      paintSession.active = false;
      if (paintSession.changed && paintSession.snapshot) {
        pushSnapshotToPast(paintSession.snapshot);
        setDirty(true);
        playtestStopAndReset(true);
        validateProject();
        renderSidebar();
      }
      paintSession.snapshot = null;
    };
    window.addEventListener("pointerup", finishPaintSession);
    window.addEventListener("pointercancel", finishPaintSession);

    dom.btnEdColsDec.addEventListener("click", () => {
      const s = getSelectedStage();
      if (s) resizeStageGrid(s, s.cols - 1, s.rows, false);
    });
    dom.btnEdColsInc.addEventListener("click", () => {
      const s = getSelectedStage();
      if (s) resizeStageGrid(s, s.cols + 1, s.rows, false);
    });
    dom.btnEdRowsDec.addEventListener("click", () => {
      const s = getSelectedStage();
      if (s) resizeStageGrid(s, s.cols, s.rows - 1, false);
    });
    dom.btnEdRowsInc.addEventListener("click", () => {
      const s = getSelectedStage();
      if (s) resizeStageGrid(s, s.cols, s.rows + 1, false);
    });
    dom.sizePresetBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const s = getSelectedStage();
        if (s) resizeStageGrid(s, Number(btn.dataset.cols), Number(btn.dataset.rows), true);
      });
    });
    dom.shapePresetBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const s = getSelectedStage();
        if (!s) return;
        pushHistory();
        const raw = generateShapeVoids(btn.dataset.shape, s.cols, s.rows);
        s.voidCells = raw.filter(
          (v) => !(v.x === s.start.x && v.y === s.start.y) && !(v.x === s.goal.x && v.y === s.goal.y)
        );
        s.tiles = s.tiles.filter((t) => !isVoidCell(s, t.x, t.y));
        renderAll();
      });
    });

    // Stage ID リネーム＆レベル stageIds 同期
    dom.chkSyncStageId.addEventListener("change", () => {
      state.syncStageId = dom.chkSyncStageId.checked;
    });
    dom.inputStageId.addEventListener("keydown", (e) => {
      if (e.key === "Enter") dom.inputStageId.blur();
    });
    dom.inputStageId.addEventListener("change", () => {
      const stage = getSelectedStage();
      if (!stage) return;
      const oldId = stage.id;
      const nextId = dom.inputStageId.value.trim();
      if (!nextId) {
        showToast("⚠️ ステージ ID は空にできません");
        dom.inputStageId.value = oldId;
        return;
      }
      if (nextId === oldId) return;
      if (state.stagesData.stages.some((s) => s !== stage && s.id === nextId)) {
        showToast(`⚠️ ID「${nextId}」はすでに別のステージで使われています`);
        dom.inputStageId.value = oldId;
        return;
      }

      pushHistory();
      stage.id = nextId;
      if (state.syncStageId) {
        let syncCount = 0;
        state.scenarioData.levels.forEach((lv) => {
          lv.stageIds = lv.stageIds.map((sid) => {
            if (sid === oldId) {
              syncCount++;
              return nextId;
            }
            return sid;
          });
        });
        if (syncCount > 0) {
          showToast(`🔗 IDを「${nextId}」に変更し、レベル参照 (${syncCount}件) も自動同期しました`);
        }
      }
      if (state.selection && state.selection.kind === "orphanStage" && state.selection.stageId === oldId) {
        state.selection.stageId = nextId;
      }
      renderAll();
    });

    dom.inputStageTitle.addEventListener("input", () => {
      const stage = getSelectedStage();
      if (!stage) return;
      beginTextHistoryBatch(`stage-title-${stage.id}`);
      stage.title = dom.inputStageTitle.value;
      validateProject();
      renderSidebar();
      renderTopbarAndPanels();
    });

    dom.chkAllowCharSwitch.addEventListener("change", () => {
      const stage = getSelectedStage();
      if (!stage) return;
      pushHistory();
      stage.allowCharSwitch = dom.chkAllowCharSwitch.checked;
      renderAll();
    });

    dom.chkStageShowCoords.addEventListener("change", () => {
      const stage = getSelectedStage();
      if (!stage) return;
      pushHistory();
      stage.showCoords = dom.chkStageShowCoords.checked;
      playtestStopAndReset(true);
      renderAll();
    });

    dom.stageCharBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const stage = getSelectedStage();
        if (!stage) return;
        pushHistory();
        stage.defaultChar = btn.dataset.char;
        if (stage.defaultChar === "astro") stage.showCoords = true;
        playtestSyncToStage(true);
        renderAll();
      });
    });

    dom.stageDirBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const stage = getSelectedStage();
        if (!stage) return;
        pushHistory();
        stage.startDir = Number(btn.dataset.dir);
        playtestSyncToStage(false);
        renderAll();
      });
    });

    dom.inputTargetBlocks.addEventListener("change", () => {
      const stage = getSelectedStage();
      if (!stage) return;
      pushHistory();
      stage.targetBlocks = clampInt(dom.inputTargetBlocks.value, 1, 16, 4);
      renderAll();
    });

    dom.stageMultBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const stage = getSelectedStage();
        if (!stage) return;
        pushHistory();
        stage.maxMultiplier = Number(btn.dataset.mult) === 1 ? 1 : 4;
        renderAll();
      });
    });

    dom.chkTotalLimit.addEventListener("change", () => {
      const stage = getSelectedStage();
      if (!stage) return;
      pushHistory();
      stage.maxTotalBlocks = dom.chkTotalLimit.checked
        ? clampInt(dom.inputTotalLimit.value, 1, 16, stage.defaultChar === "ninja" ? 4 : 8)
        : null;
      renderAll();
    });

    dom.inputTotalLimit.addEventListener("change", () => {
      const stage = getSelectedStage();
      if (!stage || !dom.chkTotalLimit.checked) return;
      pushHistory();
      stage.maxTotalBlocks = clampInt(dom.inputTotalLimit.value, 1, 16, 4);
      renderAll();
    });

    dom.btnResetBlockLimits.addEventListener("click", () => {
      const stage = getSelectedStage();
      if (!stage) return;
      pushHistory();
      stage.blockLimits = {};
      renderAll();
    });

    dom.inputStageIntro.addEventListener("input", () => {
      const stage = getSelectedStage();
      if (!stage) return;
      beginTextHistoryBatch(`stage-intro-${stage.id}`);
      stage.intro = dom.inputStageIntro.value;
      dom.previewNarratorIntro.textContent = stage.intro || "（未入力）";
      validateProject();
    });

    dom.inputStageHintExtra.addEventListener("input", () => {
      const stage = getSelectedStage();
      if (!stage) return;
      beginTextHistoryBatch(`stage-hint-${stage.id}`);
      stage.hintExtra = dom.inputStageHintExtra.value;
      dom.previewNarratorHint.textContent = `🎉 ゴール おめでとう！ こんどは ${stage.hintExtra || "…"}`;
      validateProject();
    });

    // ==================== パネル2: ミニ試走イベント ====================
    dom.ptCharBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (state.playtest.isRunning) return;
        sound.playClick();
        state.playtest.characterId = btn.dataset.char;
        renderPlaytestPanel();
      });
    });
    dom.btnPtResetChar.addEventListener("click", () => {
      if (state.playtest.isRunning) return;
      const stage = getSelectedStage();
      if (!stage) return;
      state.playtest.characterId = stage.defaultChar || "piyo";
      renderPlaytestPanel();
    });
    dom.btnPtSpeed.addEventListener("click", () => {
      state.playtest.fastSpeed = !state.playtest.fastSpeed;
      dom.btnPtSpeed.textContent = state.playtest.fastSpeed ? "⏱️ 速度：はやい" : "⏱️ 速度：ふつう";
    });
    dom.btnPtSound.addEventListener("click", () => {
      sound.enabled = !sound.enabled;
      dom.btnPtSound.textContent = sound.enabled ? "🔊 効果音 ON" : "🔇 効果音 OFF";
    });

    const changePtScale = (next) => {
      const stage = getSelectedStage();
      if (!stage) return;
      state.playtest.tileScalePercent = Math.max(60, Math.min(140, next));
      playtestUpdateGridMetrics(stage);
    };
    dom.ptScaleDown.addEventListener("click", () => changePtScale(state.playtest.tileScalePercent - 15));
    dom.ptScaleUp.addEventListener("click", () => changePtScale(state.playtest.tileScalePercent + 15));
    dom.ptScaleReset.addEventListener("click", () => changePtScale(100));

    dom.ptPaletteBlocks.forEach((btn) => {
      btn.addEventListener("click", () => playtestAddBlock(btn.dataset.type));
      btn.addEventListener("dragstart", (e) => {
        const stage = getSelectedStage();
        if (!stage || playtestGetRemainingStock(stage, btn.dataset.type) <= 0) {
          e.preventDefault();
          return;
        }
        e.dataTransfer.effectAllowed = "copy";
        e.dataTransfer.setData("application/json", JSON.stringify({ source: "pt-palette", type: btn.dataset.type }));
      });
    });

    const clearPtDragOver = () => {
      dom.ptProgramRail.querySelectorAll(".rail-insert-slot.drag-over").forEach((el) => el.classList.remove("drag-over"));
    };
    const calcPtDropIndex = (clientX) => {
      const blocks = [...dom.ptProgramRail.querySelectorAll(".pt-block-step")];
      for (let i = 0; i < blocks.length; i++) {
        const rect = blocks[i].getBoundingClientRect();
        if (clientX < rect.left + rect.width / 2) return i;
      }
      return blocks.length;
    };

    dom.ptRailScrollArea.addEventListener("dragover", (e) => {
      if (state.playtest.isRunning) return;
      if (e.dataTransfer && Array.from(e.dataTransfer.types).includes("Files")) return;
      e.preventDefault();
      const idx = calcPtDropIndex(e.clientX);
      clearPtDragOver();
      const slot = dom.ptProgramRail.querySelector(`.rail-insert-slot[data-insert-index="${idx}"]`);
      if (slot) slot.classList.add("drag-over");
    });
    dom.ptRailScrollArea.addEventListener("dragleave", (e) => {
      if (!dom.ptRailScrollArea.contains(e.relatedTarget)) clearPtDragOver();
    });
    dom.ptRailScrollArea.addEventListener("drop", (e) => {
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) return;
      e.preventDefault();
      e.stopPropagation();
      clearPtDragOver();
      if (state.playtest.isRunning) return;
      const dropIndex = calcPtDropIndex(e.clientX);
      let payload = null;
      try {
        payload = JSON.parse(e.dataTransfer.getData("application/json"));
      } catch {
        payload = null;
      }
      if (payload && payload.source === "pt-rail") {
        const program = getPlaytestProgram();
        const from = Number(payload.fromIndex);
        if (Number.isInteger(from) && from >= 0 && from < program.length && from !== dropIndex && from + 1 !== dropIndex) {
          const [moved] = program.splice(from, 1);
          const adj = from < dropIndex ? dropIndex - 1 : dropIndex;
          program.splice(adj, 0, moved);
          sound.playAddBlock();
          state.playtest.insertIndex = null;
          playtestRenderRail();
        }
        return;
      }
      if (payload && payload.source === "pt-palette" && BLOCK_META[payload.type]) {
        playtestAddBlock(payload.type, dropIndex, false);
      }
    });

    dom.ptBtnRun.addEventListener("click", playtestRunProgram);
    dom.ptBtnReset.addEventListener("click", () => {
      sound.playClick();
      playtestStopAndReset();
    });
    dom.ptBtnClear.addEventListener("click", () => {
      if (state.playtest.isRunning) return;
      sound.playClick();
      const stage = getSelectedStage();
      if (stage) state.playtest.programsByStageId[stage.id] = [];
      state.playtest.insertIndex = null;
      state.playtest.stamps = { goal: false, clean: false, discovery: false, arrange: false };
      state.playtest.discoveries = new Set();
      renderPlaytestPanel();
    });

    // ==================== パネル3: レベル＆シナリオイベント ====================
    dom.btnPromoteIntoLevel.addEventListener("click", () => {
      const stage = getSelectedStage();
      if (stage) addExistingStageToTargetLevel(stage);
    });
    dom.btnPromoteWithScene.addEventListener("click", () => {
      const stage = getSelectedStage();
      if (stage) promoteStageToNewLevel(stage, true);
    });
    dom.btnPromotePlain.addEventListener("click", () => {
      const stage = getSelectedStage();
      if (stage) promoteStageToNewLevel(stage, false);
    });

    dom.inputLevelId.addEventListener("keydown", (e) => {
      if (e.key === "Enter") dom.inputLevelId.blur();
    });
    dom.inputLevelId.addEventListener("change", () => {
      const lv = getSelectedLevel();
      if (!lv) return;
      const next = dom.inputLevelId.value.trim();
      if (!next) {
        showToast("⚠️ レベル ID は空にできません");
        dom.inputLevelId.value = lv.id;
        return;
      }
      if (next === lv.id) return;
      if (state.scenarioData.levels.some((l) => l !== lv && l.id === next)) {
        showToast(`⚠️ レベル ID「${next}」は重複しています`);
        dom.inputLevelId.value = lv.id;
        return;
      }
      pushHistory();
      lv.id = next;
      renderAll();
    });

    dom.inputLevelNum.addEventListener("change", () => {
      const lv = getSelectedLevel();
      if (!lv) return;
      pushHistory();
      lv.levelNum = clampInt(dom.inputLevelNum.value, 1, 99, lv.levelNum);
      renderAll();
    });

    dom.inputLevelTitle.addEventListener("input", () => {
      const lv = getSelectedLevel();
      if (!lv) return;
      beginTextHistoryBatch(`lv-title-${lv.id}`);
      lv.title = dom.inputLevelTitle.value;
      validateProject();
      renderSidebar();
      renderTopbarAndPanels();
      renderLevelCardPreview(lv);
      dom.previewLevelBadge.textContent = `レベル${lv.levelNum}：${lv.title || ""}`;
    });

    dom.inputLevelSubtitle.addEventListener("input", () => {
      const lv = getSelectedLevel();
      if (!lv) return;
      beginTextHistoryBatch(`lv-sub-${lv.id}`);
      lv.subtitle = dom.inputLevelSubtitle.value;
      validateProject();
      renderLevelCardPreview(lv);
    });

    dom.levelHeroBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const lv = getSelectedLevel();
        if (!lv) return;
        pushHistory();
        const prevColor = ACCENT_BY_CHAR[lv.heroChar];
        lv.heroChar = btn.dataset.hero;
        if (!lv.accentColor || lv.accentColor.toLowerCase() === (prevColor || "").toLowerCase()) {
          lv.accentColor = ACCENT_BY_CHAR[lv.heroChar] || lv.accentColor;
        }
        renderAll();
      });
    });

    dom.inputLevelAccent.addEventListener("change", () => {
      const lv = getSelectedLevel();
      if (!lv) return;
      pushHistory();
      lv.accentColor = dom.inputLevelAccent.value;
      renderAll();
    });

    dom.accentSwatchBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const lv = getSelectedLevel();
        if (!lv) return;
        pushHistory();
        lv.accentColor = btn.dataset.color;
        renderAll();
      });
    });

    dom.btnAddExistingStageToLevel.addEventListener("click", () => {
      const lv = getSelectedLevel();
      const sid = dom.selectAddExistingStage.value;
      if (!lv || !sid) return;
      pushHistory();
      lv.stageIds.push(sid);
      state.selection.problemIndex = lv.stageIds.length - 1;
      renderAll();
    });

    dom.btnCreateStageInLevel.addEventListener("click", () => {
      if (state.selection && state.selection.kind === "level") {
        createStageInsideLevel(state.selection.levelIndex);
      }
    });

    [dom.btnSceneIntro, dom.btnSceneClear].forEach((btn) => {
      btn.addEventListener("click", () => {
        state.scenarioSubTab = btn.dataset.scene;
        state.selectedSlideIndex = 0;
        state.previewSlideIndex = 0;
        renderScenarioPanel();
      });
    });

    const toggleSceneEnabled = (enable) => {
      const lv = getSelectedLevel();
      if (!lv) return;
      pushHistory();
      if (!enable) {
        const cur = getActiveScene(lv);
        if (cur) state.sceneCache.set(lv, { ...(state.sceneCache.get(lv) || {}), [state.scenarioSubTab]: cloneJson(cur) });
        setActiveScene(lv, null);
      } else {
        const cached = state.sceneCache.get(lv)?.[state.scenarioSubTab];
        setActiveScene(
          lv,
          cached ? cloneJson(cached) : createDefaultScene(state.scenarioSubTab, lv.levelNum, lv.heroChar, lv.title)
        );
        state.selectedSlideIndex = 0;
        state.previewSlideIndex = 0;
      }
      renderAll();
    };

    dom.chkSceneEnabled.addEventListener("change", () => toggleSceneEnabled(dom.chkSceneEnabled.checked));
    dom.btnEnableSceneQuick.addEventListener("click", () => toggleSceneEnabled(true));

    dom.chkShowSummarySlide.addEventListener("change", () => {
      const lv = getSelectedLevel();
      const scene = getActiveScene(lv);
      if (!lv || !scene || state.scenarioSubTab !== "review") return;
      pushHistory();
      scene.showSummarySlide = dom.chkShowSummarySlide.checked;
      state.previewSlideIndex = 0;
      renderAll();
    });

    dom.inputSceneTag.addEventListener("input", () => {
      const lv = getSelectedLevel();
      const scene = getActiveScene(lv);
      if (!lv || !scene) return;
      beginTextHistoryBatch(`scene-tag-${lv.id}-${state.scenarioSubTab}`);
      scene.tag = dom.inputSceneTag.value;
      validateProject();
      renderStoryPreview(lv, scene);
    });

    dom.btnAutoSceneTag.addEventListener("click", () => {
      const lv = getSelectedLevel();
      const scene = getActiveScene(lv);
      if (!lv || !scene) return;
      pushHistory();
      scene.tag =
        state.scenarioSubTab === "review"
          ? `🎊 レベル${lv.levelNum} ふりかえりのおはなし`
          : `📖 レベル${lv.levelNum} はじまりのおはなし`;
      renderAll();
    });

    const addSlide = (type) => {
      const lv = getSelectedLevel();
      const scene = getActiveScene(lv);
      if (!lv || !scene) return;
      pushHistory();
      scene.slides.push(createDefaultSlide(type, lv.heroChar || "piyo"));
      state.selectedSlideIndex = scene.slides.length - 1;
      const offset = state.scenarioSubTab === "review" && scene.showSummarySlide !== false ? 1 : 0;
      state.previewSlideIndex = state.selectedSlideIndex + offset;
      renderAll();
    };
    dom.btnAddDialogueSlide.addEventListener("click", () => addSlide("dialogue"));
    dom.btnAddGuideSlide.addEventListener("click", () => addSlide("guide"));

    dom.btnToggleSlideType.addEventListener("click", () => {
      const lv = getSelectedLevel();
      const scene = getActiveScene(lv);
      const slide = scene && scene.slides[state.selectedSlideIndex];
      if (!lv || !slide) return;
      pushHistory();
      const charId = slide.speaker || lv.heroChar || "piyo";
      if (slide.type === "dialogue") {
        scene.slides[state.selectedSlideIndex] = {
          ...createDefaultSlide("guide", charId),
          title: slide.title || "あそびかた ガイド",
        };
      } else {
        const prof = CHARACTER_PROFILES[charId] || CHARACTER_PROFILES.piyo;
        scene.slides[state.selectedSlideIndex] = {
          type: "dialogue",
          speaker: prof.id,
          speakerName: prof.speakerName,
          title: slide.title || "",
          text: (slide.points || []).join("\n"),
        };
      }
      renderAll();
    });

    dom.speakerCards.forEach((btn) => {
      btn.addEventListener("click", () => {
        const lv = getSelectedLevel();
        const scene = getActiveScene(lv);
        const slide = scene && scene.slides[state.selectedSlideIndex];
        if (!slide || slide.type !== "dialogue") return;
        pushHistory();
        const prevProf = CHARACTER_PROFILES[slide.speaker];
        const nextProf = CHARACTER_PROFILES[btn.dataset.speaker] || CHARACTER_PROFILES.piyo;
        if (!slide.speakerName || (prevProf && slide.speakerName === prevProf.speakerName)) {
          slide.speakerName = nextProf.speakerName;
        }
        slide.speaker = nextProf.id;
        renderAll();
      });
    });

    dom.btnAutoSpeakerName.addEventListener("click", () => {
      const lv = getSelectedLevel();
      const scene = getActiveScene(lv);
      const slide = scene && scene.slides[state.selectedSlideIndex];
      if (!slide || slide.type !== "dialogue") return;
      pushHistory();
      slide.speakerName = (CHARACTER_PROFILES[slide.speaker] || CHARACTER_PROFILES.piyo).speakerName;
      renderAll();
    });

    dom.inputDialogueSpeakerName.addEventListener("input", () => {
      const lv = getSelectedLevel();
      const scene = getActiveScene(lv);
      const slide = scene && scene.slides[state.selectedSlideIndex];
      if (!slide || slide.type !== "dialogue") return;
      beginTextHistoryBatch(`sp-name-${state.selectedSlideIndex}`);
      slide.speakerName = dom.inputDialogueSpeakerName.value;
      validateProject();
      renderStoryPreview(lv, scene);
    });

    dom.inputDialogueTitle.addEventListener("input", () => {
      const lv = getSelectedLevel();
      const scene = getActiveScene(lv);
      const slide = scene && scene.slides[state.selectedSlideIndex];
      if (!slide || slide.type !== "dialogue") return;
      beginTextHistoryBatch(`dlg-title-${state.selectedSlideIndex}`);
      slide.title = dom.inputDialogueTitle.value;
      validateProject();
      renderSlideList(scene);
      renderStoryPreview(lv, scene);
    });

    dom.inputDialogueText.addEventListener("input", () => {
      const lv = getSelectedLevel();
      const scene = getActiveScene(lv);
      const slide = scene && scene.slides[state.selectedSlideIndex];
      if (!slide || slide.type !== "dialogue") return;
      beginTextHistoryBatch(`dlg-text-${state.selectedSlideIndex}`);
      slide.text = dom.inputDialogueText.value;
      validateProject();
      renderStoryPreview(lv, scene);
    });

    dom.emojiQuickBar.addEventListener("click", (e) => {
      const chip = e.target.closest(".emoji-chip");
      if (!chip) return;
      const lv = getSelectedLevel();
      const scene = getActiveScene(lv);
      const slide = scene && scene.slides[state.selectedSlideIndex];
      if (!slide || slide.type !== "dialogue") return;
      const ta = dom.inputDialogueText;
      const start = ta.selectionStart ?? ta.value.length;
      const end = ta.selectionEnd ?? ta.value.length;
      pushHistory();
      const next = ta.value.slice(0, start) + chip.dataset.emoji + ta.value.slice(end);
      ta.value = next;
      slide.text = next;
      ta.focus();
      const caret = start + chip.dataset.emoji.length;
      ta.setSelectionRange(caret, caret);
      validateProject();
      renderStoryPreview(lv, scene);
    });

    dom.inputGuideTitle.addEventListener("input", () => {
      const lv = getSelectedLevel();
      const scene = getActiveScene(lv);
      const slide = scene && scene.slides[state.selectedSlideIndex];
      if (!slide || slide.type !== "guide") return;
      beginTextHistoryBatch(`guide-title-${state.selectedSlideIndex}`);
      slide.title = dom.inputGuideTitle.value;
      validateProject();
      renderSlideList(scene);
      renderStoryPreview(lv, scene);
    });

    dom.btnAddGuidePoint.addEventListener("click", () => {
      const lv = getSelectedLevel();
      const scene = getActiveScene(lv);
      const slide = scene && scene.slides[state.selectedSlideIndex];
      if (!slide || slide.type !== "guide") return;
      pushHistory();
      if (!Array.isArray(slide.points)) slide.points = [];
      slide.points.push("あたらしい ポイント！");
      renderAll();
    });

    const syncSelectedSlideFromPreview = (scene) => {
      const offset = state.scenarioSubTab === "review" && scene.showSummarySlide !== false ? 1 : 0;
      const sIdx = state.previewSlideIndex - offset;
      if (sIdx >= 0 && sIdx < (scene.slides || []).length) {
        state.selectedSlideIndex = sIdx;
      }
    };

    dom.btnPreviewPrev.addEventListener("click", () => {
      const lv = getSelectedLevel();
      const scene = getActiveScene(lv);
      if (!lv || !scene || state.previewSlideIndex <= 0) return;
      state.previewSlideIndex--;
      syncSelectedSlideFromPreview(scene);
      renderScenarioPanel();
    });

    dom.btnPreviewNext.addEventListener("click", () => {
      const lv = getSelectedLevel();
      const scene = getActiveScene(lv);
      const slides = buildPreviewSlides(scene);
      if (!lv || !scene || slides.length === 0) return;
      if (state.previewSlideIndex < slides.length - 1) {
        state.previewSlideIndex++;
      } else {
        state.previewSlideIndex = 0;
      }
      syncSelectedSlideFromPreview(scene);
      renderScenarioPanel();
    });

    // バリデーションモーダル
    dom.btnOpenValidation.addEventListener("click", openValidationModal);
    dom.btnValidationClose.addEventListener("click", () => dom.validationModal.classList.add("hidden"));
    dom.btnValidationOk.addEventListener("click", () => dom.validationModal.classList.add("hidden"));
    dom.validationModal.addEventListener("click", (e) => {
      if (e.target === dom.validationModal) dom.validationModal.classList.add("hidden");
    });

    // JSON確認モーダル
    dom.btnOpenJsonModal.addEventListener("click", openJsonModal);
    dom.btnJsonClose.addEventListener("click", () => dom.jsonModal.classList.add("hidden"));
    dom.jsonModal.addEventListener("click", (e) => {
      if (e.target === dom.jsonModal) dom.jsonModal.classList.add("hidden");
    });
    [dom.btnJsonTabStages, dom.btnJsonTabScenario].forEach((btn) => {
      btn.addEventListener("click", () => {
        activeJsonTab = btn.dataset.jsonTab;
        refreshJsonModalContent();
      });
    });
    dom.btnJsonCopy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(dom.jsonModalTextarea.value);
        dom.jsonModalStatus.textContent = "📋 クリップボードにコピーしました";
        dom.jsonModalStatus.className = "json-status ok";
      } catch {
        dom.jsonModalTextarea.select();
        dom.jsonModalStatus.textContent = "📋 全選択しました（Ctrl+C でコピーしてください）";
        dom.jsonModalStatus.className = "json-status ok";
      }
    });
    dom.btnJsonDownloadCurrent.addEventListener("click", () => {
      const name = activeJsonTab === "stages" ? "stages.json" : "scenario.json";
      const obj = activeJsonTab === "stages" ? buildExportStagesJson() : buildExportScenarioJson();
      downloadJsonFile(name, obj);
      dom.jsonModalStatus.textContent = `⬇️ ${name} を保存しました`;
      dom.jsonModalStatus.className = "json-status ok";
    });
    dom.btnJsonApply.addEventListener("click", () => {
      try {
        const parsed = JSON.parse(dom.jsonModalTextarea.value);
        pushHistory();
        if (activeJsonTab === "stages") {
          applyLoadedStagesJson(parsed);
        } else {
          applyLoadedScenarioJson(parsed);
        }
        ensureSelectionValid();
        playtestStopAndReset(true);
        renderAll();
        dom.jsonModalStatus.textContent = "✅ JSONの内容をエディタに反映しました";
        dom.jsonModalStatus.className = "json-status ok";
      } catch (err) {
        dom.jsonModalStatus.textContent = `⚠️ エラー: ${err.message}`;
        dom.jsonModalStatus.className = "json-status err";
      }
    });
  }

  // ==================== 初期化 ====================
  async function init() {
    bindEvents();
    await loadInitialData();
  }

  init();
})();
