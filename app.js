/**
 * はっけん！アルゴ・アトリエ
 * 小学校低学年向け クリエイティブ×アルゴリズム学習アプリ
 * 3画面構成：ステージ選択画面 / 幕間画面（導入・振り返り） / ゲーム画面
 */

(() => {
  "use strict";

  const DEFAULT_COLS = 5;
  const DEFAULT_ROWS = 5;
  const PROGRESS_STORAGE_KEY = "algo_atelier_progress_v2";

  // ==================== 効果音エンジン (Web Audio API) ====================
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.selectedSound = "piano";
    }

    ensureCtx() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    tone(freq, duration, type = "sine", volume = 0.16, delay = 0, slideTo = null) {
      const ctx = this.ensureCtx();
      if (!ctx) return;

      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      }

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playAddBlock() {
      this.tone(523.25, 0.08, "triangle", 0.15, 0, 660);
    }

    playClick() {
      this.tone(440, 0.06, "sine", 0.1, 0, 520);
    }

    playStep() {
      this.tone(320, 0.07, "triangle", 0.12, 0, 390);
    }

    playTurn() {
      this.tone(480, 0.06, "triangle", 0.13, 0, 620);
    }

    playJump() {
      this.tone(330, 0.18, "sine", 0.18, 0, 740);
    }

    playSpin() {
      this.tone(523.25, 0.08, "sine", 0.12, 0);
      this.tone(659.25, 0.08, "sine", 0.12, 0.06);
      this.tone(783.99, 0.08, "sine", 0.12, 0.12);
      this.tone(1046.5, 0.14, "triangle", 0.14, 0.18);
    }

    playPaint() {
      this.tone(587.33, 0.09, "triangle", 0.14, 0);
      this.tone(880, 0.14, "sine", 0.15, 0.07);
    }

    playBump() {
      this.tone(180, 0.15, "sawtooth", 0.1, 0, 110);
    }

    playDiscover() {
      this.tone(523.25, 0.1, "triangle", 0.16, 0);
      this.tone(659.25, 0.1, "triangle", 0.16, 0.08);
      this.tone(783.99, 0.1, "triangle", 0.16, 0.16);
      this.tone(1046.5, 0.25, "sine", 0.18, 0.24);
    }

    playStamp() {
      this.tone(440, 0.08, "square", 0.08, 0, 660);
      this.tone(880, 0.15, "triangle", 0.15, 0.07);
    }

    playFanfare() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        this.tone(f, idx === 3 ? 0.35 : 0.12, "triangle", 0.18, idx * 0.11);
      });
    }

    playPageTurn() {
      this.tone(540, 0.06, "triangle", 0.08, 0, 720);
      this.tone(760, 0.07, "sine", 0.06, 0.04, 600);
    }

    playWarp() {
      this.tone(440, 0.1, "sine", 0.14, 0, 880);
      this.tone(659.25, 0.1, "triangle", 0.14, 0.06, 1046.5);
      this.tone(987.77, 0.16, "sine", 0.14, 0.12, 1318.5);
    }

    playKeyGet() {
      this.tone(659.25, 0.09, "triangle", 0.15, 0);
      this.tone(987.77, 0.12, "triangle", 0.16, 0.07);
      this.tone(1318.51, 0.2, "sine", 0.16, 0.14);
    }

    playLevelUnlock() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      notes.forEach((f, idx) => {
        const dur = idx === notes.length - 1 ? 0.42 : 0.11;
        this.tone(f, dur, idx === notes.length - 1 ? "sine" : "triangle", 0.17, idx * 0.085);
      });
    }

    playCustomSound(kind = this.selectedSound) {
      if (kind === "piano") {
        this.tone(523.25, 0.18, "triangle", 0.18, 0);
        this.tone(659.25, 0.22, "triangle", 0.16, 0.1);
        this.tone(783.99, 0.28, "sine", 0.16, 0.2);
      } else if (kind === "cat") {
        this.tone(620, 0.12, "triangle", 0.18, 0, 920);
        this.tone(880, 0.24, "sine", 0.16, 0.11, 520);
      } else if (kind === "pico") {
        this.tone(880, 0.06, "square", 0.09, 0);
        this.tone(1174.66, 0.06, "square", 0.09, 0.06);
        this.tone(1567.98, 0.12, "square", 0.09, 0.12);
      } else if (kind === "drum") {
        this.tone(150, 0.14, "sine", 0.28, 0, 55);
        this.tone(240, 0.1, "triangle", 0.18, 0.13, 85);
      }
    }
  }

  const sound = new SoundEngine();

  // ==================== アイテム・ブロック・向き定義 ====================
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

  const BLOCK_SVG_ICONS = {
    up: '<svg class="block-svg-icon" viewBox="0 0 36 36" aria-hidden="true"><path d="M18 6 L29 17.5 L22.5 17.5 L22.5 30 L13.5 30 L13.5 17.5 L7 17.5 Z" fill="currentColor" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    down: '<svg class="block-svg-icon" viewBox="0 0 36 36" aria-hidden="true"><path transform="rotate(180 18 18)" d="M18 6 L29 17.5 L22.5 17.5 L22.5 30 L13.5 30 L13.5 17.5 L7 17.5 Z" fill="currentColor" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    left: '<svg class="block-svg-icon" viewBox="0 0 36 36" aria-hidden="true"><path transform="rotate(-90 18 18)" d="M18 6 L29 17.5 L22.5 17.5 L22.5 30 L13.5 30 L13.5 17.5 L7 17.5 Z" fill="currentColor" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    right: '<svg class="block-svg-icon" viewBox="0 0 36 36" aria-hidden="true"><path transform="rotate(90 18 18)" d="M18 6 L29 17.5 L22.5 17.5 L22.5 30 L13.5 30 L13.5 17.5 L7 17.5 Z" fill="currentColor" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    turnLeft: '<svg class="block-svg-icon" viewBox="0 0 36 36" aria-hidden="true"><g transform="translate(36 0) scale(-1 1)"><path d="M13.55 26.93 A9.5 9.5 0 1 1 26.3 18" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round"/><path d="M26.3 25 L21.4 17.2 L31.2 17.2 Z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></g></svg>',
    turnRight: '<svg class="block-svg-icon" viewBox="0 0 36 36" aria-hidden="true"><path d="M13.55 26.93 A9.5 9.5 0 1 1 26.3 18" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round"/><path d="M26.3 25 L21.4 17.2 L31.2 17.2 Z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  };

  function getBlockIconHtml(type) {
    if (BLOCK_SVG_ICONS[type]) {
      return BLOCK_SVG_ICONS[type];
    }
    return (BLOCK_META[type] && BLOCK_META[type].icon) || "";
  }

  const CHARACTER_PROFILES = {
    piyo: {
      id: "piyo",
      name: "ピヨ",
      fullName: "ひよこの ピヨ",
      icon: "🐣",
      shortDesc: "⬆️⬇️⬅️➡️ まっすぐ",
      summary: "⬆️⬇️⬅️➡️ の 4ほうこうへ まっすぐ すすむよ！",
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
      fullName: "ロボットの ロボ",
      icon: "🤖",
      shortDesc: "👣🔙 まえ・うしろ / 90°",
      summary: "まえ・うしろ だけ すすむよ！ 90°ずつ まわるよ！",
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
      fullName: "カニの チョキ",
      icon: "🦀",
      shortDesc: "⬅️➡️ よこあるき / 45°",
      summary: "⬅️➡️ の よこあるきだけ！ 45°で ななめも OK！",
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
      fullName: "ニンジャの コン",
      icon: "🦊",
      shortDesc: "⚡ 4コまで / ぜんぶOK",
      summary: "ぜんぶの うごき OK！ ブロックは 4コまで！",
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
      fullName: "まほうつかいの ルナ",
      icon: "🧙",
      shortDesc: "🪄 さゆう・じょうげ ワープ",
      summary: "いまの ばしょから いくつ うごくか きめて ワープ！（いわも かわも とびこえるよ）",
      moveBlocks: ["warpRel"],
      hasHeading: false,
      turnStepDeg: 0,
      maxTurnSteps: 0,
      allowDiagonal: false,
      defaultMaxTotalBlocks: 16,
    },
    astro: {
      id: "astro",
      name: "ソラ",
      fullName: "うちゅうの ソラ",
      icon: "🚀",
      shortDesc: "📍 (0,0)から X,Yへ",
      summary: "まんなか (0, 0) からの (X, Y) へ いっきに とぶよ！",
      moveBlocks: ["warpAbs"],
      hasHeading: false,
      turnStepDeg: 0,
      maxTurnSteps: 0,
      allowDiagonal: false,
      showCoords: true,
      defaultMaxTotalBlocks: 16,
    },
  };

  function getTurnStepDeg(charId = state.characterId) {
    return (CHARACTER_PROFILES[charId] && CHARACTER_PROFILES[charId].turnStepDeg) || 45;
  }

  function getMaxTurnSteps(charId = state.characterId) {
    return (CHARACTER_PROFILES[charId] && CHARACTER_PROFILES[charId].maxTurnSteps) || 4;
  }

  function getBlockLabel(type, charId = state.characterId) {
    if (type === "turnLeft") return `ひだりへ ${getTurnStepDeg(charId)}°`;
    if (type === "turnRight") return `みぎへ ${getTurnStepDeg(charId)}°`;
    return (BLOCK_META[type] && BLOCK_META[type].label) || type;
  }

  const TILE_META = {
    goal: { icon: "🚩", name: "ゴール", blocking: false },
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

  // ==================== 外部データ＆フォールバック ====================
  const FALLBACK_STAGE = {
    id: "stage1",
    title: "おはなばたけ",
    cols: 5,
    rows: 5,
    defaultChar: "piyo",
    targetBlocks: 3,
    maxMultiplier: 4,
    blockLimits: null,
    intro: "🐣 🚩ゴールへ いこう！",
    hintExtra: "🍎や 🌼も のぞいてみてね！",
    start: { x: 0, y: 4 },
    goal: { x: 4, y: 1 },
    voidCells: [
      { x: 3, y: 0 },
      { x: 4, y: 0 },
    ],
    tiles: [
      { x: 0, y: 1, type: "tree" },
      { x: 2, y: 3, type: "dandelion" },
      { x: 4, y: 4, type: "pond" },
      { x: 2, y: 2, type: "rock" },
    ],
  };

  const FALLBACK_LEVEL = {
    id: "level1",
    levelNum: 1,
    title: "ひよこの ぼうけん",
    subtitle: "⬆️⬇️⬅️➡️ で まっすぐ すすもう！",
    heroChar: "piyo",
    accentColor: "#ffbe0b",
    stageIds: ["stage1"],
    introScene: null,
    reviewScene: { tag: "🎊 レベル1 ふりかえり", showSummarySlide: true, slides: [] },
  };

  // ==================== アプリ状態 ====================
  const state = {
    currentView: "select", // "select" | "interlude" | "game"
    stagesMap: { [FALLBACK_STAGE.id]: FALLBACK_STAGE },
    levels: [FALLBACK_LEVEL],
    unlockedLevelIndex: 0,
    unlockAllMode: false,
    justUnlockedLevelIndex: null,
    pendingUnlockTransition: null,
    unlockAnimToken: 0,
    bookPageIndex: 0,
    currentLevelIndex: 0,
    currentProblemIndex: 0,
    currentStageId: FALLBACK_STAGE.id,
    characterId: "piyo",
    tileScalePercent: 100,
    currentTilePx: 68,
    isRunning: false,
    runToken: 0,
    insertIndex: null,
    programsByStage: {},
    stampsByStage: {},
    discoveriesByStage: {},
    attemptsByStage: {},
    interludeState: {
      mode: "intro", // "intro" | "review" | "guide_revisit"
      levelIndex: 0,
      scene: null,
      slides: [],
      slideIndex: 0,
      finishLabel: "🚀 ぼうけん スタート！",
      onComplete: null,
      backTarget: "select",
    },
    resetConfirmPending: false,
    charPos: { x: 0, y: 4 },
    charDir: 0,
    charVisualDeg: 0,
    rainbowMode: false,
    collectedKeys: new Set(),
    customCharDataUrl: null,
    customBoxDataUrl: null,
    activeAtelierTarget: "character",
  };

  // ==================== DOM 参照 ====================
  const dom = {
    // 3画面コンテナ
    viewSelect: document.getElementById("view-select"),
    viewInterlude: document.getElementById("view-interlude"),
    viewGame: document.getElementById("view-game"),
    globalToast: document.getElementById("global-toast"),

    // 画面1：見開き絵本ステージ選択
    selectOverallStats: document.getElementById("select-overall-stats"),
    storybookStage: document.getElementById("storybook-stage"),
    storybookCover: document.getElementById("storybook-cover"),
    storybookSpread: document.getElementById("storybook-spread"),
    bookUnlockFx: document.getElementById("book-unlock-fx"),
    btnBookPrev: document.getElementById("btn-book-prev"),
    btnBookNext: document.getElementById("btn-book-next"),
    bookNextBadge: document.getElementById("book-next-badge"),
    storybookBookmarks: document.getElementById("storybook-bookmarks"),
    btnAtelierSelect: document.getElementById("btn-atelier-select"),
    btnToggleUnlockAll: document.getElementById("btn-toggle-unlock-all"),
    btnResetProgress: document.getElementById("btn-reset-progress"),

    // 画面2：幕間
    btnInterludeBack: document.getElementById("btn-interlude-back"),
    interludeLevelBadge: document.getElementById("interlude-level-badge"),
    interludeTag: document.getElementById("interlude-tag"),
    interludeSlideBody: document.getElementById("interlude-slide-body"),
    interludeDots: document.getElementById("interlude-dots"),
    btnInterludePrev: document.getElementById("btn-interlude-prev"),
    btnInterludeNext: document.getElementById("btn-interlude-next"),

    // 画面3：ゲーム画面ヘッダー＆ナレーター
    btnBackSelect: document.getElementById("btn-back-select"),
    gameLevelTitle: document.getElementById("game-level-title"),
    problemStepper: document.getElementById("problem-stepper"),
    btnStory: document.getElementById("btn-story"),
    btnAtelierGame: document.getElementById("btn-atelier-game"),
    btnHint: document.getElementById("btn-hint"),
    narratorFace: document.getElementById("narrator-face"),
    narratorText: document.getElementById("narrator-text"),
    btnNextAction: document.getElementById("btn-next-action"),

    // 盤面・キャラクター・スケール
    charSelector: document.getElementById("character-selector"),
    charSelectBtns: document.querySelectorAll(".char-select-btn"),
    charHeroRow: document.getElementById("char-hero-row"),
    charHeroBadge: document.getElementById("char-hero-badge"),
    charAbilityShort: document.getElementById("char-ability-short"),
    charAbilityDesc: document.getElementById("char-ability-desc"),
    boardSizeLabel: document.getElementById("board-size-label"),
    headingStatusBadge: document.getElementById("heading-status-badge"),
    headingStatusText: document.getElementById("heading-status-text"),
    headingStatusTip: document.getElementById("heading-status-tip"),
    keyStatusBadge: document.getElementById("key-status-badge"),
    keyStatusText: document.getElementById("key-status-text"),
    btnScaleDown: document.getElementById("btn-scale-down"),
    btnScaleReset: document.getElementById("btn-scale-reset"),
    btnScaleUp: document.getElementById("btn-scale-up"),
    coordBoardShell: document.getElementById("coord-board-shell"),
    coordYAxis: document.getElementById("coord-y-axis"),
    coordXAxis: document.getElementById("coord-x-axis"),
    coordCornerLabel: document.getElementById("coord-corner-label"),
    gridBoard: document.getElementById("grid-board"),
    fxLayer: document.getElementById("fx-layer"),
    charSprite: document.getElementById("character-sprite"),
    discoveryToast: document.getElementById("discovery-toast"),
    confettiLayer: document.getElementById("confetti-layer"),

    // スタンプ帳・図鑑
    stageGoalInfo: document.getElementById("stage-goal-info"),
    stageGoalText: document.getElementById("stage-goal-text"),
    stageGoalTip: document.getElementById("stage-goal-tip"),
    stampSlots: {
      goal: document.getElementById("stamp-goal"),
      clean: document.getElementById("stamp-clean"),
      discovery: document.getElementById("stamp-discovery"),
      arrange: document.getElementById("stamp-arrange"),
    },
    discoveryCount: document.getElementById("discovery-count"),
    discoveryList: document.getElementById("discovery-list"),

    // プログラムレール＆パレット
    railTotalLimitBadge: document.getElementById("rail-total-limit-badge"),
    railTotalRemaining: document.getElementById("rail-total-remaining"),
    railTotalMax: document.getElementById("rail-total-max"),
    programRail: document.getElementById("program-rail"),
    railScrollArea: document.getElementById("rail-scroll-area"),
    railDropHint: document.getElementById("rail-drop-hint"),
    paletteMoveGroup: document.getElementById("palette-move-group"),
    paletteBlocks: document.querySelectorAll(".palette-block"),
    btnRun: document.getElementById("btn-run"),
    btnReset: document.getElementById("btn-reset"),
    btnClear: document.getElementById("btn-clear"),

    // アトリエモーダル
    atelierModal: document.getElementById("atelier-modal"),
    btnAtelierClose: document.getElementById("btn-atelier-close"),
    btnAtelierSave: document.getElementById("btn-atelier-save"),
    atelierTabs: document.querySelectorAll(".atelier-tab"),
    drawCanvas: document.getElementById("draw-canvas"),
    btnCanvasClear: document.getElementById("btn-canvas-clear"),
    btnCanvasDefault: document.getElementById("btn-canvas-default"),
    colorSwatches: document.querySelectorAll(".color-swatch"),
    sizeBtns: document.querySelectorAll(".size-btn"),
    presetBtns: document.querySelectorAll(".preset-btn"),
    soundBtns: document.querySelectorAll(".sound-btn"),
  };

  // ==================== バケット・進捗ヘルパー ====================
  function ensureStageBuckets(stageId) {
    if (!state.programsByStage[stageId]) state.programsByStage[stageId] = [];
    if (!state.stampsByStage[stageId]) {
      state.stampsByStage[stageId] = { goal: false, clean: false, discovery: false, arrange: false };
    }
    if (!state.discoveriesByStage[stageId]) state.discoveriesByStage[stageId] = new Set();
    if (typeof state.attemptsByStage[stageId] !== "number") state.attemptsByStage[stageId] = 0;
  }

  function getCurrentLevel() {
    return state.levels[state.currentLevelIndex] || state.levels[0] || FALLBACK_LEVEL;
  }

  function getCurrentStage() {
    return state.stagesMap[state.currentStageId] || FALLBACK_STAGE;
  }

  function getProgram() {
    ensureStageBuckets(state.currentStageId);
    return state.programsByStage[state.currentStageId];
  }

  function isStageCleared(stageId) {
    const s = state.stampsByStage[stageId];
    return Boolean(s && s.goal);
  }

  function isLevelCleared(level) {
    if (!level || !Array.isArray(level.stageIds) || level.stageIds.length === 0) return false;
    return level.stageIds.every((id) => isStageCleared(id));
  }

  function isLevelUnlocked(levelIndex) {
    return Boolean(state.unlockAllMode) || levelIndex <= state.unlockedLevelIndex;
  }

  function isProblemReachable(level, problemIndex, levelIndex = null) {
    if (levelIndex !== null && !isLevelUnlocked(levelIndex)) return false;
    if (state.unlockAllMode) return true;
    const stageIds = Array.isArray(level && level.stageIds) ? level.stageIds : [];
    return (
      problemIndex === 0 ||
      isStageCleared(stageIds[problemIndex - 1]) ||
      isStageCleared(stageIds[problemIndex])
    );
  }

  function updateUnlockToggleButton() {
    if (!dom.btnToggleUnlockAll) return;
    const isAll = Boolean(state.unlockAllMode);
    dom.btnToggleUnlockAll.textContent = isAll ? "🔓 ぜんぶ かいほう中" : "🔓 ぜんぶ ひらく";
    dom.btnToggleUnlockAll.classList.toggle("is-active", isAll);
    dom.btnToggleUnlockAll.setAttribute("aria-pressed", isAll ? "true" : "false");
  }

  function setUnlockAllMode(enabled, options = {}) {
    const { silent = false, save = true, render = true } = options;
    state.unlockAllMode = Boolean(enabled);
    if (state.unlockAllMode) {
      cancelUnlockTransition();
    }
    updateUnlockToggleButton();
    if (save) {
      saveProgress();
    }
    if (render) {
      if (state.currentView === "select") {
        renderStageSelect();
      } else if (state.currentView === "game") {
        renderProblemStepper();
      }
    }
    if (!silent) {
      if (state.unlockAllMode) {
        sound.playKeyGet();
        showGlobalToast("🔓 ぜんぶの キャラと もんだいを ひらいたよ！");
      } else {
        sound.playClick();
        showGlobalToast("🔒 じゅんばん モードに もどしたよ！");
      }
    }
  }

  function countStageStamps(stageId) {
    const s = state.stampsByStage[stageId];
    if (!s) return 0;
    return STAMP_INFO.reduce((acc, item) => acc + (s[item.key] ? 1 : 0), 0);
  }

  function getStageDiscoveryProgress(stageId) {
    const stage = state.stagesMap[stageId];
    const catalog = stage ? getStageDiscoveryCatalog(stage) : [];
    const foundSet = state.discoveriesByStage[stageId] || new Set();
    const found = catalog.filter((entry) => foundSet.has(entry.key)).length;
    return { found, total: catalog.length };
  }

  // ==================== 外部データ読み込み＆永続化 ====================
  function normalizeScenarioToLevels(scenarioJson) {
    if (Array.isArray(scenarioJson.levels) && scenarioJson.levels.length > 0) {
      return scenarioJson.levels;
    }
    // v1 (steps) フォールバック正規化
    if (Array.isArray(scenarioJson.steps) && scenarioJson.steps.length > 0) {
      return scenarioJson.steps.map((step, idx) => {
        const st = state.stagesMap[step.stageId];
        return {
          id: `level${idx + 1}`,
          levelNum: idx + 1,
          title: step.tabTitle || (st && st.title) || `レベル ${idx + 1}`,
          subtitle: (st && st.intro) || "",
          heroChar: (st && st.defaultChar) || "piyo",
          accentColor: "#ffbe0b",
          stageIds: [step.stageId],
          introScene: step.introScene || null,
          reviewScene: step.clearScene
            ? { ...step.clearScene, showSummarySlide: true }
            : { tag: `🎊 レベル${idx + 1} ふりかえり`, showSummarySlide: true, slides: [] },
        };
      });
    }
    return [FALLBACK_LEVEL];
  }

  async function loadExternalData() {
    try {
      const [stagesRes, scenarioRes] = await Promise.all([
        fetch("data/stages.json", { cache: "no-store" }),
        fetch("data/scenario.json", { cache: "no-store" }),
      ]);
      if (!stagesRes.ok || !scenarioRes.ok) {
        throw new Error("Failed to fetch external JSON");
      }
      const stagesJson = await stagesRes.json();
      const scenarioJson = await scenarioRes.json();

      if (Array.isArray(stagesJson.stages) && stagesJson.stages.length > 0) {
        const map = {};
        stagesJson.stages.forEach((st) => {
          if (st && st.id) map[st.id] = st;
        });
        state.stagesMap = map;
      }

      state.levels = normalizeScenarioToLevels(scenarioJson);
    } catch (err) {
      console.warn("外部JSONの読み込みに失敗したためフォールバックデータを使用します:", err);
      state.stagesMap = { [FALLBACK_STAGE.id]: FALLBACK_STAGE };
      state.levels = [FALLBACK_LEVEL];
    }

    state.levels.forEach((lv) => {
      (lv.stageIds || []).forEach((sid) => ensureStageBuckets(sid));
    });
  }

  function saveProgress() {
    try {
      const serializedDiscoveries = {};
      Object.entries(state.discoveriesByStage).forEach(([id, setObj]) => {
        serializedDiscoveries[id] = Array.from(setObj);
      });
      const payload = {
        unlockedLevelIndex: state.unlockedLevelIndex,
        unlockAllMode: Boolean(state.unlockAllMode),
        stampsByStage: state.stampsByStage,
        discoveriesByStage: serializedDiscoveries,
        attemptsByStage: state.attemptsByStage,
      };
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // storage quota / private mode は無視
    }
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (!data || typeof data !== "object") return;

      const knownStageIds = new Set(Object.keys(state.stagesMap));
      if (data.stampsByStage && typeof data.stampsByStage === "object") {
        Object.entries(data.stampsByStage).forEach(([sid, val]) => {
          if (!knownStageIds.has(sid) || !val || typeof val !== "object") return;
          ensureStageBuckets(sid);
          state.stampsByStage[sid] = {
            goal: Boolean(val.goal),
            clean: Boolean(val.clean),
            discovery: Boolean(val.discovery),
            arrange: Boolean(val.arrange),
          };
        });
      }

      if (data.discoveriesByStage && typeof data.discoveriesByStage === "object") {
        Object.entries(data.discoveriesByStage).forEach(([sid, arr]) => {
          if (!knownStageIds.has(sid) || !Array.isArray(arr)) return;
          ensureStageBuckets(sid);
          state.discoveriesByStage[sid] = new Set(arr.filter((k) => typeof k === "string"));
        });
      }

      if (data.attemptsByStage && typeof data.attemptsByStage === "object") {
        Object.entries(data.attemptsByStage).forEach(([sid, num]) => {
          if (!knownStageIds.has(sid)) return;
          ensureStageBuckets(sid);
          state.attemptsByStage[sid] = Math.max(0, Number(num) || 0);
        });
      }

      const maxLevelIdx = Math.max(0, state.levels.length - 1);
      let unlocked = Math.max(0, Math.min(maxLevelIdx, Number(data.unlockedLevelIndex) || 0));
      // クリア済みレベルに基づく解放整合性補正
      state.levels.forEach((lv, idx) => {
        if (isLevelCleared(lv) && idx + 1 < state.levels.length) {
          unlocked = Math.max(unlocked, idx + 1);
        }
      });
      state.unlockedLevelIndex = unlocked;
      state.unlockAllMode = Boolean(data.unlockAllMode);
      state.bookPageIndex = Math.min(unlocked, maxLevelIdx);
    } catch {
      // 破損時は初期状態のまま
    }
  }

  let unlockAnimTimers = [];

  function resetAllProgress() {
    cancelUnlockTransition();
    try {
      localStorage.removeItem(PROGRESS_STORAGE_KEY);
    } catch {
      // ignore
    }
    state.unlockedLevelIndex = 0;
    state.unlockAllMode = false;
    updateUnlockToggleButton();
    state.justUnlockedLevelIndex = null;
    state.pendingUnlockTransition = null;
    state.bookPageIndex = 0;
    state.currentLevelIndex = 0;
    state.currentProblemIndex = 0;
    Object.keys(state.stagesMap).forEach((sid) => {
      state.programsByStage[sid] = [];
      state.stampsByStage[sid] = { goal: false, clean: false, discovery: false, arrange: false };
      state.discoveriesByStage[sid] = new Set();
      state.attemptsByStage[sid] = 0;
    });
    renderStageSelect();
    showGlobalToast("🔄 さいしょに もどしたよ！");
  }

  // ==================== トースト・メッセージ・共通ユーティリティ ====================
  function setNarrator(text, face = "🐣") {
    if (dom.narratorFace) dom.narratorFace.textContent = face;
    if (dom.narratorText) dom.narratorText.textContent = text;
  }

  let toastTimer = null;
  function showToast(message) {
    if (state.currentView === "game" && dom.discoveryToast) {
      dom.discoveryToast.textContent = message;
      dom.discoveryToast.classList.remove("hidden");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        dom.discoveryToast.classList.add("hidden");
      }, 2800);
    } else {
      showGlobalToast(message);
    }
  }

  let globalToastTimer = null;
  function showGlobalToast(message) {
    if (!dom.globalToast) return;
    dom.globalToast.textContent = message;
    dom.globalToast.classList.remove("hidden");
    clearTimeout(globalToastTimer);
    globalToastTimer = setTimeout(() => {
      dom.globalToast.classList.add("hidden");
    }, 2800);
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function getStageCols(stage = getCurrentStage()) {
    return stage.cols || DEFAULT_COLS;
  }

  function getStageRows(stage = getCurrentStage()) {
    return stage.rows || DEFAULT_ROWS;
  }

  function getTileSize() {
    return (
      state.currentTilePx ||
      parseInt(getComputedStyle(document.documentElement).getPropertyValue("--tile-size"), 10) ||
      68
    );
  }

  function shouldShowCoords(stage = getCurrentStage()) {
    const profile = CHARACTER_PROFILES[state.characterId];
    return Boolean(stage.showCoords || (profile && profile.showCoords));
  }

  function getCoordOrigin(stage = getCurrentStage()) {
    return {
      ox: Math.floor(getStageCols(stage) / 2),
      oy: Math.floor(getStageRows(stage) / 2),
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

  function getCoordBounds(stage = getCurrentStage()) {
    const cols = getStageCols(stage);
    const rows = getStageRows(stage);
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

  function getStageKeyTiles(stage = getCurrentStage()) {
    return (stage.tiles || []).filter((t) => t.type === "key");
  }

  function renderKeyStatus(stage = getCurrentStage()) {
    const totalKeys = getStageKeyTiles(stage).length;
    const collectedCount = state.collectedKeys.size;
    if (dom.keyStatusBadge) {
      dom.keyStatusBadge.classList.toggle("hidden", totalKeys === 0);
      dom.keyStatusBadge.classList.toggle("keys-ready", totalKeys > 0 && collectedCount >= totalKeys);
    }
    if (dom.keyStatusText && totalKeys > 0) {
      dom.keyStatusText.textContent =
        collectedCount >= totalKeys
          ? `${collectedCount} / ${totalKeys} OK!`
          : `${collectedCount} / ${totalKeys}`;
    }

    const goalCell = getCellElement(stage.goal.x, stage.goal.y);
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

  function setCoordAxisHover(cx, cy, active) {
    if (dom.coordXAxis) {
      const xTick = dom.coordXAxis.querySelector(`.coord-tick[data-coord-x="${cx}"]`);
      if (xTick) xTick.classList.toggle("tick-hover", active);
    }
    if (dom.coordYAxis) {
      const yTick = dom.coordYAxis.querySelector(`.coord-tick[data-coord-y="${cy}"]`);
      if (yTick) yTick.classList.toggle("tick-hover", active);
    }
  }

  function renderCoordAxes(stage = getCurrentStage()) {
    const show = shouldShowCoords(stage);
    if (dom.coordBoardShell) dom.coordBoardShell.classList.toggle("has-coords", show);
    if (dom.coordYAxis) dom.coordYAxis.classList.toggle("hidden", !show);
    if (dom.coordXAxis) dom.coordXAxis.classList.toggle("hidden", !show);
    if (dom.coordCornerLabel) dom.coordCornerLabel.classList.toggle("hidden", !show);
    if (!show) return;

    const cols = getStageCols(stage);
    const rows = getStageRows(stage);
    const { ox, oy } = getCoordOrigin(stage);

    if (dom.coordYAxis) {
      dom.coordYAxis.innerHTML = "";
      for (let gy = 0; gy < rows; gy++) {
        const cy = oy - gy;
        const tick = document.createElement("span");
        tick.className = `coord-tick ${cy === 0 ? "tick-zero" : ""}`;
        tick.dataset.coordY = String(cy);
        tick.textContent = formatSigned(cy);
        dom.coordYAxis.appendChild(tick);
      }
    }

    if (dom.coordXAxis) {
      dom.coordXAxis.innerHTML = "";
      for (let gx = 0; gx < cols; gx++) {
        const cx = gx - ox;
        const tick = document.createElement("span");
        tick.className = `coord-tick ${cx === 0 ? "tick-zero" : ""}`;
        tick.dataset.coordX = String(cx);
        tick.textContent = formatSigned(cx);
        dom.coordXAxis.appendChild(tick);
      }
    }
  }

  function updateGridCssVariables() {
    const stage = getCurrentStage();
    const cols = getStageCols(stage);
    const rows = getStageRows(stage);
    const showCoords = shouldShowCoords(stage);
    const vh = window.innerHeight || 800;
    const reserveH = showCoords ? 505 : 465;
    const maxBoardH = Math.max(150, Math.min(showCoords ? 320 : 350, vh - reserveH));
    const maxBoardW = showCoords ? 390 : 440;
    const basePx = Math.max(
      26,
      Math.min(showCoords ? 66 : 70, Math.floor(Math.min(maxBoardW / cols, maxBoardH / rows)))
    );
    const scaledPx = Math.max(20, Math.round((basePx * state.tileScalePercent) / 100));

    state.currentTilePx = scaledPx;
    document.documentElement.style.setProperty("--grid-cols", String(cols));
    document.documentElement.style.setProperty("--grid-rows", String(rows));
    document.documentElement.style.setProperty("--tile-size", `${scaledPx}px`);

    if (dom.boardSizeLabel) {
      dom.boardSizeLabel.textContent = `📐 ${cols}×${rows}`;
    }
    if (dom.btnScaleReset) {
      dom.btnScaleReset.textContent = `${state.tileScalePercent}%`;
    }
    updateCharacterPosition(state.charPos.x, state.charPos.y);
  }

  function isVoidCell(stage, x, y) {
    return Array.isArray(stage.voidCells) && stage.voidCells.some((v) => v.x === x && v.y === y);
  }

  // ==================== レベル解放演出制御 & 3画面切り替え ====================
  function cancelUnlockTransition() {
    state.unlockAnimToken++;
    unlockAnimTimers.forEach((id) => clearTimeout(id));
    unlockAnimTimers = [];

    if (dom.storybookSpread) {
      dom.storybookSpread.classList.remove(
        "unlock-from-glow",
        "unlock-turn-out",
        "turn-unlock-next",
        "is-unlock-reveal",
        "is-unlocked-ready"
      );
    }
    if (dom.btnBookNext) {
      dom.btnBookNext.classList.remove("is-auto-turning");
    }
    if (dom.bookUnlockFx) {
      dom.bookUnlockFx.innerHTML = "";
      dom.bookUnlockFx.classList.add("hidden");
    }
  }

  function scheduleUnlockTimer(fn, delayMs, token) {
    const id = setTimeout(() => {
      if (token !== state.unlockAnimToken || state.currentView !== "select") return;
      fn();
    }, delayMs);
    unlockAnimTimers.push(id);
    return id;
  }

  function showView(viewName) {
    document.querySelectorAll(".tip-anchor.show-label").forEach((el) => {
      el.classList.remove("show-label");
    });
    if (state.isRunning && viewName !== "game") {
      stopAndReset({ silentNarrator: true });
    }
    if (viewName !== "select") {
      cancelUnlockTransition();
    }
    clearHints();
    state.currentView = viewName;

    if (dom.viewSelect) dom.viewSelect.classList.toggle("hidden", viewName !== "select");
    if (dom.viewInterlude) dom.viewInterlude.classList.toggle("hidden", viewName !== "interlude");
    if (dom.viewGame) dom.viewGame.classList.toggle("hidden", viewName !== "game");

    if (viewName === "select") {
      const transition = state.pendingUnlockTransition;
      state.pendingUnlockTransition = null;
      if (
        transition &&
        transition.fromIndex >= 0 &&
        transition.toIndex > transition.fromIndex &&
        transition.toIndex < state.levels.length
      ) {
        playLevelUnlockTransition(transition.fromIndex, transition.toIndex);
      } else {
        renderStageSelect();
      }
    } else if (viewName === "game") {
      updateGridCssVariables();
      requestAnimationFrame(() => {
        updateGridCssVariables();
        updateCharacterPosition(state.charPos.x, state.charPos.y);
      });
    }
  }

  // ==================== 画面1：見開き絵本ブックリーダー ====================
  const BOOK_DECO_ICONS = {
    piyo: ["🌼", "🍎", "🐸"],
    kani: ["🌊", "🪵", "🎵"],
    robo: ["🌈", "🎁", "🧭"],
    ninja: ["⭐", "🌙", "✨"],
    warp: ["🪄", "✨", "🌟"],
    astro: ["🚀", "🪐", "🔑"],
  };

  function goToBookPage(targetIdx, direction = null) {
    const wasUnlockAnimating = unlockAnimTimers.length > 0;
    cancelUnlockTransition();

    const maxIdx = Math.max(0, state.levels.length - 1);
    const clamped = Math.max(0, Math.min(maxIdx, targetIdx));
    if (clamped === state.bookPageIndex) {
      if (wasUnlockAnimating) {
        renderStageSelect();
      }
      return;
    }

    const prevIdx = state.bookPageIndex;
    if (state.justUnlockedLevelIndex === prevIdx) {
      state.justUnlockedLevelIndex = null;
    }

    const dir = direction || (clamped > prevIdx ? "next" : "prev");
    state.bookPageIndex = clamped;
    sound.playPageTurn();
    renderStageSelect(dir);
  }

  function renderStageSelect(turnDir = null, options = {}) {
    const { pretendLockedIndex = null, unlockReveal = false } = options;
    updateUnlockToggleButton();

    let clearedLevelsCount = 0;
    let totalEarnedStamps = 0;
    let totalPossibleStamps = 0;
    let totalFoundSecrets = 0;
    let totalPossibleSecrets = 0;

    state.levels.forEach((lv) => {
      if (isLevelCleared(lv)) clearedLevelsCount++;
      (lv.stageIds || []).forEach((sid) => {
        totalEarnedStamps += countStageStamps(sid);
        totalPossibleStamps += STAMP_INFO.length;
        const sec = getStageDiscoveryProgress(sid);
        totalFoundSecrets += sec.found;
        totalPossibleSecrets += sec.total;
      });
    });

    if (dom.selectOverallStats) {
      dom.selectOverallStats.innerHTML = `
        <span class="stat-chip" title="クリアした レベル">🏁 ${clearedLevelsCount} / ${state.levels.length}</span>
        <span class="stat-chip stat-stamps" title="あつめた スタンプ">🏆 ${totalEarnedStamps} / ${totalPossibleStamps}</span>
        <span class="stat-chip stat-secrets" title="みつけた ひみつ">🔍 ${totalFoundSecrets} / ${totalPossibleSecrets}</span>
      `;
    }

    const totalPages = state.levels.length;
    const idx = Math.max(0, Math.min(totalPages - 1, state.bookPageIndex));
    state.bookPageIndex = idx;
    const level = state.levels[idx] || FALLBACK_LEVEL;
    const isLocked = !isLevelUnlocked(idx);
    const stageIds = Array.isArray(level.stageIds) ? level.stageIds : [];
    const clearedCount = stageIds.filter((sid) => isStageCleared(sid)).length;
    const levelCleared = isLevelCleared(level);
    const isPerfect =
      stageIds.length > 0 && stageIds.every((sid) => countStageStamps(sid) === STAMP_INFO.length);
    const isNewlyUnlocked = state.justUnlockedLevelIndex === idx && !isLocked;

    const heroProfile = CHARACTER_PROFILES[level.heroChar] || CHARACTER_PROFILES.piyo;
    const decos = BOOK_DECO_ICONS[heroProfile.id] || BOOK_DECO_ICONS.piyo;

    let statusCls = "status-open";
    let statusLabel = "🚀 チャレンジ";
    if (isLocked) {
      statusCls = "status-locked";
      statusLabel = "🔒 ひみつ";
    } else if (isPerfect) {
      statusCls = "status-perfect";
      statusLabel = "👑 パーフェクト";
    } else if (levelCleared) {
      statusCls = "status-cleared";
      statusLabel = "✅ クリア！";
    } else if (isNewlyUnlocked) {
      statusCls = "status-new";
      statusLabel = "✨ NEW!";
    }

    const progressPct = stageIds.length > 0 ? Math.round((clearedCount / stageIds.length) * 100) : 0;

    const problemRowsHtml = stageIds
      .map((sid, pIdx) => {
        const st = state.stagesMap[sid];
        const pTitle = (st && st.title) || `もんだい ${pIdx + 1}`;
        const stamps = state.stampsByStage[sid] || {};
        const miniStampsHtml = STAMP_INFO.map(
          (item) =>
            `<span class="mini-stamp ${stamps[item.key] ? "earned" : ""}" title="${item.name}">${
              item.icon
            }</span>`
        ).join("");
        const sec = getStageDiscoveryProgress(sid);
        const rowReachable = !isLocked && isProblemReachable(level, pIdx, idx);
        const rowIcon = stamps.goal ? "✅" : rowReachable ? "🔸" : "🔒";
        const rowTagOpen = rowReachable
          ? `<button type="button" class="level-problem-row is-playable" data-problem-index="${pIdx}" title="もんだい ${pIdx + 1} を あそぶ">`
          : `<div class="level-problem-row is-locked">`;
        const rowTagClose = rowReachable ? "</button>" : "</div>";
        return `
          ${rowTagOpen}
            <span class="level-problem-name">
              <span>${rowIcon}</span>
              <span>${pIdx + 1}. ${pTitle}</span>
            </span>
            <span class="level-problem-metrics">
              <span class="mini-stamps">${miniStampsHtml}</span>
              <span class="mini-discovery">🔍 ${sec.found}/${sec.total}</span>
            </span>
          ${rowTagClose}
        `;
      })
      .join("");

    if (dom.storybookSpread) {
      const spreadClasses = [
        "storybook-spread",
        isLocked ? "is-locked-spread" : "",
        unlockReveal && !isLocked ? "is-unlock-reveal" : "",
      ].filter(Boolean);
      dom.storybookSpread.className = spreadClasses.join(" ");
      dom.storybookSpread.style.setProperty("--level-accent", level.accentColor || "#ffd32a");

      const lockOverlayHtml = isLocked
        ? `<div class="book-lock-overlay"><span class="book-lock-badge">🔒 まえの ページを クリアしよう！</span></div>`
        : unlockReveal
          ? `<div class="book-unlock-overlay" id="book-unlock-overlay"><div class="book-unlock-ring"></div><span class="book-unlock-padlock">🔒</span></div>`
          : "";
      const illustrationFrameClass = [
        "book-illustration-frame",
        unlockReveal && !isLocked ? "is-unlocking-hero" : "",
      ]
        .filter(Boolean)
        .join(" ");

      const rightHeading = isLocked ? "🔒 ひみつ" : "🏆 きろく";
      const lockedNoticeHtml = isLocked
        ? `<div class="book-locked-notice">🔒 まえの ページを クリアすると ひらくよ！</div>`
        : "";

      dom.storybookSpread.innerHTML = `
        <div class="book-page book-page-left">
          <div class="book-page-header">
            <span class="book-chapter-tag">📖 レベル ${level.levelNum || idx + 1}</span>
            <span class="level-status-pill ${statusCls}">${statusLabel}</span>
          </div>

          <div class="${illustrationFrameClass}">
            <div class="book-deco-row">${decos.map((d) => `<span>${d}</span>`).join("")}</div>
            <div class="book-hero-svg">${getCharacterSvg(heroProfile.id)}</div>
            ${lockOverlayHtml}
          </div>

          <h2 class="book-chapter-title">${level.title || ""}</h2>
          <p class="book-chapter-subtitle">${level.subtitle || ""}</p>

          <div class="book-page-footer">
            <span>${heroProfile.icon} ${heroProfile.fullName}</span>
            <span>${idx + 1} / ${totalPages}</span>
          </div>
        </div>

        <div class="book-page book-page-right">
          <div class="book-right-heading">${rightHeading}</div>
          ${lockedNoticeHtml}
          <div class="level-results-box">
            <div class="level-progress-head">
              <span>クリア：${clearedCount} / ${stageIds.length}</span>
              <span>${progressPct}%</span>
            </div>
            <div class="level-progress-bar">
              <div class="level-progress-fill" style="width: ${progressPct}%"></div>
            </div>
            <div class="level-problem-list">
              ${problemRowsHtml}
            </div>
          </div>
          <div class="book-page-actions" id="book-page-actions"></div>
        </div>
      `;

      dom.storybookSpread.querySelectorAll(".level-problem-row.is-playable").forEach((rowBtn) => {
        rowBtn.addEventListener("click", () => {
          const pIdx = Number(rowBtn.dataset.problemIndex);
          if (!Number.isFinite(pIdx)) return;
          sound.playClick();
          if (state.justUnlockedLevelIndex === idx) state.justUnlockedLevelIndex = null;
          startLevelProblems(idx, pIdx);
        });
      });

      const actionsEl = document.getElementById("book-page-actions");
      if (actionsEl) {
        if (isLocked) {
          const row = document.createElement("div");
          row.className = "book-action-row";
          if (idx > 0) {
            const backPageBtn = document.createElement("button");
            backPageBtn.type = "button";
            backPageBtn.className = "btn-level-locked";
            backPageBtn.textContent = "⬅️ まえへ もどる";
            backPageBtn.addEventListener("click", () => goToBookPage(idx - 1, "prev"));
            row.appendChild(backPageBtn);
          }
          const unlockNowBtn = document.createElement("button");
          unlockNowBtn.type = "button";
          unlockNowBtn.className = "btn-level-unlock-now";
          unlockNowBtn.textContent = "🔓 ぜんぶ ひらいて あそぶ";
          unlockNowBtn.addEventListener("click", () => {
            setUnlockAllMode(true);
          });
          row.appendChild(unlockNowBtn);
          actionsEl.appendChild(row);
        } else {
          const row = document.createElement("div");
          row.className = "book-action-row";

          const introBtn = document.createElement("button");
          introBtn.type = "button";
          introBtn.className = clearedCount > 0 ? "btn-level-secondary" : "btn-level-primary";
          introBtn.textContent = clearedCount > 0 ? "📖 おはなし" : "📖 はじめる！";
          introBtn.addEventListener("click", () => {
            sound.playClick();
            if (state.justUnlockedLevelIndex === idx) state.justUnlockedLevelIndex = null;
            openInterlude(idx, "intro");
          });
          row.appendChild(introBtn);

          if (clearedCount > 0 || !level.introScene || state.unlockAllMode) {
            const playBtn = document.createElement("button");
            playBtn.type = "button";
            playBtn.className = levelCleared ? "btn-level-secondary" : "btn-level-primary";
            const resumeIdx = stageIds.findIndex((sid) => !isStageCleared(sid));
            const targetProblemIdx = resumeIdx >= 0 ? resumeIdx : 0;
            playBtn.textContent =
              resumeIdx > 0 ? `🎮 つづき（${targetProblemIdx + 1}）` : "🎮 あそぶ";
            playBtn.addEventListener("click", () => {
              sound.playClick();
              if (state.justUnlockedLevelIndex === idx) state.justUnlockedLevelIndex = null;
              startLevelProblems(idx, targetProblemIdx);
            });
            row.appendChild(playBtn);
          }
          actionsEl.appendChild(row);

          if (levelCleared && idx + 1 < totalPages && isLevelUnlocked(idx + 1)) {
            const nextChapterBtn = document.createElement("button");
            nextChapterBtn.type = "button";
            nextChapterBtn.className = "btn-book-next-chapter";
            nextChapterBtn.textContent = "➡️ つぎの ページへ";
            nextChapterBtn.addEventListener("click", () => goToBookPage(idx + 1, "next"));
            actionsEl.appendChild(nextChapterBtn);
          }
        }
      }

      if (turnDir === "next" || turnDir === "prev" || turnDir === "unlock-next") {
        const cls =
          turnDir === "unlock-next"
            ? "turn-unlock-next"
            : turnDir === "next"
              ? "turn-next"
              : "turn-prev";
        void dom.storybookSpread.offsetWidth;
        dom.storybookSpread.classList.add(cls);
      }
    }

    // 左右めくりボタン状態更新
    if (dom.btnBookPrev) {
      dom.btnBookPrev.disabled = idx === 0;
      dom.btnBookPrev.classList.toggle("disabled", idx === 0);
    }

    const canTurnNext = idx < totalPages - 1;
    const highlightNext =
      canTurnNext &&
      isLevelUnlocked(idx + 1) &&
      (levelCleared || state.justUnlockedLevelIndex === idx + 1);
    if (dom.btnBookNext) {
      dom.btnBookNext.disabled = !canTurnNext;
      dom.btnBookNext.classList.toggle("disabled", !canTurnNext);
      dom.btnBookNext.classList.toggle("is-highlighted", highlightNext);
    }
    if (dom.bookNextBadge) {
      const showNewBadge = highlightNext && state.justUnlockedLevelIndex === idx + 1;
      dom.bookNextBadge.classList.toggle("hidden", !showNewBadge);
    }

    // しおりバー描画
    if (dom.storybookBookmarks) {
      dom.storybookBookmarks.innerHTML = "";
      state.levels.forEach((lv, bIdx) => {
        const bLocked = !isLevelUnlocked(bIdx);
        const isPretendLocked = pretendLockedIndex === bIdx;
        const visualLocked = bLocked || isPretendLocked;
        const bCleared = isLevelCleared(lv);
        const bNew = state.justUnlockedLevelIndex === bIdx && !visualLocked;
        const p = CHARACTER_PROFILES[lv.heroChar] || CHARACTER_PROFILES.piyo;

        const tab = document.createElement("button");
        tab.type = "button";
        tab.className = [
          "bookmark-tab",
          bIdx === idx ? "active" : "",
          visualLocked ? "is-locked" : "",
          isPretendLocked ? "is-unlocking-wait" : "",
          bNew ? "is-new" : "",
        ]
          .filter(Boolean)
          .join(" ");
        tab.style.setProperty("--level-accent", lv.accentColor || "#ffd32a");
        tab.dataset.pageIndex = String(bIdx);

        const suffix = visualLocked ? " 🔒" : bCleared ? " ✅" : bNew ? " ✨" : "";
        tab.textContent = `${lv.levelNum || bIdx + 1} ${p.icon}${suffix}`;
        tab.title = `だい ${lv.levelNum || bIdx + 1} しょう：${lv.title || ""}`;

        tab.addEventListener("click", () => {
          goToBookPage(bIdx);
        });
        dom.storybookBookmarks.appendChild(tab);
      });
    }
  }

  function spawnBookUnlockFx(nextLevel, nextHero) {
    if (!dom.bookUnlockFx) return;
    dom.bookUnlockFx.classList.remove("hidden");
    const icons = ["✨", "🌟", "⭐", "💛", "🎉", (nextHero && nextHero.icon) || "✨"];
    const accent = (nextLevel && nextLevel.accentColor) || "#ffd32a";
    const count = 20;
    for (let i = 0; i < count; i++) {
      const el = document.createElement("span");
      el.className = "book-unlock-sparkle";
      el.textContent = icons[i % icons.length];
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const dist = 85 + Math.random() * 145;
      const tx = Math.round(Math.cos(angle) * dist);
      const ty = Math.round(Math.sin(angle) * dist);
      const rot = Math.round((Math.random() - 0.5) * 240);
      const delay = (Math.random() * 0.16).toFixed(2);
      el.style.setProperty("--tx", `${tx}px`);
      el.style.setProperty("--ty", `${ty}px`);
      el.style.setProperty("--rot", `${rot}deg`);
      el.style.setProperty("--delay", `${delay}s`);
      el.style.setProperty("--sparkle-accent", accent);
      dom.bookUnlockFx.appendChild(el);
    }
  }

  function playLevelUnlockTransition(fromIndex, toIndex) {
    cancelUnlockTransition();
    const token = ++state.unlockAnimToken;
    const nextLevel = state.levels[toIndex] || FALLBACK_LEVEL;
    const nextHero = CHARACTER_PROFILES[nextLevel.heroChar] || CHARACTER_PROFILES.piyo;
    const nextNum = nextLevel.levelNum || toIndex + 1;

    // Phase 1 (0ms): 回答を終えたステージの表示
    state.bookPageIndex = fromIndex;
    renderStageSelect(null, { pretendLockedIndex: toIndex });
    if (dom.storybookSpread) {
      dom.storybookSpread.classList.add("unlock-from-glow");
    }

    // Phase 2 (800ms): ロック解除の合図＆めくり開始
    scheduleUnlockTimer(() => {
      sound.playKeyGet();
      if (dom.storybookBookmarks) {
        const nextTab = dom.storybookBookmarks.querySelector(`[data-page-index="${toIndex}"]`);
        if (nextTab) {
          nextTab.classList.remove("is-locked", "is-unlocking-wait");
          nextTab.classList.add("is-new", "is-unlock-pop");
          nextTab.textContent = `${nextNum} ${nextHero.icon} ✨`;
        }
      }
      if (dom.btnBookNext) {
        dom.btnBookNext.classList.add("is-auto-turning");
      }
      if (dom.bookUnlockFx) {
        dom.bookUnlockFx.innerHTML = "";
        dom.bookUnlockFx.classList.remove("hidden");
        const banner = document.createElement("div");
        banner.className = "book-unlock-banner";
        banner.style.setProperty("--level-accent", nextLevel.accentColor || "#ffd32a");
        banner.textContent = `🔓 レベル${nextNum} ${nextHero.icon} が ひらいたよ！`;
        dom.bookUnlockFx.appendChild(banner);
      }
      if (dom.storybookSpread) {
        dom.storybookSpread.classList.remove("unlock-from-glow");
        void dom.storybookSpread.offsetWidth;
        dom.storybookSpread.classList.add("unlock-turn-out");
      }
    }, 800, token);

    // Phase 3 (1140ms): 新ステージへページ切替
    scheduleUnlockTimer(() => {
      if (dom.btnBookNext) {
        dom.btnBookNext.classList.remove("is-auto-turning");
      }
      state.bookPageIndex = toIndex;
      sound.playPageTurn();
      renderStageSelect("unlock-next", { unlockReveal: true });
    }, 1140, token);

    // Phase 4 (1480ms): カギが開いて新キャラ登場＆紙吹雪・キラキラ
    scheduleUnlockTimer(() => {
      sound.playLevelUnlock();
      const unlockOverlay = document.getElementById("book-unlock-overlay");
      if (unlockOverlay) {
        unlockOverlay.classList.add("is-popped");
        const padlock = unlockOverlay.querySelector(".book-unlock-padlock");
        if (padlock) padlock.textContent = "🔓";
      }
      if (dom.storybookSpread) {
        const frame = dom.storybookSpread.querySelector(".book-illustration-frame");
        if (frame) {
          frame.classList.remove("is-unlocking-hero");
          frame.classList.add("is-unlocked-now");
        }
        dom.storybookSpread.classList.add("is-unlocked-ready");
      }
      spawnBookUnlockFx(nextLevel, nextHero);
    }, 1480, token);

    // Phase 5 (2350ms): カギオーバーレイ撤去
    scheduleUnlockTimer(() => {
      const unlockOverlay = document.getElementById("book-unlock-overlay");
      if (unlockOverlay) unlockOverlay.remove();
    }, 2350, token);

    // Phase 6 (3400ms & 3820ms): バナー＆FXフェードアウト→片付け
    scheduleUnlockTimer(() => {
      if (dom.bookUnlockFx) {
        const banner = dom.bookUnlockFx.querySelector(".book-unlock-banner");
        if (banner) banner.classList.add("is-fading-out");
      }
    }, 3400, token);

    scheduleUnlockTimer(() => {
      if (dom.bookUnlockFx) {
        dom.bookUnlockFx.innerHTML = "";
        dom.bookUnlockFx.classList.add("hidden");
      }
      if (dom.storybookSpread) {
        dom.storybookSpread.classList.remove(
          "turn-unlock-next",
          "is-unlock-reveal",
          "is-unlocked-ready"
        );
      }
      unlockAnimTimers = [];
    }, 3820, token);
  }

  // ==================== 画面2：幕間画面（導入・振り返り・ルール確認） ====================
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
          <text x="90" y="104" text-anchor="middle" font-size="10.5" font-weight="bold" fill="#2f3542">45°で ななめ OK！</text>
        </svg>
      `;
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
          <text x="90" y="108" text-anchor="middle" font-size="10.5" font-weight="bold" fill="#006b56">90° まわって まえ・うしろ！</text>
        </svg>
      `;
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
        </svg>
      `;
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
          <text x="90" y="103" text-anchor="middle" font-size="11" font-weight="bold" fill="#7c4a00">じゅんばんが カギ！</text>
        </svg>
      `;
    }
    if (diagramType === "ninja_energy") {
      return `
        <svg viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
          <rect x="6" y="6" width="168" height="108" rx="14" fill="#f7f1ff" stroke="#c7a8ff" stroke-width="2"/>
          <rect x="20" y="18" width="140" height="26" rx="13" fill="#8854d0"/>
          <text x="90" y="36" text-anchor="middle" font-size="12" font-weight="bold" fill="#fff">⚡ ブロック 4コ まで</text>
          <rect x="38" y="54" width="44" height="36" rx="8" fill="#00b894"/>
          <text x="60" y="74" text-anchor="middle" font-size="15" fill="#fff">↪️45°</text>
          <text x="90" y="76" text-anchor="middle" font-size="16" font-weight="bold" fill="#2f3542">＋</text>
          <rect x="98" y="54" width="44" height="36" rx="8" fill="#3b9eff"/>
          <text x="120" y="74" text-anchor="middle" font-size="15" fill="#fff">👣×4</text>
          <text x="90" y="107" text-anchor="middle" font-size="11" font-weight="bold" fill="#4b2980">2コで ゴールも できる！</text>
        </svg>
      `;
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
          <text x="125" y="92" text-anchor="middle" font-size="11" font-weight="bold" fill="#1e4ea8">ながい みちを</text>
          <text x="125" y="105" text-anchor="middle" font-size="11" font-weight="bold" fill="#1e4ea8">いっきに すすもう！</text>
        </svg>
      `;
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
          <text x="90" y="109" text-anchor="middle" font-size="10.5" font-weight="bold" fill="#9c1458">さゆう・じょうげ ワープ！</text>
        </svg>
      `;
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
          <text x="90" y="108" text-anchor="middle" font-size="10.5" font-weight="bold" fill="#065c9e">(0,0) から (X, Y) へ！</text>
        </svg>
      `;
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
        <text x="90" y="84" text-anchor="middle" font-size="12" font-weight="bold" fill="#2f3542">ならべて ▶️うごかす！</text>
        <text x="90" y="103" text-anchor="middle" font-size="11" font-weight="bold" fill="#e67e22">「×1」で まとめて すすめる</text>
      </svg>
    `;
  }

  function renderReviewSummaryHtml(levelIndex) {
    const level = state.levels[levelIndex] || FALLBACK_LEVEL;
    const stageIds = Array.isArray(level.stageIds) ? level.stageIds : [];
    let levelStamps = 0;
    let levelMaxStamps = 0;
    let levelSecretsFound = 0;
    let levelSecretsTotal = 0;

    const cardsHtml = stageIds
      .map((sid, idx) => {
        const st = state.stagesMap[sid];
        const title = (st && st.title) || `もんだい ${idx + 1}`;
        const stamps = state.stampsByStage[sid] || {};
        levelStamps += countStageStamps(sid);
        levelMaxStamps += STAMP_INFO.length;

        const sec = getStageDiscoveryProgress(sid);
        levelSecretsFound += sec.found;
        levelSecretsTotal += sec.total;

        const stampPills = STAMP_INFO.map(
          (item) =>
            `<span class="review-stamp-pill ${stamps[item.key] ? "earned" : ""}">${item.icon} ${
              item.name
            }</span>`
        ).join("");

        return `
          <div class="review-problem-card">
            <div class="review-problem-title">${idx + 1}. ${title}</div>
            <div class="review-problem-stamps">
              ${stampPills}
              <span class="mini-discovery">🔍 ${sec.found}/${sec.total}</span>
            </div>
          </div>
        `;
      })
      .join("");

    let unlockBannerHtml = "";
    const nextLevel = state.levels[levelIndex + 1];
    if (nextLevel && levelIndex + 1 <= state.unlockedLevelIndex) {
      unlockBannerHtml = `
        <div class="review-unlock-banner">
          🎊 レベル${nextLevel.levelNum || levelIndex + 2} が ひらいたよ！
        </div>
      `;
    } else if (!nextLevel && isLevelCleared(level)) {
      unlockBannerHtml = `
        <div class="review-unlock-banner">
          🏆 ぜんぶ クリア！ すごいね！
        </div>
      `;
    }

    return `
      <div class="review-summary-box">
        <div class="review-banner">🎊 レベル${level.levelNum || levelIndex + 1} の けっか！</div>
        <div class="review-totals">
          <span class="review-total-chip">🏆 ${levelStamps} / ${levelMaxStamps}</span>
          <span class="review-total-chip">🔍 ${levelSecretsFound} / ${levelSecretsTotal}</span>
        </div>
        <div class="review-problem-list">
          ${cardsHtml}
        </div>
        ${unlockBannerHtml}
      </div>
    `;
  }

  function renderInterludeSlide(withAnim = false) {
    const { levelIndex, scene, slides, slideIndex, finishLabel } = state.interludeState;
    if (!slides || slides.length === 0) return;

    const level = state.levels[levelIndex] || FALLBACK_LEVEL;
    const slide = slides[slideIndex];

    if (dom.interludeLevelBadge) {
      dom.interludeLevelBadge.textContent = `レベル${level.levelNum || levelIndex + 1}：${level.title || ""}`;
    }
    if (dom.interludeTag) {
      dom.interludeTag.textContent = (scene && scene.tag) || "📖 おはなし・ふりかえり";
    }

    if (slide.type === "review_summary") {
      dom.interludeSlideBody.innerHTML = renderReviewSummaryHtml(slide.levelIndex);
    } else if (slide.type === "guide") {
      const blocksHtml = (slide.featuredBlocks || [])
        .map((bKey) => {
          const m = BLOCK_META[bKey];
          if (!m) return "";
          return `<span class="story-mini-block ${m.cls}">${getBlockIconHtml(bKey)} ${getBlockLabel(
            bKey,
            level.heroChar
          )}</span>`;
        })
        .join("");

      const pointsHtml = (slide.points || []).map((pt) => `<li>✨ ${pt}</li>`).join("");

      dom.interludeSlideBody.innerHTML = `
        <div class="story-guide-box">
          <div class="story-guide-title">${slide.title || "あそびかた ガイド"}</div>
          <div class="story-guide-content">
            <div class="story-diagram-card">
              ${getGuideDiagramHtml(slide.diagramType)}
              <div class="story-featured-blocks">${blocksHtml}</div>
            </div>
            <ul class="story-points">${pointsHtml}</ul>
          </div>
        </div>
      `;
    } else {
      const speakerId = slide.speaker || level.heroChar || "piyo";
      dom.interludeSlideBody.innerHTML = `
        <div class="story-dialogue-box">
          <div class="story-speaker-col">
            <div class="story-speaker-avatar">${getCharacterSvg(speakerId)}</div>
            <div class="story-speaker-name">${slide.speakerName || ""}</div>
          </div>
          <div class="story-speech-bubble">
            <div class="story-speech-title">${slide.title || ""}</div>
            <p class="story-speech-text">${slide.text || ""}</p>
          </div>
        </div>
      `;
    }

    if (withAnim) {
      dom.interludeSlideBody.classList.remove("slide-turn");
      void dom.interludeSlideBody.offsetWidth;
      dom.interludeSlideBody.classList.add("slide-turn");
    }

    if (dom.interludeDots) {
      dom.interludeDots.innerHTML = slides
        .map((_, i) => `<span class="story-dot ${i === slideIndex ? "active" : ""}"></span>`)
        .join("");
    }

    const isLast = slideIndex >= slides.length - 1;
    if (dom.btnInterludePrev) dom.btnInterludePrev.disabled = slideIndex === 0;
    if (dom.btnInterludeNext) dom.btnInterludeNext.textContent = isLast ? finishLabel : "つぎへ ➡️";
  }

  function openInterlude(levelIndex, mode = "intro") {
    const level = state.levels[levelIndex] || FALLBACK_LEVEL;
    let scene = null;
    let slides = [];
    let finishLabel = "🚀 スタート！";
    let onComplete = () => startLevelProblems(levelIndex, 0);
    let backTarget = "select";

    if (mode === "review") {
      scene = level.reviewScene || {
        tag: `🎊 レベル${level.levelNum || levelIndex + 1} ふりかえり`,
        showSummarySlide: true,
        slides: [],
      };
      slides = [{ type: "review_summary", levelIndex }, ...(scene.slides || [])];
      finishLabel = "📖 えほんへ";
      onComplete = () => {
        state.bookPageIndex = levelIndex;
        showView("select");
      };
      backTarget = "select";
    } else if (mode === "guide_revisit") {
      scene = level.introScene || { tag: "📖 ルール", slides: [] };
      slides = [...(scene.slides || [])];
      finishLabel = "🎮 もどる";
      onComplete = () => showView("game");
      backTarget = "game";
    } else {
      scene = level.introScene || null;
      slides = scene && Array.isArray(scene.slides) ? [...scene.slides] : [];
      finishLabel = "🚀 スタート！";
      onComplete = () => startLevelProblems(levelIndex, 0);
      backTarget = "select";
    }

    if (slides.length === 0) {
      onComplete();
      return;
    }

    state.interludeState = {
      mode,
      levelIndex,
      scene,
      slides,
      slideIndex: 0,
      finishLabel,
      onComplete,
      backTarget,
    };

    if (dom.btnInterludeBack) {
      dom.btnInterludeBack.textContent = "📖 もどる";
    }

    showView("interlude");
    renderInterludeSlide(false);
  }

  // ==================== ブロック在庫・文字情報・キャラクター ====================
  function getUsedBlockCount(type) {
    return getProgram().filter((step) => step.type === type).length;
  }

  function getBlockLimit(stage, type) {
    if (stage.blockLimits && Object.prototype.hasOwnProperty.call(stage.blockLimits, type)) {
      return stage.blockLimits[type];
    }
    return null;
  }

  function getRemainingStock(type) {
    const stage = getCurrentStage();
    const limit = getBlockLimit(stage, type);
    if (limit === null || limit === undefined) return Infinity;
    return Math.max(0, limit - getUsedBlockCount(type));
  }

  function renderPaletteStock() {
    const stage = getCurrentStage();
    dom.paletteBlocks.forEach((btn) => {
      const type = btn.dataset.type;
      const limit = getBlockLimit(stage, type);
      const remaining = getRemainingStock(type);
      let badge = btn.querySelector(".palette-stock-badge");
      if (!badge) {
        badge = document.createElement("span");
        badge.className = "palette-stock-badge";
        btn.appendChild(badge);
      }

      btn.classList.remove("palette-exhausted", "palette-locked");
      badge.classList.remove("badge-infinity", "badge-limited", "badge-empty");

      if (limit === 0) {
        btn.classList.add("palette-locked");
        badge.classList.add("badge-empty");
        badge.textContent = "🔒";
        btn.draggable = false;
      } else if (limit !== null && limit !== undefined) {
        if (remaining === 0) {
          btn.classList.add("palette-exhausted");
          badge.classList.add("badge-empty");
          badge.textContent = "0";
          btn.draggable = false;
        } else {
          badge.classList.add("badge-limited");
          badge.textContent = String(remaining);
          btn.draggable = true;
        }
      } else {
        badge.classList.add("badge-infinity");
        badge.textContent = "∞";
        btn.draggable = true;
      }
    });
  }

  function getEffectiveMaxTotalBlocks() {
    const stage = getCurrentStage();
    if (typeof stage.maxTotalBlocks === "number") {
      return stage.maxTotalBlocks;
    }
    const profile = CHARACTER_PROFILES[state.characterId] || CHARACTER_PROFILES.piyo;
    return profile.defaultMaxTotalBlocks || 16;
  }

  function renderTotalLimitBadge() {
    if (!dom.railTotalLimitBadge) return;
    const maxTotal = getEffectiveMaxTotalBlocks();
    const used = getProgram().length;
    const show = maxTotal < 16;
    dom.railTotalLimitBadge.classList.toggle("hidden", !show);
    if (show) {
      const rem = Math.max(0, maxTotal - used);
      dom.railTotalRemaining.textContent = String(rem);
      dom.railTotalMax.textContent = String(maxTotal);
      dom.railTotalLimitBadge.classList.toggle("limit-full", rem === 0);
    }
  }

  function updateHeadingUi() {
    const profile = CHARACTER_PROFILES[state.characterId] || CHARACTER_PROFILES.piyo;
    const hasHeading = Boolean(profile.hasHeading);
    const ring = dom.charSprite.querySelector(".char-heading-ring");
    if (ring) {
      ring.style.setProperty("--char-dir", `${state.charVisualDeg}deg`);
      ring.classList.toggle("hidden", !hasHeading);
      ring.classList.toggle("ring-crab", profile.ringClass === "ring-crab");
    }
    if (dom.headingStatusBadge) {
      dom.headingStatusBadge.classList.toggle("hidden", !hasHeading);
    }
    if (dom.headingStatusText) {
      const info = DIR_INFO[state.charDir] || DIR_INFO[0];
      dom.headingStatusText.textContent = `${info.arrow} ${state.charDir}°`;
    }
    if (dom.headingStatusTip) {
      if (profile.id === "kani") {
        dom.headingStatusTip.textContent = "⬅️➡️ よこあるき（45°）";
      } else if (profile.id === "robo") {
        dom.headingStatusTip.textContent = "👣🔙 まえうしろ（90°）";
      } else {
        dom.headingStatusTip.textContent = "45° かいてん";
      }
    }
  }

  function updateCharacterDirection(visualDeg) {
    state.charVisualDeg = visualDeg;
    state.charDir = ((visualDeg % 360) + 360) % 360;
    updateHeadingUi();
  }

  function setCharacter(charId) {
    const profile = CHARACTER_PROFILES[charId] || CHARACTER_PROFILES.piyo;
    state.characterId = profile.id;

    dom.charSelectBtns.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.char === profile.id);
    });

    if (dom.charHeroBadge) {
      dom.charHeroBadge.textContent = `${profile.icon} ${profile.name}`;
    }

    if (dom.charAbilityShort) {
      dom.charAbilityShort.textContent = profile.shortDesc || "";
    }

    if (dom.charAbilityDesc) {
      dom.charAbilityDesc.textContent = profile.summary;
    }

    if (dom.paletteMoveGroup) {
      dom.paletteMoveGroup.querySelectorAll(".palette-block").forEach((btn) => {
        const bType = btn.dataset.type;
        btn.classList.toggle("hidden", !profile.moveBlocks.includes(bType));
        const labelEl = btn.querySelector(".block-label");
        if (labelEl) {
          labelEl.textContent = getBlockLabel(bType, profile.id);
        }
      });
    }

    renderCharacterAppearance();
    renderPaletteStock();
    renderTotalLimitBadge();
    if (dom.gridBoard && dom.gridBoard.children.length > 0) {
      updateGridCssVariables();
      renderCoordAxes();
    }
  }

  // ==================== キャラクター別SVG ====================
  function getCharacterSvg(charId = state.characterId) {
    if (charId === "robo") {
      return `
        <svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
          <line x1="32" y1="14" x2="32" y2="6" stroke="#2f3542" stroke-width="3" stroke-linecap="round"/>
          <circle cx="32" cy="6" r="4" fill="#ff5e57" stroke="#2f3542" stroke-width="2"/>
          <rect x="12" y="15" width="40" height="36" rx="9" fill="#4bcffa" stroke="#0984e3" stroke-width="3"/>
          <circle cx="23" cy="30" r="5" fill="#ffe066" stroke="#2f3542" stroke-width="2"/>
          <circle cx="41" cy="30" r="5" fill="#ffe066" stroke="#2f3542" stroke-width="2"/>
          <rect x="21" y="40" width="22" height="6" rx="3" fill="#ffffff" stroke="#2f3542" stroke-width="2"/>
        </svg>
      `;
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
        </svg>
      `;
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
        </svg>
      `;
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
        </svg>
      `;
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
        </svg>
      `;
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
      </svg>
    `;
  }

  function renderCharacterAppearance() {
    if (!dom.charSprite) return;
    const inner = document.createElement("div");
    inner.className = "character-inner";
    if (state.rainbowMode) {
      inner.classList.add("rainbow-aura");
    }
    if (state.customCharDataUrl) {
      const img = document.createElement("img");
      img.src = state.customCharDataUrl;
      img.alt = "じぶんのキャラ";
      inner.appendChild(img);
    } else {
      inner.innerHTML = getCharacterSvg(state.characterId);
    }
    dom.charSprite.innerHTML = "";
    const ring = document.createElement("div");
    ring.className = "char-heading-ring";
    dom.charSprite.append(ring, inner);
    updateHeadingUi();
  }

  function updateCharacterPosition(x, y) {
    state.charPos = { x, y };
    if (!dom.charSprite) return;
    const size = getTileSize();
    dom.charSprite.style.transform = `translate(${x * size}px, ${y * size}px)`;
  }

  function triggerCharacterAnim(animClass, duration = 480) {
    const inner = dom.charSprite.querySelector(".character-inner");
    if (!inner) return;
    inner.classList.remove("anim-jump", "anim-spin", "anim-bump", "anim-happy", "anim-warp");
    void inner.offsetWidth;
    inner.classList.add(animClass);
    if (animClass !== "anim-happy") {
      setTimeout(() => inner.classList.remove(animClass), duration);
    }
  }

  // ==================== ステージごとの「ひみつ図鑑」リスト構築 ====================
  function getStageDiscoveryCatalog(stage) {
    const catalog = [];
    const typesPresent = new Set((stage.tiles || []).map((t) => t.type));

    if (typesPresent.has("tree")) {
      catalog.push({
        key: "tree_squirrel",
        icon: "🐿️",
        label: "リスさん",
        hint: "🍎の きに ちかづこう",
      });
      catalog.push({
        key: "tree_golden",
        icon: "🍎",
        label: "きんりんご",
        hint: "🍎の そばで 🦘ジャンプ",
      });
    }
    if (typesPresent.has("pond")) {
      catalog.push({
        key: "pond_frog",
        icon: "🐸",
        label: "カエル",
        hint: "🐸の いけに はいろう",
      });
    }
    if (typesPresent.has("dandelion")) {
      catalog.push({
        key: "dandelion_fluff",
        icon: "🌼",
        label: "わたげ",
        hint: "🌼で 🦘ジャンプ か 🌀くるっ",
      });
    }
    if (typesPresent.has("stump")) {
      catalog.push({
        key: "stump_concert",
        icon: "🦉",
        label: "おんがくかい",
        hint: "🪵で 🎵おとを ならそう",
      });
    }
    if (typesPresent.has("rainbow")) {
      catalog.push({
        key: "rainbow_trail",
        icon: "🌈",
        label: "にじいろ",
        hint: "🎨の 水たまりを とおろう",
      });
    }
    if (typesPresent.has("box")) {
      catalog.push({
        key: "surprise_box",
        icon: "🎁",
        label: "たからもの",
        hint: "🎁の はこを あけよう",
      });
    }

    if (catalog.length === 0) {
      catalog.push({
        key: "free_arrange",
        icon: "✨",
        label: "アクション",
        hint: "🦘や 🎵で あそぼう",
      });
    }

    return catalog;
  }

  // ==================== 盤面・サイドパネル描画 ====================
  function getRockObstacleSvg() {
    return `
      <svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M10 52 L8 34 L18 16 L35 11 L51 18 L57 35 L54 52 Z"
              fill="#7f8c8d" stroke="#2c3e50" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M16 32 L23 19 L36 16 L43 24 L27 33 Z"
              fill="#b2bec3" opacity="0.85"/>
        <path d="M32 50 L36 33 L51 29 L53 49 Z"
              fill="#576574" opacity="0.75"/>
        <g stroke="#5d3a1a" stroke-width="2.2" stroke-linejoin="round">
          <rect x="13" y="29" width="38" height="8" rx="3" fill="#d98841" transform="rotate(-24 32 33)"/>
          <rect x="13" y="29" width="38" height="8" rx="3" fill="#e59850" transform="rotate(24 32 33)"/>
        </g>
        <circle cx="32" cy="33" r="2.2" fill="#ffe066" stroke="#5d3a1a" stroke-width="1.2"/>
      </svg>
    `;
  }

  function triggerRockHit(cell) {
    if (!cell) return;
    cell.classList.remove("rock-hit");
    void cell.offsetWidth;
    cell.classList.add("rock-hit", "show-tooltip");
    clearTimeout(cell._rockHitTimer);
    cell._rockHitTimer = setTimeout(() => {
      cell.classList.remove("rock-hit", "show-tooltip");
    }, 1100);
  }

  function getCellElement(x, y) {
    return dom.gridBoard.querySelector(`.grid-cell[data-x="${x}"][data-y="${y}"]`);
  }

  function renderBoard() {
    const stage = getCurrentStage();
    const cols = getStageCols(stage);
    const rows = getStageRows(stage);
    const showCoords = shouldShowCoords(stage);
    const keyTiles = getStageKeyTiles(stage);
    const goalLocked = keyTiles.length > 0;
    state.collectedKeys = new Set();

    updateGridCssVariables();
    dom.gridBoard.innerHTML = "";
    dom.fxLayer.innerHTML = "";

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const cell = document.createElement("div");
        cell.className = `grid-cell ${(x + y) % 2 === 0 ? "cell-even" : "cell-odd"}`;
        if (y === 0 && x === 0) cell.classList.add("cell-corner-tl");
        if (y === 0 && x === cols - 1) cell.classList.add("cell-corner-tr");
        if (y === rows - 1 && x === 0) cell.classList.add("cell-corner-bl");
        if (y === rows - 1 && x === cols - 1) cell.classList.add("cell-corner-br");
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
          cell.addEventListener("pointerenter", () => setCoordAxisHover(cx, cy, true));
          cell.addEventListener("pointerleave", () => setCoordAxisHover(cx, cy, false));
        }

        if (stage.goal.x === x && stage.goal.y === y) {
          if (goalLocked) {
            cell.classList.add("cell-goal-locked");
          }
          const item = document.createElement("span");
          item.className = "tile-item";
          item.textContent = "🚩";
          cell.appendChild(item);
          if (goalLocked) {
            const lockBadge = document.createElement("span");
            lockBadge.className = "goal-lock-badge";
            lockBadge.textContent = "🔒";
            lockBadge.setAttribute("aria-hidden", "true");
            cell.appendChild(lockBadge);
          }
        } else if (isVoidCell(stage, x, y) && !(stage.start.x === x && stage.start.y === y)) {
          cell.classList.remove("cell-even", "cell-odd");
          cell.classList.add("cell-void");

          const tooltip = document.createElement("span");
          tooltip.className = "cell-tooltip";
          tooltip.textContent = "💧 ゆかなし";
          cell.appendChild(tooltip);

          cell.addEventListener("click", () => {
            if (state.isRunning) return;
            sound.playBump();
            setNarrator("💧 ここは ゆかが ないよ！", "💧");
          });
        } else {
          const tile = (stage.tiles || []).find((t) => t.x === x && t.y === y);
          if (tile && TILE_META[tile.type]) {
            if (tile.type === "rock") {
              cell.classList.add("cell-blocked");

              const rockWrap = document.createElement("div");
              rockWrap.className = "rock-obstacle";
              rockWrap.innerHTML = getRockObstacleSvg();

              const badge = document.createElement("span");
              badge.className = "blocked-badge";
              badge.textContent = "⛔";
              badge.setAttribute("aria-hidden", "true");

              const tooltip = document.createElement("span");
              tooltip.className = "cell-tooltip";
              tooltip.textContent = "⛔ いわ";

              cell.append(rockWrap, badge, tooltip);

              cell.addEventListener("click", () => {
                if (state.isRunning) return;
                sound.playBump();
                triggerRockHit(cell);
                setNarrator("⛔ いわで とおれないよ！", "⛔");
              });
            } else {
              if (tile.type === "key") {
                cell.classList.add("cell-key");
              }
              const item = document.createElement("span");
              item.className = "tile-item";
              item.textContent = TILE_META[tile.type].icon;
              cell.appendChild(item);
            }
          }
        }

        dom.gridBoard.appendChild(cell);
      }
    }

    state.rainbowMode = false;
    renderCharacterAppearance();
    updateCharacterDirection(stage.startDir || 0);
    updateCharacterPosition(stage.start.x, stage.start.y);
    renderCoordAxes(stage);
    renderKeyStatus(stage);
  }

  function attachInfoTooltip(el) {
    if (!el || el.dataset.tipBound === "1") return;
    el.dataset.tipBound = "1";
    let pressTimer = null;
    let hideTimer = null;

    const showTempTip = () => {
      document.querySelectorAll(".tip-anchor.show-label").forEach((other) => {
        if (other !== el) other.classList.remove("show-label");
      });
      el.classList.add("show-label");
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => {
        el.classList.remove("show-label");
      }, 2200);
    };

    el.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      clearTimeout(pressTimer);
      pressTimer = setTimeout(() => {
        pressTimer = null;
        showTempTip();
      }, 320);
    });
    el.addEventListener("pointerup", () => clearTimeout(pressTimer));
    el.addEventListener("pointercancel", () => clearTimeout(pressTimer));
    el.addEventListener("pointerleave", () => clearTimeout(pressTimer));
    el.addEventListener("click", () => {
      if (el.classList.contains("show-label")) {
        clearTimeout(hideTimer);
        el.classList.remove("show-label");
      } else {
        showTempTip();
      }
    });
  }

  function renderSidePanel() {
    const stage = getCurrentStage();
    ensureStageBuckets(state.currentStageId);
    const stamps = state.stampsByStage[state.currentStageId];
    const foundSet = state.discoveriesByStage[state.currentStageId];

    if (dom.stageGoalText) {
      dom.stageGoalText.textContent = `⚡ ${stage.targetBlocks}コ`;
    } else if (dom.stageGoalInfo) {
      dom.stageGoalInfo.textContent = `⚡ ${stage.targetBlocks}コ`;
    }
    if (dom.stageGoalTip) {
      dom.stageGoalTip.textContent = `${stage.targetBlocks}コ いないで ⚡すっきり！`;
    }
    if (dom.stampSlots.clean) {
      const cleanDesc = dom.stampSlots.clean.querySelector(".stamp-desc");
      if (cleanDesc) cleanDesc.textContent = `${stage.targetBlocks}コ いないで ゴール`;
    }

    Object.entries(dom.stampSlots).forEach(([key, el]) => {
      if (el) el.classList.toggle("earned", Boolean(stamps[key]));
    });

    const catalog = getStageDiscoveryCatalog(stage);
    let foundCount = 0;
    dom.discoveryList.innerHTML = "";

    catalog.forEach((entry, idx) => {
      const isFound = foundSet.has(entry.key);
      if (isFound) foundCount++;
      const li = document.createElement("li");
      li.className = `discovery-item tip-anchor ${idx % 2 === 0 ? "tip-align-left" : "tip-align-right"} ${
        isFound ? "found" : ""
      }`;
      li.innerHTML = `
        <span class="discovery-icon">${isFound ? entry.icon : "❔"}</span>
        <span class="discovery-label">${isFound ? entry.label : "？？？"}</span>
        <span class="hover-tip">${isFound ? entry.hint : "さがしてみよう！"}</span>
      `;
      attachInfoTooltip(li);
      dom.discoveryList.appendChild(li);
    });

    dom.discoveryCount.textContent = `${foundCount} / ${catalog.length}`;
  }

  // ==================== プログラムレール（横ブロック・途中挿入・長押しラベル） ====================
  function attachLongPressLabel(el, ignoreSelector = null) {
    let pressTimer = null;
    let hideTimer = null;

    const clearPress = () => {
      if (pressTimer) {
        clearTimeout(pressTimer);
        pressTimer = null;
      }
    };

    el.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      if (ignoreSelector && e.target.closest(ignoreSelector)) return;
      clearPress();
      el.dataset.longPressed = "0";
      pressTimer = setTimeout(() => {
        pressTimer = null;
        el.dataset.longPressed = "1";
        el.classList.add("show-label");
        sound.playClick();
        clearTimeout(hideTimer);
        hideTimer = setTimeout(() => {
          el.classList.remove("show-label");
        }, 1400);
      }, 350);
    });

    el.addEventListener("pointerup", clearPress);
    el.addEventListener("pointercancel", clearPress);
    el.addEventListener("pointerleave", clearPress);
    el.addEventListener("dragstart", () => {
      clearPress();
      el.classList.remove("show-label");
    });
  }

  function clearRailDragOver() {
    dom.programRail.querySelectorAll(".rail-insert-slot.drag-over").forEach((el) => {
      el.classList.remove("drag-over");
    });
  }

  function createInsertSlot(slotIndex) {
    const slot = document.createElement("button");
    slot.type = "button";
    slot.className = "rail-insert-slot";
    slot.dataset.insertIndex = String(slotIndex);
    slot.title = "とちゅうに いれる";
    slot.innerHTML = `<span class="slot-plus">＋</span>`;

    if (state.insertIndex === slotIndex) {
      slot.classList.add("active-slot");
    }

    slot.addEventListener("click", () => {
      if (state.isRunning) return;
      sound.playClick();
      if (state.insertIndex === slotIndex) {
        state.insertIndex = null;
        setNarrator("うしろに つながるよ！", "🐣");
      } else {
        state.insertIndex = slotIndex;
        setNarrator("➕ ここに いれるよ！", "💡");
      }
      renderProgramRail();
    });

    return slot;
  }

  function renderProgramRail(activeIndex = -1) {
    const program = getProgram();
    const stage = getCurrentStage();
    const cols = getStageCols(stage);
    const rows = getStageRows(stage);
    const stageMaxMult = stage.maxMultiplier === 1 ? 1 : Math.max(4, Math.max(cols, rows) - 1);
    const turnStep = getTurnStepDeg();
    const maxTurn = getMaxTurnSteps();

    if (state.insertIndex !== null && state.insertIndex > program.length) {
      state.insertIndex = null;
    }

    dom.programRail.querySelectorAll(".block-step, .rail-insert-slot").forEach((el) => el.remove());

    dom.railDropHint.classList.toggle("hidden", program.length > 0);
    dom.programRail.insertBefore(createInsertSlot(0), dom.railDropHint);

    const handleMultiplierStep = (step, meta) => {
      if (state.isRunning) return;
      if (stageMaxMult <= 1) {
        sound.playBump();
        setNarrator("🔒 1まい＝1ぽ だよ", "🔒");
        return;
      }
      sound.playClick();
      const blockMaxMult = meta.isTurn ? maxTurn : stageMaxMult;
      step.count = (step.count % blockMaxMult) + 1;
      renderProgramRail();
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
        if (state.isRunning) return;
        sound.playClick();
        onClick();
        renderProgramRail();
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
        if (state.isRunning || !canDec) return;
        sound.playClick();
        onDec();
        renderProgramRail();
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
        if (state.isRunning || !canInc) return;
        sound.playClick();
        onInc();
        renderProgramRail();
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
        const blockMaxMult = stageMaxMult === 1 ? 1 : meta.isTurn ? maxTurn : stageMaxMult;
        if (step.count > blockMaxMult) {
          step.count = blockMaxMult;
        }
      }

      const blockEl = document.createElement("div");
      blockEl.className = `block block-step ${meta.cls}${isParamBlock ? " block-param-wide" : ""} ${
        idx === activeIndex ? "block-active" : ""
      }`;
      blockEl.dataset.index = String(idx);
      blockEl.draggable = true;

      if (meta.isWarpRel) {
        const maxXStep = Math.max(0, cols - 1);
        const maxYStep = Math.max(0, rows - 1);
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
        labelSpan.className = "block-label";
        const xSummary = step.xVal === 0 ? "よこ0" : `${xArrow}${step.xVal}`;
        const ySummary = step.yVal === 0 ? "たて0" : `${yArrow}${step.yVal}`;
        labelSpan.textContent = `${xSummary}  ${ySummary}`;

        blockEl.append(headerBadge, xRow, yRow, labelSpan);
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
        labelSpan.className = "block-label";
        labelSpan.textContent = `(${formatSigned(step.targetX)}, ${formatSigned(step.targetY)})`;

        blockEl.append(headerBadge, xRow, yRow, labelSpan);
      } else {
        const iconSpan = document.createElement("span");
        iconSpan.className = "block-icon";
        iconSpan.innerHTML = getBlockIconHtml(step.type);

        const labelSpan = document.createElement("span");
        labelSpan.className = "block-label";
        labelSpan.textContent = getBlockLabel(step.type);

        const countBtn = document.createElement("button");
        countBtn.type = "button";
        countBtn.className = `block-count-badge ${stageMaxMult <= 1 ? "badge-locked" : ""}`;
        if (meta.isTurn) {
          countBtn.title = stageMaxMult <= 1 ? `${turnStep}° こてい` : "かくどを かえる";
          countBtn.textContent = `${step.count * turnStep}°`;
        } else {
          countBtn.title = stageMaxMult <= 1 ? "×1 こてい" : "かいすうを かえる";
          countBtn.textContent = `×${step.count}`;
        }
        countBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          handleMultiplierStep(step, meta);
        });

        blockEl.append(iconSpan, labelSpan, countBtn);
      }

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "block-remove-btn";
      removeBtn.title = "けす";
      removeBtn.textContent = "✕";
      removeBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
      removeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (state.isRunning) return;
        sound.playClick();
        program.splice(idx, 1);
        if (state.insertIndex !== null) {
          if (idx < state.insertIndex) state.insertIndex--;
          if (state.insertIndex > program.length) state.insertIndex = null;
        }
        renderProgramRail();
      });

      blockEl.appendChild(removeBtn);
      if (!isParamBlock) {
        attachLongPressLabel(blockEl, "button");
      }

      blockEl.addEventListener("click", () => {
        if (isParamBlock) return;
        if (blockEl.dataset.longPressed === "1") {
          blockEl.dataset.longPressed = "0";
          return;
        }
        handleMultiplierStep(step, meta);
      });

      blockEl.addEventListener("dragstart", (e) => {
        if (state.isRunning) {
          e.preventDefault();
          return;
        }
        blockEl.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("application/json", JSON.stringify({ source: "rail", fromIndex: idx }));
        e.dataTransfer.setData("text/plain", step.type);
      });

      blockEl.addEventListener("dragend", () => {
        blockEl.classList.remove("dragging");
        clearRailDragOver();
      });

      dom.programRail.insertBefore(blockEl, dom.railDropHint);
      dom.programRail.insertBefore(createInsertSlot(idx + 1), dom.railDropHint);
    });

    renderPaletteStock();
    renderTotalLimitBadge();

    if (activeIndex >= 0) {
      const activeEl = dom.programRail.querySelector(`.block-step[data-index="${activeIndex}"]`);
      if (activeEl) {
        activeEl.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }
    }
  }

  function addBlockToProgram(type, targetIndex = state.insertIndex, keepInsertMode = true) {
    if (state.isRunning || !BLOCK_META[type]) return;
    const stage = getCurrentStage();
    const limit = getBlockLimit(stage, type);
    const remaining = getRemainingStock(type);

    if (remaining <= 0) {
      sound.playBump();
      const label = getBlockLabel(type);
      if (limit === 0) {
        setNarrator(`🔒 「${label}」は つかえないよ`, "🔒");
      } else {
        setNarrator(`✋ 「${label}」は もう ないよ`, "✋");
      }
      return;
    }

    const program = getProgram();
    const maxTotal = getEffectiveMaxTotalBlocks();
    if (program.length >= maxTotal) {
      sound.playBump();
      if (maxTotal < 16) {
        setNarrator(`⚡ ${maxTotal}コ までだよ！`, "⚡");
      } else {
        showToast("16コ までだよ！");
      }
      return;
    }
    clearHints();
    sound.playAddBlock();

    let newBlock = { type, count: 1 };
    if (type === "warpRel") {
      const stageCols = getStageCols(stage);
      newBlock = {
        type,
        count: 1,
        xDir: "right",
        xVal: Math.min(1, Math.max(0, stageCols - 1)),
        yDir: "up",
        yVal: 0,
      };
    } else if (type === "warpAbs") {
      newBlock = {
        type,
        count: 1,
        targetX: 0,
        targetY: 0,
      };
    }
    let insertedIdx;

    if (targetIndex !== null && targetIndex >= 0 && targetIndex <= program.length) {
      program.splice(targetIndex, 0, newBlock);
      insertedIdx = targetIndex;
      if (keepInsertMode && targetIndex < program.length - 1) {
        state.insertIndex = targetIndex + 1;
      } else {
        state.insertIndex = null;
      }
    } else {
      program.push(newBlock);
      insertedIdx = program.length - 1;
      state.insertIndex = null;
    }

    renderProgramRail();
    const insertedEl = dom.programRail.querySelector(`.block-step[data-index="${insertedIdx}"]`);
    if (insertedEl) {
      insertedEl.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
    }
  }

  // ==================== FX・演出ヘルパー ====================
  function spawnCellFx(x, y, emoji) {
    const size = getTileSize();
    const el = document.createElement("div");
    el.className = "fx-particle";
    el.textContent = emoji;
    el.style.left = `${x * size + size / 2}px`;
    el.style.top = `${y * size + size / 2}px`;
    dom.fxLayer.appendChild(el);
    setTimeout(() => el.remove(), 1050);
  }

  function launchConfetti() {
    dom.confettiLayer.innerHTML = "";
    const colors = ["#ff5e57", "#ffd32a", "#05c46b", "#0fbcf9", "#ff9ff3", "#ffa801"];
    for (let i = 0; i < 36; i++) {
      const piece = document.createElement("div");
      piece.className = "confetti-piece";
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.animationDelay = `${Math.random() * 0.45}s`;
      piece.style.transform = `rotate(${Math.random() * 360}deg)`;
      dom.confettiLayer.appendChild(piece);
    }
    setTimeout(() => {
      dom.confettiLayer.innerHTML = "";
    }, 2400);
  }

  function markCellSubBadge(x, y, emoji) {
    const cell = getCellElement(x, y);
    if (!cell) return;
    const existing = cell.querySelector(".tile-sub-badge");
    if (existing) existing.remove();
    const badge = document.createElement("span");
    badge.className = "tile-sub-badge";
    badge.textContent = emoji;
    cell.appendChild(badge);
  }

  function paintCellTrail(x, y) {
    const cell = getCellElement(x, y);
    if (!cell) return;
    if (state.rainbowMode) {
      cell.classList.add("trail-rainbow");
    } else {
      cell.classList.add("trail-normal");
    }
  }

  function plantFlowerOnCell(x, y) {
    const cell = getCellElement(x, y);
    if (!cell) return;
    let fl = cell.querySelector(".tile-flowers");
    if (!fl) {
      fl = document.createElement("span");
      fl.className = "tile-flowers";
      cell.appendChild(fl);
    }
    const flowers = ["🌸", "🌷", "🌺", "🌻"];
    fl.textContent = flowers[(x + y) % flowers.length];
  }

  function recordDiscovery(key, message, face = "🔍") {
    ensureStageBuckets(state.currentStageId);
    const stageDiscoveries = state.discoveriesByStage[state.currentStageId];
    const isNew = !stageDiscoveries.has(key);
    stageDiscoveries.add(key);
    state.stampsByStage[state.currentStageId].discovery = true;
    saveProgress();

    sound.playDiscover();
    showToast(message);
    setNarrator(message, face);
    renderSidePanel();
    return isNew;
  }

  // ==================== ギミック判定ロジック ====================
  function checkTileGimmick(x, y, actionType = "move") {
    const stage = getCurrentStage();
    const tileHere = (stage.tiles || []).find((t) => t.x === x && t.y === y);
    let foundAny = false;

    if (tileHere) {
      if (tileHere.type === "tree" && actionType === "move") {
        foundAny = true;
        markCellSubBadge(x, y, "🐿️");
        spawnCellFx(x, y, "🐿️");
        recordDiscovery("tree_squirrel", "🐿️ リスさん はっけん！", "🐿️");
      }

      if (tileHere.type === "pond" && actionType === "move") {
        foundAny = true;
        markCellSubBadge(x, y, "🎶");
        spawnCellFx(x, y, "🐸");
        recordDiscovery("pond_frog", "🐸 カエルが うたったよ！", "🐸");
      }

      if (tileHere.type === "rainbow" && actionType === "move") {
        foundAny = true;
        state.rainbowMode = true;
        renderCharacterAppearance();
        paintCellTrail(x, y);
        spawnCellFx(x, y, "🌈");
        recordDiscovery("rainbow_trail", "🌈 にじいろ あしあと！", "🌈");
      }

      if (tileHere.type === "box" && actionType === "move") {
        foundAny = true;
        markCellSubBadge(x, y, "✨");
        spawnCellFx(x, y, state.customBoxDataUrl ? "🖼️" : "💎");
        const msg = state.customBoxDataUrl
          ? "🎁 じぶんの えが でたよ！"
          : "🎁 たからもの はっけん！";
        recordDiscovery("surprise_box", msg, "🎁");
      }

      if (tileHere.type === "dandelion" && (actionType === "jump" || actionType === "spin")) {
        foundAny = true;
        markCellSubBadge(x, y, "☁️");
        spawnCellFx(x, y, "☁️");
        spawnCellFx(x, y, "✨");
        recordDiscovery("dandelion_fluff", "🌼 わたげが とんだよ！", "🌼");
      }

      if (tileHere.type === "stump" && actionType === "sound") {
        foundAny = true;
        markCellSubBadge(x, y, "🦉");
        spawnCellFx(x, y, "🐰");
        spawnCellFx(x, y, "🦉");
        recordDiscovery("stump_concert", "🎵 もりの おんがくかい！", "🎵");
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
      const adj = (stage.tiles || []).find((t) => t.x === nx && t.y === ny);
      if (!adj) continue;

      if (adj.type === "tree") {
        if (actionType === "move") {
          foundAny = true;
          markCellSubBadge(nx, ny, "🐿️");
          spawnCellFx(nx, ny, "🐿️");
          recordDiscovery("tree_squirrel", "🐿️ リスさん はっけん！", "🐿️");
        } else if (actionType === "jump") {
          foundAny = true;
          markCellSubBadge(nx, ny, "✨");
          spawnCellFx(nx, ny, "🍎");
          recordDiscovery("tree_golden", "🍎 ゴールデンりんご！", "✨");
        }
      }
    }

    if (!foundAny && actionType !== "move") {
      const catalog = getStageDiscoveryCatalog(stage);
      if (catalog.some((c) => c.key === "free_arrange")) {
        recordDiscovery("free_arrange", "✨ すてきな アクション！", "🌈");
      }
    }

    return foundAny;
  }

  // ==================== 画面3：問題読み込み・ステッパー・プログラム実行 ====================
  function renderProblemStepper() {
    if (!dom.problemStepper) return;
    const level = getCurrentLevel();
    const stageIds = Array.isArray(level.stageIds) ? level.stageIds : [];
    dom.problemStepper.innerHTML = "";
    let activeBtn = null;

    stageIds.forEach((sid, pIdx) => {
      const st = state.stagesMap[sid];
      const cleared = isStageCleared(sid);
      const reachable = isProblemReachable(level, pIdx, state.currentLevelIndex);
      const active = pIdx === state.currentProblemIndex;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = [
        "problem-pill",
        active ? "active" : "",
        cleared ? "cleared" : "",
        !reachable ? "locked" : "",
      ]
        .filter(Boolean)
        .join(" ");
      btn.dataset.problemIndex = String(pIdx);
      btn.title = `もんだい ${pIdx + 1}：${(st && st.title) || ""}`;

      const numSpan = document.createElement("span");
      numSpan.className = "pill-num";
      numSpan.textContent = !reachable ? "🔒" : cleared ? "✓" : String(pIdx + 1);
      btn.appendChild(numSpan);

      if (!reachable || cleared) {
        const idxSpan = document.createElement("span");
        idxSpan.className = "pill-idx";
        idxSpan.textContent = String(pIdx + 1);
        btn.appendChild(idxSpan);
      }

      const titleSpan = document.createElement("span");
      titleSpan.className = "pill-title";
      titleSpan.textContent = (st && st.title) || `もんだい ${pIdx + 1}`;
      btn.appendChild(titleSpan);

      if (active) {
        activeBtn = btn;
      }

      btn.addEventListener("click", () => {
        if (state.isRunning) return;
        if (!reachable) {
          sound.playBump();
          showToast("🔒 いまの もんだいを クリアしよう！");
          return;
        }
        if (pIdx !== state.currentProblemIndex) {
          loadProblem(state.currentLevelIndex, pIdx);
        }
      });

      dom.problemStepper.appendChild(btn);
    });

    if (activeBtn) {
      activeBtn.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
    }
  }

  function updateNextActionButton() {
    if (!dom.btnNextAction) return;
    const level = getCurrentLevel();
    const stageIds = Array.isArray(level.stageIds) ? level.stageIds : [];
    const cleared = isStageCleared(state.currentStageId);
    const hasNextProblem = state.currentProblemIndex + 1 < stageIds.length;

    dom.btnNextAction.classList.toggle("hidden", !cleared);
    if (cleared) {
      dom.btnNextAction.textContent = hasNextProblem
        ? `➡️ つぎへ（${state.currentProblemIndex + 2} / ${stageIds.length}）`
        : "🎊 けっかを みる";
    }
  }

  function loadProblem(levelIndex, problemIndex = 0, options = {}) {
    const { silent = false } = options;
    if (state.isRunning) {
      stopAndReset({ silentNarrator: true });
    }
    clearHints();
    if (dom.confettiLayer) dom.confettiLayer.innerHTML = "";
    state.insertIndex = null;
    if (!silent) sound.playClick();

    const safeLevelIdx = Math.max(0, Math.min(state.levels.length - 1, levelIndex));
    const level = state.levels[safeLevelIdx] || FALLBACK_LEVEL;
    const stageIds = Array.isArray(level.stageIds) && level.stageIds.length > 0
      ? level.stageIds
      : [FALLBACK_STAGE.id];
    const safeProbIdx = Math.max(0, Math.min(stageIds.length - 1, problemIndex));
    const stageId = stageIds[safeProbIdx];

    state.currentLevelIndex = safeLevelIdx;
    state.currentProblemIndex = safeProbIdx;
    state.currentStageId = stageId;
    ensureStageBuckets(stageId);

    const stage = getCurrentStage();
    if (dom.gameLevelTitle) {
      dom.gameLevelTitle.textContent = `レベル${level.levelNum || safeLevelIdx + 1}：${level.title || ""}`;
    }
    if (dom.charSelector) {
      dom.charSelector.classList.toggle("hidden", !stage.allowCharSwitch);
    }

    setCharacter(stage.defaultChar || level.heroChar || "piyo");
    renderProblemStepper();
    renderBoard();
    renderSidePanel();
    renderProgramRail();
    updateNextActionButton();

    const charIcon = (CHARACTER_PROFILES[state.characterId] || CHARACTER_PROFILES.piyo).icon;
    setNarrator(stage.intro || "", charIcon);
  }

  function startLevelProblems(levelIndex, problemIndex = 0) {
    loadProblem(levelIndex, problemIndex, { silent: true });
    showView("game");
  }

  async function runProgram() {
    if (state.isRunning) {
      stopAndReset();
      return;
    }

    const program = getProgram();
    if (program.length === 0) {
      sound.playBump();
      setNarrator("したの ブロックを おしてみよう！", "💡");
      return;
    }

    clearHints();
    state.insertIndex = null;
    sound.ensureCtx();

    const stage = getCurrentStage();
    ensureStageBuckets(state.currentStageId);
    state.attemptsByStage[state.currentStageId] += 1;
    saveProgress();

    state.isRunning = true;
    const myToken = ++state.runToken;

    dom.btnRun.textContent = "⏹️ とめる";
    dom.btnRun.classList.add("running");

    renderBoard();
    let x = stage.start.x;
    let y = stage.start.y;
    paintCellTrail(x, y);

    const profile = CHARACTER_PROFILES[state.characterId] || CHARACTER_PROFILES.piyo;
    const totalKeys = getStageKeyTiles(stage).length;
    let reachedGoal = x === stage.goal.x && y === stage.goal.y && totalKeys === 0;
    let usedAction = false;
    let foundSecretThisRun = false;
    let hadWastedMove = false;

    const handleArrival = (tx, ty, triggerMode = "move") => {
      const tileHere = (stage.tiles || []).find((t) => t.x === tx && t.y === ty);
      if (tileHere && tileHere.type === "key") {
        const kId = `${tx},${ty}`;
        if (!state.collectedKeys.has(kId)) {
          state.collectedKeys.add(kId);
          const keyCell = getCellElement(tx, ty);
          if (keyCell) {
            const iconEl = keyCell.querySelector(".tile-item");
            if (iconEl) iconEl.classList.add("key-collected");
          }
          sound.playKeyGet();
          spawnCellFx(tx, ty, "🔑");
          renderKeyStatus(stage);

          if (state.collectedKeys.size >= totalKeys) {
            const goalCell = getCellElement(stage.goal.x, stage.goal.y);
            if (goalCell) {
              goalCell.classList.remove("cell-goal-locked");
              goalCell.classList.add("cell-goal-unlocked");
              const lockBadge = goalCell.querySelector(".goal-lock-badge");
              if (lockBadge) lockBadge.textContent = "🔓";
            }
            spawnCellFx(stage.goal.x, stage.goal.y, "🔓");
            setNarrator("🔑 カギ OK！ 🚩ゴールが ひらいたよ！", "🔑");
          } else {
            setNarrator(
              `🔑 カギ ゲット！（${state.collectedKeys.size} / ${totalKeys}）`,
              "🔑"
            );
          }
        }
      }

      const gotSecret = checkTileGimmick(tx, ty, triggerMode);
      if (gotSecret) foundSecretThisRun = true;

      if (tx === stage.goal.x && ty === stage.goal.y) {
        if (state.collectedKeys.size >= totalKeys) {
          reachedGoal = true;
          spawnCellFx(tx, ty, "🚩");
        } else {
          hadWastedMove = true;
          sound.playBump();
          triggerCharacterAnim("anim-bump", 360);
          spawnCellFx(tx, ty, "🔒");
          setNarrator(
            `🔒 さきに 🔑 を とろう！（あと ${totalKeys - state.collectedKeys.size}コ）`,
            "🔒"
          );
        }
      }
    };

    setNarrator("しゅっぱーつ！", "🚀");
    await sleep(220);

    for (let i = 0; i < program.length; i++) {
      if (myToken !== state.runToken) return;
      const step = program[i];
      renderProgramRail(i);

      for (let c = 0; c < step.count; c++) {
        if (myToken !== state.runToken) return;
        const stepMeta = BLOCK_META[step.type];

        if (stepMeta.isTurn) {
          if (reachedGoal) hadWastedMove = true;
          const turnStep = getTurnStepDeg();
          const delta = step.type === "turnRight" ? turnStep : -turnStep;
          sound.playTurn();
          updateCharacterDirection(state.charVisualDeg + delta);
          const dirInfo = DIR_INFO[state.charDir] || DIR_INFO[0];
          spawnCellFx(x, y, dirInfo.arrow);
          setNarrator(`🧭 ${dirInfo.arrow} ${state.charDir}°`, dirInfo.arrow);
        } else if (stepMeta.isMove) {
          if (reachedGoal) hadWastedMove = true;
          let nx = x;
          let ny = y;
          if (stepMeta.isRelativeMove) {
            const moveDir = step.type === "forward" ? state.charDir : (state.charDir + 180) % 360;
            const vec = DIR_INFO[moveDir] || DIR_INFO[0];
            nx += vec.dx;
            ny += vec.dy;
          } else if ((step.type === "left" || step.type === "right") && profile.lateralUsesHeading) {
            const moveDir = step.type === "right" ? (state.charDir + 90) % 360 : (state.charDir + 270) % 360;
            const vec = DIR_INFO[moveDir] || DIR_INFO[0];
            nx += vec.dx;
            ny += vec.dy;
          } else {
            if (step.type === "up") ny--;
            if (step.type === "down") ny++;
            if (step.type === "left") nx--;
            if (step.type === "right") nx++;
          }

          const stageCols = getStageCols(stage);
          const stageRows = getStageRows(stage);
          const outOfBounds = nx < 0 || nx >= stageCols || ny < 0 || ny >= stageRows;
          const hitRock = (stage.tiles || []).some((t) => t.x === nx && t.y === ny && t.type === "rock");
          const hitVoid = !outOfBounds && isVoidCell(stage, nx, ny);

          if (outOfBounds || hitRock || hitVoid) {
            hadWastedMove = true;
            sound.playBump();
            triggerCharacterAnim("anim-bump", 360);
            if (hitRock) {
              const rockCell = getCellElement(nx, ny);
              triggerRockHit(rockCell);
              spawnCellFx(nx, ny, "⛔");
              setNarrator("⛔ いわで とおれないよ！", "⛔");
            } else if (hitVoid) {
              spawnCellFx(nx, ny, "💧");
              setNarrator("💧 ゆかが ないよ！", "💧");
            } else {
              spawnCellFx(x, y, "💦");
              setNarrator("😮 そとには いけないよ！", "😮");
            }
          } else {
            x = nx;
            y = ny;
            sound.playStep();
            updateCharacterPosition(x, y);
            paintCellTrail(x, y);
            handleArrival(x, y, "move");
          }
        } else if (stepMeta.isWarpRel || stepMeta.isWarpAbs) {
          if (reachedGoal) hadWastedMove = true;
          const stageCols = getStageCols(stage);
          const stageRows = getStageRows(stage);
          let tx = x;
          let ty = y;
          let warpSummary = "";

          if (stepMeta.isWarpRel) {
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

          const outOfBounds = tx < 0 || tx >= stageCols || ty < 0 || ty >= stageRows;
          const hitRock = !outOfBounds && (stage.tiles || []).some((t) => t.x === tx && t.y === ty && t.type === "rock");
          const hitVoid = !outOfBounds && isVoidCell(stage, tx, ty);

          if (outOfBounds || hitRock || hitVoid) {
            hadWastedMove = true;
            sound.playBump();
            triggerCharacterAnim("anim-bump", 360);
            if (hitRock) {
              const rockCell = getCellElement(tx, ty);
              triggerRockHit(rockCell);
              spawnCellFx(tx, ty, "⛔");
              setNarrator("⛔ そこは いわだよ！", "⛔");
            } else if (hitVoid) {
              spawnCellFx(tx, ty, "💧");
              setNarrator("💧 そこに ゆかが ないよ！", "💧");
            } else {
              spawnCellFx(x, y, "💦");
              setNarrator(`😮 ${warpSummary} は マップの そとだよ！`, "😮");
            }
          } else {
            if (tx === x && ty === y) hadWastedMove = true;
            sound.playWarp();
            spawnCellFx(x, y, "✨");
            triggerCharacterAnim("anim-warp", 460);
            x = tx;
            y = ty;
            updateCharacterPosition(x, y);
            paintCellTrail(x, y);
            setNarrator(`🪄 ${warpSummary} へ ワープ！`, "✨");
            handleArrival(x, y, "move");
          }
        } else {
          usedAction = true;
          if (step.type === "jump") {
            sound.playJump();
            triggerCharacterAnim("anim-jump", 480);
            spawnCellFx(x, y, "💨");
          } else if (step.type === "spin") {
            sound.playSpin();
            triggerCharacterAnim("anim-spin", 500);
            spawnCellFx(x, y, "⭐");
          } else if (step.type === "sound") {
            sound.playCustomSound();
            triggerCharacterAnim("anim-jump", 400);
            spawnCellFx(x, y, "🎵");
          } else if (step.type === "paint") {
            sound.playPaint();
            triggerCharacterAnim("anim-spin", 420);
            plantFlowerOnCell(x, y);
            spawnCellFx(x, y, "🌸");
          }

          const gotSecret = checkTileGimmick(x, y, step.type);
          if (gotSecret) foundSecretThisRun = true;
        }

        await sleep(430);
      }
    }

    if (myToken !== state.runToken) return;

    renderProgramRail(-1);
    state.isRunning = false;
    dom.btnRun.textContent = "▶️ うごかす";
    dom.btnRun.classList.remove("running");

    const stamps = state.stampsByStage[state.currentStageId];
    if (usedAction) {
      stamps.arrange = true;
    }

    if (reachedGoal) {
      stamps.goal = true;
      const endedAtGoal = x === stage.goal.x && y === stage.goal.y;
      const isCleanRun =
        program.length <= stage.targetBlocks &&
        !hadWastedMove &&
        endedAtGoal;
      if (isCleanRun) {
        stamps.clean = true;
      }

      const curLevel = getCurrentLevel();
      if (isLevelCleared(curLevel) && state.currentLevelIndex + 1 < state.levels.length) {
        if (state.unlockedLevelIndex < state.currentLevelIndex + 1) {
          state.unlockedLevelIndex = state.currentLevelIndex + 1;
          if (!state.unlockAllMode) {
            state.justUnlockedLevelIndex = state.currentLevelIndex + 1;
            state.pendingUnlockTransition = {
              fromIndex: state.currentLevelIndex,
              toIndex: state.currentLevelIndex + 1,
            };
          }
        }
      }

      saveProgress();
      renderProblemStepper();
      updateNextActionButton();

      sound.playFanfare();
      launchConfetti();
      triggerCharacterAnim("anim-happy", 1200);
      renderSidePanel();

      if (!stamps.clean && (hadWastedMove || !endedAtGoal)) {
        setNarrator("🎉 ゴール！ ぶつからずに ぴったり とまると ⚡すっきり だよ！", "⚡");
      } else if (!stamps.discovery) {
        setNarrator(`🎉 ゴール！ ${stage.hintExtra}`, "🎉");
      } else if (!stamps.clean) {
        setNarrator(`🎉 ゴール！ ⚡ ${stage.targetBlocks}コ いないに ちょうせん！`, "⚡");
      } else if (!stamps.arrange) {
        setNarrator("🎉 ゴール！ 🦘や 🎵も つかってみよう！", "🌈");
      } else {
        setNarrator("🌟 パーフェクト！ すごいね！", "🏆");
      }
    } else {
      saveProgress();
      renderSidePanel();
      const dist = Math.abs(stage.goal.x - x) + Math.abs(stage.goal.y - y);
      if (x === stage.goal.x && y === stage.goal.y && totalKeys > 0 && state.collectedKeys.size < totalKeys) {
        setNarrator(
          `🔒 さきに 🔑 を とろう！（あと ${totalKeys - state.collectedKeys.size}コ）`,
          "🔒"
        );
      } else if (foundSecretThisRun || usedAction) {
        setNarrator(`😊 ナイス！ 🚩まで あと ${dist}マス`, "😊");
      } else {
        setNarrator(`🤔 🚩まで あと ${dist}マス！`, "🤔");
      }
    }
  }

  function stopAndReset(options = {}) {
    const { silentNarrator = false } = options;
    state.runToken++;
    state.isRunning = false;
    dom.btnRun.textContent = "▶️ うごかす";
    dom.btnRun.classList.remove("running");
    renderProgramRail(-1);
    renderBoard();
    if (!silentNarrator) {
      const stage = getCurrentStage();
      const charIcon = (CHARACTER_PROFILES[state.characterId] || CHARACTER_PROFILES.piyo).icon;
      setNarrator(stage.intro || "", charIcon);
    }
  }

  // ==================== ビジュアルヒント (BFS + 未発見ギミックハイライト) ====================
  function clearHints() {
    document.querySelectorAll(".hint-pulse").forEach((el) => el.classList.remove("hint-pulse"));
  }

  function findNextMoveTowardGoal(stage, fromPos, mode = "cardinal_key") {
    const queue = [{ x: fromPos.x, y: fromPos.y, firstDir: null }];
    const visited = new Set([`${fromPos.x},${fromPos.y}`]);
    let dirs;
    if (mode === "octa_deg") {
      dirs = Object.entries(DIR_INFO).map(([deg, vec]) => ({
        dx: vec.dx,
        dy: vec.dy,
        dir: Number(deg),
      }));
    } else if (mode === "ortho_deg") {
      dirs = [0, 90, 180, 270].map((deg) => ({
        dx: DIR_INFO[deg].dx,
        dy: DIR_INFO[deg].dy,
        dir: deg,
      }));
    } else {
      dirs = [
        { dx: 0, dy: -1, dir: "up" },
        { dx: 0, dy: 1, dir: "down" },
        { dx: -1, dy: 0, dir: "left" },
        { dx: 1, dy: 0, dir: "right" },
      ];
    }

    while (queue.length > 0) {
      const cur = queue.shift();
      if (cur.x === stage.goal.x && cur.y === stage.goal.y) {
        return cur.firstDir;
      }
      for (const d of dirs) {
        const nx = cur.x + d.dx;
        const ny = cur.y + d.dy;
        const key = `${nx},${ny}`;
        if (nx < 0 || nx >= getStageCols(stage) || ny < 0 || ny >= getStageRows(stage)) continue;
        if (visited.has(key)) continue;
        const isRock = (stage.tiles || []).some((t) => t.x === nx && t.y === ny && t.type === "rock");
        if (isRock || isVoidCell(stage, nx, ny)) continue;
        visited.add(key);
        queue.push({ x: nx, y: ny, firstDir: cur.firstDir !== null ? cur.firstDir : d.dir });
      }
    }
    return null;
  }

  function showHint() {
    if (state.isRunning) return;
    sound.playClick();
    clearHints();

    const stage = getCurrentStage();
    const profile = CHARACTER_PROFILES[state.characterId] || CHARACTER_PROFILES.piyo;

    const goalCell = getCellElement(stage.goal.x, stage.goal.y);
    if (goalCell) goalCell.classList.add("hint-pulse");

    (stage.tiles || []).forEach((tile) => {
      if (tile.type !== "rock") {
        const c = getCellElement(tile.x, tile.y);
        if (c) c.classList.add("hint-pulse");
      }
    });

    const highlightBlock = (type) => {
      const btn = document.querySelector(`.palette-block[data-type="${type}"]`);
      if (btn) btn.classList.add("hint-pulse");
    };

    if (profile.id === "warp" || profile.id === "astro") {
      const remainingKeys = getStageKeyTiles(stage).filter((t) => !state.collectedKeys.has(`${t.x},${t.y}`));
      let targetPos = stage.goal;
      let targetLabel = "ゴール 🚩";
      if (remainingKeys.length > 0) {
        remainingKeys.sort(
          (a, b) =>
            Math.abs(a.x - state.charPos.x) +
            Math.abs(a.y - state.charPos.y) -
            (Math.abs(b.x - state.charPos.x) + Math.abs(b.y - state.charPos.y))
        );
        targetPos = { x: remainingKeys[0].x, y: remainingKeys[0].y };
        targetLabel = "カギ 🔑";
      }

      if (profile.id === "warp") {
        highlightBlock("warpRel");
        const dx = targetPos.x - state.charPos.x;
        const dy = targetPos.y - state.charPos.y;
        const xHint = dx === 0 ? "よこ0" : dx < 0 ? `⬅️${Math.abs(dx)}` : `➡️${dx}`;
        const yHint = dy === 0 ? "たて0" : dy < 0 ? `⬆️${Math.abs(dy)}` : `⬇️${dy}`;
        setNarrator(`💡 ${targetLabel} は 「${xHint} ${yHint}」 だよ！`, "💡");
      } else {
        highlightBlock("warpAbs");
        const { cx, cy } = gridToCoord(stage, targetPos.x, targetPos.y);
        setNarrator(
          `💡 ${targetLabel} は (X: ${formatSigned(cx)}, Y: ${formatSigned(cy)}) だよ！`,
          "💡"
        );
      }

      setTimeout(clearHints, 4500);
      return;
    }

    const searchMode = !profile.hasHeading
      ? "cardinal_key"
      : profile.allowDiagonal
      ? "octa_deg"
      : "ortho_deg";
    const nextDir = findNextMoveTowardGoal(stage, state.charPos, searchMode);

    if (!profile.hasHeading) {
      if (nextDir) highlightBlock(nextDir);
      const dirLabel = nextDir ? `${BLOCK_META[nextDir].icon} ${getBlockLabel(nextDir)}` : "";
      setNarrator(`💡 まずは 「${dirLabel}」 へ！`, "💡");
    } else if (nextDir !== null) {
      if (profile.id === "kani") {
        const leftSide = (state.charDir + 270) % 360;
        const rightSide = (state.charDir + 90) % 360;
        if (nextDir === leftSide) {
          highlightBlock("left");
          setNarrator("💡 「⬅️ ひだり」 で すすもう！", "💡");
        } else if (nextDir === rightSide) {
          highlightBlock("right");
          setNarrator("💡 「➡️ みぎ」 で すすもう！", "💡");
        } else {
          const candidates = [
            { key: "turnRight", deg: (nextDir - leftSide + 360) % 360 },
            { key: "turnLeft", deg: (leftSide - nextDir + 360) % 360 },
            { key: "turnRight", deg: (nextDir - rightSide + 360) % 360 },
            { key: "turnLeft", deg: (rightSide - nextDir + 360) % 360 },
          ].sort((a, b) => a.deg - b.deg);
          const turnKey = candidates[0].key;
          highlightBlock(turnKey);
          setNarrator(
            `💡 「${BLOCK_META[turnKey].icon} ${getBlockLabel(turnKey)}」 で ${DIR_INFO[nextDir].arrow} へ まわろう！`,
            "💡"
          );
        }
      } else if (profile.id === "ninja") {
        const cardinalMap = { 0: "up", 90: "right", 180: "down", 270: "left" };
        if (nextDir === state.charDir) {
          highlightBlock("forward");
          setNarrator("💡 「👣 まえへ」 で すすもう！", "💡");
        } else if (cardinalMap[nextDir]) {
          const cKey = cardinalMap[nextDir];
          highlightBlock(cKey);
          setNarrator(`💡 「${BLOCK_META[cKey].icon} ${getBlockLabel(cKey)}」 で すすもう！`, "💡");
        } else {
          const cw = (nextDir - state.charDir + 360) % 360;
          const ccw = (state.charDir - nextDir + 360) % 360;
          const turnKey = cw <= ccw ? "turnRight" : "turnLeft";
          highlightBlock(turnKey);
          setNarrator(
            `💡 「${BLOCK_META[turnKey].icon}」 で ${DIR_INFO[nextDir].arrow} ${nextDir}° を むこう！`,
            "💡"
          );
        }
      } else if (nextDir === state.charDir) {
        highlightBlock("forward");
        setNarrator("💡 「👣 まえへ」 で すすもう！", "💡");
      } else if (nextDir === (state.charDir + 180) % 360) {
        highlightBlock("backward");
        setNarrator("💡 「🔙 うしろへ」 も つかえるよ！", "💡");
      } else {
        const cw = (nextDir - state.charDir + 360) % 360;
        const ccw = (state.charDir - nextDir + 360) % 360;
        const turnKey = cw <= ccw ? "turnRight" : "turnLeft";
        highlightBlock(turnKey);
        const targetInfo = DIR_INFO[nextDir];
        setNarrator(
          `💡 「${BLOCK_META[turnKey].icon}」 で ${targetInfo.arrow} ${nextDir}° を むこう！`,
          "💡"
        );
      }
    }

    setTimeout(clearHints, 4500);
  }

  // ==================== お絵かき＆音アトリエ ====================
  const ctx = dom.drawCanvas ? dom.drawCanvas.getContext("2d") : null;
  let drawing = false;
  let penColor = "#2d3436";
  let penSize = 10;
  let lastPt = null;

  function clearCanvasWhite() {
    if (!ctx || !dom.drawCanvas) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, dom.drawCanvas.width, dom.drawCanvas.height);
  }

  function loadTargetIntoCanvas(target) {
    if (!ctx || !dom.drawCanvas) return;
    state.activeAtelierTarget = target;
    dom.atelierTabs.forEach((t) => {
      t.classList.toggle("active", t.dataset.target === target);
    });

    clearCanvasWhite();
    const saved = target === "character" ? state.customCharDataUrl : state.customBoxDataUrl;
    if (saved) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0);
      img.src = saved;
    } else if (target === "character") {
      drawPreset("cat");
    } else {
      drawPreset("rocket");
    }
  }

  function drawPreset(kind) {
    if (!ctx || !dom.drawCanvas) return;
    clearCanvasWhite();
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (kind === "cat") {
      ctx.fillStyle = "#ffeaa7";
      ctx.strokeStyle = "#2d3436";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(45, 75);
      ctx.lineTo(50, 28);
      ctx.lineTo(85, 55);
      ctx.moveTo(155, 75);
      ctx.lineTo(150, 28);
      ctx.lineTo(115, 55);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(100, 108, 60, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#2d3436";
      ctx.beginPath();
      ctx.arc(78, 100, 6, 0, Math.PI * 2);
      ctx.arc(122, 100, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ff7675";
      ctx.beginPath();
      ctx.arc(100, 114, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(88, 124);
      ctx.quadraticCurveTo(100, 134, 112, 124);
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(32, 105);
      ctx.lineTo(62, 110);
      ctx.moveTo(32, 122);
      ctx.lineTo(62, 120);
      ctx.moveTo(168, 105);
      ctx.lineTo(138, 110);
      ctx.moveTo(168, 122);
      ctx.lineTo(138, 120);
      ctx.stroke();
    } else if (kind === "robot") {
      ctx.strokeStyle = "#2d3436";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(100, 48);
      ctx.lineTo(100, 22);
      ctx.stroke();
      ctx.fillStyle = "#ff5e57";
      ctx.beginPath();
      ctx.arc(100, 20, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#74b9ff";
      ctx.beginPath();
      ctx.roundRect(44, 50, 112, 100, 18);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffe066";
      ctx.beginPath();
      ctx.arc(78, 90, 12, 0, Math.PI * 2);
      ctx.arc(122, 90, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(68, 118, 64, 16);
      ctx.strokeRect(68, 118, 64, 16);
    } else if (kind === "rabbit") {
      ctx.fillStyle = "#ffd6e7";
      ctx.strokeStyle = "#2d3436";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(74, 52, 16, 36, -0.12, 0, Math.PI * 2);
      ctx.ellipse(126, 52, 16, 36, 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(100, 118, 54, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#2d3436";
      ctx.beginPath();
      ctx.arc(82, 112, 6, 0, Math.PI * 2);
      ctx.arc(118, 112, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ff7eb3";
      ctx.beginPath();
      ctx.arc(66, 126, 8, 0, Math.PI * 2);
      ctx.arc(134, 126, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === "rocket") {
      ctx.strokeStyle = "#2d3436";
      ctx.lineWidth = 5;
      ctx.fillStyle = "#ffa801";
      ctx.beginPath();
      ctx.moveTo(82, 152);
      ctx.lineTo(100, 185);
      ctx.lineTo(118, 152);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ff5e57";
      ctx.beginPath();
      ctx.moveTo(64, 125);
      ctx.lineTo(36, 158);
      ctx.lineTo(72, 150);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(136, 125);
      ctx.lineTo(164, 158);
      ctx.lineTo(128, 150);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(100, 96, 36, 62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#4bcffa";
      ctx.beginPath();
      ctx.arc(100, 86, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function getCanvasPoint(e) {
    if (!dom.drawCanvas) return { x: 0, y: 0 };
    const rect = dom.drawCanvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * dom.drawCanvas.width,
      y: ((e.clientY - rect.top) / rect.height) * dom.drawCanvas.height,
    };
  }

  function saveCurrentCanvasToState() {
    if (!dom.drawCanvas) return;
    const url = dom.drawCanvas.toDataURL("image/png");
    if (state.activeAtelierTarget === "character") {
      state.customCharDataUrl = url;
    } else {
      state.customBoxDataUrl = url;
    }
  }

  function openAtelierModal() {
    if (!dom.atelierModal) return;
    sound.playClick();
    dom.atelierModal.classList.remove("hidden");
    loadTargetIntoCanvas(state.activeAtelierTarget);
  }

  function closeAtelierModal() {
    if (!dom.atelierModal) return;
    dom.atelierModal.classList.add("hidden");
  }

  // ==================== イベント紐付け ====================
  function bindEvents() {
    // 画面1：リセットボタン（2段階クリック確認）
    if (dom.btnToggleUnlockAll) {
      dom.btnToggleUnlockAll.addEventListener("click", () => {
        setUnlockAllMode(!state.unlockAllMode);
      });
    }

    let resetTimer = null;
    if (dom.btnResetProgress) {
      dom.btnResetProgress.addEventListener("click", () => {
        if (!state.resetConfirmPending) {
          sound.playClick();
          state.resetConfirmPending = true;
          dom.btnResetProgress.classList.add("confirming");
          dom.btnResetProgress.textContent = "⚠️ ほんとうに けす？";
          clearTimeout(resetTimer);
          resetTimer = setTimeout(() => {
            state.resetConfirmPending = false;
            dom.btnResetProgress.classList.remove("confirming");
            dom.btnResetProgress.textContent = "🔄 さいしょから";
          }, 4000);
        } else {
          clearTimeout(resetTimer);
          state.resetConfirmPending = false;
          dom.btnResetProgress.classList.remove("confirming");
          dom.btnResetProgress.textContent = "🔄 さいしょから";
          sound.playStamp();
          resetAllProgress();
        }
      });
    }

    // 画面1：絵本ページめくりボタン・キーボード・スワイプ
    if (dom.btnBookPrev) {
      dom.btnBookPrev.addEventListener("click", () => {
        goToBookPage(state.bookPageIndex - 1, "prev");
      });
    }
    if (dom.btnBookNext) {
      dom.btnBookNext.addEventListener("click", () => {
        goToBookPage(state.bookPageIndex + 1, "next");
      });
    }

    if (dom.storybookCover) {
      let swipeStart = null;
      dom.storybookCover.addEventListener("pointerdown", (e) => {
        if (e.target.closest("button, a, input")) {
          swipeStart = null;
          return;
        }
        swipeStart = { x: e.clientX, y: e.clientY };
      });
      dom.storybookCover.addEventListener("pointerup", (e) => {
        if (!swipeStart || state.currentView !== "select") {
          swipeStart = null;
          return;
        }
        const dx = e.clientX - swipeStart.x;
        const dy = e.clientY - swipeStart.y;
        swipeStart = null;
        if (Math.abs(dx) >= 60 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          if (dx < 0) {
            goToBookPage(state.bookPageIndex + 1, "next");
          } else {
            goToBookPage(state.bookPageIndex - 1, "prev");
          }
        }
      });
      dom.storybookCover.addEventListener("pointercancel", () => {
        swipeStart = null;
      });
    }

    window.addEventListener("keydown", (e) => {
      if (state.currentView !== "select") return;
      if (dom.atelierModal && !dom.atelierModal.classList.contains("hidden")) return;
      if (e.key === "ArrowLeft") {
        goToBookPage(state.bookPageIndex - 1, "prev");
      } else if (e.key === "ArrowRight") {
        goToBookPage(state.bookPageIndex + 1, "next");
      }
    });

    // 画面2：幕間画面ナビゲーション
    if (dom.btnInterludeBack) {
      dom.btnInterludeBack.addEventListener("click", () => {
        sound.playClick();
        if (state.interludeState.backTarget === "select") {
          state.bookPageIndex = state.interludeState.levelIndex;
        }
        showView(state.interludeState.backTarget || "select");
      });
    }
    if (dom.btnInterludePrev) {
      dom.btnInterludePrev.addEventListener("click", () => {
        if (state.interludeState.slideIndex > 0) {
          sound.playPageTurn();
          state.interludeState.slideIndex--;
          renderInterludeSlide(true);
        }
      });
    }
    if (dom.btnInterludeNext) {
      dom.btnInterludeNext.addEventListener("click", () => {
        const { slides, slideIndex, onComplete } = state.interludeState;
        if (slides && slideIndex < slides.length - 1) {
          sound.playPageTurn();
          state.interludeState.slideIndex++;
          renderInterludeSlide(true);
        } else {
          sound.playClick();
          if (typeof onComplete === "function") {
            onComplete();
          } else {
            showView("select");
          }
        }
      });
    }

    // 画面3：戻る・ルール再確認・次問題/振り返りアクション
    if (dom.btnBackSelect) {
      dom.btnBackSelect.addEventListener("click", () => {
        sound.playClick();
        state.bookPageIndex = state.currentLevelIndex;
        showView("select");
      });
    }
    if (dom.btnStory) {
      dom.btnStory.addEventListener("click", () => {
        if (state.isRunning) return;
        sound.playClick();
        const level = getCurrentLevel();
        if (level.introScene && Array.isArray(level.introScene.slides) && level.introScene.slides.length > 0) {
          openInterlude(state.currentLevelIndex, "guide_revisit");
        } else {
          showToast("ルールは ないよ！");
        }
      });
    }
    if (dom.btnNextAction) {
      dom.btnNextAction.addEventListener("click", () => {
        if (state.isRunning) return;
        sound.playClick();
        const level = getCurrentLevel();
        const stageIds = Array.isArray(level.stageIds) ? level.stageIds : [];
        if (state.currentProblemIndex + 1 < stageIds.length) {
          loadProblem(state.currentLevelIndex, state.currentProblemIndex + 1);
        } else {
          openInterlude(state.currentLevelIndex, "review");
        }
      });
    }

    // 1マス比率（％）変更
    const changeTileScale = (nextPercent) => {
      sound.playClick();
      state.tileScalePercent = Math.max(60, Math.min(140, nextPercent));
      updateGridCssVariables();
    };
    if (dom.btnScaleDown) {
      dom.btnScaleDown.addEventListener("click", () => changeTileScale(state.tileScalePercent - 15));
    }
    if (dom.btnScaleUp) {
      dom.btnScaleUp.addEventListener("click", () => changeTileScale(state.tileScalePercent + 15));
    }
    if (dom.btnScaleReset) {
      dom.btnScaleReset.addEventListener("click", () => changeTileScale(100));
    }

    // 補足吹き出し（キャラ説明・むき・スタンプ帳・めやす）
    attachInfoTooltip(dom.charHeroRow);
    attachInfoTooltip(dom.headingStatusBadge);
    attachInfoTooltip(dom.stageGoalInfo);
    Object.values(dom.stampSlots).forEach((slotEl) => attachInfoTooltip(slotEl));

    // キャラクター切替バー（allowCharSwitch: true のステージ時のみ表示）
    dom.charSelectBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (state.isRunning) return;
        sound.playClick();
        clearHints();
        const charId = btn.dataset.char;
        setCharacter(charId);
        renderProgramRail();
        const profile = CHARACTER_PROFILES[charId] || CHARACTER_PROFILES.piyo;
        setNarrator(`${profile.icon} ${profile.shortDesc}`, profile.icon);
      });
    });

    const startBlock = dom.programRail.querySelector(".block-start");
    if (startBlock) {
      attachLongPressLabel(startBlock);
    }

    // パレットブロック（クリック追加 + 長押しラベル + ドラッグ）
    dom.paletteBlocks.forEach((btn) => {
      attachLongPressLabel(btn);
      btn.addEventListener("click", () => {
        if (btn.dataset.longPressed === "1") {
          btn.dataset.longPressed = "0";
          return;
        }
        addBlockToProgram(btn.dataset.type);
      });
      btn.addEventListener("dragstart", (e) => {
        if (getRemainingStock(btn.dataset.type) <= 0) {
          e.preventDefault();
          return;
        }
        e.dataTransfer.effectAllowed = "copy";
        e.dataTransfer.setData(
          "application/json",
          JSON.stringify({ source: "palette", type: btn.dataset.type })
        );
        e.dataTransfer.setData("text/plain", btn.dataset.type);
      });
      btn.addEventListener("dragend", clearRailDragOver);
    });

    const calcRailDropIndex = (clientX) => {
      const blocks = [...dom.programRail.querySelectorAll(".block-step")];
      for (let i = 0; i < blocks.length; i++) {
        const rect = blocks[i].getBoundingClientRect();
        if (clientX < rect.left + rect.width / 2) {
          return i;
        }
      }
      return blocks.length;
    };

    dom.railScrollArea.addEventListener("dragover", (e) => {
      if (state.isRunning) return;
      e.preventDefault();
      const dropIndex = calcRailDropIndex(e.clientX);
      clearRailDragOver();
      const targetSlot = dom.programRail.querySelector(
        `.rail-insert-slot[data-insert-index="${dropIndex}"]`
      );
      if (targetSlot) targetSlot.classList.add("drag-over");
    });

    dom.railScrollArea.addEventListener("dragleave", (e) => {
      if (!dom.railScrollArea.contains(e.relatedTarget)) {
        clearRailDragOver();
      }
    });

    dom.railScrollArea.addEventListener("drop", (e) => {
      e.preventDefault();
      clearRailDragOver();
      if (state.isRunning) return;

      const dropIndex = calcRailDropIndex(e.clientX);
      let payload = null;
      const jsonRaw = e.dataTransfer.getData("application/json");
      if (jsonRaw) {
        try {
          payload = JSON.parse(jsonRaw);
        } catch {
          payload = null;
        }
      }

      if (payload && payload.source === "rail") {
        const program = getProgram();
        const fromIndex = Number(payload.fromIndex);
        if (
          Number.isInteger(fromIndex) &&
          fromIndex >= 0 &&
          fromIndex < program.length &&
          fromIndex !== dropIndex &&
          fromIndex + 1 !== dropIndex
        ) {
          const [moved] = program.splice(fromIndex, 1);
          const adjustedIndex = fromIndex < dropIndex ? dropIndex - 1 : dropIndex;
          program.splice(adjustedIndex, 0, moved);
          sound.playAddBlock();
          state.insertIndex = null;
          clearHints();
          renderProgramRail();
        }
        return;
      }

      const type = (payload && payload.type) || e.dataTransfer.getData("text/plain");
      if (type && BLOCK_META[type]) {
        addBlockToProgram(type, dropIndex, false);
      }
    });

    // 実行・リセット・全消し・ヒント
    dom.btnRun.addEventListener("click", runProgram);
    dom.btnReset.addEventListener("click", () => {
      sound.playClick();
      stopAndReset();
    });
    dom.btnClear.addEventListener("click", () => {
      if (state.isRunning) return;
      sound.playClick();
      state.insertIndex = null;
      state.programsByStage[state.currentStageId] = [];
      renderProgramRail();
      stopAndReset();
    });
    if (dom.btnHint) dom.btnHint.addEventListener("click", showHint);

    // アトリエモーダル（要素が存在する場合のみ紐付け）
    if (dom.btnAtelierSelect) dom.btnAtelierSelect.addEventListener("click", openAtelierModal);
    if (dom.btnAtelierGame) dom.btnAtelierGame.addEventListener("click", openAtelierModal);

    if (dom.atelierModal && dom.drawCanvas && ctx) {
      if (dom.btnAtelierClose) {
        dom.btnAtelierClose.addEventListener("click", () => {
          sound.playClick();
          closeAtelierModal();
        });
      }
      dom.atelierModal.addEventListener("click", (e) => {
        if (e.target === dom.atelierModal) closeAtelierModal();
      });

      dom.atelierTabs.forEach((tab) => {
        tab.addEventListener("click", () => {
          sound.playClick();
          saveCurrentCanvasToState();
          loadTargetIntoCanvas(tab.dataset.target);
        });
      });

      dom.colorSwatches.forEach((sw) => {
        sw.addEventListener("click", () => {
          sound.playClick();
          penColor = sw.dataset.color;
          dom.colorSwatches.forEach((s) => s.classList.toggle("active", s === sw));
        });
      });

      dom.sizeBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          sound.playClick();
          penSize = Number(btn.dataset.size);
          dom.sizeBtns.forEach((b) => b.classList.toggle("active", b === btn));
        });
      });

      dom.presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          sound.playClick();
          drawPreset(btn.dataset.preset);
        });
      });

      dom.soundBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          sound.selectedSound = btn.dataset.sound;
          sound.playCustomSound(btn.dataset.sound);
          dom.soundBtns.forEach((b) => b.classList.toggle("active", b === btn));
        });
      });

      if (dom.btnCanvasClear) {
        dom.btnCanvasClear.addEventListener("click", () => {
          sound.playClick();
          clearCanvasWhite();
        });
      }

      if (dom.btnCanvasDefault) {
        dom.btnCanvasDefault.addEventListener("click", () => {
          sound.playClick();
          if (state.activeAtelierTarget === "character") {
            state.customCharDataUrl = null;
            clearCanvasWhite();
            drawPreset("cat");
          } else {
            state.customBoxDataUrl = null;
            clearCanvasWhite();
            drawPreset("rocket");
          }
        });
      }

      if (dom.btnAtelierSave) {
        dom.btnAtelierSave.addEventListener("click", () => {
          saveCurrentCanvasToState();
          renderCharacterAppearance();
          sound.playStamp();
          closeAtelierModal();
          showGlobalToast("✨ へんしん したよ！");
        });
      }

      dom.drawCanvas.addEventListener("pointerdown", (e) => {
        drawing = true;
        lastPt = getCanvasPoint(e);
        ctx.fillStyle = penColor;
        ctx.beginPath();
        ctx.arc(lastPt.x, lastPt.y, penSize / 2, 0, Math.PI * 2);
        ctx.fill();
      });

      dom.drawCanvas.addEventListener("pointermove", (e) => {
        if (!drawing || !lastPt) return;
        const pt = getCanvasPoint(e);
        ctx.strokeStyle = penColor;
        ctx.lineWidth = penSize;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(lastPt.x, lastPt.y);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
        lastPt = pt;
      });

      window.addEventListener("pointerup", () => {
        drawing = false;
        lastPt = null;
      });
    }

    window.addEventListener("resize", () => {
      if (state.currentView === "game") {
        updateCharacterPosition(state.charPos.x, state.charPos.y);
      }
    });
  }

  // ==================== 初期化 ====================
  async function init() {
    bindEvents();
    await loadExternalData();
    loadProgress();

    const unlockParam = new URLSearchParams(window.location.search).get("unlock");
    if (unlockParam) {
      if (unlockParam === "all") {
        state.unlockAllMode = true;
      } else {
        const parsedLevel = parseInt(unlockParam, 10);
        if (Number.isFinite(parsedLevel) && parsedLevel >= 1) {
          const targetIdx = Math.min(Math.max(0, parsedLevel - 1), Math.max(0, state.levels.length - 1));
          state.unlockedLevelIndex = Math.max(state.unlockedLevelIndex, targetIdx);
        }
      }
    }
    updateUnlockToggleButton();

    showView("select");
  }

  init();
})();
