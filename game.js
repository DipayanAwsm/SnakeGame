(() => {
  "use strict";

  const STORAGE_KEY = "neonSnakeProfile_v1";
  const SECRET_PATTERN = ["up", "up", "down", "down", "left", "right", "left", "right"];

  const CONFIG = {
    admob: {
      androidBannerId: "ca-app-pub-xxxxxxxxxxxxxxxx/banner",
      androidInterstitialId: "ca-app-pub-xxxxxxxxxxxxxxxx/interstitial",
      androidRewardedId: "ca-app-pub-xxxxxxxxxxxxxxxx/rewarded",
      isTesting: true,
    },
    iap: {
      revenueCatApiKeyAndroid: "goog_xxxxxxxxxxxxx",
      removeAdsProductId: "snake.remove_ads",
      premiumSkinsProductId: "snake.premium_skins",
    },
    goldenFoodChance: 0.08,
    powerupSpawnChance: 0.25,
  };

  const DEFAULT_PROFILE = {
    highScore: 0,
    coins: 0,
    unlockedLevel: 1,
    secretUnlocked: false,
    removeAds: false,
    ownedSkins: ["neon"],
    selectedSkin: "neon",
    settings: {
      sound: true,
      music: false,
      haptic: true,
    },
    stats: {
      totalFood: 0,
      totalGolden: 0,
      totalRuns: 0,
      totalPlaySeconds: 0,
      longestSurvival: 0,
      gamesPlayedToday: 0,
      level15Cleared: false,
    },
    achievements: {},
    dailyReward: {
      lastClaimDate: "",
      streak: 0,
    },
    purchases: {
      premiumSkins: false,
    },
  };

  const SKINS = [
    { id: "neon", name: "Neon Pulse", color: "#08f7fe", accent: "#9effff", cost: 0, iap: false },
    { id: "ember", name: "Ember", color: "#ff7a18", accent: "#ffd166", cost: 220, iap: false },
    { id: "jade", name: "Jade", color: "#39ff88", accent: "#c6ffd8", cost: 350, iap: false },
    { id: "frost", name: "Frost", color: "#6ec7ff", accent: "#d1f0ff", cost: 550, iap: false },
    { id: "galaxy", name: "Galaxy", color: "#af7bff", accent: "#f2dcff", cost: 0, iap: true },
  ];

  const ACHIEVEMENTS = [
    {
      id: "survivor_2m",
      title: "2-Minute Survivor",
      hint: "Survive for 120 seconds in one run",
      rewardCoins: 40,
      check: (profile, runtimeSeconds) => Math.max(profile.stats.longestSurvival, runtimeSeconds) >= 120,
    },
    {
      id: "collector_50",
      title: "Food Collector",
      hint: "Collect 50 total food",
      rewardCoins: 30,
      check: (profile) => profile.stats.totalFood >= 50,
    },
    {
      id: "gold_hunter",
      title: "Golden Hunter",
      hint: "Collect 5 golden foods",
      rewardCoins: 50,
      check: (profile) => profile.stats.totalGolden >= 5,
    },
    {
      id: "campaign_clear",
      title: "Campaign Clear",
      hint: "Beat Level 15",
      rewardCoins: 80,
      check: (profile) => !!profile.stats.level15Cleared,
    },
    {
      id: "secret_finder",
      title: "Secret Finder",
      hint: "Unlock the hidden level",
      rewardCoins: 100,
      check: (profile) => !!profile.secretUnlocked,
    },
  ];

  function createLevels() {
    const levels = [];
    for (let id = 1; id <= 15; id += 1) {
      const speed = Math.max(72, 180 - id * 7);
      const targetFood = 6 + id * 2;
      const obstacleCount = id >= 7 ? (id - 6) * 3 : 0;
      const movingTrapCount = id >= 10 ? id - 9 : 0;
      const mazeTier = id >= 13 ? id - 12 : 0;

      levels.push({
        id,
        title: `Level ${id}`,
        speed,
        targetFood,
        obstacleCount,
        movingTrapCount,
        mazeTier,
      });
    }

    levels.push({
      id: 16,
      title: "Secret Level",
      speed: 68,
      targetFood: 22,
      obstacleCount: 18,
      movingTrapCount: 4,
      mazeTier: 3,
      secret: true,
    });

    return levels;
  }

  const LEVELS = createLevels();

  const DIRECTIONS = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
  };

  function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function pickRandom(array) {
    return array[Math.floor(Math.random() * array.length)];
  }

  function coordKey(x, y) {
    return `${x},${y}`;
  }

  function clonePoint(point) {
    return { x: point.x, y: point.y };
  }

  function toLocalDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function dateFromKey(key) {
    const [y, m, d] = key.split("-").map((num) => Number(num));
    if (!y || !m || !d) {
      return null;
    }
    return new Date(y, m - 1, d);
  }

  function dateDiffDays(a, b) {
    const left = new Date(a.getFullYear(), a.getMonth(), a.getDate());
    const right = new Date(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((right - left) / 86400000);
  }

  class SoundEngine {
    constructor(settingsProvider) {
      this.settingsProvider = settingsProvider;
      this.ctx = null;
      this.musicInterval = null;
      this.musicStep = 0;
    }

    get settings() {
      return this.settingsProvider();
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
          this.ctx = new AudioContextClass();
        }
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    tone(freq, duration = 0.08, type = "sine", gainValue = 0.04) {
      if (!this.settings.sound) {
        return;
      }
      this.ensureContext();
      if (!this.ctx) {
        return;
      }
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.value = gainValue;
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      const now = this.ctx.currentTime;
      gain.gain.setValueAtTime(gainValue, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playMove() {
      this.tone(210, 0.02, "triangle", 0.015);
    }

    playEat() {
      this.tone(520, 0.08, "square", 0.03);
    }

    playGoldenEat() {
      this.tone(700, 0.1, "sawtooth", 0.04);
      setTimeout(() => this.tone(900, 0.1, "sawtooth", 0.03), 70);
    }

    playPowerup() {
      this.tone(460, 0.1, "triangle", 0.03);
      setTimeout(() => this.tone(640, 0.11, "triangle", 0.03), 80);
    }

    playCrash() {
      this.tone(120, 0.24, "sawtooth", 0.05);
    }

    playWin() {
      this.tone(420, 0.1, "triangle", 0.03);
      setTimeout(() => this.tone(560, 0.12, "triangle", 0.03), 100);
      setTimeout(() => this.tone(720, 0.15, "triangle", 0.03), 210);
    }

    startMusic() {
      if (!this.settings.music || this.musicInterval) {
        return;
      }
      this.ensureContext();
      if (!this.ctx) {
        return;
      }
      const pattern = [196, 220, 247, 220, 247, 294, 247, 220];
      this.musicStep = 0;
      this.musicInterval = setInterval(() => {
        if (!this.settings.music) {
          this.stopMusic();
          return;
        }
        this.tone(pattern[this.musicStep % pattern.length], 0.2, "sine", 0.015);
        this.musicStep += 1;
      }, 280);
    }

    stopMusic() {
      if (this.musicInterval) {
        clearInterval(this.musicInterval);
        this.musicInterval = null;
      }
    }
  }

  class MobileServices {
    constructor(profileGetter, saveProfile, toast) {
      this.profileGetter = profileGetter;
      this.saveProfile = saveProfile;
      this.toast = toast;
      this.interstitialCooldown = 0;

      this.capacitor = window.Capacitor || null;
      this.plugins = this.capacitor?.Plugins || null;
      this.admob = this.plugins?.AdMob || null;
      this.purchases = this.plugins?.Purchases || this.plugins?.RevenueCat || null;
      this.isNative = Boolean(this.capacitor?.isNativePlatform && this.capacitor.isNativePlatform());
      this.adsInitialized = false;
      this.purchasesInitialized = false;
    }

    async init() {
      await this.initAds();
      await this.initPurchases();
      if (!this.profileGetter().removeAds) {
        await this.showBanner();
      }
    }

    async initAds() {
      if (!this.admob || this.adsInitialized || this.profileGetter().removeAds) {
        return;
      }

      try {
        if (this.admob.initialize) {
          await this.admob.initialize({
            initializeForTesting: CONFIG.admob.isTesting,
            requestTrackingAuthorization: false,
          });
        }
        this.adsInitialized = true;
      } catch (err) {
        console.warn("AdMob init failed", err);
      }
    }

    async showBanner() {
      if (this.profileGetter().removeAds) {
        return;
      }

      const spacer = document.getElementById("bannerSpacer");
      if (spacer) {
        spacer.style.minHeight = "58px";
      }

      if (!this.admob?.showBanner) {
        return;
      }

      try {
        await this.admob.showBanner({
          adId: CONFIG.admob.androidBannerId,
          adSize: "BANNER",
          position: "BOTTOM_CENTER",
          margin: 0,
          isTesting: CONFIG.admob.isTesting,
        });
      } catch (err) {
        console.warn("Banner ad failed", err);
      }
    }

    async hideBanner() {
      const spacer = document.getElementById("bannerSpacer");
      if (spacer) {
        spacer.style.minHeight = "0";
      }
      if (!this.admob?.hideBanner) {
        return;
      }
      try {
        await this.admob.hideBanner();
      } catch (err) {
        console.warn("Hide banner failed", err);
      }
    }

    async showInterstitial() {
      if (this.profileGetter().removeAds) {
        return false;
      }

      this.interstitialCooldown += 1;
      if (this.interstitialCooldown % 2 !== 0) {
        return false;
      }

      if (!this.admob) {
        return false;
      }

      try {
        if (this.admob.prepareInterstitial) {
          await this.admob.prepareInterstitial({
            adId: CONFIG.admob.androidInterstitialId,
            isTesting: CONFIG.admob.isTesting,
          });
        }
        if (this.admob.showInterstitial) {
          await this.admob.showInterstitial();
          return true;
        }
      } catch (err) {
        console.warn("Interstitial failed", err);
      }
      return false;
    }

    async showRewarded(reason = "bonus") {
      if (this.profileGetter().removeAds) {
        return true;
      }

      if (this.admob?.prepareRewardVideoAd && this.admob?.showRewardVideoAd) {
        try {
          await this.admob.prepareRewardVideoAd({
            adId: CONFIG.admob.androidRewardedId,
            isTesting: CONFIG.admob.isTesting,
          });
          await this.admob.showRewardVideoAd();
          return true;
        } catch (err) {
          console.warn("Rewarded ad failed", err);
        }
      }

      return window.confirm(`Rewarded ad unavailable in web preview. Grant ${reason} reward anyway?`);
    }

    async initPurchases() {
      if (!this.purchases || this.purchasesInitialized) {
        return;
      }

      try {
        if (this.purchases.configure) {
          await this.purchases.configure({ apiKey: CONFIG.iap.revenueCatApiKeyAndroid });
        }
        this.purchasesInitialized = true;
      } catch (err) {
        console.warn("Purchases init failed", err);
      }
    }

    async purchaseRemoveAds() {
      const success = await this.purchaseProduct(CONFIG.iap.removeAdsProductId);
      if (success) {
        const profile = this.profileGetter();
        profile.removeAds = true;
        this.saveProfile(profile);
        await this.hideBanner();
        this.toast("Ads removed permanently.");
      }
      return success;
    }

    async purchasePremiumSkins() {
      const success = await this.purchaseProduct(CONFIG.iap.premiumSkinsProductId);
      if (success) {
        const profile = this.profileGetter();
        profile.purchases.premiumSkins = true;
        if (!profile.ownedSkins.includes("galaxy")) {
          profile.ownedSkins.push("galaxy");
        }
        this.saveProfile(profile);
        this.toast("Premium skins unlocked.");
      }
      return success;
    }

    async restorePurchases() {
      if (this.purchases?.restorePurchases) {
        try {
          await this.purchases.restorePurchases();
          this.toast("Purchases restored.");
          return true;
        } catch (err) {
          console.warn("Restore failed", err);
          this.toast("Restore failed. Check logs and store setup.");
          return false;
        }
      }

      this.toast("Restore is available only in a native build.");
      return false;
    }

    async purchaseProduct(productId) {
      await this.initPurchases();

      if (this.purchases?.purchaseProduct) {
        try {
          await this.purchases.purchaseProduct({ productIdentifier: productId });
          return true;
        } catch (err) {
          console.warn("purchaseProduct failed", err);
          return false;
        }
      }

      if (this.purchases?.purchaseStoreProduct) {
        try {
          await this.purchases.purchaseStoreProduct({ productId });
          return true;
        } catch (err) {
          console.warn("purchaseStoreProduct failed", err);
          return false;
        }
      }

      if (!this.isNative) {
        return window.confirm(`IAP not connected in browser. Simulate buying ${productId}?`);
      }

      this.toast("IAP plugin not detected. Check Capacitor plugin installation.");
      return false;
    }
  }

  class SnakeGame {
    constructor() {
      this.profile = this.loadProfile();
      this.levelsById = new Map(LEVELS.map((level) => [level.id, level]));

      this.gridSize = 22;
      this.canvas = document.getElementById("gameCanvas");
      this.ctx = this.canvas.getContext("2d");
      this.boardWrap = document.getElementById("boardWrap");

      this.currentLevelId = 1;
      this.currentLevel = this.levelsById.get(1);
      this.baseStepMs = this.currentLevel.speed;
      this.stepMs = this.baseStepMs;

      this.snake = [];
      this.direction = "right";
      this.nextDirection = "right";
      this.food = null;
      this.powerupItem = null;
      this.staticObstacles = [];
      this.movingTraps = [];
      this.mazeWalls = [];
      this.particles = [];

      this.score = 0;
      this.foodsEatenInLevel = 0;
      this.runStartedAt = 0;
      this.runDurationSeconds = 0;
      this.pendingDoubleReward = 0;
      this.canRevive = false;
      this.revivedThisRun = false;
      this.safeSnapshot = null;

      this.activePowerups = {
        slowUntil: 0,
        magnetUntil: 0,
        shield: 0,
      };

      this.running = false;
      this.paused = false;
      this.frameId = null;
      this.lastFrameTime = 0;
      this.accumulator = 0;
      this.stepCounter = 0;
      this.visualTick = 0;

      this.swipeStart = null;
      this.inputHistory = [];
      this.toastTimer = null;

      this.ui = this.cacheUi();
      this.sound = new SoundEngine(() => this.profile.settings);
      this.mobileServices = new MobileServices(
        () => this.profile,
        (nextProfile) => {
          this.profile = nextProfile;
          this.saveProfile();
          this.refreshStaticUi();
        },
        (msg) => this.showToast(msg)
      );

      this.bindEvents();
      this.resizeCanvas();
      this.handleDailyReward();
      this.refreshStaticUi();
      this.showScreen("home");

      this.mobileServices.init().catch((err) => {
        console.warn("Mobile services init error", err);
      });
    }

    cacheUi() {
      return {
        screens: {
          home: document.getElementById("homeScreen"),
          levels: document.getElementById("levelsScreen"),
          shop: document.getElementById("shopScreen"),
          settings: document.getElementById("settingsScreen"),
          game: document.getElementById("gameScreen"),
        },
        playBtn: document.getElementById("playBtn"),
        levelsBtn: document.getElementById("levelsBtn"),
        shopBtn: document.getElementById("shopBtn"),
        settingsBtn: document.getElementById("settingsBtn"),
        homeFromGameBtn: document.getElementById("homeFromGameBtn"),

        highScoreLabel: document.getElementById("highScoreLabel"),
        coinLabel: document.getElementById("coinLabel"),

        levelGrid: document.getElementById("levelGrid"),
        skinGrid: document.getElementById("skinGrid"),
        achievementList: document.getElementById("achievementList"),

        soundToggle: document.getElementById("soundToggle"),
        musicToggle: document.getElementById("musicToggle"),
        hapticToggle: document.getElementById("hapticToggle"),

        removeAdsBtn: document.getElementById("removeAdsBtn"),
        premiumSkinBtn: document.getElementById("premiumSkinBtn"),
        restorePurchasesBtn: document.getElementById("restorePurchasesBtn"),

        hudLevel: document.getElementById("hudLevel"),
        hudScore: document.getElementById("hudScore"),
        hudTarget: document.getElementById("hudTarget"),
        hudHigh: document.getElementById("hudHigh"),

        pauseBtn: document.getElementById("pauseBtn"),
        resumeBtn: document.getElementById("resumeBtn"),
        pauseOverlay: document.getElementById("pauseOverlay"),
        powerupHud: document.getElementById("powerupHud"),

        gameOverPanel: document.getElementById("gameOverPanel"),
        levelCompletePanel: document.getElementById("levelCompletePanel"),
        finalScore: document.getElementById("finalScore"),
        finalLevel: document.getElementById("finalLevel"),
        completedLevel: document.getElementById("completedLevel"),

        retryBtn: document.getElementById("retryBtn"),
        extraLifeBtn: document.getElementById("extraLifeBtn"),
        nextLevelBtn: document.getElementById("nextLevelBtn"),
        doubleRewardBtn: document.getElementById("doubleRewardBtn"),

        toast: document.getElementById("toast"),
        dailyRewardPanel: document.getElementById("dailyRewardPanel"),
        dailyRewardText: document.getElementById("dailyRewardText"),
        dailyRewardClose: document.getElementById("dailyRewardClose"),
      };
    }

    bindEvents() {
      const ui = this.ui;

      ui.playBtn.addEventListener("click", () => {
        const startLevel = this.profile.unlockedLevel > 15 ? 15 : this.profile.unlockedLevel;
        this.startLevel(startLevel);
      });
      ui.levelsBtn.addEventListener("click", () => this.showScreen("levels"));
      ui.shopBtn.addEventListener("click", () => this.showScreen("shop"));
      ui.settingsBtn.addEventListener("click", () => this.showScreen("settings"));

      ui.homeFromGameBtn.addEventListener("click", () => {
        this.stopGameLoop();
        this.running = false;
        this.sound.stopMusic();
        this.hideResultPanels();
        this.showScreen("home");
        this.mobileServices.showBanner();
      });

      document.querySelectorAll("[data-back='home']").forEach((btn) => {
        btn.addEventListener("click", () => this.showScreen("home"));
      });

      ui.pauseBtn.addEventListener("click", () => this.pauseGame());
      ui.resumeBtn.addEventListener("click", () => this.resumeGame());

      ui.retryBtn.addEventListener("click", () => this.startLevel(this.currentLevelId));
      ui.extraLifeBtn.addEventListener("click", async () => {
        if (!this.canRevive) {
          this.showToast("Extra life already used.");
          return;
        }
        const granted = await this.mobileServices.showRewarded("an extra life");
        if (granted) {
          this.revive();
        }
      });

      ui.nextLevelBtn.addEventListener("click", () => {
        if (this.currentLevelId === 16) {
          this.hideResultPanels();
          this.showScreen("home");
          return;
        }
        let nextLevelId = this.currentLevelId + 1;
        if (this.currentLevelId === 15 && !this.profile.secretUnlocked) {
          this.showScreen("home");
          this.hideResultPanels();
          return;
        }
        if (!this.levelsById.has(nextLevelId)) {
          nextLevelId = this.currentLevelId;
        }
        this.startLevel(nextLevelId);
      });

      ui.doubleRewardBtn.addEventListener("click", async () => {
        if (!this.pendingDoubleReward) {
          return;
        }
        const granted = await this.mobileServices.showRewarded("double level coins");
        if (!granted) {
          return;
        }
        this.profile.coins += this.pendingDoubleReward;
        this.saveProfile();
        this.refreshStaticUi();
        this.showToast(`Bonus +${this.pendingDoubleReward} coins`);
        this.pendingDoubleReward = 0;
      });

      ui.removeAdsBtn.addEventListener("click", async () => {
        if (this.profile.removeAds) {
          this.showToast("Ads are already removed.");
          return;
        }
        await this.mobileServices.purchaseRemoveAds();
        this.refreshStaticUi();
      });

      ui.premiumSkinBtn.addEventListener("click", async () => {
        await this.mobileServices.purchasePremiumSkins();
        this.refreshStaticUi();
        this.renderShop();
      });

      ui.restorePurchasesBtn.addEventListener("click", async () => {
        await this.mobileServices.restorePurchases();
      });

      ui.soundToggle.addEventListener("change", (event) => {
        this.profile.settings.sound = !!event.target.checked;
        this.saveProfile();
      });
      ui.musicToggle.addEventListener("change", (event) => {
        this.profile.settings.music = !!event.target.checked;
        if (this.profile.settings.music && this.running) {
          this.sound.startMusic();
        } else {
          this.sound.stopMusic();
        }
        this.saveProfile();
      });
      ui.hapticToggle.addEventListener("change", (event) => {
        this.profile.settings.haptic = !!event.target.checked;
        this.saveProfile();
      });

      document.querySelectorAll(".ctrl-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.setDirection(btn.dataset.dir);
        });
      });

      this.boardWrap.addEventListener("touchstart", (event) => {
        const touch = event.changedTouches[0];
        this.swipeStart = { x: touch.clientX, y: touch.clientY };
      });

      this.boardWrap.addEventListener("touchend", (event) => {
        if (!this.swipeStart) {
          return;
        }
        const touch = event.changedTouches[0];
        const dx = touch.clientX - this.swipeStart.x;
        const dy = touch.clientY - this.swipeStart.y;
        const absX = Math.abs(dx);
        const absY = Math.abs(dy);
        const threshold = 18;

        if (Math.max(absX, absY) > threshold) {
          if (absX > absY) {
            this.setDirection(dx > 0 ? "right" : "left");
          } else {
            this.setDirection(dy > 0 ? "down" : "up");
          }
        }
        this.swipeStart = null;
      });

      window.addEventListener("keydown", (event) => {
        switch (event.key) {
          case "ArrowUp":
          case "w":
          case "W":
            this.setDirection("up");
            break;
          case "ArrowDown":
          case "s":
          case "S":
            this.setDirection("down");
            break;
          case "ArrowLeft":
          case "a":
          case "A":
            this.setDirection("left");
            break;
          case "ArrowRight":
          case "d":
          case "D":
            this.setDirection("right");
            break;
          case " ":
            if (this.running) {
              if (this.paused) {
                this.resumeGame();
              } else {
                this.pauseGame();
              }
            }
            break;
          default:
            break;
        }
      });

      window.addEventListener("resize", () => this.resizeCanvas());

      ui.dailyRewardClose.addEventListener("click", () => {
        ui.dailyRewardPanel.classList.add("hidden");
      });
    }

    loadProfile() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
          return JSON.parse(JSON.stringify(DEFAULT_PROFILE));
        }
        const parsed = JSON.parse(raw);

        return {
          ...JSON.parse(JSON.stringify(DEFAULT_PROFILE)),
          ...parsed,
          settings: {
            ...DEFAULT_PROFILE.settings,
            ...(parsed.settings || {}),
          },
          stats: {
            ...DEFAULT_PROFILE.stats,
            ...(parsed.stats || {}),
          },
          achievements: {
            ...DEFAULT_PROFILE.achievements,
            ...(parsed.achievements || {}),
          },
          dailyReward: {
            ...DEFAULT_PROFILE.dailyReward,
            ...(parsed.dailyReward || {}),
          },
          purchases: {
            ...DEFAULT_PROFILE.purchases,
            ...(parsed.purchases || {}),
          },
        };
      } catch (err) {
        console.warn("Failed to load profile", err);
        return JSON.parse(JSON.stringify(DEFAULT_PROFILE));
      }
    }

    saveProfile() {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.profile));
    }

    handleDailyReward() {
      const today = new Date();
      const todayKey = toLocalDateKey(today);
      const lastClaim = this.profile.dailyReward.lastClaimDate;

      if (lastClaim === todayKey) {
        return;
      }

      let streak = 1;
      if (lastClaim) {
        const lastDate = dateFromKey(lastClaim);
        if (lastDate) {
          const diff = dateDiffDays(lastDate, today);
          if (diff === 1) {
            streak = this.profile.dailyReward.streak + 1;
          }
        }
      }

      this.profile.dailyReward.streak = streak;
      this.profile.dailyReward.lastClaimDate = todayKey;

      const reward = 20 + (streak - 1) * 5;
      this.profile.coins += reward;
      this.saveProfile();

      this.ui.dailyRewardText.textContent = `Day ${streak} streak: +${reward} coins`;
      this.ui.dailyRewardPanel.classList.remove("hidden");
    }

    refreshStaticUi() {
      this.ui.highScoreLabel.textContent = this.profile.highScore;
      this.ui.coinLabel.textContent = this.profile.coins;
      this.ui.hudHigh.textContent = this.profile.highScore;

      this.ui.soundToggle.checked = !!this.profile.settings.sound;
      this.ui.musicToggle.checked = !!this.profile.settings.music;
      this.ui.hapticToggle.checked = !!this.profile.settings.haptic;

      this.ui.removeAdsBtn.textContent = this.profile.removeAds ? "Ads Removed" : "Remove Ads (IAP)";
      this.ui.removeAdsBtn.disabled = this.profile.removeAds;

      this.renderLevelGrid();
      this.renderShop();
      this.renderAchievements();
    }

    renderLevelGrid() {
      this.ui.levelGrid.innerHTML = "";

      LEVELS.forEach((level) => {
        if (level.id === 16 && !this.profile.secretUnlocked) {
          const lockedSecretBtn = document.createElement("button");
          lockedSecretBtn.className = "level-btn locked";
          lockedSecretBtn.textContent = "?";
          lockedSecretBtn.disabled = true;
          this.ui.levelGrid.appendChild(lockedSecretBtn);
          return;
        }

        const unlocked =
          level.id === 16 ? this.profile.secretUnlocked : level.id <= this.profile.unlockedLevel;
        const button = document.createElement("button");
        button.className = `level-btn ${unlocked ? "" : "locked"}`;
        button.textContent = level.id === 16 ? "S" : String(level.id);
        button.disabled = !unlocked;
        button.title = level.title;

        if (unlocked) {
          button.addEventListener("click", () => this.startLevel(level.id));
        }

        this.ui.levelGrid.appendChild(button);
      });
    }

    renderShop() {
      this.ui.skinGrid.innerHTML = "";

      SKINS.forEach((skin) => {
        const owned = this.profile.ownedSkins.includes(skin.id);
        const isPremiumOwned = skin.id !== "galaxy" || this.profile.purchases.premiumSkins;
        const card = document.createElement("div");
        card.className = "skin-card";

        const preview = document.createElement("div");
        preview.className = "skin-preview";
        preview.style.background = `linear-gradient(90deg, ${skin.color}, ${skin.accent})`;

        const name = document.createElement("strong");
        name.textContent = skin.name;

        const action = document.createElement("button");
        action.className = "menu-btn";

        if (skin.iap && !isPremiumOwned) {
          action.textContent = "Premium Pack";
          action.addEventListener("click", () => this.showToast("Use 'Buy Premium Skins (IAP)' below."));
        } else if (owned) {
          action.textContent = this.profile.selectedSkin === skin.id ? "Equipped" : "Equip";
          action.disabled = this.profile.selectedSkin === skin.id;
          action.addEventListener("click", () => {
            this.profile.selectedSkin = skin.id;
            this.saveProfile();
            this.renderShop();
            this.showToast(`${skin.name} equipped.`);
          });
        } else {
          action.textContent = `${skin.cost} Coins`;
          action.disabled = this.profile.coins < skin.cost;
          action.addEventListener("click", () => this.buySkin(skin));
        }

        card.appendChild(preview);
        card.appendChild(name);
        card.appendChild(action);
        this.ui.skinGrid.appendChild(card);
      });
    }

    buySkin(skin) {
      if (skin.iap) {
        this.showToast("This skin requires premium skin IAP.");
        return;
      }
      if (this.profile.coins < skin.cost) {
        this.showToast("Not enough coins.");
        return;
      }
      this.profile.coins -= skin.cost;
      this.profile.ownedSkins.push(skin.id);
      this.profile.selectedSkin = skin.id;
      this.saveProfile();
      this.refreshStaticUi();
      this.showToast(`${skin.name} unlocked.`);
    }

    renderAchievements() {
      this.ui.achievementList.innerHTML = "";

      ACHIEVEMENTS.forEach((achievement) => {
        const unlocked = !!this.profile.achievements[achievement.id];
        const item = document.createElement("div");
        item.className = `achievement-item ${unlocked ? "unlocked" : ""}`;

        const text = document.createElement("span");
        text.textContent = unlocked ? achievement.title : achievement.hint;

        const state = document.createElement("strong");
        state.textContent = unlocked ? "Done" : "Locked";

        item.appendChild(text);
        item.appendChild(state);
        this.ui.achievementList.appendChild(item);
      });
    }

    showScreen(screenKey) {
      Object.entries(this.ui.screens).forEach(([key, screen]) => {
        if (screen) {
          screen.classList.toggle("active", key === screenKey);
        }
      });
      this.ui.homeFromGameBtn.style.display = screenKey === "game" ? "inline-block" : "none";

      if (screenKey === "game") {
        this.mobileServices.hideBanner();
      } else if (!this.profile.removeAds) {
        this.mobileServices.showBanner();
      }
    }

    resizeCanvas() {
      const wrapWidth = this.boardWrap.clientWidth;
      const size = Math.max(260, Math.min(460, wrapWidth));
      this.canvas.width = size;
      this.canvas.height = size;
    }

    startLevel(levelId) {
      const level = this.levelsById.get(levelId);
      if (!level) {
        this.showToast("Invalid level.");
        return;
      }

      if (levelId !== 16 && levelId > this.profile.unlockedLevel) {
        this.showToast("Level is locked.");
        return;
      }

      if (levelId === 16 && !this.profile.secretUnlocked) {
        this.showToast("Secret level is locked.");
        return;
      }

      this.showScreen("game");
      this.hideResultPanels();

      this.currentLevelId = levelId;
      this.currentLevel = level;
      this.baseStepMs = level.speed;
      this.stepMs = level.speed;
      this.running = true;
      this.paused = false;
      this.revivedThisRun = false;
      this.canRevive = true;
      this.pendingDoubleReward = 0;
      this.score = 0;
      this.foodsEatenInLevel = 0;
      this.runStartedAt = performance.now();
      this.runDurationSeconds = 0;
      this.lastFrameTime = 0;
      this.accumulator = 0;
      this.stepCounter = 0;
      this.visualTick = 0;
      this.inputHistory = [];
      this.activePowerups = { slowUntil: 0, magnetUntil: 0, shield: 0 };
      this.powerupItem = null;
      this.particles = [];

      this.initSnake();
      this.createLevelGeometry(level);
      this.placeFood();
      this.snapshotSafeState();
      this.updateHud();
      this.updatePowerupHud();

      if (this.profile.settings.music) {
        this.sound.startMusic();
      }
      this.sound.ensureContext();

      this.stopGameLoop();
      this.frameId = requestAnimationFrame((ts) => this.loop(ts));
    }

    initSnake() {
      const center = Math.floor(this.gridSize / 2);
      this.snake = [
        { x: center - 1, y: center },
        { x: center - 2, y: center },
        { x: center - 3, y: center },
      ];
      this.direction = "right";
      this.nextDirection = "right";
    }

    createLevelGeometry(level) {
      this.mazeWalls = this.buildMaze(level.mazeTier);
      this.staticObstacles = [];
      this.movingTraps = [];

      const blocked = new Set(this.mazeWalls.map((cell) => coordKey(cell.x, cell.y)));
      this.snake.forEach((segment) => blocked.add(coordKey(segment.x, segment.y)));

      for (let i = 0; i < level.obstacleCount; i += 1) {
        const point = this.findFreeCell(blocked);
        blocked.add(coordKey(point.x, point.y));
        this.staticObstacles.push(point);
      }

      for (let i = 0; i < level.movingTrapCount; i += 1) {
        const point = this.findFreeCell(blocked);
        blocked.add(coordKey(point.x, point.y));
        this.movingTraps.push({
          x: point.x,
          y: point.y,
          dx: Math.random() > 0.5 ? 1 : -1,
          dy: Math.random() > 0.5 ? 1 : -1,
        });
      }
    }

    buildMaze(mazeTier) {
      if (!mazeTier) {
        return [];
      }
      const walls = [];
      const middle = Math.floor(this.gridSize / 2);

      if (mazeTier >= 1) {
        for (let y = 3; y < this.gridSize - 3; y += 1) {
          if (y === middle || y === middle - 1) {
            continue;
          }
          walls.push({ x: middle - 3, y });
          walls.push({ x: middle + 3, y });
        }
      }

      if (mazeTier >= 2) {
        for (let x = 4; x < this.gridSize - 4; x += 1) {
          if (x === middle || x === middle - 1 || x === middle + 1) {
            continue;
          }
          walls.push({ x, y: middle - 4 });
          walls.push({ x, y: middle + 4 });
        }
      }

      if (mazeTier >= 3) {
        for (let y = 2; y < this.gridSize - 2; y += 2) {
          walls.push({ x: 2, y });
          walls.push({ x: this.gridSize - 3, y: y + 1 });
        }
      }

      return walls.filter((cell) => !(cell.x < 0 || cell.y < 0 || cell.x >= this.gridSize || cell.y >= this.gridSize));
    }

    findFreeCell(blockedSet = null) {
      const blocked = blockedSet || this.buildBlockedSet(true, true, true, true);
      for (let attempt = 0; attempt < 2000; attempt += 1) {
        const x = randomInt(0, this.gridSize - 1);
        const y = randomInt(0, this.gridSize - 1);
        if (!blocked.has(coordKey(x, y))) {
          return { x, y };
        }
      }
      return { x: 1, y: 1 };
    }

    placeFood() {
      const blocked = this.buildBlockedSet(true, true, true, true);
      const point = this.findFreeCell(blocked);
      const isGolden = Math.random() < CONFIG.goldenFoodChance;
      this.food = {
        x: point.x,
        y: point.y,
        golden: isGolden,
        pulse: 0,
      };
    }

    maybeSpawnPowerup() {
      if (this.powerupItem || Math.random() > CONFIG.powerupSpawnChance) {
        return;
      }

      const blocked = this.buildBlockedSet(true, true, true, true);
      blocked.add(coordKey(this.food.x, this.food.y));
      const point = this.findFreeCell(blocked);
      const type = pickRandom(["slow", "shield", "magnet"]);
      this.powerupItem = {
        x: point.x,
        y: point.y,
        type,
        createdAt: performance.now(),
      };
    }

    buildBlockedSet(includeSnake, includeStatic, includeTraps, includeMaze) {
      const set = new Set();
      if (includeSnake) {
        this.snake.forEach((segment) => set.add(coordKey(segment.x, segment.y)));
      }
      if (includeStatic) {
        this.staticObstacles.forEach((cell) => set.add(coordKey(cell.x, cell.y)));
      }
      if (includeTraps) {
        this.movingTraps.forEach((trap) => set.add(coordKey(trap.x, trap.y)));
      }
      if (includeMaze) {
        this.mazeWalls.forEach((cell) => set.add(coordKey(cell.x, cell.y)));
      }
      return set;
    }

    setDirection(dir) {
      if (!this.running || this.paused) {
        return;
      }
      if (!DIRECTIONS[dir]) {
        return;
      }

      const opposite =
        (this.direction === "up" && dir === "down") ||
        (this.direction === "down" && dir === "up") ||
        (this.direction === "left" && dir === "right") ||
        (this.direction === "right" && dir === "left");
      if (opposite) {
        return;
      }

      this.nextDirection = dir;
      this.recordSecretInput(dir);
      this.triggerHaptic(8);
    }

    recordSecretInput(dir) {
      this.inputHistory.push(dir);
      if (this.inputHistory.length > SECRET_PATTERN.length) {
        this.inputHistory.shift();
      }

      if (this.profile.secretUnlocked) {
        return;
      }

      const matched = SECRET_PATTERN.every((expected, index) => this.inputHistory[index] === expected);
      if (matched) {
        this.profile.secretUnlocked = true;
        this.saveProfile();
        this.refreshStaticUi();
        this.showToast("Secret level unlocked.");
        this.checkAchievements();
      }
    }

    pauseGame() {
      if (!this.running || this.paused) {
        return;
      }
      this.paused = true;
      this.ui.pauseOverlay.classList.remove("hidden");
      this.ui.pauseBtn.classList.add("hidden");
      this.ui.resumeBtn.classList.remove("hidden");
      this.sound.stopMusic();
    }

    resumeGame() {
      if (!this.running || !this.paused) {
        return;
      }
      this.paused = false;
      this.ui.pauseOverlay.classList.add("hidden");
      this.ui.pauseBtn.classList.remove("hidden");
      this.ui.resumeBtn.classList.add("hidden");
      this.lastFrameTime = 0;
      if (this.profile.settings.music) {
        this.sound.startMusic();
      }
      if (!this.frameId) {
        this.frameId = requestAnimationFrame((ts) => this.loop(ts));
      }
    }

    loop(timestamp) {
      if (!this.running) {
        this.frameId = null;
        return;
      }

      if (!this.lastFrameTime) {
        this.lastFrameTime = timestamp;
      }
      const delta = timestamp - this.lastFrameTime;
      this.lastFrameTime = timestamp;

      if (!this.paused) {
        this.accumulator += delta;

        const now = performance.now();
        this.stepMs = this.baseStepMs;
        if (this.activePowerups.slowUntil > now) {
          this.stepMs = Math.round(this.baseStepMs * 1.55);
        }

        while (this.accumulator >= this.stepMs) {
          this.updateStep();
          this.accumulator -= this.stepMs;
          if (!this.running) {
            break;
          }
        }

        this.runDurationSeconds = (performance.now() - this.runStartedAt) / 1000;
      }

      this.visualTick += delta;
      this.draw();

      this.frameId = requestAnimationFrame((ts) => this.loop(ts));
    }

    updateStep() {
      this.stepCounter += 1;
      this.direction = this.nextDirection;

      const move = DIRECTIONS[this.direction];
      const head = this.snake[0];
      const newHead = { x: head.x + move.x, y: head.y + move.y };

      const magnetActive = this.activePowerups.magnetUntil > performance.now();
      const canMagnetCollect = magnetActive && this.food && this.distance(newHead, this.food) <= 2;
      const eatsFood = this.food && (newHead.x === this.food.x && newHead.y === this.food.y);
      const willEat = eatsFood || canMagnetCollect;

      const collisionType = this.detectCollision(newHead, willEat);
      if (collisionType) {
        if (this.activePowerups.shield > 0) {
          this.activePowerups.shield -= 1;
          this.showToast("Shield blocked a hit.");
          this.sound.playPowerup();
          this.triggerHaptic(22);
          this.updatePowerupHud();
          return;
        }
        this.onGameOver(collisionType);
        return;
      }

      this.snapshotSafeState();
      this.snake.unshift(newHead);

      if (willEat) {
        this.consumeFood();
      } else {
        this.snake.pop();
      }

      if (this.powerupItem && newHead.x === this.powerupItem.x && newHead.y === this.powerupItem.y) {
        this.activatePowerup(this.powerupItem.type);
        this.powerupItem = null;
      }

      if (this.powerupItem && performance.now() - this.powerupItem.createdAt > 12000) {
        this.powerupItem = null;
      }

      this.updateMovingTraps();
      this.cleanExpiredPowerups();
      this.updateHud();

      if (this.foodsEatenInLevel >= this.currentLevel.targetFood) {
        this.onLevelComplete();
      }

      this.sound.playMove();
    }

    consumeFood() {
      const isGolden = !!this.food.golden;
      const basePoints = 10 + this.currentLevelId * 2;
      const points = isGolden ? basePoints * 5 : basePoints;
      const coinGain = isGolden ? 8 : 2;

      this.score += points;
      this.foodsEatenInLevel += 1;
      this.profile.coins += coinGain;
      this.profile.stats.totalFood += 1;
      if (isGolden) {
        this.profile.stats.totalGolden += 1;
      }

      this.spawnEatParticles(this.food, isGolden);
      this.placeFood();
      this.maybeSpawnPowerup();

      if (isGolden) {
        this.showToast("Golden food x5 score");
        this.sound.playGoldenEat();
        this.triggerHaptic(18);
      } else {
        this.sound.playEat();
      }

      if (this.score > this.profile.highScore) {
        this.profile.highScore = this.score;
      }

      this.checkAchievements();
      this.saveProfile();
      this.refreshStaticUi();
    }

    activatePowerup(type) {
      const now = performance.now();
      if (type === "slow") {
        this.activePowerups.slowUntil = now + 9000;
        this.showToast("Slow Motion activated");
      } else if (type === "shield") {
        this.activePowerups.shield = 1;
        this.showToast("Shield ready");
      } else if (type === "magnet") {
        this.activePowerups.magnetUntil = now + 9000;
        this.showToast("Magnet active");
      }
      this.sound.playPowerup();
      this.triggerHaptic(16);
      this.updatePowerupHud();
    }

    cleanExpiredPowerups() {
      const now = performance.now();
      if (this.activePowerups.slowUntil && this.activePowerups.slowUntil < now) {
        this.activePowerups.slowUntil = 0;
      }
      if (this.activePowerups.magnetUntil && this.activePowerups.magnetUntil < now) {
        this.activePowerups.magnetUntil = 0;
      }
      this.updatePowerupHud();
    }

    updatePowerupHud() {
      const parts = [];
      const now = performance.now();

      if (this.activePowerups.slowUntil > now) {
        parts.push(`Slow ${Math.ceil((this.activePowerups.slowUntil - now) / 1000)}s`);
      }
      if (this.activePowerups.magnetUntil > now) {
        parts.push(`Magnet ${Math.ceil((this.activePowerups.magnetUntil - now) / 1000)}s`);
      }
      if (this.activePowerups.shield > 0) {
        parts.push("Shield 1 hit");
      }

      this.ui.powerupHud.innerHTML = "";
      parts.forEach((text) => {
        const chip = document.createElement("span");
        chip.className = "power-chip";
        chip.textContent = text;
        this.ui.powerupHud.appendChild(chip);
      });
    }

    distance(a, b) {
      return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    }

    detectCollision(head, willEat) {
      if (head.x < 0 || head.y < 0 || head.x >= this.gridSize || head.y >= this.gridSize) {
        return "wall";
      }

      const selfLengthToCheck = this.snake.length - (willEat ? 0 : 1);
      for (let i = 0; i < selfLengthToCheck; i += 1) {
        if (this.snake[i].x === head.x && this.snake[i].y === head.y) {
          return "self";
        }
      }

      for (const obstacle of this.staticObstacles) {
        if (obstacle.x === head.x && obstacle.y === head.y) {
          return "obstacle";
        }
      }

      for (const wall of this.mazeWalls) {
        if (wall.x === head.x && wall.y === head.y) {
          return "maze";
        }
      }

      for (const trap of this.movingTraps) {
        if (trap.x === head.x && trap.y === head.y) {
          return "trap";
        }
      }

      return "";
    }

    updateMovingTraps() {
      if (!this.movingTraps.length || this.stepCounter % 2 !== 0) {
        return;
      }

      const staticBlocked = this.buildBlockedSet(false, true, false, true);

      this.movingTraps.forEach((trap) => {
        let nx = trap.x + trap.dx;
        let ny = trap.y + trap.dy;

        const invalid =
          nx < 0 ||
          ny < 0 ||
          nx >= this.gridSize ||
          ny >= this.gridSize ||
          staticBlocked.has(coordKey(nx, ny));

        if (invalid) {
          if (Math.random() > 0.5) {
            trap.dx *= -1;
          } else {
            trap.dy *= -1;
          }
          nx = trap.x + trap.dx;
          ny = trap.y + trap.dy;
        }

        if (
          nx >= 0 &&
          ny >= 0 &&
          nx < this.gridSize &&
          ny < this.gridSize &&
          !staticBlocked.has(coordKey(nx, ny))
        ) {
          trap.x = nx;
          trap.y = ny;
        }

        if (this.snake[0] && this.snake[0].x === trap.x && this.snake[0].y === trap.y) {
          if (this.activePowerups.shield > 0) {
            this.activePowerups.shield -= 1;
            this.updatePowerupHud();
          } else {
            this.onGameOver("trap");
          }
        }
      });
    }

    snapshotSafeState() {
      this.safeSnapshot = {
        snake: this.snake.map((segment) => clonePoint(segment)),
        direction: this.direction,
        nextDirection: this.nextDirection,
        food: this.food ? { ...this.food } : null,
        powerupItem: this.powerupItem ? { ...this.powerupItem } : null,
        score: this.score,
        foodsEatenInLevel: this.foodsEatenInLevel,
      };
    }

    revive() {
      if (!this.safeSnapshot || !this.canRevive) {
        return;
      }
      this.snake = this.safeSnapshot.snake.map((segment) => clonePoint(segment));
      this.direction = this.safeSnapshot.direction;
      this.nextDirection = this.safeSnapshot.nextDirection;
      this.food = this.safeSnapshot.food ? { ...this.safeSnapshot.food } : this.food;
      this.powerupItem = this.safeSnapshot.powerupItem ? { ...this.safeSnapshot.powerupItem } : null;
      this.score = this.safeSnapshot.score;
      this.foodsEatenInLevel = this.safeSnapshot.foodsEatenInLevel;
      this.activePowerups.shield = 1;

      this.running = true;
      this.paused = false;
      this.canRevive = false;
      this.revivedThisRun = true;
      this.hideResultPanels();
      this.updateHud();
      this.updatePowerupHud();
      this.showToast("Extra life activated");
      this.sound.playPowerup();

      this.stopGameLoop();
      this.lastFrameTime = 0;
      this.accumulator = 0;
      this.frameId = requestAnimationFrame((ts) => this.loop(ts));
    }

    async onGameOver(reason) {
      if (!this.running) {
        return;
      }

      this.running = false;
      this.stopGameLoop();
      this.sound.playCrash();
      this.sound.stopMusic();

      this.profile.stats.totalRuns += 1;
      this.profile.stats.totalPlaySeconds += Math.round(this.runDurationSeconds);
      this.profile.stats.longestSurvival = Math.max(
        this.profile.stats.longestSurvival,
        Math.floor(this.runDurationSeconds)
      );

      if (this.score > this.profile.highScore) {
        this.profile.highScore = this.score;
      }

      this.checkAchievements();
      this.saveProfile();
      this.refreshStaticUi();

      this.ui.finalScore.textContent = this.score;
      this.ui.finalLevel.textContent = this.currentLevelId;
      this.ui.gameOverPanel.classList.remove("hidden");
      this.ui.extraLifeBtn.disabled = !this.canRevive || this.revivedThisRun;
      this.showToast(`Game over (${reason})`);

      await this.mobileServices.showInterstitial();
    }

    async onLevelComplete() {
      if (!this.running) {
        return;
      }
      this.running = false;
      this.stopGameLoop();
      this.sound.playWin();
      this.sound.stopMusic();

      const completionReward = this.currentLevelId * 15 + this.foodsEatenInLevel * 4;
      this.profile.coins += completionReward;
      this.pendingDoubleReward = completionReward;

      if (this.currentLevelId < 15 && this.profile.unlockedLevel < this.currentLevelId + 1) {
        this.profile.unlockedLevel = this.currentLevelId + 1;
      }

      if (this.currentLevelId === 15) {
        this.profile.unlockedLevel = Math.max(this.profile.unlockedLevel, 15);
        this.profile.stats.level15Cleared = true;
      }

      if (this.score > this.profile.highScore) {
        this.profile.highScore = this.score;
      }

      this.profile.stats.totalPlaySeconds += Math.round(this.runDurationSeconds);
      this.checkAchievements();
      this.saveProfile();
      this.refreshStaticUi();

      this.ui.completedLevel.textContent = this.currentLevelId;
      this.ui.levelCompletePanel.classList.remove("hidden");
      this.showToast(`Level clear +${completionReward} coins`);

      await this.mobileServices.showInterstitial();
    }

    hideResultPanels() {
      this.ui.gameOverPanel.classList.add("hidden");
      this.ui.levelCompletePanel.classList.add("hidden");
    }

    updateHud() {
      this.ui.hudLevel.textContent = this.currentLevelId;
      this.ui.hudScore.textContent = this.score;
      this.ui.hudTarget.textContent = `${this.foodsEatenInLevel}/${this.currentLevel.targetFood}`;
      this.ui.hudHigh.textContent = this.profile.highScore;
    }

    checkAchievements() {
      ACHIEVEMENTS.forEach((achievement) => {
        if (this.profile.achievements[achievement.id]) {
          return;
        }
        const unlocked = achievement.check(this.profile, this.runDurationSeconds);
        if (!unlocked) {
          return;
        }

        this.profile.achievements[achievement.id] = {
          unlockedAt: new Date().toISOString(),
        };
        this.profile.coins += achievement.rewardCoins;
        this.showToast(`Achievement: ${achievement.title} (+${achievement.rewardCoins})`);
      });
      this.saveProfile();
      this.renderAchievements();
    }

    triggerHaptic(durationMs = 10) {
      if (!this.profile.settings.haptic) {
        return;
      }
      if (navigator.vibrate) {
        navigator.vibrate(durationMs);
      }
      const haptics = window.Capacitor?.Plugins?.Haptics;
      if (haptics?.impact) {
        haptics.impact({ style: "light" }).catch(() => {});
      }
    }

    spawnEatParticles(food, golden) {
      const count = golden ? 16 : 8;
      const color = golden ? "#ffd166" : "#08f7fe";
      for (let i = 0; i < count; i += 1) {
        this.particles.push({
          x: food.x + 0.5,
          y: food.y + 0.5,
          vx: (Math.random() - 0.5) * 0.22,
          vy: (Math.random() - 0.5) * 0.22,
          life: 24 + randomInt(0, 10),
          color,
        });
      }
    }

    draw() {
      const ctx = this.ctx;
      const size = this.canvas.width;
      const cell = size / this.gridSize;

      ctx.clearRect(0, 0, size, size);

      const gradient = ctx.createLinearGradient(0, 0, size, size);
      gradient.addColorStop(0, "rgba(8, 247, 254, 0.09)");
      gradient.addColorStop(1, "rgba(255, 77, 141, 0.08)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, size, size);

      ctx.strokeStyle = "rgba(255,255,255,0.05)";
      ctx.lineWidth = 1;
      for (let i = 0; i <= this.gridSize; i += 1) {
        const p = i * cell;
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, size);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, p);
        ctx.lineTo(size, p);
        ctx.stroke();
      }

      this.drawCells(this.mazeWalls, "#1f3353", cell, 3);
      this.drawCells(this.staticObstacles, "#3a5072", cell, 4);
      this.drawCells(this.movingTraps, "#ff4d8d", cell, 5);

      if (this.powerupItem) {
        const colorMap = {
          slow: "#58d1ff",
          shield: "#9bff63",
          magnet: "#ffce5a",
        };
        this.drawGlowCell(this.powerupItem.x, this.powerupItem.y, colorMap[this.powerupItem.type], cell, 0.28);
      }

      if (this.food) {
        const pulse = 0.2 + 0.1 * Math.sin(this.visualTick * 0.01);
        const foodColor = this.food.golden ? "#ffd166" : "#ff4d8d";
        this.drawGlowCell(this.food.x, this.food.y, foodColor, cell, pulse + (this.food.golden ? 0.2 : 0));
      }

      const selectedSkin = SKINS.find((skin) => skin.id === this.profile.selectedSkin) || SKINS[0];

      this.snake.forEach((segment, index) => {
        const t = index / Math.max(1, this.snake.length - 1);
        const color = this.lerpColor(selectedSkin.accent, selectedSkin.color, t);
        const inset = index === 0 ? 0.12 : 0.16;
        this.drawRoundedRect(segment.x * cell + cell * inset, segment.y * cell + cell * inset, cell * (1 - inset * 2), cell * (1 - inset * 2), 5, color);
      });

      if (this.activePowerups.shield > 0 && this.snake[0]) {
        const head = this.snake[0];
        ctx.beginPath();
        ctx.strokeStyle = "rgba(155, 255, 99, 0.75)";
        ctx.lineWidth = 2;
        ctx.arc((head.x + 0.5) * cell, (head.y + 0.5) * cell, cell * 0.52, 0, Math.PI * 2);
        ctx.stroke();
      }

      this.drawParticles(cell);
    }

    drawCells(cells, color, cell, radius) {
      this.ctx.fillStyle = color;
      cells.forEach((item) => {
        this.drawRoundedRect(
          item.x * cell + cell * 0.1,
          item.y * cell + cell * 0.1,
          cell * 0.8,
          cell * 0.8,
          radius,
          color
        );
      });
    }

    drawGlowCell(x, y, color, cell, glowRadius) {
      const ctx = this.ctx;
      const centerX = (x + 0.5) * cell;
      const centerY = (y + 0.5) * cell;
      const radius = cell * 0.27;

      const gradient = ctx.createRadialGradient(centerX, centerY, radius * 0.3, centerX, centerY, cell * (0.5 + glowRadius));
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(centerX, centerY, cell * (0.5 + glowRadius), 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    drawParticles(cell) {
      const ctx = this.ctx;
      const next = [];
      this.particles.forEach((particle) => {
        particle.x += particle.vx;
        particle.y += particle.vy;
        particle.life -= 1;
        if (particle.life <= 0) {
          return;
        }
        next.push(particle);
        const alpha = Math.max(0.08, particle.life / 40);
        ctx.fillStyle = this.hexToRgba(particle.color, alpha);
        ctx.fillRect(particle.x * cell - 2, particle.y * cell - 2, 4, 4);
      });
      this.particles = next;
    }

    drawRoundedRect(x, y, w, h, r, fill) {
      const ctx = this.ctx;
      const radius = Math.min(r, w / 2, h / 2);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.lineTo(x + w - radius, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
      ctx.lineTo(x + w, y + h - radius);
      ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
      ctx.lineTo(x + radius, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
      ctx.closePath();
      ctx.fill();
    }

    lerpColor(a, b, t) {
      const ah = a.replace("#", "");
      const bh = b.replace("#", "");
      const ar = parseInt(ah.substring(0, 2), 16);
      const ag = parseInt(ah.substring(2, 4), 16);
      const ab = parseInt(ah.substring(4, 6), 16);
      const br = parseInt(bh.substring(0, 2), 16);
      const bg = parseInt(bh.substring(2, 4), 16);
      const bb = parseInt(bh.substring(4, 6), 16);
      const rr = Math.round(ar + (br - ar) * t);
      const rg = Math.round(ag + (bg - ag) * t);
      const rb = Math.round(ab + (bb - ab) * t);
      return `rgb(${rr}, ${rg}, ${rb})`;
    }

    hexToRgba(hex, alpha) {
      const clean = hex.replace("#", "");
      const r = parseInt(clean.substring(0, 2), 16);
      const g = parseInt(clean.substring(2, 4), 16);
      const b = parseInt(clean.substring(4, 6), 16);
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    showToast(message) {
      if (!message) {
        return;
      }
      this.ui.toast.textContent = message;
      this.ui.toast.classList.add("visible");
      if (this.toastTimer) {
        clearTimeout(this.toastTimer);
      }
      this.toastTimer = setTimeout(() => {
        this.ui.toast.classList.remove("visible");
      }, 1700);
    }

    stopGameLoop() {
      if (this.frameId) {
        cancelAnimationFrame(this.frameId);
        this.frameId = null;
      }
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    new SnakeGame();
  });
})();
