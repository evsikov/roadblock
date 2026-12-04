import * as Phaser from 'phaser';

export class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
    this.player = null;
    this.actorShadows = [];
    this.treeShadowPairs = [];
    this.shadowsEnabled = false;
    this.cursors = null;
    this.obstacles = [];
    this.burningCars = [];
    this.playerFireDamageAt = 0;
    this.burningZombieBonusDamage = 1;
    this.pits = [];
    this.dirtParticles = [];
    this.playerSpeed = 200;
    this.pitSpeedMultiplier = 0.4;  // Slow down to 40% over pits
    this.roadShiftY = 64;
    this.fieldScrollFactor = 0.82;
    this.parallaxLayers = [];
    this.parallaxLayerById = new Map();
    this.parallaxDiagnosticsVisible = false;
    this.parallaxDebugGraphics = null;
    this.parallaxDebugLabels = [];
    this.parallaxDebugHelp = null;
    this.parallaxDebugHelpBg = null;
    this.enemyVisibleHeight = 104;
    this.zombieAtlasSourceHeight = 104;
    this.werewolfVisibleSourceHeight = 47;

    // Play area boundaries (where player can walk)
    this.playAreaTop = 414;
    this.playAreaBottom = 596;

    // Depth collision tolerance (how close feet need to be in Y to collide)
    this.depthTolerance = 15;

    // Character collision radius (for zombie-zombie collision)
    this.zombieCollisionRadius = 16;
    this.playerSpriteHalfWidth = 32;
    this.playerVisualHalfHeight = 52;
    this.playerVisualCenterOffsetY = -26;
    this.playerKnockbackVelocityX = 0;
    this.playerKnockbackVelocityY = 0;
    this.isPlayerHurt = false;
    this.playerHurtCompleteHandler = null;
    this.playerHurtCompleteEvent = null;
    this.zombieBodyFrontExtent = 32;
    this.zombieAttackContactFrame = 3;

    // Weapons
    this.currentWeapon = 'fists';
    this.canShoot = true;
    this.isShooting = false;
    this.shootCooldown = 640;
    this.shotgunCooldown = 760;
    this.punchCooldown = 400; // ms
    this.fistComboWindowMs = 700;
    this.fistComboActive = false;
    this.fistComboCurrentStep = 0;
    this.fistComboRequestedSteps = 0;
    this.fistComboDeadline = 0;
    this.fistComboImpactHandler = null;
    this.fistComboCompleteHandler = null;
    this.fistComboCompleteEvent = null;

    // Damage values
    this.fistDamage = 1;    // 7 hits to kill zombie
    this.gunDamage = 3;     // 3 hits to kill zombie
    this.shotgunDamage = 2; // First target takes 3-pellet damage; later targets take less

    // Ammo
    this.gunAmmo = 10;
    this.shotgunAmmo = 4;
    this.ammoIcons = [];
    this.ammoCountTexts = {};

    // Player health
    this.playerMaxHealth = 10;
    this.playerHealth = 10;
    this.playerHealthBar = null;
    this.playerHealthBarFill = null;
    this.isGameOver = false;
    this.isRunning = false;
    this.runTween = null;
    this.fallTween = null;
    this.getUpTimer = null;
    this.isProne = false;
    this.isProneActive = false;
    this.proneTween = null;
    this.proneStandY = null;
    this.preProneTexture = null;
    this.proneOffsetY = 8;

    // Player direction (true = facing right/east, false = facing left/west)
    this.facingRight = true;

    // Level dimensions (10 screens longer)
    this.levelWidth = 800 * 11;
    this.screenWidth = 800;
    this.screenHeight = 600;

    // Parallax backgrounds
    this.backgroundLayer = null;
    this.castleLayer = null;
    this.hillLayer = null;

    // Pit particle timing
    this.lastDirtSpawn = 0;
    this.dirtSpawnInterval = 80;  // ms between dirt spawns

    // Dirt streams tracking
    this.dirtStreams = [];

    // Fallen state
    this.isFallen = false;
    this.fallChance = 0.4;  // 40% chance to fall
    this.fallDuration = 2000;  // 2 seconds

    // Zombies
    this.zombies = [];
    this.zombieSpeed = 36;  // Deliberate, shambling movement
    this.zombieSpawnCount = 18;  // Fixed maximum per level

    this.levelIndex = 0;
    this.levelTransitioning = false;
    this.isPaused = false;
    this.pauseOverlay = null;

    // Werewolves (level 2)
    this.werewolves = [];
    this.werewolfSpeed = 230;
    this.werewolfSpawnCount = 6;
    this.werewolfMaxHealth = 6;
    this.werewolfBiteDamage = 2;
    this.werewolfSpriteSpacing = 40;
  }

  init(data) {
    this.levelIndex = data?.levelIndex ?? 0;
    this.levelTransitioning = false;
    this.isGameOver = false;
    this.isPaused = false;
    this.isFallen = false;
    this.isProne = false;
    this.isProneActive = false;
    this.isRunning = false;
    this.isShooting = false;
    this.isPlayerHurt = false;
    this.playerHurtCompleteHandler = null;
    this.playerHurtCompleteEvent = null;
    this.playerKnockbackVelocityX = 0;
    this.playerKnockbackVelocityY = 0;
    this.fistComboActive = false;
    this.fistComboCurrentStep = 0;
    this.fistComboRequestedSteps = 0;
    this.fistComboDeadline = 0;
    this.fistComboImpactHandler = null;
    this.fistComboCompleteHandler = null;
    this.fistComboCompleteEvent = null;
    this.canShoot = true;
    this.playerHealth = this.playerMaxHealth;

    this.zombies = [];
    this.werewolves = [];
    this.actorShadows = [];
    this.treeShadowPairs = [];
    this.dirtParticles = [];
    this.pits = [];
    this.obstacles = [];
    this.burningCars = [];
    this.playerFireDamageAt = 0;
    this.dirtStreams = [];
  }

  preload() {
    this.createTextures();
    for (const weapon of ['fists', 'pistol', 'shotgun']) {
      const character = weapon === 'pistol' ? 'pistol' : weapon;
      this.load.image(`player_atlas_${character}`, `assets/generated/sprites/lead-${weapon}/sprite-sheet-alpha.png`);
      this.load.json(`player_manifest_${character}`, `assets/generated/sprites/lead-${weapon}/manifest.json`);
    }
    for (const weapon of ['fists', 'pistol', 'shotgun']) {
      const character = weapon === 'pistol' ? 'pistol' : weapon;
      this.load.image(`player_hurt_atlas_${character}`, `assets/generated/sprites/player-hit-reactions/${weapon}/run/sprite-sheet-alpha.png`);
      this.load.json(`player_hurt_manifest_${character}`, `assets/generated/sprites/player-hit-reactions/${weapon}/run/manifest.json`);
      this.load.image(`player_action_${character}`, `assets/generated/sprites/lead-${weapon}-attack/run/sprite-sheet-alpha.png`);
      this.load.json(`player_action_manifest_${character}`, `assets/generated/sprites/lead-${weapon}-attack/run/manifest.json`);
      this.load.image(`player_motion_${character}`, `assets/generated/sprites/lead-${weapon}-fall-prone/run/sprite-sheet-alpha.png`);
      this.load.json(`player_motion_manifest_${character}`, `assets/generated/sprites/lead-${weapon}-fall-prone/run/manifest.json`);
    }
    this.load.json('level1_map', 'assets/maps/level1.json');
    this.load.json('level2_map', 'assets/maps/level2.json');
    this.load.image('zombie_atlas', 'assets/generated/sprites/zombie/sprite-sheet-alpha.png');
    this.load.json('zombie_manifest', 'assets/generated/sprites/zombie/manifest.json');
    this.load.image('zombie_emergence_atlas', 'assets/generated/sprites/zombie-emergence/sprite-sheet-alpha.png');
    this.load.json('zombie_emergence_manifest', 'assets/generated/sprites/zombie-emergence/manifest.json');
    this.load.image('zombie_reaction_atlas', 'assets/generated/sprites/zombie-reactions/run/sprite-sheet-alpha.png');
    this.load.json('zombie_reaction_manifest', 'assets/generated/sprites/zombie-reactions/run/manifest.json');
    this.load.image('player_fist_combo_atlas', 'assets/generated/sprites/lead-fist-combo/run/sprite-sheet-alpha.png');
    this.load.json('player_fist_combo_manifest', 'assets/generated/sprites/lead-fist-combo/run/manifest.json');
    this.load.spritesheet('blackthorne_hero', 'assets/sprites/blackthorne_hero.png', {
      frameWidth: 40,
      frameHeight: 52,
    });
    this.load.spritesheet('ground_tiles', 'assets/tiles/ground_tiles.svg', {
      frameWidth: 32,
      frameHeight: 32,
    });
    this.load.image('dirt_road', 'assets/tiles/dirt_road_seamless.png');
    this.load.image('mud_puddle', 'assets/tiles/mud_puddle_v2.png');
    this.load.image('field_tree_oak', [
      'assets/sprites/trees/field_oak.png',
      'assets/sprites/trees/field_oak_normal_aligned.png',
    ]);
    this.load.image('field_tree_birch', [
      'assets/sprites/trees/field_birch.png',
      'assets/sprites/trees/field_birch_normal_aligned.png',
    ]);
    this.load.image('field_tree_spruce', [
      'assets/sprites/trees/field_spruce.png',
      'assets/sprites/trees/field_spruce_normal_aligned.png',
    ]);
    this.load.image('roadside_verge', 'assets/tiles/roadside_verge.png');
    this.load.image('roadside_forest', 'assets/tiles/roadside_forest.png');
    this.load.image('starry_night', 'assets/backgrounds/starry_night.png');
    this.load.image('night_clouds', 'assets/backgrounds/night_clouds_tile.png');
    this.load.image('full_moon', 'assets/backgrounds/full_moon.png');
    this.load.image('castle_cliff_panorama', 'assets/backgrounds/castle_cliff_panorama.png');
    this.load.image('car_wreck_red', 'assets/sprites/car_wreck_red_iso.png');
    this.load.image('car_wreck_wagon', 'assets/sprites/car_wreck_wagon_iso.png');
    this.load.image('car_wreck_pickup', 'assets/sprites/car_wreck_pickup_iso.png');
    this.load.image('roadside_corn', 'assets/sprites/roadside_corn_clump.png');
    this.load.image('roadside_grass', 'assets/sprites/roadside_grass_tuft.png');
    this.load.image('roadside_weeds', 'assets/sprites/roadside_weeds.png');
    this.load.image('roadside_fern', 'assets/sprites/roadside_fern_brush.png');
    this.load.image('roadside_wood', 'assets/sprites/roadside_fallen_wood.png');
  }

  createPlayerSprite(graphics, textureName, isGun, legOffset = 0, legLift = 0, stridePhase = 0, shootFrame = 0) {
    // Muscled girl wearing rags - 40x52 sprite
    const w = 40;
    const h = 52;

    // Skin color (tanned)
    const skin = 0xd4a574;
    const skinDark = 0xc4956a;
    const skinLight = 0xe4b584;

    // Hair (dark red/auburn)
    const hair = 0x8b2500;
    const hairLight = 0xa03010;

    // Rags (torn brown/gray cloth)
    const cloth = 0x6b5a4a;
    const clothDark = 0x4a3a2a;
    const clothLight = 0x8b7a6a;

    // Weapon colors
    const metal = 0x555555;
    const metalLight = 0x777777;
    const metalDark = 0x333333;
    const wood = 0x8b4513;

    graphics.clear();

    // Hair (wild, flowing back)
    graphics.fillStyle(hair, 1);
    graphics.fillRect(12, 0, 16, 6);
    graphics.fillRect(10, 2, 20, 8);
    graphics.fillRect(8, 6, 6, 10);
    graphics.fillStyle(hairLight, 1);
    graphics.fillRect(14, 1, 4, 3);
    graphics.fillRect(22, 4, 6, 8);
    graphics.fillRect(26, 8, 4, 6);

    // Head
    graphics.fillStyle(skin, 1);
    graphics.fillRect(12, 6, 14, 14);
    graphics.fillStyle(skinLight, 1);
    graphics.fillRect(14, 8, 4, 4);
    graphics.fillStyle(skinDark, 1);
    graphics.fillRect(12, 16, 14, 2);

    // Eyes
    graphics.fillStyle(0x2a4a2a, 1);
    graphics.fillRect(15, 10, 3, 3);
    graphics.fillRect(21, 10, 3, 3);
    graphics.fillStyle(0xffffff, 1);
    graphics.fillRect(16, 11, 1, 1);
    graphics.fillRect(22, 11, 1, 1);

    // Mouth
    graphics.fillStyle(0x994444, 1);
    graphics.fillRect(17, 15, 4, 1);

    // Neck
    graphics.fillStyle(skin, 1);
    graphics.fillRect(16, 18, 6, 4);

    // Muscled shoulders and arms
    graphics.fillStyle(skin, 1);
    graphics.fillRect(6, 22, 8, 6);   // Left shoulder
    graphics.fillRect(24, 22, 8, 6);  // Right shoulder
    graphics.fillStyle(skinDark, 1);
    graphics.fillRect(6, 26, 4, 2);   // Left shoulder muscle
    graphics.fillRect(28, 26, 4, 2);  // Right shoulder muscle

    // Torso with rags (torn top)
    graphics.fillStyle(cloth, 1);
    graphics.fillRect(10, 22, 18, 14);
    graphics.fillStyle(clothDark, 1);
    graphics.fillRect(12, 24, 4, 10);
    graphics.fillRect(22, 24, 4, 10);
    graphics.fillStyle(clothLight, 1);
    graphics.fillRect(16, 22, 6, 2);
    // Torn edges
    graphics.fillStyle(skin, 1);
    graphics.fillRect(10, 22, 2, 3);
    graphics.fillRect(26, 22, 2, 4);
    graphics.fillRect(14, 34, 3, 2);
    graphics.fillRect(21, 33, 4, 3);

    // Muscled arms
    graphics.fillStyle(skin, 1);
    graphics.fillRect(4, 28, 6, 10);  // Left arm
    graphics.fillStyle(skinDark, 1);
    graphics.fillRect(4, 30, 2, 6);   // Left arm muscle shadow

    // Rags skirt/shorts
    graphics.fillStyle(cloth, 1);
    graphics.fillRect(10, 36, 18, 8);
    graphics.fillStyle(clothDark, 1);
    graphics.fillRect(18, 36, 2, 8);
    // Torn edges
    graphics.fillStyle(clothLight, 1);
    graphics.fillRect(10, 42, 3, 2);
    graphics.fillRect(24, 41, 4, 3);

    // Legs
    graphics.fillStyle(skin, 1);
    const leftLegY = 44 + legLift + Math.max(0, stridePhase);
    const rightLegY = 44 + legLift + Math.max(0, -stridePhase);
    const leftLegHeight = 8 - legLift - Math.max(0, stridePhase);
    const rightLegHeight = 8 - legLift - Math.max(0, -stridePhase);
    graphics.fillRect(12 - legOffset, leftLegY, 6, leftLegHeight);
    graphics.fillRect(20 + legOffset, rightLegY, 6, rightLegHeight);
    graphics.fillStyle(skinDark, 1);
    graphics.fillRect(12 - legOffset, leftLegY, 2, leftLegHeight);
    graphics.fillRect(24 + legOffset, rightLegY, 2, rightLegHeight);

    // Boots
    graphics.fillStyle(clothDark, 1);
    graphics.fillRect(11 - legOffset, leftLegY + leftLegHeight - 4, 8, 4);
    graphics.fillRect(19 + legOffset, rightLegY + rightLegHeight - 4, 8, 4);

    if (isGun) {
      // Short aiming and recoil poses keep the pistol planted in her hand.
      const armY = shootFrame === 1 ? 25 : shootFrame === 2 ? 23 : shootFrame === 3 ? 26 : 28;
      const gunY = shootFrame === 1 ? 26 : shootFrame === 2 ? 23 : shootFrame === 3 ? 27 : 30;
      graphics.fillStyle(skin, 1);
      graphics.fillRect(27, armY, 7, 9);
      graphics.fillRect(32, armY - 1, 5, 5);
      graphics.fillStyle(skinDark, 1);
      graphics.fillRect(28, armY + 3, 2, 4);
      graphics.fillStyle(metalDark, 1);
      graphics.fillRect(35, gunY, 5, 3);
      graphics.fillStyle(metal, 1);
      graphics.fillRect(32, gunY - 1, 5, 5);
      graphics.fillStyle(wood, 1);
      graphics.fillRect(32, gunY + 3, 3, 4);
      graphics.fillStyle(metalLight, 1);
      graphics.fillRect(37, gunY, 2, 1);
    } else {
      // Braced shotgun: the stock pulls in, then the muzzle kicks upward.
      const recoil = shootFrame === 2;
      const brace = shootFrame === 1 || shootFrame === 3;
      const barrelY = recoil ? 24 : brace ? 27 : 28;
      graphics.fillStyle(skin, 1);
      graphics.fillRect(26, brace ? 27 : 28, 6, 8);
      graphics.fillRect(30, recoil ? 24 : brace ? 27 : 29, 6, 5);
      graphics.fillStyle(metalDark, 1);
      graphics.fillRect(32, barrelY, 8, 3);
      graphics.fillRect(30, barrelY, 4, 4);
      graphics.fillStyle(metal, 1);
      graphics.fillRect(33, barrelY + 1, 6, 1);
      graphics.fillStyle(wood, 1);
      graphics.fillRect(28, barrelY + 3, 6, 3);
      graphics.fillRect(26, barrelY + 4, 4, 4);
      graphics.fillStyle(metalLight, 1);
      graphics.fillRect(38, barrelY, 2, 2);
    }

    graphics.generateTexture(textureName, w, h);
    graphics.clear();
  }

  createPlayerFistsSprite(graphics, textureName, legOffset = 0, legLift = 0, stridePhase = 0) {
    // Muscled girl with fists raised - 40x52 sprite
    const w = 40;
    const h = 52;

    // Skin color (tanned)
    const skin = 0xd4a574;
    const skinDark = 0xc4956a;
    const skinLight = 0xe4b584;

    // Hair (dark red/auburn)
    const hair = 0x8b2500;
    const hairLight = 0xa03010;

    // Rags (torn brown/gray cloth)
    const cloth = 0x6b5a4a;
    const clothDark = 0x4a3a2a;
    const clothLight = 0x8b7a6a;

    graphics.clear();

    // Hair (wild, flowing back)
    graphics.fillStyle(hair, 1);
    graphics.fillRect(12, 0, 16, 6);
    graphics.fillRect(10, 2, 20, 8);
    graphics.fillRect(8, 6, 6, 10);
    graphics.fillStyle(hairLight, 1);
    graphics.fillRect(14, 1, 4, 3);
    graphics.fillRect(22, 4, 6, 8);
    graphics.fillRect(26, 8, 4, 6);

    // Head
    graphics.fillStyle(skin, 1);
    graphics.fillRect(12, 6, 14, 14);
    graphics.fillStyle(skinLight, 1);
    graphics.fillRect(14, 8, 4, 4);
    graphics.fillStyle(skinDark, 1);
    graphics.fillRect(12, 16, 14, 2);

    // Eyes
    graphics.fillStyle(0x2a4a2a, 1);
    graphics.fillRect(15, 10, 3, 3);
    graphics.fillRect(21, 10, 3, 3);
    graphics.fillStyle(0xffffff, 1);
    graphics.fillRect(16, 11, 1, 1);
    graphics.fillRect(22, 11, 1, 1);

    // Mouth
    graphics.fillStyle(0x994444, 1);
    graphics.fillRect(17, 15, 4, 1);

    // Neck
    graphics.fillStyle(skin, 1);
    graphics.fillRect(16, 18, 6, 4);

    // Muscled shoulders
    graphics.fillStyle(skin, 1);
    graphics.fillRect(6, 22, 8, 6);   // Left shoulder
    graphics.fillRect(24, 22, 8, 6);  // Right shoulder
    graphics.fillStyle(skinDark, 1);
    graphics.fillRect(6, 26, 4, 2);   // Left shoulder muscle
    graphics.fillRect(28, 26, 4, 2);  // Right shoulder muscle

    // Torso with rags (torn top)
    graphics.fillStyle(cloth, 1);
    graphics.fillRect(10, 22, 18, 14);
    graphics.fillStyle(clothDark, 1);
    graphics.fillRect(12, 24, 4, 10);
    graphics.fillRect(22, 24, 4, 10);
    graphics.fillStyle(clothLight, 1);
    graphics.fillRect(16, 22, 6, 2);
    // Torn edges
    graphics.fillStyle(skin, 1);
    graphics.fillRect(10, 22, 2, 3);
    graphics.fillRect(26, 22, 2, 4);
    graphics.fillRect(14, 34, 3, 2);
    graphics.fillRect(21, 33, 4, 3);

    // Left arm (down)
    graphics.fillStyle(skin, 1);
    graphics.fillRect(4, 28, 6, 10);
    graphics.fillStyle(skinDark, 1);
    graphics.fillRect(4, 30, 2, 6);

    // Right arm raised with fist (fighting stance)
    graphics.fillStyle(skin, 1);
    graphics.fillRect(28, 24, 6, 8);  // Upper arm
    graphics.fillRect(32, 20, 8, 8);  // Fist
    graphics.fillStyle(skinDark, 1);
    graphics.fillRect(32, 22, 2, 4);  // Fist shadow
    graphics.fillStyle(skinLight, 1);
    graphics.fillRect(36, 21, 3, 3);  // Knuckles highlight

    // Rags skirt/shorts
    graphics.fillStyle(cloth, 1);
    graphics.fillRect(10, 36, 18, 8);
    graphics.fillStyle(clothDark, 1);
    graphics.fillRect(18, 36, 2, 8);
    graphics.fillStyle(clothLight, 1);
    graphics.fillRect(10, 42, 3, 2);
    graphics.fillRect(24, 41, 4, 3);

    // Legs
    graphics.fillStyle(skin, 1);
    const leftLegY = 44 + legLift + Math.max(0, stridePhase);
    const rightLegY = 44 + legLift + Math.max(0, -stridePhase);
    const leftLegHeight = 8 - legLift - Math.max(0, stridePhase);
    const rightLegHeight = 8 - legLift - Math.max(0, -stridePhase);
    graphics.fillRect(12 - legOffset, leftLegY, 6, leftLegHeight);
    graphics.fillRect(20 + legOffset, rightLegY, 6, rightLegHeight);
    graphics.fillStyle(skinDark, 1);
    graphics.fillRect(12 - legOffset, leftLegY, 2, leftLegHeight);
    graphics.fillRect(24 + legOffset, rightLegY, 2, rightLegHeight);

    // Boots
    graphics.fillStyle(clothDark, 1);
    graphics.fillRect(11 - legOffset, leftLegY + leftLegHeight - 4, 8, 4);
    graphics.fillRect(19 + legOffset, rightLegY + rightLegHeight - 4, 8, 4);

    graphics.generateTexture(textureName, w, h);
    graphics.clear();
  }

  createFallenSprite(graphics) {
    // Fallen player - lying on the ground (rotated/horizontal sprite)
    const w = 52;
    const h = 24;

    // Skin color
    const skin = 0xd4a574;
    const skinDark = 0xc4956a;

    // Hair
    const hair = 0x8b2500;

    // Rags
    const cloth = 0x6b5a4a;
    const clothDark = 0x4a3a2a;

    graphics.clear();

    // Body lying horizontally (head on left, feet on right)
    // Head
    graphics.fillStyle(hair, 1);
    graphics.fillRect(0, 6, 10, 10);
    graphics.fillStyle(skin, 1);
    graphics.fillRect(2, 8, 10, 10);

    // Torso with rags
    graphics.fillStyle(cloth, 1);
    graphics.fillRect(12, 4, 18, 16);
    graphics.fillStyle(clothDark, 1);
    graphics.fillRect(14, 6, 4, 12);

    // Arms sprawled
    graphics.fillStyle(skin, 1);
    graphics.fillRect(12, 0, 8, 4);   // Arm up
    graphics.fillRect(14, 20, 6, 4);  // Arm down

    // Legs
    graphics.fillStyle(skin, 1);
    graphics.fillRect(30, 5, 12, 6);  // Upper leg
    graphics.fillRect(30, 13, 12, 6); // Lower leg
    graphics.fillStyle(clothDark, 1);
    graphics.fillRect(42, 6, 6, 5);   // Boot
    graphics.fillRect(42, 14, 6, 5);  // Boot

    // Stars/dizziness effect above head
    graphics.fillStyle(0xffff00, 1);
    graphics.fillCircle(4, 2, 2);
    graphics.fillCircle(10, 0, 2);
    graphics.fillCircle(6, 4, 1);

    graphics.generateTexture('player_fallen', w, h);
    graphics.clear();
  }

  createZombieSprite(graphics, textureName = 'zombie', stridePhase = 0) {
    // Zombie sprite - shambling undead figure - 36x48 sprite
    const w = 36;
    const h = 48;

    // Zombie colors - pale, decaying
    const skin = 0x7a9a7a;  // Greenish pale skin
    const skinDark = 0x5a7a5a;
    const skinLight = 0x8aaa8a;

    // Tattered clothes
    const cloth = 0x3a3a3a;  // Dark gray rags
    const clothDark = 0x2a2a2a;
    const clothLight = 0x4a4a4a;

    // Blood/wounds
    const blood = 0x660000;
    const bloodDark = 0x440000;

    graphics.clear();

    // Head (slightly tilted)
    graphics.fillStyle(skin, 1);
    graphics.fillRect(10, 2, 14, 14);
    graphics.fillStyle(skinDark, 1);
    graphics.fillRect(10, 12, 14, 4);

    // Sunken eyes
    graphics.fillStyle(0x1a1a1a, 1);
    graphics.fillRect(12, 6, 4, 4);
    graphics.fillRect(19, 6, 4, 4);
    // Glowing pupils
    graphics.fillStyle(0xff3300, 1);
    graphics.fillRect(13, 7, 2, 2);
    graphics.fillRect(20, 7, 2, 2);

    // Mouth (open, groaning)
    graphics.fillStyle(0x2a1a1a, 1);
    graphics.fillRect(14, 12, 6, 3);
    graphics.fillStyle(blood, 1);
    graphics.fillRect(15, 13, 4, 1);

    // Messy hair
    graphics.fillStyle(0x2a2a2a, 1);
    graphics.fillRect(8, 0, 18, 4);
    graphics.fillRect(6, 2, 4, 6);
    graphics.fillRect(24, 1, 4, 5);

    // Neck (with wound)
    graphics.fillStyle(skin, 1);
    graphics.fillRect(14, 14, 6, 4);
    graphics.fillStyle(blood, 1);
    graphics.fillRect(18, 15, 3, 2);

    // Torso with tattered shirt
    graphics.fillStyle(cloth, 1);
    graphics.fillRect(8, 18, 20, 16);
    graphics.fillStyle(clothDark, 1);
    graphics.fillRect(10, 20, 4, 12);
    graphics.fillRect(22, 20, 4, 12);
    // Torn edges revealing skin
    graphics.fillStyle(skin, 1);
    graphics.fillRect(8, 18, 3, 4);
    graphics.fillRect(25, 22, 3, 6);
    // Blood stains
    graphics.fillStyle(bloodDark, 1);
    graphics.fillRect(14, 24, 6, 4);

    // Arms (one reaching forward)
    graphics.fillStyle(skin, 1);
    graphics.fillRect(4, 20, 6, 10);   // Left arm (down)
    graphics.fillRect(26, 18, 10, 6);  // Right arm (reaching forward)
    graphics.fillStyle(skinDark, 1);
    graphics.fillRect(4, 26, 4, 4);    // Left hand
    graphics.fillRect(32, 20, 4, 4);   // Right hand

    // Tattered pants
    graphics.fillStyle(clothLight, 1);
    graphics.fillRect(10, 34, 16, 8);
    graphics.fillStyle(clothDark, 1);
    graphics.fillRect(16, 34, 4, 8);
    // Torn edges
    graphics.fillStyle(skin, 1);
    graphics.fillRect(10, 40, 3, 2);
    graphics.fillRect(23, 39, 3, 3);

    // Legs (shambling stance)
    graphics.fillStyle(skin, 1);
    const leftLegY = 42 + Math.max(0, stridePhase);
    const rightLegY = 42 + Math.max(0, -stridePhase);
    graphics.fillRect(10, leftLegY, 6, 6 - Math.max(0, stridePhase));
    graphics.fillRect(20, rightLegY, 6, 6 - Math.max(0, -stridePhase));
    graphics.fillStyle(skinDark, 1);
    graphics.fillRect(10, leftLegY + 2, 2, 4 - Math.max(0, stridePhase));
    graphics.fillRect(24, rightLegY + 2, 2, 4 - Math.max(0, -stridePhase));

    graphics.generateTexture(textureName, w, h);
    graphics.clear();
  }

  createWerewolfSprite(graphics, textureName = 'werewolf', stridePhase = 0) {
    // Werewolf sprite - lean, fast predator - 38x50
    const w = 38;
    const h = 50;

    const fur = 0x4a3a2a;
    const furDark = 0x2a1a12;
    const furLight = 0x6a5a4a;
    const eye = 0xff3333;

    graphics.clear();

    // Head
    graphics.fillStyle(furDark, 1);
    graphics.fillRect(8, 2, 18, 12);
    graphics.fillStyle(fur, 1);
    graphics.fillRect(10, 4, 14, 10);

    // Eyes
    graphics.fillStyle(eye, 1);
    graphics.fillRect(13, 7, 3, 3);
    graphics.fillRect(19, 7, 3, 3);

    // Snout
    graphics.fillStyle(furLight, 1);
    graphics.fillRect(22, 9, 8, 4);

    // Torso
    graphics.fillStyle(fur, 1);
    graphics.fillRect(10, 14, 16, 18);
    graphics.fillStyle(furLight, 1);
    graphics.fillRect(12, 16, 4, 8);

    // Arms
    graphics.fillStyle(furDark, 1);
    graphics.fillRect(4, 16, 6, 12);
    graphics.fillRect(26, 16, 6, 12);
    graphics.fillStyle(furLight, 1);
    graphics.fillRect(4, 26, 6, 4);
    graphics.fillRect(26, 26, 6, 4);

    // Legs
    graphics.fillStyle(fur, 1);
    const leftLegY = 32 + Math.max(0, stridePhase);
    const rightLegY = 32 + Math.max(0, -stridePhase);
    graphics.fillRect(10, leftLegY, 8, 12 - Math.max(0, stridePhase));
    graphics.fillRect(20, rightLegY, 8, 12 - Math.max(0, -stridePhase));
    graphics.fillStyle(furDark, 1);
    graphics.fillRect(10, leftLegY + 10, 8, 6 - Math.max(0, stridePhase));
    graphics.fillRect(20, rightLegY + 10, 8, 6 - Math.max(0, -stridePhase));

    graphics.generateTexture(textureName, w, h);
    graphics.clear();
  }

  createTextures() {
    const graphics = this.add.graphics();

    // Create muscled girl with fists texture
    this.createPlayerFistsSprite(graphics, 'player_fists');
    this.createPlayerFistsSprite(graphics, 'player_fists_run1', 1, 0, 3);
    this.createPlayerFistsSprite(graphics, 'player_fists_run2', 0);
    this.createPlayerFistsSprite(graphics, 'player_fists_run3', -1, 0, -3);
    this.createPlayerFistsSprite(graphics, 'player_fists_run4', 0);
    this.createPlayerFistsSprite(graphics, 'player_fists_getup1', 0, 2);
    this.createPlayerFistsSprite(graphics, 'player_fists_getup2', 0, 1);

    // Create muscled girl with gun texture
    this.createPlayerSprite(graphics, 'player_gun', true);
    this.createPlayerSprite(graphics, 'player_gun_run1', true, 1, 0, 3);
    this.createPlayerSprite(graphics, 'player_gun_run2', true);
    this.createPlayerSprite(graphics, 'player_gun_run3', true, -1, 0, -3);
    this.createPlayerSprite(graphics, 'player_gun_run4', true);
    this.createPlayerSprite(graphics, 'player_gun_getup1', true, 0, 2);
    this.createPlayerSprite(graphics, 'player_gun_getup2', true, 0, 1);
    [1, 2, 3].forEach(frame => {
      this.createPlayerSprite(graphics, `player_gun_shoot${frame}`, true, 0, 0, 0, frame);
    });

    // Create muscled girl with shotgun texture
    this.createPlayerSprite(graphics, 'player_shotgun', false);
    this.createPlayerSprite(graphics, 'player_shotgun_run1', false, 1, 0, 3);
    this.createPlayerSprite(graphics, 'player_shotgun_run2', false);
    this.createPlayerSprite(graphics, 'player_shotgun_run3', false, -1, 0, -3);
    this.createPlayerSprite(graphics, 'player_shotgun_run4', false);
    this.createPlayerSprite(graphics, 'player_shotgun_getup1', false, 0, 2);
    this.createPlayerSprite(graphics, 'player_shotgun_getup2', false, 0, 1);
    [1, 2, 3].forEach(frame => {
      this.createPlayerSprite(graphics, `player_shotgun_shoot${frame}`, false, 0, 0, 0, frame);
    });

    // Create fallen player texture (lying down)
    this.createFallenSprite(graphics);

    // Create zombie texture
    this.createZombieSprite(graphics);
    this.createZombieSprite(graphics, 'zombie_walk1', 3);
    this.createZombieSprite(graphics, 'zombie_walk2');
    this.createZombieSprite(graphics, 'zombie_walk3', -3);
    this.createZombieSprite(graphics, 'zombie_walk4');

    // Create werewolf texture
    this.createWerewolfSprite(graphics);
    this.createWerewolfSprite(graphics, 'werewolf_walk1', 4);
    this.createWerewolfSprite(graphics, 'werewolf_walk2');
    this.createWerewolfSprite(graphics, 'werewolf_walk3', -4);
    this.createWerewolfSprite(graphics, 'werewolf_walk4');

    // Create punch effect texture
    graphics.fillStyle(0xffff00, 0.8);
    graphics.fillCircle(12, 12, 12);
    graphics.fillStyle(0xffffff, 0.9);
    graphics.fillCircle(12, 12, 6);
    // Impact lines
    graphics.lineStyle(2, 0xffff00, 1);
    graphics.beginPath();
    graphics.moveTo(0, 12);
    graphics.lineTo(4, 12);
    graphics.moveTo(20, 12);
    graphics.lineTo(24, 12);
    graphics.moveTo(12, 0);
    graphics.lineTo(12, 4);
    graphics.moveTo(12, 20);
    graphics.lineTo(12, 24);
    graphics.strokePath();
    graphics.generateTexture('punch_effect', 24, 24);
    graphics.clear();

    // Create fist weapon icon (32x32)
    graphics.fillStyle(0xd4a574, 1);  // Skin color
    graphics.fillRect(8, 6, 16, 20);  // Fist
    graphics.fillRect(6, 10, 4, 12);  // Thumb
    graphics.fillStyle(0xc4956a, 1);
    graphics.fillRect(8, 12, 2, 8);   // Finger lines
    graphics.fillRect(12, 12, 2, 8);
    graphics.fillRect(16, 12, 2, 8);
    graphics.fillRect(20, 12, 2, 8);
    graphics.fillStyle(0xe4b584, 1);
    graphics.fillRect(10, 8, 12, 4);  // Knuckles highlight
    graphics.generateTexture('icon_fists', 32, 32);
    graphics.clear();

    // Create pistol weapon icon (32x32)
    graphics.fillStyle(0x333333, 1);  // Dark metal
    graphics.fillRect(4, 10, 20, 6);  // Barrel
    graphics.fillRect(8, 8, 12, 10);  // Body
    graphics.fillStyle(0x555555, 1);
    graphics.fillRect(6, 11, 16, 4);  // Barrel highlight
    graphics.fillStyle(0x8b4513, 1);  // Wood grip
    graphics.fillRect(12, 16, 6, 10);
    graphics.fillStyle(0x222222, 1);
    graphics.fillRect(22, 11, 6, 4);  // Muzzle
    graphics.generateTexture('icon_gun', 32, 32);
    graphics.clear();

    // Create shotgun weapon icon (32x32)
    graphics.fillStyle(0x333333, 1);  // Dark metal
    graphics.fillRect(2, 12, 24, 4);  // Barrel
    graphics.fillRect(2, 16, 24, 3);  // Second barrel
    graphics.fillStyle(0x555555, 1);
    graphics.fillRect(4, 13, 20, 2);  // Barrel highlight
    graphics.fillStyle(0x8b4513, 1);  // Wood stock
    graphics.fillRect(20, 10, 10, 12);
    graphics.fillStyle(0x6b3503, 1);
    graphics.fillRect(22, 12, 6, 8);
    graphics.fillStyle(0x222222, 1);
    graphics.fillRect(0, 12, 4, 6);   // Muzzle
    graphics.generateTexture('icon_shotgun', 32, 32);
    graphics.clear();

    // Compact pixel flash shown briefly at the muzzle when a shot is fired.
    graphics.fillStyle(0xff6a00, 1);
    graphics.fillTriangle(0, 6, 12, 0, 9, 6);
    graphics.fillTriangle(0, 6, 12, 12, 9, 6);
    graphics.fillStyle(0xffed9a, 1);
    graphics.fillTriangle(1, 6, 8, 3, 7, 6);
    graphics.fillTriangle(1, 6, 8, 9, 7, 6);
    graphics.generateTexture('muzzle_flash', 12, 12);
    graphics.clear();

    // Brass pistol cartridge with a tapered copper projectile.
    graphics.fillStyle(0x332719, 1);
    graphics.fillRoundedRect(1, 5, 13, 8, 2);
    graphics.fillRect(13, 6, 7, 6);
    graphics.fillTriangle(20, 6, 24, 9, 20, 12);
    graphics.fillStyle(0xd7a83e, 1);
    graphics.fillRoundedRect(2, 6, 11, 6, 1);
    graphics.fillStyle(0xf0cd75, 1);
    graphics.fillRect(4, 7, 7, 2);
    graphics.fillStyle(0x9b542b, 1);
    graphics.fillRect(14, 7, 6, 4);
    graphics.fillTriangle(20, 7, 23, 9, 20, 11);
    graphics.fillStyle(0x76511f, 1);
    graphics.fillRect(12, 5, 2, 8);
    graphics.generateTexture('bullet_icon', 24, 18);
    graphics.clear();

    // Red shotgun shell with crimped mouth and brass base.
    graphics.fillStyle(0x281b15, 1);
    graphics.fillRoundedRect(3, 1, 10, 22, 4);
    graphics.fillStyle(0x8f1716, 1);
    graphics.fillRoundedRect(4, 2, 8, 17, 3);
    graphics.fillStyle(0xc64230, 1);
    graphics.fillRect(5, 4, 2, 12);
    graphics.fillStyle(0x4c2520, 1);
    graphics.fillRect(5, 2, 6, 2);
    graphics.fillStyle(0xd7ad50, 1);
    graphics.fillRect(3, 18, 10, 4);
    graphics.fillStyle(0xf1d17a, 1);
    graphics.fillRect(4, 18, 2, 3);
    graphics.generateTexture('shell_icon', 16, 24);
    graphics.clear();

    // Create dirt particle texture
    graphics.fillStyle(0x5c4033, 1);
    graphics.fillCircle(3, 3, 3);
    graphics.fillStyle(0x6b4c3a, 1);
    graphics.fillCircle(2, 2, 1);
    graphics.generateTexture('dirt', 6, 6);
    graphics.clear();

    graphics.fillStyle(0x302117, 1);
    graphics.fillEllipse(12, 12, 23, 14);
    graphics.fillTriangle(2, 12, 8, 2, 13, 12);
    graphics.fillTriangle(11, 12, 18, 1, 23, 13);
    graphics.fillStyle(0x69472d, 1);
    graphics.fillEllipse(10, 9, 12, 6);
    graphics.fillTriangle(4, 12, 9, 5, 13, 12);
    graphics.fillStyle(0x9a7046, 0.9);
    graphics.fillEllipse(9, 8, 5, 2);
    graphics.generateTexture('emergence_dirt_clod', 24, 18);
    graphics.clear();

    graphics.fillStyle(0x261d1a, 0.98);
    graphics.fillEllipse(15, 13, 29, 13);
    graphics.fillEllipse(5, 9, 9, 12);
    graphics.fillEllipse(26, 7, 7, 10);
    graphics.fillTriangle(2, 12, 1, 3, 8, 10);
    graphics.fillTriangle(23, 11, 30, 2, 28, 14);
    graphics.fillStyle(0x5b4537, 0.95);
    graphics.fillEllipse(14, 10, 17, 5);
    graphics.fillStyle(0x97806b, 0.8);
    graphics.fillEllipse(11, 9, 6, 2);
    graphics.generateTexture('emergence_mud_splash', 32, 18);
    graphics.clear();

    // Layered flame and soft smoke sprites for the burning roadside wreck.
    graphics.fillStyle(0xd52c08, 0.96);
    graphics.fillTriangle(24, 0, 3, 48, 45, 48);
    graphics.fillEllipse(24, 43, 42, 24);
    graphics.fillStyle(0xff6a12, 0.98);
    graphics.fillTriangle(24, 12, 10, 48, 38, 48);
    graphics.fillEllipse(24, 46, 28, 16);
    graphics.fillStyle(0xffd66a, 0.95);
    graphics.fillTriangle(24, 25, 17, 49, 31, 49);
    graphics.fillEllipse(24, 47, 14, 11);
    graphics.generateTexture('car_fire_flame', 48, 56);
    graphics.clear();

    graphics.fillStyle(0x383735, 0.36);
    graphics.fillCircle(22, 32, 18);
    graphics.fillCircle(38, 26, 19);
    graphics.fillCircle(31, 43, 16);
    graphics.generateTexture('car_fire_smoke', 64, 64);
    graphics.clear();

    graphics.destroy();
  }

  create() {
    this.input.keyboard.enabled = true;

    this.mapData = this.cache.json.get(this.levelIndex === 1 ? 'level2_map' : 'level1_map');
    if (this.mapData?.width && this.mapData?.tilewidth) {
      this.levelWidth = this.mapData.width * this.mapData.tilewidth;
    }

    // Set up world bounds for the extended level
    this.physics.world.setBounds(0, 0, this.levelWidth, this.screenHeight);

    this.createLevel();
    this.createMapObjects();
    this.createZombieAtlasFrames();
    this.createZombieEmergenceFrames();
    this.createZombieReactionFrames();
    this.createZombies();
    this.createWerewolves();
    this.createPlayerAtlasFrames();
    this.createPlayer();
    this.createAnimations();
    this.setIdlePlayerTexture();
    this.createUI();
    this.createParallaxDiagnosticOverlay();
    this.setupInput();
    this.setupCamera();
    this.setupVisibilityPause();
  }

  registerParallaxLayer(layer) {
    this.parallaxLayers.push({ ...layer, objects: [...layer.objects], enabled: true });
    this.parallaxLayerById.set(layer.id, this.parallaxLayers[this.parallaxLayers.length - 1]);
  }

  createActorShadow(actor, width, height = 14) {
    const layers = [
      { scale: 1.9, alpha: 0.19 },
      { scale: 1.42, alpha: 0.15 },
      { scale: 0.9, alpha: 0.12 },
    ].map(({ scale, alpha }) => this.add.ellipse(
      actor.x,
      actor.y,
      width * scale,
      height * scale,
      0x070b12,
      alpha,
    ).setDepth(-1));
    if (!this.shadowsEnabled) layers.forEach(layer => layer.setVisible(false));

    const shadow = { actor, layers, width, height };
    this.actorShadows.push(shadow);
    actor.once('destroy', () => {
      layers.forEach(layer => layer.destroy());
      this.actorShadows = this.actorShadows.filter(entry => entry !== shadow);
    });
    return shadow;
  }

  updateActorShadows() {
    this.actorShadows = this.actorShadows.filter(({ actor }) => actor.active);
    for (const { actor, layers, width, height } of this.actorShadows) {
      if (!actor.visible) {
        layers.forEach(layer => layer.setVisible(false));
        continue;
      }
      const airborne = actor.state === 'jump' && Number.isFinite(actor.jumpBaseY);
      const jumpHeight = airborne ? Math.max(0, actor.jumpBaseY - actor.y) : 0;
      const jumpRatio = Phaser.Math.Clamp(jumpHeight / 150, 0, 1);
      const groundX = actor.x;
      const groundY = airborne ? actor.jumpBaseY : actor.y;
      const bodyHalfHeight = actor.visualHalfHeight ?? (actor === this.player
        ? this.playerBodyHeight / 2
        : actor.displayHeight / 2);
      const footY = groundY + bodyHalfHeight;
      const fallen = actor === this.player && (this.isFallen || this.isProne);
      const jumpScale = 1 - jumpRatio * 0.4;
      const fallenStretch = fallen ? 1.8 : 1;
      const jumpAlpha = 1 - jumpRatio * 0.45;
      const contactOffset = Math.max(4, height * 0.3);

      layers.forEach((layer, index) => {
        const scale = [1.9, 1.42, 0.9][index];
        layer.setPosition(groundX, footY + contactOffset);
        layer.setDisplaySize(
          width * scale * fallenStretch * jumpScale,
          height * scale * (fallen ? 1.25 : jumpScale),
        );
        layer.setAlpha([0.19, 0.15, 0.12][index] * jumpAlpha);
        layer.setDepth(footY - 0.25 + index * 0.001);
      });
    }
  }

  updateTreeShadows() {
    if (!this.treeShadowPairs.length) return;
    const camera = this.cameras.main;
    const moonX = this.moon?.x ?? this.screenWidth - 135;
    const moonScreenY = this.moon?.y ?? 120;
    // The moon is a distant point source, so give its projection a high virtual
    // position while retaining the moon's actual screen-space horizontal position.
    const lightScreenY = moonScreenY - 1800;
    const roadEnabled = this.parallaxLayerById.get('road')?.enabled ?? true;

    for (const { tree, shadow } of this.treeShadowPairs) {
      const treeScrollX = tree.scrollFactorX ?? 1;
      const treeScrollY = tree.scrollFactorY ?? 1;
      const treeScreenX = tree.x - camera.scrollX * treeScrollX;
      const treeRootScreenY = tree.y - camera.scrollY * treeScrollY;
      const treeTopScreenY = treeRootScreenY - tree.displayHeight;
      const roadFarScreenY = this.getRoadPlayAreaBottomAt(tree.x) - camera.scrollY;
      const roadDepth = roadFarScreenY - treeRootScreenY;
      if (roadDepth <= 0 || !roadEnabled || !this.shadowsEnabled) {
        shadow.setVisible(false);
        continue;
      }

      // Project a ray from the moon through the tree crown to the far road
      // edge. This gives every tree its own shadow direction and length.
      const projection = (roadFarScreenY - lightScreenY) / (treeTopScreenY - lightScreenY);
      const tipScreenX = moonX + (treeScreenX - moonX) * projection;
      const shadowDx = tipScreenX - treeScreenX;
      const angle = Math.atan2(-shadowDx, roadDepth);
      const worldLength = roadDepth / (treeScrollY * Math.cos(angle));

      shadow.setVisible(true);
      shadow.setPosition(tree.x, tree.y);
      shadow.setRotation(angle);
      shadow.setScale(tree.scaleX * projection, worldLength / shadow.height);
      shadow.setDepth(this.playAreaTop - 0.1);
    }
  }

  updateMoonLight() {
    if (!this.moonLight || !this.moon) return;
    const camera = this.cameras.main;
    this.moonLight.x = camera.scrollX + this.moon.x;
    this.moonLight.y = camera.scrollY + this.moon.y;
    const moonLayer = this.parallaxLayerById.get('moon');
    this.moonLight.setIntensity(moonLayer?.enabled === false ? 0 : 1.25);
  }

  toggleShadows() {
    this.shadowsEnabled = !this.shadowsEnabled;
    for (const { layers } of this.actorShadows) {
      layers.forEach(layer => layer.setVisible(this.shadowsEnabled));
    }
    for (const { tree, shadow } of this.treeShadowPairs) {
      shadow.setVisible(this.shadowsEnabled);
      tree.setSelfShadow(this.shadowsEnabled, 0.55, 0.34);
    }
    this.updateTreeShadows();
  }

  addToParallaxLayer(id, object) {
    const layer = this.parallaxLayerById.get(id);
    if (!layer || !object) return;
    layer.objects.push(object);
    object.setScrollFactor(layer.scrollFactor);
    object.setVisible(layer.enabled);
  }

  createParallaxDiagnosticOverlay() {
    this.parallaxDebugGraphics = this.add.graphics()
      .setScrollFactor(0)
      .setDepth(5000)
      .setVisible(false);
    this.parallaxDebugHelpBg = this.add.rectangle(
      this.screenWidth / 2,
      this.screenHeight - 18,
      this.screenWidth,
      36,
      0x06080d,
      0.88,
    ).setScrollFactor(0).setDepth(5000).setVisible(false);
    this.parallaxDebugHelp = this.add.text(
      10,
      this.screenHeight - 29,
      'M: диагностика   Цифра слоя: вкл/выкл   B: тени вкл/выкл',
      { fontSize: '13px', fontFamily: 'monospace', color: '#ffffff' },
    ).setScrollFactor(0).setDepth(5001).setVisible(false);

    const digitOrder = ['0', '9', '8', '7', '6', '5'];
    const sortedLayers = [...this.parallaxLayers].sort(
      (a, b) => digitOrder.indexOf(a.digit) - digitOrder.indexOf(b.digit),
    );
    this.parallaxDebugLabels = sortedLayers.map((layer, index) => {
      const color = `#${layer.color.toString(16).padStart(6, '0')}`;
      const label = this.add.text(0, 0, '', {
        fontSize: '12px',
        fontFamily: 'monospace',
        color,
        backgroundColor: 'rgba(0, 0, 0, 0.78)',
        padding: { x: 4, y: 3 },
      }).setScrollFactor(0).setDepth(5001).setVisible(false);
      return { layer, label, order: index };
    });
  }

  toggleParallaxDiagnostics() {
    this.parallaxDiagnosticsVisible = !this.parallaxDiagnosticsVisible;
    const visible = this.parallaxDiagnosticsVisible;
    this.parallaxDebugGraphics?.setVisible(visible);
    this.parallaxDebugHelpBg?.setVisible(visible);
    this.parallaxDebugHelp?.setVisible(visible);
    this.parallaxDebugLabels.forEach(({ label }) => label.setVisible(visible));
    if (visible) this.updateParallaxDiagnostics();
  }

  toggleParallaxLayer(id) {
    const layer = this.parallaxLayerById.get(id);
    if (!layer) return;
    layer.enabled = !layer.enabled;
    layer.objects.forEach(object => {
      if (object?.active) object.setVisible(layer.enabled);
    });
    if (id === 'road') this.updateTreeShadows();
    if (this.parallaxDiagnosticsVisible) this.updateParallaxDiagnostics();
  }

  getParallaxLayerScreenBounds(layer) {
    const camera = this.cameras.main;
    const factor = layer.scrollFactor;
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;

    for (const object of layer.objects) {
      if (!object?.active || typeof object.getBounds !== 'function') continue;
      const bounds = object.getBounds();
      const screenLeft = bounds.x + camera.x - camera.scrollX * factor;
      const screenTop = bounds.y + camera.y - camera.scrollY * factor;
      left = Math.min(left, screenLeft);
      top = Math.min(top, screenTop);
      right = Math.max(right, screenLeft + bounds.width);
      bottom = Math.max(bottom, screenTop + bounds.height);
    }

    if (!Number.isFinite(left)) return null;
    if (layer.diagnosticTopObject?.active) {
      const topBounds = layer.diagnosticTopObject.getBounds();
      top = topBounds.y + camera.y - camera.scrollY * factor;
    }
    left = Math.max(camera.x, left);
    top = Math.max(camera.y, top);
    right = Math.min(camera.x + camera.width, right);
    // Parallax planes composite through the bottom of the viewport; pixels
    // below a layer's visible art stay transparent and reveal layers behind it.
    bottom = camera.y + camera.height;
    if (right <= left || bottom <= top) return null;
    return { x: left, y: top, width: right - left, height: bottom - top };
  }

  updateParallaxDiagnostics() {
    if (!this.parallaxDiagnosticsVisible || !this.parallaxDebugGraphics) return;
    const graphics = this.parallaxDebugGraphics;
    graphics.clear();

    this.parallaxDebugLabels.forEach(({ layer, label, order }) => {
      const bounds = this.getParallaxLayerScreenBounds(layer);
      if (!bounds) {
        label.setVisible(false);
        return;
      }

      graphics.lineStyle(2, layer.color, 0.95);
      graphics.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);
      label.setText(`[${layer.digit}] ${layer.name} — ${layer.enabled ? 'ВКЛ' : 'ВЫКЛ'}`);
      label.setPosition(
        Math.min(bounds.x + 4, this.screenWidth - label.width - 4),
        Math.min(bounds.y + 4 + order * 18, this.screenHeight - 52),
      );
      label.setVisible(true);
    });
  }

  setupVisibilityPause() {
    this.handleVisibilityChange = () => {
      if (document.hidden && !this.isPaused) {
        this.togglePause();
      }
    };

    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.handleWindowBlur = () => {
      if (!this.isPaused) {
        this.togglePause();
      }
    };
    window.addEventListener('blur', this.handleWindowBlur);
    this.events.once('shutdown', () => {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      window.removeEventListener('blur', this.handleWindowBlur);
    });
  }

  createAnimations() {
    this.anims.create({
      key: 'blackthorne_run',
      frames: [0, 1, 2, 3, 4, 5].map(frame => ({ key: 'blackthorne_hero', frame })),
      frameRate: 8,
      repeat: -1,
    });
    this.anims.create({
      key: 'blackthorne_shoot',
      frames: [
        { key: 'blackthorne_hero', frame: 6, duration: 230 },
        { key: 'blackthorne_hero', frame: 7, duration: 100 },
        { key: 'blackthorne_hero', frame: 8, duration: 250 },
      ],
      repeat: 0,
    });
    this.createZombieAtlasAnimations();
    this.anims.create({
      key: 'werewolf_run',
      frames: [1, 2, 3, 4].map(frame => ({ key: `werewolf_walk${frame}` })),
      frameRate: 12,
      repeat: -1,
    });
    this.createPlayerAtlasAnimations();
    this.createPlayerFistComboAnimations();

    this.anims.create({
      key: 'player_shoot_gun',
      frames: [
        { key: 'player_gun_shoot1', duration: 230 },
        { key: 'player_gun_shoot2', duration: 100 },
        { key: 'player_gun_shoot3', duration: 250 },
      ],
      repeat: 0,
    });
    this.anims.create({
      key: 'player_shoot_shotgun',
      frames: [
        { key: 'player_shotgun_shoot1', duration: 260 },
        { key: 'player_shotgun_shoot2', duration: 120 },
        { key: 'player_shotgun_shoot3', duration: 300 },
      ],
      repeat: 0,
    });
  }

  createPlayerAtlasFrames() {
    for (const character of ['fists', 'pistol', 'shotgun']) {
      const texture = this.textures.get(`player_atlas_${character}`);
      const layout = this.cache.json.get(`player_manifest_${character}`)?.frame_layout?.rows;
      if (!layout) continue;
      for (const [rowName, frames] of Object.entries(layout)) {
        frames.forEach((rect, index) => {
          const frameName = `${rowName}_${index}`;
          if (!texture.has(frameName)) texture.add(frameName, 0, rect.x, rect.y, rect.w, rect.h);
        });
      }

      const actionTexture = this.textures.get(`player_action_${character}`);
      const actionLayout = this.cache.json.get(`player_action_manifest_${character}`)?.frame_layout?.rows;
      if (!actionLayout) continue;
      for (const [rowName, frames] of Object.entries(actionLayout)) {
        frames.forEach((rect, index) => {
          const frameName = `${rowName}_${index}`;
          if (!actionTexture.has(frameName)) actionTexture.add(frameName, 0, rect.x, rect.y, rect.w, rect.h);
        });
      }

      const motionTexture = this.textures.get(`player_motion_${character}`);
      const motionLayout = this.cache.json.get(`player_motion_manifest_${character}`)?.frame_layout?.rows;
      if (!motionLayout) continue;
      for (const [rowName, frames] of Object.entries(motionLayout)) {
        frames.forEach((rect, index) => {
          const frameName = `${rowName}_${index}`;
          if (!motionTexture.has(frameName)) motionTexture.add(frameName, 0, rect.x, rect.y, rect.w, rect.h);
        });
      }
    }
  }

  createZombieAtlasFrames() {
    const texture = this.textures.get('zombie_atlas');
    const rows = this.cache.json.get('zombie_manifest')?.frame_layout?.rows;
    if (!rows) return;

    for (const [rowName, frames] of Object.entries(rows)) {
      frames.forEach((rect, index) => {
        const frameName = `${rowName}_${index}`;
        if (!texture.has(frameName)) texture.add(frameName, 0, rect.x, rect.y, rect.w, rect.h);
      });
    }
  }

  createZombieReactionFrames() {
    const texture = this.textures.get('zombie_reaction_atlas');
    const rows = this.cache.json.get('zombie_reaction_manifest')?.frame_layout?.rows;
    if (!texture || !rows) return;
    for (const [rowName, frames] of Object.entries(rows)) {
      frames.forEach((rect, index) => {
        const frameName = `${rowName}_${index}`;
        if (!texture.has(frameName)) texture.add(frameName, 0, rect.x, rect.y, rect.w, rect.h);
      });
    }
  }

  createZombieEmergenceFrames() {
    const texture = this.textures.get('zombie_emergence_atlas');
    const rows = this.cache.json.get('zombie_emergence_manifest')?.frame_layout?.rows;
    if (!texture || !rows) return;
    for (const [rowName, frames] of Object.entries(rows)) {
      frames.forEach((rect, index) => {
        const frameName = `${rowName}_${index}`;
        if (!texture.has(frameName)) texture.add(frameName, 0, rect.x, rect.y, rect.w, rect.h);
      });
    }
  }

  createZombieAtlasAnimations() {
    const rows = this.cache.json.get('zombie_manifest')?.animation?.rows;
    if (!rows) return;

    for (const [row, suffix] of [
      ['side_idle', 'idle'],
      ['side_walk', 'walk'],
      ['side_attack', 'attack'],
      ['side_hurt', 'hurt'],
      ['side_death', 'death'],
    ]) {
      const spec = rows[row];
      if (!spec) continue;
      const key = `zombie_${suffix}`;
      if (this.anims.exists(key)) continue;
      this.anims.create({
        key,
        frames: Array.from({ length: spec.frames }, (_, index) => ({
          key: 'zombie_atlas',
          frame: `${row}_${index}`,
        })),
        frameRate: spec.fps,
        repeat: spec.loop ? -1 : 0,
      });
    }

    const reactionRows = this.cache.json.get('zombie_reaction_manifest')?.animation?.rows;
    for (const [row, suffix] of [['side_fall', 'fall'], ['side_getup', 'getup']]) {
      const spec = reactionRows?.[row];
      const key = `zombie_${suffix}`;
      if (!spec || this.anims.exists(key)) continue;
      this.anims.create({
        key,
        frames: Array.from({ length: spec.frames }, (_, index) => ({
          key: 'zombie_reaction_atlas',
          frame: `${row}_${index}`,
        })),
        frameRate: spec.fps,
        repeat: spec.loop ? -1 : 0,
      });
    }

    const emergenceRows = this.cache.json.get('zombie_emergence_manifest')?.animation?.rows;
    for (const [row, suffix] of [
      ['side_emerge_dirt', 'emerge_dirt'],
      ['side_emerge_corn', 'emerge_corn'],
      ['side_emerge_puddle', 'emerge_puddle'],
    ]) {
      const spec = emergenceRows?.[row];
      const key = `zombie_${suffix}`;
      if (!spec || this.anims.exists(key)) continue;
      this.anims.create({
        key,
        frames: Array.from({ length: spec.frames }, (_, index) => ({
          key: 'zombie_emergence_atlas',
          frame: `${row}_${index}`,
        })),
        frameRate: spec.fps,
        repeat: 0,
      });
    }
  }

  setZombieCollisionPose(zombie, state) {
    const bounds = {
      idle: [-12, 24],
      walk: [-23, 32],
      attack: [-23, this.zombieBodyFrontExtent],
      hurt: [-24, 30],
    }[state] ?? [-12, 24];
    const scale = zombie.baseScale;
    zombie.visualOffsetX = ((bounds[0] + bounds[1]) / 2) * scale;
    zombie.visualHalfWidth = ((bounds[1] - bounds[0]) / 2) * scale;
    zombie.visualHalfHeight = this.enemyVisibleHeight / 2;
  }

  createPlayerAtlasAnimations() {
    for (const character of ['fists', 'pistol', 'shotgun']) {
      const manifest = this.cache.json.get(`player_manifest_${character}`);
      const rows = manifest?.animation?.rows;
      if (!rows) continue;
      const weapon = character === 'pistol' ? 'gun' : character;
      const atlas = `player_atlas_${character}`;
      for (const [row, suffix] of [['side_idle', 'idle'], ['side_walk', 'walk']]) {
        const spec = rows[row];
        if (!spec) continue;
        const frames = Array.from({ length: spec.frames }, (_, i) => ({ key: atlas, frame: `${row}_${i}` }));
        const key = `player_${suffix}_${weapon}`;
        if (!this.anims.exists(key)) this.anims.create({ key, frames, frameRate: spec.fps, repeat: -1 });
      }

      const hurtManifest = this.cache.json.get(`player_hurt_manifest_${character}`);
      const hurtSpec = hurtManifest?.animation?.rows?.side_hurt;
      const hurtAtlas = `player_hurt_atlas_${character}`;
      const hurtKey = `player_hurt_${weapon}`;
      if (hurtSpec && !this.anims.exists(hurtKey)) {
        const hurtTexture = this.textures.get(hurtAtlas);
        const hurtFrames = hurtManifest.frame_layout?.rows?.side_hurt ?? [];
        hurtFrames.forEach((rect, index) => {
          const frameName = `side_hurt_${index}`;
          if (!hurtTexture.has(frameName)) hurtTexture.add(frameName, 0, rect.x, rect.y, rect.w, rect.h);
        });
        this.anims.create({
          key: hurtKey,
          frames: Array.from({ length: hurtSpec.frames }, (_, i) => ({ key: hurtAtlas, frame: `side_hurt_${i}` })),
          frameRate: hurtSpec.fps,
          repeat: 0,
        });
      }

      const actionManifest = this.cache.json.get(`player_action_manifest_${character}`);
      const action = actionManifest?.animation?.rows?.side_attack;
      if (action) {
        const key = `player_attack_${weapon}`;
        if (!this.anims.exists(key)) {
          this.anims.create({
            key,
            frames: Array.from({ length: action.frames }, (_, i) => ({
              key: `player_action_${character}`,
              frame: `side_attack_${i}`,
            })),
            frameRate: action.fps,
            repeat: 0,
          });
        }
      }

      const motionManifest = this.cache.json.get(`player_motion_manifest_${character}`);
      for (const [row, spec] of Object.entries(motionManifest?.animation?.rows ?? {})) {
        if (row === 'side_idle') continue;
        const state = row.replace(/^side_/, '');
        const key = `player_${state}_${weapon}`;
        if (this.anims.exists(key)) continue;
        this.anims.create({
          key,
          frames: Array.from({ length: spec.frames }, (_, i) => ({
            key: `player_motion_${character}`,
            frame: `${row}_${i}`,
          })),
          frameRate: spec.fps,
          repeat: 0,
        });
      }
    }
  }

  createPlayerFistComboAnimations() {
    const texture = this.textures.get('player_fist_combo_atlas');
    const manifest = this.cache.json.get('player_fist_combo_manifest');
    const rows = manifest?.frame_layout?.rows;
    if (!texture || !rows) return;

    const animations = [
      ['side_attack_right', 'player_combo_right'],
      ['side_attack_left', 'player_combo_left'],
      ['side_uppercut', 'player_combo_uppercut'],
    ];
    for (const [row, key] of animations) {
      const rects = rows[row];
      const spec = manifest.animation?.rows?.[row];
      if (!rects || !spec) continue;
      rects.forEach((rect, index) => {
        const frameName = `${row}_${index}`;
        if (!texture.has(frameName)) texture.add(frameName, 0, rect.x, rect.y, rect.w, rect.h);
      });
      if (this.anims.exists(key)) continue;
      this.anims.create({
        key,
        frames: Array.from({ length: spec.frames }, (_, index) => ({
          key: 'player_fist_combo_atlas',
          frame: `${row}_${index}`,
        })),
        frameRate: spec.fps,
        repeat: 0,
      });
    }
  }

  setupCamera() {
    // Camera follows player
    this.cameras.main.setBounds(0, 0, this.levelWidth, this.screenHeight);
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
  }

  createLevel() {
    this.parallaxLayers = [];
    this.parallaxLayerById = new Map();
    this.parallaxDiagnosticsVisible = false;

    const height = this.screenHeight;
    const isForestLevel = this.levelIndex === 1;

    // Star field stays fixed to the camera while clouds drift independently.
    this.backgroundLayer = this.add.tileSprite(
      this.screenWidth / 2,
      this.screenHeight / 2,
      this.screenWidth,
      this.screenHeight,
      'starry_night',
    )
      .setScrollFactor(0)
      .setDepth(-100);
    this.backgroundLayer.tilePositionX = 540;
    this.backgroundLayer.tilePositionY = 260;
    this.registerParallaxLayer({
      id: 'sky',
      digit: '5',
      name: 'Звёздное небо',
      color: 0xb48cff,
      scrollFactor: 0,
      objects: [this.backgroundLayer],
    });

    // Soft moonlight sits behind the forest canopy. As the parallax trees move
    // across it, their opaque silhouettes naturally interrupt the glow.
    const moonlight = this.add.graphics()
      .setScrollFactor(0)
      .setDepth(-99.5);
    for (let i = 13; i >= 0; i--) {
      const progress = i / 13;
      moonlight.fillStyle(0xb9d8ff, 0.003 + progress * 0.002);
      moonlight.fillEllipse(
        this.screenWidth - 135,
        132,
        260 + (1 - progress) * 520,
        220 + (1 - progress) * 420,
      );
    }
    // A broad, very faint spill carries the moonlight down toward the treeline.
    for (let i = 7; i >= 0; i--) {
      const progress = i / 7;
      moonlight.fillStyle(0x9ebde8, 0.002 + progress * 0.0015);
      moonlight.fillEllipse(
        this.screenWidth - 190,
        330,
        500 + (1 - progress) * 500,
        110 + (1 - progress) * 150,
      );
    }
    this.tweens.add({
      targets: moonlight,
      alpha: { from: 0.82, to: 1 },
      duration: 7200,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });

    this.moon = this.add.image(this.screenWidth - 135, 120, 'full_moon')
      .setDisplaySize(160, 160)
      .setScrollFactor(0)
      .setDepth(-98);
    this.lights.enable().setAmbientColor(0x465064);
    this.moonLight = this.lights.addLight(
      this.cameras.main.scrollX + this.moon.x,
      this.cameras.main.scrollY + this.moon.y,
      1500,
      0xaac7ff,
      1.25,
      420,
    );
    this.registerParallaxLayer({
      id: 'moon',
      digit: '6',
      name: 'Луна',
      color: 0xfff0a3,
      scrollFactor: 0,
      objects: [moonlight, this.moon],
    });

    const cloudLayer = this.add.tileSprite(
      this.screenWidth / 2,
      this.screenHeight / 2,
      this.screenWidth,
      this.screenHeight,
      'night_clouds',
    )
      .setScrollFactor(0)
      .setAlpha(0.28)
      .setDepth(-97);
    this.cloudLayer = cloudLayer;
    cloudLayer.tilePositionY = 150;
    this.registerParallaxLayer({
      id: 'clouds',
      digit: '7',
      name: 'Облака',
      color: 0x65d6ff,
      scrollFactor: 0,
      objects: [cloudLayer],
    });
    this.tweens.add({
      targets: cloudLayer,
      tilePositionX: -1024,
      duration: 120000,
      ease: 'Linear',
      repeat: -1,
    });

    if (!isForestLevel) {
      // The cliff enters first; the castle on its right ridge comes into view later as the camera advances.
      this.castleLayer = this.add.image(0, 0, 'castle_cliff_panorama')
        .setOrigin(0, 0);
      this.castleLayer.setDisplaySize(this.castleLayer.width, this.screenHeight);
      this.castleLayer.setScrollFactor(0.18).setDepth(-96);
      this.registerParallaxLayer({
        id: 'castle',
        digit: '8',
        name: 'Горы и замок',
        color: 0xffb86b,
        scrollFactor: 0.18,
        objects: [this.castleLayer],
      });
    }

    const hasTileLayers = this.mapData?.layers?.some(layer => layer.type === 'tilelayer');
    if (hasTileLayers) {
      this.renderTileLayers();
    } else {
      // Create tiled ground across the entire level
      for (let x = 0; x < this.levelWidth; x += 32) {
        // Forest canopy (top area)
        for (let y = 280; y < this.playAreaTop; y += 32) {
          const tint = isForestLevel ? 0x0f2010 : 0x1a3010;
          this.add.image(x + 16, y + 16, 'grass').setTint(tint).setDepth(-10);
        }

        // Road (middle play area)
        for (let y = this.playAreaTop; y < this.playAreaBottom; y += 32) {
          if (isForestLevel) {
            this.add.image(x + 16, y + 16, 'grass').setTint(0x2a4a20).setDepth(-10);
          } else {
            this.add.image(x + 16, y + 16, 'sand').setTint(0x6a5040).setDepth(-10);
          }
        }

        // Forest floor (bottom area)
        for (let y = this.playAreaBottom; y < height; y += 32) {
          const tint = isForestLevel ? 0x102510 : 0x1a3510;
          this.add.image(x + 16, y + 16, 'grass').setTint(tint).setDepth(-10);
        }
      }

      if (!isForestLevel) {
        // Corn stalks across the level
        for (let x = 0; x < this.levelWidth; x += 20) {
          const offsetX = (Math.floor(x / 20) % 2) * 10;
          for (let row = 0; row < 2; row++) {
            const y = 295 + row * 30;
            if (y < this.playAreaTop - 10) {
              const corn = this.add.image(x + offsetX, y, 'corn');
              corn.setTint(0x2a4a20);
              corn.setDepth(y);
              corn.setScrollFactor(1);
            }
          }
        }
      } else {
        // Dark forest silhouettes above/below the road
        for (let i = 0; i < 40; i++) {
          const topX = Math.random() * this.levelWidth;
          const topY = 260 + Math.random() * 70;
          this.add.circle(topX, topY, 18 + Math.random() * 18, 0x0a1208, 0.9)
            .setDepth(-9);
        }

        for (let i = 0; i < 40; i++) {
          const bottomX = Math.random() * this.levelWidth;
          const bottomY = this.playAreaBottom + 20 + Math.random() * 70;
          this.add.circle(bottomX, bottomY, 18 + Math.random() * 18, 0x0a1208, 0.9)
            .setDepth(-9);
        }
      }
    }

  }

  renderTileLayers() {
    const layers = this.mapData.layers.filter(layer => layer.type === 'tilelayer');
    const tileWidth = this.mapData.tilewidth;
    const tileHeight = this.mapData.tileheight;
    const width = this.mapData.width;
    const groundFirstGid = this.getTilesetFirstGid('ground.tsx');
    const roadFirstRow = 11;
    const roadRowCount = 6;
    const roadsideTexture = this.levelIndex === 1 ? 'roadside_forest' : 'roadside_verge';
    const fieldTiles = [];

    for (const layer of layers) {
      if (!layer.visible) continue;
      const data = layer.data || [];
      for (let index = 0; index < data.length; index++) {
        const gid = data[index];
        if (!gid) continue;
        const frame = gid - groundFirstGid;
        if (frame < 0 || frame > 3) continue;
        const row = Math.floor(index / width);
        // The shifted shoulder and road now cover map rows 11 through 18.
        if (row >= roadFirstRow && row < roadFirstRow + roadRowCount + 2) continue;
        // Replace the schematic field tiles in level one with the photo forest band.
        if (this.levelIndex === 0 && (row === 9 || row === 10)) continue;
        const x = (index % width) * tileWidth + tileWidth / 2;
        const y = row * tileHeight + tileHeight / 2;
        const fieldTile = this.add.image(x, y, 'ground_tiles', frame).setDepth(-10);
        if (row === 9 || row === 10) {
          fieldTile.setScrollFactor(this.fieldScrollFactor);
          fieldTiles.push(fieldTile);
        }
      }
    }

    if (fieldTiles.length) {
      this.registerParallaxLayer({
        id: 'field',
        digit: '9',
        name: 'Поле / лес',
        color: 0x7dff7d,
        scrollFactor: this.fieldScrollFactor,
        objects: fieldTiles,
      });
    }

    const roadWidth = width * tileWidth;
    const roadObjects = [];
    const shoulderSegments = [];
    const segmentWidth = 256;
    const segmentStep = 160;
    const upperVergeTop = 11 * tileHeight + this.roadShiftY - 64;
    const lowerVergeBottom = 11 * tileHeight + this.roadShiftY + roadRowCount * tileHeight;
    for (let startX = -80; startX < roadWidth; startX += segmentStep) {
      const centerX = startX + segmentWidth / 2;
      const topY = this.getRoadPlayAreaTopAt(centerX);
      const bottomY = this.getRoadPlayAreaBottomAt(centerX);
      const laneHeight = bottomY - topY;
      const shoulder = this.add.tileSprite(
        centerX,
        (upperVergeTop + topY) / 2,
        segmentWidth,
        Math.max(1, topY - upperVergeTop),
        roadsideTexture,
      ).setScrollFactor(1).setDepth(-11);
      const lowerVerge = this.add.tileSprite(
        centerX,
        (bottomY + lowerVergeBottom) / 2,
        segmentWidth,
        Math.max(1, lowerVergeBottom - bottomY),
        'roadside_forest',
      ).setScrollFactor(1).setDepth(-11);
      const roadSurface = this.add.tileSprite(
        centerX,
        (topY + bottomY) / 2,
        segmentWidth,
        laneHeight,
        'dirt_road',
      ).setScrollFactor(1).setDepth(-10);
      roadObjects.push(shoulder, lowerVerge, roadSurface);
      shoulderSegments.push(shoulder);
    }
    this.registerParallaxLayer({
      id: 'road',
      digit: '0',
      name: 'Дорога и обочина',
      color: 0xff6666,
      scrollFactor: 1,
      objects: roadObjects,
      diagnosticTopObject: shoulderSegments[0],
    });
  }

  getRoadBendAt(x) {
    return Math.sin(x / 1450 + 0.35) * 18 + Math.sin(x / 680 + 2.1) * 6;
  }

  getRoadPlayAreaTopAt(x) {
    return this.playAreaTop + this.getRoadBendAt(x)
      + Math.sin(x / 1050 + 1.4) * 34
      + Math.sin(x / 470 + 2.5) * 12;
  }

  getRoadPlayAreaBottomAt(x) {
    return this.playAreaBottom + this.getRoadBendAt(x)
      + Math.sin(x / 1270 + 4.2) * 36
      + Math.sin(x / 560 + 0.8) * 10;
  }

  getRoadYAt(x, baseY) {
    const depth = Phaser.Math.Clamp(
      (baseY - this.playAreaTop) / (this.playAreaBottom - this.playAreaTop),
      0,
      1,
    );
    const top = this.getRoadPlayAreaTopAt(x);
    const bottom = this.getRoadPlayAreaBottomAt(x);
    return top + (bottom - top) * depth;
  }

  getTilesetFirstGid(sourceSuffix) {
    if (!this.mapData?.tilesets) return 1;
    const match = this.mapData.tilesets.find(tileset => tileset.source?.endsWith(sourceSuffix));
    return match?.firstgid ?? 1;
  }

  createMapObjects() {
    this.obstacles = [];
    this.pits = [];
    this.dirtStreams = [];

    if (!this.mapData?.layers) return;

    const layers = this.mapData.layers;
    for (const layer of layers) {
      if (layer.type !== 'objectgroup') continue;

      if (layer.name === 'cars') {
        for (const obj of layer.objects || []) {
          if (!obj.gid) continue;
          const wreckVariants = ['car_wreck_red', 'car_wreck_wagon', 'car_wreck_pickup'];
          const variant = wreckVariants[((obj.id ?? 1) - 1) % wreckVariants.length];
          const centerX = obj.x + obj.width / 2;
          const desiredWidth = 188 + (((obj.id ?? 1) - 1) % 3) * 10;
          const car = this.add.image(centerX, obj.y + this.roadShiftY, variant);
          car.setScale(desiredWidth / car.width);
          const baseFootY = obj.y + this.roadShiftY;
          const roadFootY = this.getRoadYAt(centerX, baseFootY);
          car.y = roadFootY - car.displayHeight / 2;
          car.hitWidth = car.displayWidth;
          car.footY = roadFootY;
          // Use the visible car footprint with no extra invisible spacing.
          car.hitHeight = car.displayHeight;
          car.hitY = car.y;
          car.collisionTolerance = 0;
          car.setDepth(car.footY);
          this.addToParallaxLayer('road', car);
          this.obstacles.push(car);
          if (this.levelIndex === 0 && obj.id === 1) this.addBurningCarEffect(car);
        }
      }

      if (layer.name === 'dirt_streams') {
        for (const obj of layer.objects || []) {
          const x = obj.x + obj.width / 2;
          const baseY = obj.y - obj.height / 2 + this.roadShiftY;
          const y = this.getRoadYAt(x, baseY);
          const variationSeed = Math.abs(Math.sin(x * 0.017 + y * 0.031) * 43758.5453) % 1;
          const segment = this.add.image(x, y, 'mud_puddle');
          const puddleWidth = 70 + variationSeed * 48;
          const puddleHeight = 24 + variationSeed * 12;
          segment.setDisplaySize(puddleWidth, puddleHeight);
          segment.setRotation((variationSeed - 0.5) * 0.8);
          segment.setFlipX(variationSeed > 0.5);
          segment.setDepth(-4);
          segment.hitWidth = puddleWidth;
          segment.hitHeight = puddleHeight;
          segment.footY = y + puddleHeight / 2;
          this.pits.push(segment);
          this.addToParallaxLayer('road', segment);
        }
      }

      if (layer.name === 'corn') {
        for (const obj of layer.objects || []) {
          if (!obj.gid) continue;
          const x = obj.x + obj.width / 2;
          const edgeY = this.getRoadPlayAreaTopAt(x);
          const corn = this.add.image(x, edgeY, 'roadside_corn');
          const width = 42 + (obj.id % 4) * 4;
          corn.setScale(width / corn.width);
          corn.y = edgeY - corn.displayHeight / 2;
          corn.setFlipX(obj.id % 2 === 0);
          corn.setDepth(edgeY);
          this.addToParallaxLayer('road', corn);
        }
      }
    }

    this.createAdditionalMudPuddles();
    if (this.levelIndex === 0) {
      this.createRoadsideTrees();
    }
    this.createRoadEdgeGrassProps();
    if (this.levelIndex === 1) {
      this.createForestRoadsideProps();
    } else {
      this.createFieldRoadsideProps();
    }
  }

  createAdditionalMudPuddles() {
    const puddleCount = 24;
    const startX = this.screenWidth + 80;
    const endX = this.levelWidth - 180;

    for (let index = 0; index < puddleCount; index++) {
      let candidate = null;
      for (let attempt = 0; attempt < 48; attempt++) {
        const x = startX + Math.random() * Math.max(1, endX - startX);
        const top = this.getRoadPlayAreaTopAt(x);
        const bottom = this.getRoadPlayAreaBottomAt(x);
        const y = top + 24 + Math.random() * Math.max(1, bottom - top - 48);
        const seed = Math.abs(Math.sin((index + 17) * 13.73 + x * 0.019) * 43758.5453) % 1;
        const puddleWidth = 82 + seed * 62;
        const puddleHeight = 28 + seed * 18;
        const overlapsPuddle = this.pits.some(pit => {
          const dx = Math.abs(x - pit.x);
          const dy = Math.abs(y - pit.y);
          const pitWidth = pit.hitWidth ?? pit.displayWidth ?? pit.width;
          const pitHeight = pit.hitHeight ?? pit.displayHeight ?? pit.height;
          return dx < (puddleWidth + pitWidth) * 0.32 + 22
            && dy < (puddleHeight + pitHeight) * 0.45 + 12;
        });
        if (overlapsPuddle) continue;

        const overlapsWreck = this.obstacles.some(obstacle => {
          const bounds = this.getObstacleBounds(obstacle);
          return x + puddleWidth / 2 > bounds.left - 12
            && x - puddleWidth / 2 < bounds.right + 12
            && y + puddleHeight / 2 > bounds.top - 10
            && y - puddleHeight / 2 < bounds.bottom + 10;
        });
        if (overlapsWreck) continue;

        candidate = { x, y, seed, puddleWidth, puddleHeight };
        break;
      }
      if (!candidate) continue;

      const { x, y, seed, puddleWidth, puddleHeight } = candidate;
      const puddle = this.add.image(x, y, 'mud_puddle');
      puddle.setDisplaySize(puddleWidth, puddleHeight);
      puddle.setRotation((seed - 0.5) * 0.76);
      puddle.setFlipX(seed > 0.5);
      puddle.setDepth(-4);
      puddle.hitWidth = puddleWidth;
      puddle.hitHeight = puddleHeight;
      puddle.footY = y + puddleHeight / 2;
      this.pits.push(puddle);
      this.addToParallaxLayer('road', puddle);
    }
  }

  createRoadsideTrees() {
    const spacing = 230;
    const count = Math.ceil(this.levelWidth / spacing) + 2;
    const treeTextures = ['field_tree_oak', 'field_tree_birch', 'field_tree_spruce'];
    const vergeTop = 11 * 32 + this.roadShiftY - 64;
    for (let i = 0; i < count; i++) {
      const seed = Math.abs(Math.sin((i + 5) * 29.17) * 43758.5453) % 1;
      const sizeSeed = Math.abs(Math.sin((i + 13) * 18.37) * 18634.179) % 1;
      const depthSeed = Math.abs(Math.sin((i + 23) * 41.73) * 31783.419) % 1;
      const x = i * spacing - 120 + (seed - 0.5) * 105;
      const vergeBottom = this.getRoadPlayAreaTopAt(x);
      const rootY = vergeTop + 8 + depthSeed * Math.max(0, vergeBottom - vergeTop - 16);
      const texture = treeTextures[Math.floor(seed * treeTextures.length)];
      const trees = this.add.image(x, rootY, texture);
      const targetHeight = 220 + sizeSeed * 105;
      trees.setScale(targetHeight / trees.height);
      trees.setOrigin(0.5, 1);
      const flipX = sizeSeed > 0.55;
      trees.setFlipX(flipX);
      trees.setLighting(true).setSelfShadow(this.shadowsEnabled, 0.55, 0.34);
      trees.setDepth(rootY);
      this.addToParallaxLayer('road', trees);

      // The flipped alpha silhouette starts at the roots and stretches to the
      // opposite road edge; updateTreeShadows aims it away from the moon.
      const treeShadow = this.add.image(
        x,
        rootY,
        texture,
      );
      treeShadow.setScale(trees.scaleX * 0.82, trees.scaleY);
      treeShadow.setOrigin(0.5, 0);
      treeShadow.setFlipX(flipX);
      treeShadow.setFlipY(true);
      treeShadow.setTint(0x030711);
      treeShadow.setAlpha(0.84);
      treeShadow.setDepth(this.playAreaTop - 0.1);
      this.addToParallaxLayer('road', treeShadow);
      this.treeShadowPairs.push({ tree: trees, shadow: treeShadow });
    }
  }

  createRoadEdgeGrassProps() {
    const spacing = 220;
    const count = Math.ceil(this.levelWidth / spacing);
    for (let i = 0; i < count; i++) {
      const seed = Math.abs(Math.sin((i + 11) * 17.73) * 43758.5453) % 1;
      const x = 70 + i * spacing + (seed - 0.5) * 125;
      if (x < 0 || x > this.levelWidth) continue;

      const topEdge = this.getRoadPlayAreaTopAt(x);
      const bottomEdge = this.getRoadPlayAreaBottomAt(x);
      for (const [side, edgeY] of [['top', topEdge], ['bottom', bottomEdge]]) {
        // Anchor each clump at the road edge so blades overlap both textures.
        const useWeeds = (i + (side === 'bottom' ? 1 : 0)) % 3 === 1;
        const prop = this.add.image(
          x,
          edgeY + (side === 'top' ? 3 : 1),
          useWeeds ? 'roadside_weeds' : 'roadside_grass',
        );
        const width = (useWeeds ? 68 : 72) + seed * (useWeeds ? 54 : 62);
        prop.setScale(width / prop.width);
        prop.setOrigin(0.5, 1);
        prop.setFlipX((i + (side === 'bottom' ? 1 : 0)) % 2 === 1);
        prop.setRotation((seed - 0.5) * 0.12);
        prop.setDepth(-6);
        this.addToParallaxLayer('road', prop);
      }
    }
  }

  createForestRoadsideProps() {
    const countPerSide = 18;
    const usableWidth = this.levelWidth - 360;
    for (let i = 0; i < countPerSide; i++) {
      const seed = Math.abs(Math.sin((i + 1) * 19.19) * 43758.5453) % 1;
      const x = 180 + (i / (countPerSide - 1)) * usableWidth + (seed - 0.5) * 110;
      const propKey = seed > 0.72 ? 'roadside_wood' : 'roadside_fern';
      const width = propKey === 'roadside_wood' ? 82 + seed * 38 : 82 + seed * 54;
      const topEdge = this.getRoadPlayAreaTopAt(x);
      const bottomEdge = this.getRoadPlayAreaBottomAt(x);
      for (const [side, y] of [
        ['top', topEdge - 40 + (seed - 0.5) * 24],
        ['bottom', bottomEdge + 46 + (seed - 0.5) * 24],
      ]) {
        const prop = this.add.image(x, y, propKey);
        prop.setScale(width / prop.width);
        prop.setFlipX((i + (side === 'bottom' ? 1 : 0)) % 2 === 1);
        prop.setRotation((seed - 0.5) * 0.18);
        prop.setDepth(-6);
        this.addToParallaxLayer('road', prop);
      }
    }
  }

  addBurningCarEffect(car) {
    this.burningCars.push({
      car,
      radiusX: car.displayWidth / 2 + 28,
      radiusY: car.displayHeight / 2 + 24,
      centerY: car.footY - 10,
    });

    const glow = this.add.ellipse(car.x + 8, car.y + 8, 118, 58, 0xff5414, 0.18)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(car.depth - 0.1);
    this.addToParallaxLayer('road', glow);
    this.tweens.add({
      targets: glow,
      alpha: { from: 0.12, to: 0.26 },
      scaleX: { from: 0.88, to: 1.14 },
      scaleY: { from: 0.9, to: 1.2 },
      duration: 620,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const flameOffsets = [-42, -16, 12, 39];
    flameOffsets.forEach((offset, index) => {
      const baseX = car.x + offset;
      const baseY = car.y - 5 - (index % 2) * 4;
      const scaleX = 0.62 + (index % 3) * 0.12;
      const scaleY = 0.72 + ((index + 1) % 3) * 0.13;
      const flame = this.add.image(baseX, baseY, 'car_fire_flame')
        .setOrigin(0.5, 0.92)
        .setScale(scaleX, scaleY)
        .setRotation((index - 1.5) * 0.08)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(car.depth + 1);
      this.addToParallaxLayer('road', flame);
      this.tweens.add({
        targets: flame,
        y: baseY - 5 - (index % 2) * 3,
        scaleX: scaleX * 1.12,
        scaleY: scaleY * 1.18,
        alpha: { from: 0.76, to: 1 },
        duration: 260 + index * 75,
        delay: index * 90,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    });

    for (let index = 0; index < 3; index++) {
      const smoke = this.add.image(car.x + 14 + index * 8, car.y - 33, 'car_fire_smoke')
        .setScale(0.36)
        .setAlpha(0.32)
        .setDepth(car.depth + 2);
      this.addToParallaxLayer('road', smoke);
      this.tweens.add({
        targets: smoke,
        y: smoke.y - 44 - index * 7,
        scale: 1.05 + index * 0.12,
        alpha: 0,
        duration: 1450 + index * 180,
        delay: index * 430,
        repeat: -1,
        ease: 'Sine.easeOut',
      });
    }
  }

  isInsideCarFire(x, footY, fire) {
    const dx = (x - fire.car.x) / fire.radiusX;
    const dy = (footY - fire.centerY) / fire.radiusY;
    return dx * dx + dy * dy <= 1;
  }

  updateFireHazards(time) {
    if (!this.burningCars.length) return;
    const fire = this.burningCars.find(({ car }) => car.active);
    if (!fire) return;

    if (this.player?.active && !this.isGameOver) {
      const playerFoot = this.player.y + this.playerBodyHeight / 2;
      if (this.isInsideCarFire(this.player.x, playerFoot, fire) && time >= this.playerFireDamageAt) {
        this.playerFireDamageAt = time + 1000;
        this.playerHealth = Math.max(0, this.playerHealth - 1);
        this.updatePlayerHealthBar();
        if (this.playerHealth <= 0) this.playerDeath();
      }
    }

    for (const zombie of [...this.zombies]) {
      if (!zombie.active || !zombie.activated) continue;
      const zombieFoot = zombie.y + zombie.visualHalfHeight;
      if (this.isInsideCarFire(zombie.x, zombieFoot, fire)) {
        this.igniteZombie(zombie, time);
      }
      if (zombie.burning) this.updateBurningZombie(zombie, time);
    }
  }

  igniteZombie(zombie, time) {
    zombie.burningUntil = time + 5000;
    if (zombie.burning) return;

    zombie.burning = true;
    zombie.nextBurnDamageAt = time + 900;
    zombie.burnFlames = [-8, 9].map((offsetX, index) => {
      const scaleX = 0.2 + index * 0.04;
      const scaleY = 0.26 + index * 0.035;
      const flame = this.add.image(zombie.x + offsetX, zombie.y - 7, 'car_fire_flame')
        .setOrigin(0.5, 0.88)
        .setScale(scaleX, scaleY)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(zombie.depth + 1);
      return { flame, offsetX, offsetY: -7, scaleX, scaleY, phase: index * 1.8 };
    });
  }

  updateBurningZombie(zombie, time) {
    if (time >= zombie.burningUntil) {
      this.extinguishZombie(zombie);
      return;
    }

    for (const effect of zombie.burnFlames ?? []) {
      const flicker = (Math.sin(time * 0.016 + effect.phase) + 1) / 2;
      const facing = zombie.facingRight ? 1 : -1;
      effect.flame.setPosition(
        zombie.x + effect.offsetX * facing,
        zombie.y + effect.offsetY - flicker * 4,
      );
      effect.flame.setDepth(zombie.depth + 1);
      effect.flame.setScale(effect.scaleX * (0.86 + flicker * 0.3), effect.scaleY * (0.86 + flicker * 0.34));
      effect.flame.setAlpha(0.72 + flicker * 0.28);
    }

    if (time < zombie.nextBurnDamageAt) return;
    zombie.nextBurnDamageAt = time + 1000;
    zombie.health -= 1;
    if (zombie.health <= 0) {
      this.killZombie(zombie);
    } else {
      this.updateZombieHealthBar(zombie);
    }
  }

  extinguishZombie(zombie) {
    zombie.burning = false;
    zombie.burningUntil = 0;
    zombie.nextBurnDamageAt = 0;
    zombie.burnFlames?.forEach(({ flame }) => flame.destroy());
    zombie.burnFlames = [];
  }

  createFieldRoadsideProps() {
    const propCount = 14;
    const usableWidth = this.levelWidth - 500;
    for (let i = 0; i < propCount; i++) {
      const seed = Math.abs(Math.sin((i + 7) * 12.73) * 24634.6345) % 1;
      const x = 250 + (i / (propCount - 1)) * usableWidth + (seed - 0.5) * 150;
      const y = 566 + this.roadShiftY + (seed - 0.5) * 28;
      const wood = this.add.image(x, y, 'roadside_wood');
      wood.setScale((74 + seed * 54) / wood.width);
      wood.setFlipX(i % 2 === 1);
      wood.setRotation((seed - 0.5) * 0.28);
      wood.setDepth(-6);
      this.addToParallaxLayer('road', wood);
    }
  }

  showForestSign() {
    const centerX = this.screenWidth / 2;
    const centerY = this.screenHeight / 2 - 40;

    const signBg = this.add.rectangle(centerX, centerY, 500, 70, 0x0b0b0b, 0.85);
    signBg.setDepth(4000);
    signBg.setScrollFactor(0);

    const signText = this.add.text(centerX, centerY, 'Dark Forest Waits Ahead...', {
      fontSize: '28px',
      fontFamily: 'Georgia, serif',
      fontStyle: 'italic',
      fill: '#c9d1c3',
      stroke: '#000000',
      strokeThickness: 4,
    });
    signText.setOrigin(0.5, 0.5);
    signText.setDepth(4001);
    signText.setScrollFactor(0);

    this.tweens.add({
      targets: [signBg, signText],
      alpha: 0,
      duration: 1200,
      delay: 1000,
      onComplete: () => {
        signBg.destroy();
        signText.destroy();
        this.scene.restart({ levelIndex: 1 });
      }
    });
  }

  createDirtStreams() {
    // Create curved dirt streams that flow from top to bottom of road
    const numStreams = 15;
    const startX = this.screenWidth / 2;
    const endX = this.levelWidth - 400;

    for (let i = 0; i < numStreams; i++) {
      // Random starting X position
      const streamStartX = startX + Math.random() * (endX - startX);

      // Stream properties - curves using sine wave
      const curveAmplitude = 30 + Math.random() * 50; // How wide the curve is
      const curveFrequency = 0.02 + Math.random() * 0.03; // How many curves
      const phaseOffset = Math.random() * Math.PI * 2; // Random phase

      // Draw stream from top to bottom of play area
      const streamTop = this.playAreaTop + 10;
      const streamBottom = this.playAreaBottom - 10;
      const streamLength = streamBottom - streamTop;

      // Place dirt stream segments along the curved path
      const segmentSpacing = 10;
      const numSegments = Math.floor(streamLength / segmentSpacing);

      for (let j = 0; j < numSegments; j++) {
        const t = j / numSegments;
        const y = streamTop + t * streamLength;

        // Calculate X offset using sine wave for natural curve
        const curveOffset = Math.sin(t * Math.PI * 2 * curveFrequency * 20 + phaseOffset) * curveAmplitude;
        const x = streamStartX + curveOffset;

        // Add some randomness to each segment position
        const jitterX = (Math.random() - 0.5) * 6;
        const jitterY = (Math.random() - 0.5) * 4;

        const finalX = x + jitterX;
        const finalY = y + jitterY + this.getRoadBendAt(finalX);

        const segment = this.add.image(finalX, finalY, 'dirtStream');
        segment.setDepth(-4); // Just above the road but below road markers
        segment.setAlpha(0.7 + Math.random() * 0.3);

        // Randomly scale some segments for variety
        const scale = 0.8 + Math.random() * 0.6;
        segment.setScale(scale);

        // Slight rotation for natural look
        segment.setRotation((Math.random() - 0.5) * 0.3);

        // Track position for collision detection (every 3rd segment to reduce checks)
        if (j % 3 === 0) {
          this.dirtStreams.push({ x: finalX, y: finalY, radius: 12 * scale });
        }
      }
    }
  }

  createObstacles() {
    // Randomly place obstacles throughout the level
    // Leave first screen relatively clear for player start
    const startX = this.screenWidth;
    const endX = this.levelWidth - 200;

    // Number of obstacles per type
    const numCars = 25;
    const numPits = 20;

    // Place cars randomly
    for (let i = 0; i < numCars; i++) {
      const x = startX + Math.random() * (endX - startX);
      const y = this.playAreaTop + 30 + Math.random() * (this.playAreaBottom - this.playAreaTop - 60);

      const car = this.add.image(x, y, 'car');
      car.footY = car.y + car.height / 2;
      car.setDepth(car.footY);  // Depth based on Y position for proper sorting
      this.obstacles.push(car);
    }

    // Place pits randomly - pits don't block movement, stored separately
    const startPit = this.add.image(140, (this.playAreaTop + this.playAreaBottom) / 2 + 20, 'pit');
    startPit.footY = startPit.y + startPit.height / 2;
    startPit.setDepth(0);
    this.pits.push(startPit);

    for (let i = 0; i < numPits; i++) {
      const x = startX + Math.random() * (endX - startX);
      const y = this.playAreaTop + 20 + Math.random() * (this.playAreaBottom - this.playAreaTop - 40);

      const pit = this.add.image(x, y, 'pit');
      pit.footY = pit.y + pit.height / 2;
      pit.setDepth(0);  // Always below player
      this.pits.push(pit);
    }
  }

  createZombies() {
    if (this.levelIndex === 1) return;
    // Spawn zombies throughout the level
    const startX = this.screenWidth + 200;  // Start spawning after first screen
    const endX = this.levelWidth - 200;
    const emergenceMethods = Phaser.Utils.Array.Shuffle(['dirt', 'corn', 'puddle']);
    const puddleTargets = Phaser.Utils.Array.Shuffle([...this.pits]);
    const behindSpawnOffset = Phaser.Math.Between(0, 3);

    for (let i = 0; i < this.zombieSpawnCount; i++) {
      let x = startX;
      let y = this.playAreaTop + 20;
      const emergenceMethod = emergenceMethods[i % emergenceMethods.length];
      for (let attempt = 0; attempt < 50; attempt++) {
        if (emergenceMethod === 'puddle' && puddleTargets.length) {
          const puddle = puddleTargets[(i + attempt) % puddleTargets.length];
          x = Phaser.Math.Clamp(puddle.x + (Math.random() - 0.5) * 28, startX, endX);
          const poolDepth = puddle.hitHeight ? puddle.hitHeight / 2 : 12;
          y = puddle.y - this.enemyVisibleHeight / 2 + poolDepth;
        } else {
          x = startX + Math.random() * (endX - startX);
          const laneTop = this.getRoadPlayAreaTopAt(x);
          const roadBottom = this.getRoadPlayAreaBottomAt(x);
          y = emergenceMethod === 'corn'
            ? laneTop + 20
            : laneTop + 20 + Math.random() * (roadBottom - laneTop - 40);
        }
        const footY = y + this.enemyVisibleHeight / 2;
        const blocked = this.obstacles.some(obstacle => {
          const bounds = this.getObstacleBounds(obstacle);
          const tolerance = obstacle.collisionTolerance ?? this.depthTolerance;
          const overlapsX = x + this.zombieCollisionRadius > bounds.left
            && x - this.zombieCollisionRadius < bounds.right;
          const overlapsY = footY > bounds.top - tolerance && footY < bounds.bottom + tolerance;
          return overlapsX && overlapsY;
        });
        if (!blocked) break;
      }

      const zombie = this.add.sprite(x, y, 'zombie_atlas', 'side_idle_0');
      zombie.baseScale = this.enemyVisibleHeight / this.zombieAtlasSourceHeight;
      zombie.visualHalfHeight = this.enemyVisibleHeight / 2;
      this.setZombieCollisionPose(zombie, 'idle');
      zombie.setScale(zombie.baseScale);
      zombie.footY = zombie.y + zombie.visualHalfHeight;
      zombie.setDepth(zombie.footY);
      zombie.facingRight = Math.random() > 0.5;  // Random initial direction
      zombie.setFlipX(!zombie.facingRight);
      zombie.activated = false;
      zombie.isEmerging = false;
      zombie.emergenceMethod = emergenceMethod;
      zombie.spawnBehindHero = (i + behindSpawnOffset) % 4 === 0;
      zombie.setVisible(false);
      zombie.maxHealth = 7;
      zombie.health = 7;  // A full-health zombie survives one close shotgun blast and can recover
      zombie.stunned = false;
      zombie.knockbackVelocityX = 0;
      zombie.knockbackVelocityY = 0;
      zombie.burning = false;
      zombie.burnFlames = [];

      // Attack properties
      zombie.isAttacking = false;
      zombie.attackTimer = 0;
      zombie.attackDuration = 1000;
      zombie.attackCount = 0;

      // Create health bar
      zombie.healthBarBg = this.add.rectangle(x, y - zombie.visualHalfHeight - 10, 48, 5, 0x000000);
      zombie.healthBarBg.setDepth(zombie.footY + 1);
      zombie.healthBarBg.setVisible(false);
      zombie.healthBarFill = this.add.rectangle(x - 22, y - zombie.visualHalfHeight - 10, 44, 3, 0x00ff00);
      zombie.healthBarFill.setOrigin(0, 0.5);  // Left-aligned
      zombie.healthBarFill.setDepth(zombie.footY + 2);
      zombie.healthBarFill.setVisible(false);

      zombie.actorShadow = this.createActorShadow(zombie, Math.max(54, zombie.displayWidth * 0.7), 12);
      zombie.actorShadow.layers.forEach(layer => layer.setVisible(false));
      this.zombies.push(zombie);
    }
  }

  beginZombieEmergence(zombie) {
    if (!zombie?.active || zombie.activated) return;
    if (zombie.spawnBehindHero) {
      const spawn = this.getBehindHeroSpawnPosition(zombie);
      if (!spawn) return;
      zombie.setPosition(spawn.x, spawn.y);
      zombie.footY = spawn.footY;
      zombie.setDepth(zombie.footY);
      zombie.facingRight = this.player.x > zombie.x;
      zombie.setFlipX(!zombie.facingRight);
      zombie.healthBarBg.setPosition(zombie.x, zombie.y - zombie.visualHalfHeight - 10);
      zombie.healthBarBg.setDepth(zombie.footY + 1);
      zombie.healthBarFill.setPosition(zombie.x - 22, zombie.y - zombie.visualHalfHeight - 10);
      zombie.healthBarFill.setDepth(zombie.footY + 2);
    }
    zombie.activated = true;
    zombie.isEmerging = true;
    zombie.setVisible(true);
    zombie.healthBarBg.setVisible(true);
    zombie.healthBarFill.setVisible(true);
    this.spawnZombieEmergenceDebris(zombie);
    const animationKey = `zombie_emerge_${zombie.emergenceMethod}`;
    if (!this.anims.exists(animationKey)) {
      zombie.isEmerging = false;
      zombie.anims.play('zombie_idle', true);
      return;
    }

    this.setZombieCollisionPose(zombie, 'idle');
    zombie.anims.play(animationKey, true);
    zombie.once(`animationcomplete-${animationKey}`, () => {
      if (!zombie.active || !zombie.activated) return;
      zombie.isEmerging = false;
      zombie.setFlipX(!zombie.facingRight);
      zombie.anims.play('zombie_idle', true);
    });
  }

  spawnZombieEmergenceDebris(zombie) {
    const method = zombie.emergenceMethod;
    const puddleBurst = method === 'puddle';
    const count = puddleBurst ? 22 : method === 'dirt' ? 18 : 10;
    const texture = puddleBurst ? 'emergence_mud_splash' : 'emergence_dirt_clod';
    const groundY = zombie.y + zombie.visualHalfHeight - 8;

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const particle = this.add.sprite(
        zombie.x + side * (8 + Math.random() * 18),
        groundY - Math.random() * 10,
        texture,
      );
      const scale = puddleBurst ? 0.55 + Math.random() * 0.95 : 0.45 + Math.random() * 0.9;
      particle.setScale(scale);
      particle.setRotation((Math.random() - 0.5) * 0.8);
      particle.setAlpha(0.9);
      particle.setDepth(zombie.depth + 2 + Math.random() * 5);
      particle.velocityX = side * (35 + Math.random() * (puddleBurst ? 115 : 95));
      particle.velocityY = -65 - Math.random() * (puddleBurst ? 180 : 145);
      particle.gravity = puddleBurst ? 320 : 250;
      particle.angularVelocity = (Math.random() - 0.5) * 5;
      particle.life = 550 + Math.random() * 550;
      this.dirtParticles.push(particle);
    }
  }

  getBehindHeroSpawnPosition(zombie) {
    if (!this.player?.active) return null;
    const camera = this.cameras.main;
    const viewLeft = Math.max(0, camera.scrollX + 48);
    const viewRight = Math.min(this.levelWidth - 48, camera.scrollX + camera.width - 48);
    const behindDirection = this.facingRight ? -1 : 1;
    const availableSpace = behindDirection < 0
      ? this.player.x - viewLeft - 56
      : viewRight - this.player.x - 56;
    const maxDistance = Math.min(camera.width * 0.48, availableSpace);
    const minDistance = 150;
    if (maxDistance < minDistance) return null;

    for (let attempt = 0; attempt < 18; attempt++) {
      const distance = Phaser.Math.Between(minDistance, Math.floor(maxDistance));
      const x = this.player.x + behindDirection * distance;
      const top = this.getRoadPlayAreaTopAt(x);
      const bottom = this.getRoadPlayAreaBottomAt(x);
      const footY = Phaser.Math.Between(Math.ceil(top + 16), Math.floor(bottom - 16));
      const y = footY - zombie.visualHalfHeight;
      zombie.facingRight = this.player.x > x;
      const overlapsObstacle = this.isZombieOverlappingObstacle(zombie, x, y);
      const overlapsZombie = this.zombies.some(other => (
        other !== zombie && other.active && other.activated && !other.isEmerging
        && Math.hypot(other.x - x, other.footY - footY) < this.zombieCollisionRadius * 2
      ));
      const tooCloseToHero = Math.hypot(this.player.x - x, this.player.y + this.playerBodyHeight / 2 - footY) < 120;
      if (!overlapsObstacle && !overlapsZombie && !tooCloseToHero) return { x, y, footY };
    }
    return null;
  }

  createWerewolves() {
    if (this.levelIndex !== 1) return;

    const startX = this.screenWidth + 200;
    const endX = this.levelWidth - 200;

    for (let i = 0; i < this.werewolfSpawnCount; i++) {
      const x = startX + Math.random() * (endX - startX);
      const roadTop = this.getRoadPlayAreaTopAt(x);
      const roadBottom = this.getRoadPlayAreaBottomAt(x);
      const y = roadTop + 20 + Math.random() * (roadBottom - roadTop - 40);

      const werewolf = this.add.sprite(x, y, 'werewolf');
      werewolf.baseScale = this.enemyVisibleHeight / this.werewolfVisibleSourceHeight;
      werewolf.setScale(werewolf.baseScale);
      werewolf.footY = werewolf.y + werewolf.height / 2;
      werewolf.setDepth(werewolf.footY);
      werewolf.facingRight = Math.random() > 0.5;
      werewolf.setFlipX(!werewolf.facingRight);
      werewolf.health = this.werewolfMaxHealth;
      werewolf.state = 'approach';
      werewolf.biteCooldown = 0;
      werewolf.jumpCooldown = 1000 + Math.random() * 2000;
      werewolf.crouchTimer = 0;
      werewolf.jumpTimer = 0;
      werewolf.jumpDuration = 350;
      werewolf.jumpStartX = werewolf.x;
      werewolf.jumpTargetX = werewolf.x;
      werewolf.jumpHitApplied = false;
      werewolf.retreatDistance = 0;

      this.createActorShadow(werewolf, Math.max(62, werewolf.displayWidth * 0.62), 16);
      this.werewolves.push(werewolf);
    }
  }

  isPlayerOnDirt() {
    // Check if player is on a pit or dirt stream
    return this.isPlayerOverPit() !== null || this.isPlayerOnDirtStream();
  }

  isPlayerOnDirtStream() {
    const playerX = this.player.x;
    const playerFoot = this.player.y + this.playerBodyHeight / 2;

    for (const stream of this.dirtStreams) {
      const dx = playerX - stream.x;
      const dy = playerFoot - stream.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance < stream.radius + 15) {  // 15 = player foot radius tolerance
        return true;
      }
    }
    return false;
  }

  playerFall() {
    if (this.isFallen) return;

    this.cancelFistCombo();

    this.isFallen = true;
    this.isShooting = false;
    if (this.shootAnimationCompleteHandler) {
      this.player.off(this.shootAnimationCompleteEvent, this.shootAnimationCompleteHandler);
      this.shootAnimationCompleteHandler = null;
    }
    if (this.playerHurtCompleteHandler) {
      this.player.off(this.playerHurtCompleteEvent, this.playerHurtCompleteHandler);
      this.playerHurtCompleteHandler = null;
    }
    this.isProne = false;
    this.isProneActive = false;
    this.isRunning = false;
    this.player.anims.stop();
    this.stopRunTween();
    this.preFallWeapon = this.currentWeapon;

    if (this.fallTween) {
      this.fallTween.stop();
      this.fallTween = null;
    }
    if (this.getUpTimer) {
      this.getUpTimer.remove(false);
      this.getUpTimer = null;
    }

    this.player.setOrigin(0.5, 0.703125);
    this.player.setFlipX(!this.facingRight);
    const fallKey = `player_fall_${this.preFallWeapon}`;
    this.player.anims.play(fallKey);
    this.player.once(`animationcomplete-${fallKey}`, () => {
      if (!this.player?.active || !this.isFallen) return;
      this.getUpTimer = this.time.delayedCall(this.fallDuration, () => {
        this.getUpTimer = null;
        this.getUp();
      });
    });
  }

  getUp() {
    if (!this.isFallen || !this.player?.active) return;
    const weapon = this.preFallWeapon || this.currentWeapon;
    const getUpKey = `player_getup_fall_${weapon}`;
    this.player.anims.stop();
    this.player.setOrigin(0.5, 0.703125);
    this.player.setFlipX(!this.facingRight);
    this.player.anims.play(getUpKey);
    this.player.once(`animationcomplete-${getUpKey}`, () => {
      if (!this.player?.active) return;
      this.isFallen = false;
      this.preFallWeapon = null;
      this.setIdlePlayerTexture();
      this.player.setFlipX(!this.facingRight);
    });
  }

  isPlayerOverPit() {
    const playerLeft = this.player.x - this.playerBodyWidth / 2;
    const playerRight = this.player.x + this.playerBodyWidth / 2;
    const playerFoot = this.player.y + this.playerBodyHeight / 2;

    for (const pit of this.pits) {
      const pitWidth = pit.hitWidth ?? pit.width;
      const pitHeight = pit.hitHeight ?? pit.height;
      const pitLeft = pit.x - pitWidth / 2;
      const pitRight = pit.x + pitWidth / 2;
      const pitTop = pit.y - pitHeight / 2;
      const pitBottom = pit.y + pitHeight / 2;

      // Check horizontal overlap
      const horizontalOverlap = playerRight > pitLeft && playerLeft < pitRight;
      // Check if player's feet are within pit's Y range
      const verticalOverlap = playerFoot > pitTop && playerFoot < pitBottom + 10;

      if (horizontalOverlap && verticalOverlap) {
        return pit;
      }
    }
    return null;
  }

  spawnDirtParticle(pit) {
    // Spawn dirt particle rising from pit
    const pitWidth = pit.hitWidth ?? pit.displayWidth ?? pit.width;
    const pitHeight = pit.hitHeight ?? pit.displayHeight ?? pit.height;
    const x = pit.x + (Math.random() - 0.5) * pitWidth * 0.8;
    const y = pit.y + (Math.random() - 0.5) * pitHeight * 0.5;

    const dirt = this.add.sprite(x, y, 'dirt');
    dirt.setDepth(1000);
    dirt.velocityY = -30 - Math.random() * 40;  // Rise up
    dirt.velocityX = (Math.random() - 0.5) * 20;
    dirt.life = 500 + Math.random() * 300;  // Lifetime in ms
    dirt.setAlpha(0.8);
    this.dirtParticles.push(dirt);
  }

  updateDirtParticles(delta) {
    const deltaSeconds = delta / 1000;

    for (let i = this.dirtParticles.length - 1; i >= 0; i--) {
      const dirt = this.dirtParticles[i];

      // Move particle
      dirt.x += dirt.velocityX * deltaSeconds;
      dirt.y += dirt.velocityY * deltaSeconds;
      dirt.rotation += (dirt.angularVelocity ?? 0) * deltaSeconds;

      // Slow down and fade
      dirt.velocityY += (dirt.gravity ?? 60) * deltaSeconds;  // Gravity
      dirt.life -= delta;
      dirt.setAlpha(Math.max(0, dirt.life / 500));

      // Remove dead particles
      if (dirt.life <= 0) {
        dirt.destroy();
        this.dirtParticles.splice(i, 1);
      }
    }
  }

  updateZombies(delta) {
    const deltaSeconds = delta / 1000;
    const playerX = this.player.x;
    const playerY = this.player.y + this.playerVisualCenterOffsetY;

    for (let i = 0; i < this.zombies.length; i++) {
      const zombie = this.zombies[i];
      if (!zombie.activated) {
        if (Math.abs(zombie.x - playerX) > this.screenWidth * 0.85) continue;
        this.beginZombieEmergence(zombie);
        if (!zombie.activated) continue;
      }
      if (zombie.isEmerging) continue;
      let newX = zombie.x;
      let newY = zombie.y;

      // If stunned, apply knockback instead of following player
      if (zombie.stunned) {
        // Apply knockback movement
        if (zombie.knockbackVelocityX !== 0 || zombie.knockbackVelocityY !== 0) {
          newX += zombie.knockbackVelocityX * deltaSeconds;
          newY += zombie.knockbackVelocityY * deltaSeconds;

          // Decay knockback velocity
          const damping = Math.pow(0.9, deltaSeconds * 60);
          zombie.knockbackVelocityX *= damping;
          zombie.knockbackVelocityY *= damping;
        }
      } else {
        // Calculate direction to player
        const dx = playerX - zombie.x;
        const dy = playerY - zombie.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        // Check if close enough to attack
        const attackRange = this.playerSpriteHalfWidth + this.zombieBodyFrontExtent * zombie.baseScale + 2;
        if (distance <= attackRange) {
          // Start or continue attack
          if (!zombie.isAttacking) {
            zombie.isAttacking = true;
            zombie.attackTimer = 0;
            // Start attack animation (raise arms)
            this.startZombieAttackAnimation(zombie);
          }

          // Update attack timer
          zombie.attackTimer += delta;

          if (zombie.attackTimer >= zombie.attackDuration) {
            this.stopZombieAttackAnimation(zombie);
            zombie.isAttacking = false;
            zombie.attackTimer = 0;
          }
        } else {
          // Too far to attack, move closer
          if (zombie.isAttacking) {
            // Cancel attack if player moved away
            zombie.isAttacking = false;
            zombie.attackTimer = 0;
            this.stopZombieAttackAnimation(zombie);
          }

          // Normalize and apply speed
          const vx = (dx / distance) * this.zombieSpeed * deltaSeconds;
          const vy = (dy / distance) * this.zombieSpeed * deltaSeconds;

          newX += vx;
          newY += vy;
          if (!zombie.anims.isPlaying || zombie.anims.currentAnim?.key !== 'zombie_walk') {
            this.setZombieCollisionPose(zombie, 'walk');
            zombie.anims.play('zombie_walk', true);
          }
        }

        // Update facing direction
        zombie.facingRight = dx > 0;
        zombie.setFlipX(!zombie.facingRight);
      }

      // Hits can impart a short impulse without stopping secondary targets.
      if (!zombie.stunned && (zombie.knockbackVelocityX !== 0 || zombie.knockbackVelocityY !== 0)) {
        newX += zombie.knockbackVelocityX * deltaSeconds;
        newY += zombie.knockbackVelocityY * deltaSeconds;
        const damping = Math.pow(0.9, deltaSeconds * 60);
        zombie.knockbackVelocityX *= damping;
        zombie.knockbackVelocityY *= damping;
        if (Math.abs(zombie.knockbackVelocityX) < 2) zombie.knockbackVelocityX = 0;
        if (Math.abs(zombie.knockbackVelocityY) < 2) zombie.knockbackVelocityY = 0;
      }

      // Check collision with other zombies
      for (let j = 0; j < this.zombies.length; j++) {
        if (i === j) continue;
        const other = this.zombies[j];
        if (!other.activated || other.isEmerging || !other.active) continue;
        const dxOther = newX - other.x;
        const dyOther = newY - other.y;
        const distToOther = Math.sqrt(dxOther * dxOther + dyOther * dyOther);
        const minZombieDist = this.zombieCollisionRadius * 2;

        if (distToOther < minZombieDist && distToOther > 0) {
          // Push this zombie away from the other
          const pushX = (dxOther / distToOther) * (minZombieDist - distToOther) * 0.5;
          const pushY = (dyOther / distToOther) * (minZombieDist - distToOther) * 0.5;
          newX += pushX;
          newY += pushY;
        }
      }

      // Separate the visible zombie body from the hero after crowd pushback.
      const offsetX = zombie.visualOffsetX * (zombie.facingRight ? 1 : -1);
      const dxPlayer = newX + offsetX - playerX;
      const overlapX = this.playerSpriteHalfWidth + zombie.visualHalfWidth - Math.abs(dxPlayer);
      const zombieFoot = newY + zombie.visualHalfHeight;
      const playerFoot = playerY + this.playerVisualHalfHeight;
      const sameDepth = Math.abs(zombieFoot - playerFoot) < this.depthTolerance;

      if (overlapX > 0 && sameDepth) {
        const side = dxPlayer >= 0 ? 1 : -1;
        const separation = this.playerSpriteHalfWidth + zombie.visualHalfWidth;
        const xCandidates = [
          playerX + side * separation - offsetX,
          playerX - side * separation - offsetX,
        ];
        newX = xCandidates.find(candidate => (
          candidate >= zombie.visualHalfWidth
          && candidate <= this.levelWidth - zombie.visualHalfWidth
        )) ?? newX;
      }

      if (this.isZombieOverlappingObstacle(zombie, newX, newY)) {
        const blockedOnX = this.isZombieOverlappingObstacle(zombie, newX, zombie.y);
        const blockedOnY = this.isZombieOverlappingObstacle(zombie, zombie.x, newY);
        if (!blockedOnX) {
          newY = zombie.y;
        } else if (!blockedOnY) {
          newX = zombie.x;
        } else {
          newX = zombie.x;
          newY = zombie.y;
        }
      }

      // Apply new position
      zombie.x = newX;
      zombie.y = newY;

      // Keep within play area bounds
      const zombieBottom = zombie.y + zombie.visualHalfHeight;
      const roadTop = this.getRoadPlayAreaTopAt(zombie.x);
      const roadBottom = this.getRoadPlayAreaBottomAt(zombie.x);
      if (zombieBottom < roadTop) {
        zombie.y = roadTop - zombie.visualHalfHeight;
      }
      if (zombieBottom > roadBottom) {
        zombie.y = roadBottom - zombie.visualHalfHeight;
      }

      // Keep in level bounds
      const halfWidth = zombie.visualHalfWidth;
      if (zombie.x < halfWidth) zombie.x = halfWidth;
      if (zombie.x > this.levelWidth - halfWidth) zombie.x = this.levelWidth - halfWidth;

      // Update depth based on Y position
      zombie.footY = zombie.y + zombie.visualHalfHeight;
      zombie.setDepth(zombie.footY);

      // Update health bar position
      zombie.healthBarBg.x = zombie.x;
      zombie.healthBarBg.y = zombie.y - zombie.visualHalfHeight - 10;
      zombie.healthBarBg.setDepth(zombie.footY + 1);
      zombie.healthBarFill.x = zombie.x - 22;
      zombie.healthBarFill.y = zombie.y - zombie.visualHalfHeight - 10;
      zombie.healthBarFill.setDepth(zombie.footY + 2);
    }
  }

  startWerewolfRetreat(werewolf, distance) {
    werewolf.state = 'retreat';
    werewolf.retreatDistance = distance;
    werewolf.biteCooldown = 800;
    werewolf.crouchTimer = 0;
    werewolf.jumpTimer = 0;
    werewolf.jumpHitApplied = false;
    werewolf.clearTint();
      werewolf.setScale(werewolf.baseScale, werewolf.baseScale);
  }

  startWerewolfJump(werewolf) {
    werewolf.state = 'jump';
    werewolf.jumpTimer = 0;
    werewolf.jumpHitApplied = false;
    werewolf.clearTint();
    werewolf.setScale(werewolf.baseScale, werewolf.baseScale);
    werewolf.jumpStartX = werewolf.x;
    werewolf.jumpBaseY = werewolf.y;
    werewolf.jumpTargetX = werewolf.x < this.player.x
      ? this.player.x + this.werewolfSpriteSpacing
      : this.player.x - this.werewolfSpriteSpacing;
    werewolf.facingRight = werewolf.jumpTargetX > werewolf.x;
    werewolf.setFlipX(!werewolf.facingRight);
  }

  werewolfBite(werewolf) {
    if (this.isGameOver) return;

    werewolf.state = 'bite';
    werewolf.biteCooldown = 1000;

    this.playerHealth -= this.werewolfBiteDamage;
    this.updatePlayerHealthBar();

    if (this.playerHealth <= 0) {
      this.playerDeath();
    } else {
      this.playPlayerHurtAnimation();
      this.showPlayerOuchBalloon();
    }

    this.startWerewolfRetreat(werewolf, this.werewolfSpriteSpacing * 3);
  }

  updateWerewolves(delta) {
    if (this.levelIndex !== 1) return;

    const deltaSeconds = delta / 1000;
    const heroX = this.player.x;
    const heroY = this.player.y;

    for (let i = 0; i < this.werewolves.length; i++) {
      const werewolf = this.werewolves[i];

      if (werewolf.biteCooldown > 0) {
        werewolf.biteCooldown -= delta;
      }
      if (werewolf.jumpCooldown > 0) {
        werewolf.jumpCooldown -= delta;
      }

      const dx = heroX - werewolf.x;
      const dy = heroY - werewolf.y;
      const distance = Math.sqrt(dx * dx + dy * dy) || 1;

      if (werewolf.state === 'approach') {
        if (distance <= this.werewolfSpriteSpacing &&
            werewolf.jumpCooldown <= 0 &&
            Math.random() < 0.25) {
          werewolf.state = 'crouch';
          werewolf.crouchTimer = 1000;
          werewolf.setScale(werewolf.baseScale, werewolf.baseScale * 0.85);
        } else if (distance <= 24 && werewolf.biteCooldown <= 0) {
          this.werewolfBite(werewolf);
        } else {
          werewolf.x += (dx / distance) * this.werewolfSpeed * deltaSeconds;
          werewolf.y += (dy / distance) * this.werewolfSpeed * deltaSeconds;
        }
      } else if (werewolf.state === 'retreat') {
        if (distance >= werewolf.retreatDistance) {
          werewolf.state = 'approach';
        } else {
          werewolf.x -= (dx / distance) * this.werewolfSpeed * deltaSeconds;
          werewolf.y -= (dy / distance) * this.werewolfSpeed * deltaSeconds;
        }
      } else if (werewolf.state === 'crouch') {
        werewolf.crouchTimer -= delta;
        if (werewolf.crouchTimer <= 100) {
          werewolf.setTint(0xff2222);
        }
        if (werewolf.crouchTimer <= 0) {
          werewolf.clearTint();
          werewolf.setScale(werewolf.baseScale, werewolf.baseScale);
          werewolf.jumpCooldown = 2000 + Math.random() * 2000;
          this.startWerewolfJump(werewolf);
        }
      } else if (werewolf.state === 'jump') {
        werewolf.jumpTimer += delta;
        const progress = Math.min(1, werewolf.jumpTimer / werewolf.jumpDuration);
        const arcHeight = 30;
        const arc = Math.sin(progress * Math.PI) * arcHeight;
        werewolf.x = werewolf.jumpStartX + (werewolf.jumpTargetX - werewolf.jumpStartX) * progress;
        werewolf.y = werewolf.jumpBaseY - arc;

        if (!werewolf.jumpHitApplied && progress >= 0.5) {
          werewolf.jumpHitApplied = true;
          const closeEnough = Math.abs(werewolf.x - heroX) <= this.werewolfSpriteSpacing;
          if (closeEnough && !this.isProneActive && !this.isProne && !this.isFallen && !this.isGameOver) {
            const jumpDamage = Math.ceil(this.playerMaxHealth / 3);
            this.playerHealth -= jumpDamage;
            this.updatePlayerHealthBar();
            if (this.playerHealth <= 0) {
              this.playerDeath();
            } else {
              this.playerFall();
            }
          }
        }

        if (progress >= 1) {
          werewolf.y = werewolf.jumpBaseY;
          this.startWerewolfRetreat(werewolf, this.werewolfSpriteSpacing * 3);
        }
      }

      if (werewolf.state === 'approach' || werewolf.state === 'retreat') {
        if (!werewolf.anims.isPlaying || werewolf.anims.currentAnim?.key !== 'werewolf_run') {
          werewolf.anims.play('werewolf_run', true);
        }
      } else {
        werewolf.anims.stop();
        werewolf.setTexture('werewolf');
      }

      werewolf.facingRight = heroX > werewolf.x;
      werewolf.setFlipX(!werewolf.facingRight);

      const werewolfBottom = werewolf.y + werewolf.height / 2;
      const roadTop = this.getRoadPlayAreaTopAt(werewolf.x);
      const roadBottom = this.getRoadPlayAreaBottomAt(werewolf.x);
      if (werewolfBottom < roadTop) {
        werewolf.y = roadTop - werewolf.height / 2;
      }
      if (werewolfBottom > roadBottom) {
        werewolf.y = roadBottom - werewolf.height / 2;
      }

      const halfWidth = werewolf.width / 2;
      if (werewolf.x < halfWidth) werewolf.x = halfWidth;
      if (werewolf.x > this.levelWidth - halfWidth) werewolf.x = this.levelWidth - halfWidth;

      werewolf.footY = werewolf.y + werewolf.height / 2;
      werewolf.setDepth(werewolf.footY);
    }
  }

  updateZombieHealthBar(zombie) {
    const healthPercent = zombie.health / zombie.maxHealth;
    zombie.healthBarFill.width = 44 * healthPercent;

    // Change color based on health
    if (healthPercent > 0.6) {
      zombie.healthBarFill.setFillStyle(0x00ff00); // Green
    } else if (healthPercent > 0.3) {
      zombie.healthBarFill.setFillStyle(0xffff00); // Yellow
    } else {
      zombie.healthBarFill.setFillStyle(0xff0000); // Red
    }
  }

  damageZombie(zombie, damage, { knockback = false, knockdown = false, keepMoving = false, showBalloon = true } = {}) {
    if (!zombie?.active) return;
    const alreadyDown = zombie.isKnockedDown;
    zombie.health -= damage;
    if (zombie.health <= 0) {
      this.killZombie(zombie);
      return;
    }

    this.updateZombieHealthBar(zombie);
    if (alreadyDown) {
      if (showBalloon) this.showZombieHuhBalloon(zombie);
      return;
    }
    if (!keepMoving) zombie.stunned = true;
    if (zombie.isAttacking) {
      zombie.isAttacking = false;
      zombie.attackTimer = 0;
      this.stopZombieAttackAnimation(zombie);
    }
    zombie.setTint(0xff0000);
    if (knockdown && !alreadyDown) {
      this.playZombieKnockdown(zombie);
    } else if (!keepMoving) {
      this.playZombieHitAnimation(zombie);
    }
    if (showBalloon) this.showZombieHuhBalloon(zombie);

    if (knockback) {
      const dx = zombie.x - this.player.x;
      const dy = zombie.y - this.player.y;
      const distance = Math.sqrt(dx * dx + dy * dy) || 1;
      const force = keepMoving ? 105 : 150;
      zombie.knockbackVelocityX = (dx / distance) * force;
      zombie.knockbackVelocityY = (dy / distance) * force * 0.3;
    }

    this.time.delayedCall(100, () => {
      if (zombie.active) zombie.clearTint();
    });
    if (keepMoving) return;
    this.time.delayedCall(knockdown ? 1700 : (knockback ? 300 : 600), () => {
      if (!zombie.active) return;
      if (zombie.isKnockedDown) return;
      zombie.stunned = false;
      zombie.knockbackVelocityX = 0;
      zombie.knockbackVelocityY = 0;
    });
  }

  playZombieKnockdown(zombie) {
    if (zombie.isAttacking) this.stopZombieAttackAnimation(zombie);
    zombie.isKnockedDown = true;
    zombie.stunned = true;
    zombie.isAttacking = false;
    zombie.attackTimer = 0;
    this.setZombieCollisionPose(zombie, 'hurt');
    zombie.anims.play('zombie_fall');
    zombie.once('animationcomplete-zombie_fall', () => {
      if (!zombie.active || !zombie.isKnockedDown) return;
      zombie.knockdownTimer = this.time.delayedCall(650, () => {
        if (!zombie.active || !zombie.isKnockedDown) return;
        zombie.anims.play('zombie_getup');
        zombie.once('animationcomplete-zombie_getup', () => {
          if (!zombie.active || !zombie.isKnockedDown) return;
          zombie.isKnockedDown = false;
          zombie.stunned = false;
          zombie.knockbackVelocityX = 0;
          zombie.knockbackVelocityY = 0;
          this.setZombieCollisionPose(zombie, 'idle');
          zombie.anims.play('zombie_idle', true);
        });
      });
    });
  }

  getEnemiesInShotLine(x, y, facingRight, proneShot = false, spread = 0) {
    const enemies = [...this.zombies, ...this.werewolves].filter(enemy => (
      enemy.active && (this.werewolves.includes(enemy) || (enemy.activated && !enemy.isEmerging))
    ));
    const candidates = [];

    for (const enemy of enemies) {
      const halfWidth = enemy.visualHalfWidth ?? enemy.width / 2;
      const halfHeight = enemy.visualHalfHeight ?? enemy.height / 2;
      const offsetX = (enemy.visualOffsetX ?? 0) * (enemy.facingRight ? 1 : -1);
      const left = enemy.x + offsetX - halfWidth;
      const right = enemy.x + offsetX + halfWidth;
      const top = enemy.y - halfHeight;
      const bottom = enemy.y + halfHeight;
      const sampleYs = [y - spread, y, y + spread];

      if (proneShot) {
        const horizontalOverlap = x + spread >= left && x - spread <= right;
        if (!horizontalOverlap || top >= y) continue;
        candidates.push({ enemy, distance: Math.max(0, y - bottom) });
        continue;
      }

      if (Math.abs(enemy.y - this.player.y) > this.depthTolerance + 30) continue;

      const nearEdge = facingRight ? left : -right;
      const sourceEdge = facingRight ? x : -x;
      if (facingRight ? right <= x : left >= x) continue;
      if (!sampleYs.some(sampleY => sampleY >= top && sampleY <= bottom)) continue;
      candidates.push({ enemy, distance: Math.max(0, nearEdge - sourceEdge) });
    }

    return candidates.sort((a, b) => a.distance - b.distance).map(candidate => candidate.enemy);
  }

  applyWerewolfDamage(werewolf, damage, shotgunHit = false) {
    if (!werewolf?.active) return;
    werewolf.health -= damage;
    if (werewolf.health <= 0) {
      const index = this.werewolves.indexOf(werewolf);
      if (index >= 0) this.werewolves.splice(index, 1);
      werewolf.destroy();
      return;
    }

    werewolf.setTint(0xff5555);
    this.time.delayedCall(120, () => {
      if (werewolf.active) werewolf.clearTint();
    });
    if (shotgunHit) this.startWerewolfRetreat(werewolf, this.werewolfSpriteSpacing * 4);
  }

  killZombie(zombie) {
    const zombieIndex = this.zombies.indexOf(zombie);
    if (zombieIndex >= 0) this.zombies.splice(zombieIndex, 1);
    this.extinguishZombie(zombie);
    zombie.healthBarBg.destroy();
    zombie.healthBarFill.destroy();
    zombie.knockdownTimer?.remove(false);
    if (zombie.knockdownTween) zombie.knockdownTween.stop();
    zombie.isKnockedDown = false;
    zombie.stunned = true;
    zombie.anims.stop();
    zombie.clearTint();
    zombie.setRotation(0);
    zombie.setScale(zombie.baseScale, zombie.baseScale);
    zombie.anims.play('zombie_death', true);
  }

  startZombieAttackAnimation(zombie) {
    zombie.attackCount++;
    zombie.attackDuration = 1300;
    zombie.attackContactApplied = false;
    this.setZombieCollisionPose(zombie, 'attack');
    zombie.attackContactHandler = (animation, frame) => {
      if (animation.key !== 'zombie_attack' || frame.index < this.zombieAttackContactFrame || zombie.attackContactApplied) return;
      zombie.off('animationupdate', zombie.attackContactHandler);
      zombie.attackContactHandler = null;
      if (!zombie.active || !zombie.isAttacking || zombie.stunned || !this.player?.active) return;
      const playerY = this.player.y + this.playerVisualCenterOffsetY;
      const dx = this.player.x - zombie.x;
      const dy = playerY - zombie.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const attackRange = this.playerSpriteHalfWidth + this.zombieBodyFrontExtent * zombie.baseScale + 2;
      const playerFoot = this.player.y + this.playerBodyHeight / 2;
      const zombieFoot = zombie.y + zombie.visualHalfHeight;
      if (distance > attackRange || Math.abs(playerFoot - zombieFoot) >= this.depthTolerance) return;
      zombie.attackContactApplied = true;
      this.zombieHitsPlayer(zombie, { stopAttackAnimation: false });
    };
    zombie.on('animationupdate', zombie.attackContactHandler);
    zombie.anims.play('zombie_attack', true);
    zombie.anims.timeScale = 0.78;
    zombie.once('animationcomplete-zombie_attack', () => {
      if (zombie.active && zombie.isAttacking && !zombie.stunned) {
        zombie.anims.timeScale = 1;
        zombie.anims.play('zombie_idle', true);
      }
    });
  }

  stopZombieAttackAnimation(zombie) {
    if (zombie.attackContactHandler) {
      zombie.off('animationupdate', zombie.attackContactHandler);
      zombie.attackContactHandler = null;
    }
    zombie.clearTint();
    this.setZombieCollisionPose(zombie, 'idle');
    zombie.setScale(zombie.baseScale, zombie.baseScale);
    zombie.anims.timeScale = 1;
    zombie.anims.stop();
    zombie.anims.play('zombie_idle', true);
    if (zombie.attackTween) {
      zombie.attackTween.stop();
      zombie.attackTween = null;
    }
  }

  playZombieHitAnimation(zombie) {
    this.setZombieCollisionPose(zombie, 'hurt');
    zombie.anims.play('zombie_hurt', true);
    if (zombie.hitTween) {
      zombie.hitTween.stop();
    }

    zombie.setRotation(zombie.facingRight ? 0.15 : -0.15);
    zombie.hitTween = this.tweens.add({
      targets: zombie,
      rotation: 0,
      duration: 120,
      yoyo: true,
      repeat: 1,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        if (zombie.active) {
          zombie.setRotation(0);
        }
        zombie.hitTween = null;
      }
    });
  }

  zombieHitsPlayer(zombie, { stopAttackAnimation = true } = {}) {
    // Don't process hits if game is over
    if (this.isGameOver) return;

    if (stopAttackAnimation) this.stopZombieAttackAnimation(zombie);

    const dx = this.player.x - zombie.x;
    const dy = this.player.y - zombie.y;
    const distance = Math.sqrt(dx * dx + dy * dy) || 1;
    this.playerKnockbackVelocityX = (dx / distance) * 145;
    this.playerKnockbackVelocityY = (dy / distance) * 55;

    // Flash zombie white briefly for the hit
    zombie.setTint(0xffffff);
    this.time.delayedCall(100, () => {
      if (zombie.active) {
        zombie.clearTint();
      }
    });

    // Reduce player health
    this.playerHealth = Math.max(0, this.playerHealth - 1 - (zombie.burning ? this.burningZombieBonusDamage : 0));
    this.updatePlayerHealthBar();

    // Check for death
    if (this.playerHealth <= 0) {
      this.playerDeath();
    } else {
      this.playPlayerHurtAnimation();
      // Show "Ouch!" balloon above player
      this.showPlayerOuchBalloon();
    }
  }

  updatePlayerHealthBar() {
    const healthPercent = this.playerHealth / this.playerMaxHealth;
    this.playerHealthBarFill.width = 34 * healthPercent;

    // Change color based on health
    if (healthPercent > 0.6) {
      this.playerHealthBarFill.setFillStyle(0x00ff00); // Green
    } else if (healthPercent > 0.3) {
      this.playerHealthBarFill.setFillStyle(0xffff00); // Yellow
    } else {
      this.playerHealthBarFill.setFillStyle(0xff0000); // Red
    }
  }

  playerDeath() {
    this.cancelFistCombo();
    this.isGameOver = true;
    this.isShooting = false;
    if (this.shootAnimationCompleteHandler) {
      this.player.off(this.shootAnimationCompleteEvent, this.shootAnimationCompleteHandler);
      this.shootAnimationCompleteHandler = null;
    }
    this.input.keyboard.enabled = false;
    this.isRunning = false;
    this.isProne = false;
    this.isProneActive = false;
    this.player.anims.stop();
    this.stopRunTween();

    // Show "Oh, no!" balloon
    const balloonX = this.player.x;
    const balloonY = this.player.y - this.playerBodyHeight / 2 - 20;

    const balloon = this.add.graphics();
    balloon.fillStyle(0xffffff, 0.9);
    balloon.fillRoundedRect(-32, -12, 64, 24, 6);
    balloon.fillTriangle(-4, 12, 4, 12, 0, 18);
    balloon.x = balloonX;
    balloon.y = balloonY;
    balloon.setDepth(2000);

    const ohNoText = this.add.text(balloonX, balloonY, 'Oh, no!', {
      fontSize: '14px',
      fontStyle: 'bold',
      fill: '#cc0000',
    }).setOrigin(0.5, 0.5).setDepth(2001);

    // After balloon shows, play death animation
    this.time.delayedCall(1000, () => {
      balloon.destroy();
      ohNoText.destroy();

      // Play a weapon-specific final collapse, then show the game-over screen.
      const weapon = this.preFallWeapon || this.currentWeapon || 'fists';
      const deathKey = `player_death_${weapon}`;
      this.player.setOrigin(0.5, 0.703125);
      this.player.setFlipX(!this.facingRight);

      // Hide health bar
      this.playerHealthBarBg.setVisible(false);
      this.playerHealthBarFill.setVisible(false);

      if (this.anims.exists(deathKey)) {
        this.player.anims.play(deathKey);
        this.player.once(`animationcomplete-${deathKey}`, () => {
          this.time.delayedCall(350, () => this.showGameOver());
        });
      } else {
        this.player.setTexture('player_fallen');
        this.time.delayedCall(500, () => this.showGameOver());
      }
    });
  }

  showGameOver() {
    // Create black overlay
    const overlay = this.add.rectangle(
      this.cameras.main.scrollX + this.screenWidth / 2,
      this.screenHeight / 2,
      this.screenWidth,
      this.screenHeight,
      0x000000,
      0
    );
    overlay.setDepth(3000);
    overlay.setScrollFactor(0);

    // Fade in the overlay
    this.tweens.add({
      targets: overlay,
      alpha: 0.8,
      duration: 1000,
      onComplete: () => {
        // Show Game Over text with sinister style
        const gameOverText = this.add.text(
          this.screenWidth / 2,
          this.screenHeight / 2 - 30,
          'GAME OVER',
          {
            fontSize: '64px',
            fontFamily: 'Georgia, serif',
            fontStyle: 'bold',
            fill: '#8b0000',
            stroke: '#000000',
            strokeThickness: 6,
          }
        );
        gameOverText.setOrigin(0.5, 0.5);
        gameOverText.setDepth(3001);
        gameOverText.setScrollFactor(0);
        gameOverText.setAlpha(0);

        // Subtitle
        const subtitleText = this.add.text(
          this.screenWidth / 2,
          this.screenHeight / 2 + 30,
          'The zombies got you...',
          {
            fontSize: '24px',
            fontFamily: 'Georgia, serif',
            fontStyle: 'italic',
            fill: '#666666',
          }
        );
        subtitleText.setOrigin(0.5, 0.5);
        subtitleText.setDepth(3001);
        subtitleText.setScrollFactor(0);
        subtitleText.setAlpha(0);

        // Fade in Game Over text
        this.tweens.add({
          targets: gameOverText,
          alpha: 1,
          duration: 800,
          ease: 'Power2'
        });

        this.tweens.add({
          targets: subtitleText,
          alpha: 1,
          duration: 800,
          delay: 400,
          ease: 'Power2'
        });
      }
    });
  }

  showPlayerOuchBalloon() {
    // Create balloon above player
    const balloonX = this.player.x;
    const balloonY = this.player.y - this.playerBodyHeight / 2 - 20;

    const balloon = this.add.graphics();
    balloon.fillStyle(0xffffff, 0.9);
    balloon.fillRoundedRect(-28, -12, 56, 24, 6);
    // Small triangle pointer
    balloon.fillTriangle(-4, 12, 4, 12, 0, 18);
    balloon.x = balloonX;
    balloon.y = balloonY;
    balloon.setDepth(2000);

    const ouchText = this.add.text(balloonX, balloonY, 'Ouch!', {
      fontSize: '14px',
      fontStyle: 'bold',
      fill: '#cc0000',
    }).setOrigin(0.5, 0.5).setDepth(2001);

    // Flash player red
    this.player.setTint(0xff0000);
    this.time.delayedCall(200, () => {
      if (this.player.active) {
        this.player.clearTint();
      }
    });

    // Fade out balloon and destroy
    this.tweens.add({
      targets: [balloon, ouchText],
      alpha: 0,
      y: balloonY - 15,
      duration: 600,
      delay: 400,
      onComplete: () => {
        balloon.destroy();
        ouchText.destroy();
      }
    });
  }

  createPlayer() {
    const startX = 60;
    const startY = this.getRoadYAt(startX, (this.playAreaTop + this.playAreaBottom) / 2);

    this.playerBodyWidth = 40;
    this.playerBodyHeight = 52;
    this.player = this.add.sprite(startX, startY, 'player_atlas_fists');
    this.player.setOrigin(0.5, 0.703125);
    this.player.setSize(this.playerBodyWidth, this.playerBodyHeight);
    this.createActorShadow(this.player, 58, 15);

    // Create player health bar
    this.playerHealthBarBg = this.add.rectangle(startX, startY - 86, 36, 5, 0x000000);
    this.playerHealthBarBg.setDepth(1999);
    this.playerHealthBarFill = this.add.rectangle(startX - 17, startY - 86, 34, 3, 0x00ff00);
    this.playerHealthBarFill.setOrigin(0, 0.5);
    this.playerHealthBarFill.setDepth(2000);
  }

  createUI() {
    // Keep both ammunition types visible, regardless of the selected weapon.
    const iconY = 28;
    this.weaponIconBg = this.add.rectangle(91, iconY, 158, 42, 0x080b10, 0.78)
      .setStrokeStyle(1, 0x9a8b62, 0.8)
      .setDepth(1999)
      .setScrollFactor(0);
    this.ammoIcons = {
      gun: this.add.image(29, iconY, 'bullet_icon').setScale(1.35),
      shotgun: this.add.image(103, iconY, 'shell_icon').setScale(1.35),
    };
    Object.values(this.ammoIcons).forEach(icon => {
      icon.setDepth(2000);
      icon.setScrollFactor(0);
    });

    this.ammoCountTexts = {
      gun: this.add.text(47, iconY, String(this.gunAmmo), {
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#f3e8c8',
        stroke: '#111111',
        strokeThickness: 3,
      }),
      shotgun: this.add.text(121, iconY, String(this.shotgunAmmo), {
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#f3e8c8',
        stroke: '#111111',
        strokeThickness: 3,
      }),
    };

    Object.values(this.ammoCountTexts).forEach(text => {
      text.setOrigin(0, 0.5);
      text.setDepth(2001);
      text.setScrollFactor(0);
    });

    // Level controls removed (use U/I)
  }

  createAmmoDisplay() {
    this.updateAmmoCountText();
  }

  updateAmmoDisplay() {
    this.createAmmoDisplay();
  }

  updateAmmoCountText() {
    if (this.ammoCountTexts.gun) {
      this.ammoCountTexts.gun.setText(String(this.gunAmmo));
    }
    if (this.ammoCountTexts.shotgun) {
      this.ammoCountTexts.shotgun.setText(String(this.shotgunAmmo));
    }
  }

  getIdleTextureForWeapon() {
    if (this.currentWeapon === 'gun') {
      return 'player_gun';
    }
    if (this.currentWeapon === 'shotgun') {
      return 'player_shotgun';
    }
    return 'player_fists';
  }

  setPlayerTextureForWeapon() {
    const idleTexture = this.getIdleTextureForWeapon();
    if (this.isProne) {
      this.preProneTexture = idleTexture;
      return;
    }

    this.setIdlePlayerTexture();
    this.player.setFlipX(!this.facingRight);
  }

  setIdlePlayerTexture() {
    const weapon = this.currentWeapon === 'gun' ? 'gun' : this.currentWeapon;
    this.player.setOrigin(0.5, 0.703125);
    this.player.anims.play(`player_idle_${weapon}`, true);
  }

  getRunAnimationKey() {
    const weapon = this.currentWeapon === 'gun' ? 'gun' : this.currentWeapon;
    return `player_walk_${weapon}`;
  }

  playPlayerHurtAnimation() {
    if (!this.player?.active || this.isGameOver || this.isFallen || this.isProne) return;
    this.cancelFistCombo();
    const weapon = this.currentWeapon === 'gun' ? 'pistol' : this.currentWeapon;
    const animationKey = `player_hurt_${weapon}`;
    if (!this.anims.exists(animationKey)) return;

    if (this.shootAnimationCompleteHandler) {
      this.player.off(this.shootAnimationCompleteEvent, this.shootAnimationCompleteHandler);
      this.shootAnimationCompleteHandler = null;
    }
    this.isShooting = false;
    this.isRunning = false;
    this.isPlayerHurt = true;
    this.stopRunTween();
    this.player.anims.stop();
    this.player.setOrigin(0.5, 0.703125);
    this.player.setFlipX(!this.facingRight);
    this.playerHurtCompleteEvent = `animationcomplete-${animationKey}`;
    this.playerHurtCompleteHandler = () => {
      this.playerHurtCompleteHandler = null;
      this.isPlayerHurt = false;
      if (!this.player?.active || this.isGameOver || this.isFallen || this.isProne) return;
      this.setIdlePlayerTexture();
      this.player.setFlipX(!this.facingRight);
    };
    this.player.once(this.playerHurtCompleteEvent, this.playerHurtCompleteHandler);
    this.player.anims.play(animationKey);
  }

  getUpTextureSequence() {
    if (this.preFallTexture === 'player_gun') {
      return ['player_gun_getup1', 'player_gun_getup2', 'player_gun'];
    }
    if (this.preFallTexture === 'player_shotgun') {
      return ['player_shotgun_getup1', 'player_shotgun_getup2', 'player_shotgun'];
    }
    return ['player_fists_getup1', 'player_fists_getup2', 'player_fists'];
  }

  startProne() {
    if (this.isGameOver || this.isFallen || this.isProne || this.isShooting) return;

    this.cancelFistCombo();

    this.isProne = true;
    this.isProneActive = false;
    this.isRunning = false;
    this.player.anims.stop();
    this.stopRunTween();
    this.preProneWeapon = this.currentWeapon;
    this.proneStandY = this.player.y;

    if (this.proneTween) {
      this.proneTween.stop();
      this.proneTween = null;
    }

    this.player.setOrigin(0.5, 0.703125);
    this.player.setFlipX(!this.facingRight);
    const proneKey = `player_prone_${this.preProneWeapon}`;
    this.player.anims.play(proneKey);
    this.player.once(`animationcomplete-${proneKey}`, () => {
      if (!this.player?.active || !this.isProne) return;
      this.isProneActive = true;
    });
  }

  stopProne() {
    if (this.isGameOver || this.isFallen || !this.isProne) return;

    if (this.proneTween) {
      this.proneTween.stop();
    }

    this.isProneActive = false;
    const weapon = this.preProneWeapon || this.currentWeapon;
    const getUpKey = `player_getup_prone_${weapon}`;
    this.player.anims.stop();
    this.player.setOrigin(0.5, 0.703125);
    this.player.setFlipX(!this.facingRight);
    this.player.anims.play(getUpKey);
    this.player.once(`animationcomplete-${getUpKey}`, () => {
      if (!this.player?.active) return;
      this.setIdlePlayerTexture();
      this.player.setFlipX(!this.facingRight);
      this.isProne = false;
      this.preProneWeapon = null;
    });
  }

  startRunTween() {
    if (this.runTween) return;
    this.runTween = this.tweens.add({
      targets: this.player,
      scaleX: 1.005,
      scaleY: 0.995,
      duration: 240,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  stopRunTween() {
    if (!this.runTween) return;
    this.runTween.stop();
    this.runTween = null;
    this.player.setScale(1, 1);
  }

  updatePlayerRunState(isMoving) {
    if (this.isGameOver || this.isFallen) return;
    if (this.isShooting || this.isPlayerHurt) return;
    if (this.isProne) {
      if (this.isRunning) {
        this.isRunning = false;
      }
      this.player.anims.stop();
      this.stopRunTween();
      return;
    }

    if (isMoving) {
      this.isRunning = true;
      const runKey = this.getRunAnimationKey();
      if (!this.player.anims.currentAnim || this.player.anims.currentAnim.key !== runKey || !this.player.anims.isPlaying) {
        this.player.anims.play(runKey, true);
      }
      this.startRunTween();
    } else if (this.isRunning) {
      this.isRunning = false;
      this.setIdlePlayerTexture();
      this.stopRunTween();
    }
  }

  setupInput() {
    this.cursors = this.input.keyboard.createCursorKeys();
    this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.F1, true);
    this.wasd = this.input.keyboard.addKeys({
      up: Phaser.Input.Keyboard.KeyCodes.W,
      down: Phaser.Input.Keyboard.KeyCodes.S,
      left: Phaser.Input.Keyboard.KeyCodes.A,
      right: Phaser.Input.Keyboard.KeyCodes.D,
    });

    this.input.keyboard.on('keydown-M', (event) => {
      if (event?.repeat) return;
      this.toggleParallaxDiagnostics();
    });
    this.input.keyboard.on('keydown-B', (event) => {
      if (event?.repeat) return;
      this.toggleShadows();
    });
    const parallaxDigitKeys = [
      ['ZERO', 'road'],
      ['NINE', 'field'],
      ['EIGHT', 'castle'],
      ['SEVEN', 'clouds'],
      ['SIX', 'moon'],
      ['FIVE', 'sky'],
    ];
    for (const [key, id] of parallaxDigitKeys) {
      this.input.keyboard.on(`keydown-${key}`, (event) => {
        if (event?.repeat) return;
        this.toggleParallaxLayer(id);
      });
    }

    // Weapon selection
    this.input.keyboard.on('keydown-ONE', () => {
      if (this.isGameOver || this.isShooting || this.isFallen || this.isProne) return;
      this.cancelFistCombo();
      this.currentWeapon = 'fists';
      this.setPlayerTextureForWeapon();
      this.updateAmmoDisplay();
      if (this.isRunning) {
        this.player.anims.play(this.getRunAnimationKey(), true);
      }
    });

    this.input.keyboard.on('keydown-TWO', () => {
      if (this.isGameOver || this.isShooting || this.isFallen || this.isProne) return;
      this.cancelFistCombo();
      this.currentWeapon = 'gun';
      this.setPlayerTextureForWeapon();
      this.updateAmmoDisplay();
      if (this.isRunning) {
        this.player.anims.play(this.getRunAnimationKey(), true);
      }
    });

    this.input.keyboard.on('keydown-THREE', () => {
      if (this.isGameOver || this.isShooting || this.isFallen || this.isProne) return;
      this.cancelFistCombo();
      this.currentWeapon = 'shotgun';
      this.setPlayerTextureForWeapon();
      this.updateAmmoDisplay();
      if (this.isRunning) {
        this.player.anims.play(this.getRunAnimationKey(), true);
      }
    });

    // Shooting
    this.input.keyboard.on('keydown-SPACE', (event) => {
      if (event?.repeat && this.currentWeapon === 'fists') return;
      this.shoot();
    });
    this.input.keyboard.on('keydown-Z', (event) => {
      if (event?.repeat && this.currentWeapon === 'fists') return;
      this.shoot();
    });
    this.input.keyboard.on('keydown-X', () => {
      this.startProne();
    });
    this.input.keyboard.on('keyup-X', () => {
      this.stopProne();
    });
    this.input.keyboard.on('keydown-P', () => {
      this.togglePause();
    });
    this.input.keyboard.on('keydown-F1', () => {
      this.togglePause();
    });
    this.input.keyboard.on('keydown-U', () => {
      this.changeLevel(-1);
    });
    this.input.keyboard.on('keydown-I', () => {
      this.changeLevel(1);
    });
  }

  changeLevel(delta) {
    if (this.levelTransitioning) return;
    if (this.isPaused) return;

    const nextLevel = this.levelIndex + delta;
    if (nextLevel < 0 || nextLevel > 1) return;

    this.levelTransitioning = true;
    this.input.keyboard.enabled = false;
    this.player.anims.stop();
    this.stopRunTween();
    this.scene.restart({ levelIndex: nextLevel });
  }

  togglePause() {
    if (this.levelTransitioning) return;
    if (this.isGameOver) return;

    this.isPaused = !this.isPaused;
    if (this.isPaused) {
      this.player.anims.stop();
      this.stopRunTween();
      this.showPauseOverlay();
    } else if (this.pauseOverlay) {
      this.pauseOverlay.destroy();
      this.pauseOverlay = null;
    }
  }

  showPauseOverlay() {
    const centerX = this.screenWidth / 2;
    const centerY = this.screenHeight / 2;
    this.pauseOverlay = this.add.container(0, 0).setDepth(3500).setScrollFactor(0);

    const panel = this.add.rectangle(centerX, centerY, 460, 390, 0x101018, 0.96)
      .setStrokeStyle(3, 0x9a8b62, 1);
    this.pauseOverlay.add(panel);

    const addLine = (text, y, style = {}) => {
      const line = this.add.text(centerX, y, text, {
        fontFamily: 'Georgia, serif',
        fontSize: '20px',
        color: '#e5e0d0',
        ...style,
      }).setOrigin(0.5);
      this.pauseOverlay.add(line);
    };

    addLine('PAUSED', centerY - 158, {
      fontSize: '38px', fontStyle: 'bold', color: '#d8c58a',
    });
    addLine('CONTROLS', centerY - 105, {
      fontSize: '16px', fontStyle: 'bold', color: '#9a8b62',
    });
    addLine('Attack: Space or Z', centerY - 32);
    addLine('Hold X: Go prone', centerY + 4);
    addLine('Weapons: 1 Fists   2 Gun   3 Shotgun', centerY + 40, {
      fontSize: '18px',
    });
    addLine('Previous level: U   Next level: I', centerY + 76, {
      fontSize: '18px',
    });
    addLine('Press F1 or P to resume', centerY + 143, {
      fontSize: '17px', color: '#c4c0b5',
    });
  }

  playPlayerAttackAnimation(animationKey) {
    this.isShooting = true;
    this.isRunning = false;
    this.player.anims.stop();
    this.stopRunTween();
    this.player.setOrigin(0.5, 0.703125);
    this.player.setFlipX(!this.facingRight);

    if (this.shootAnimationCompleteHandler) {
      this.player.off(this.shootAnimationCompleteEvent, this.shootAnimationCompleteHandler);
    }
    this.shootAnimationCompleteEvent = `animationcomplete-${animationKey}`;
    this.shootAnimationCompleteHandler = () => {
      this.shootAnimationCompleteHandler = null;
      this.isShooting = false;
      if (!this.player?.active || this.isGameOver || this.isFallen) return;
      this.setIdlePlayerTexture();
      this.player.setFlipX(!this.facingRight);
    };
    this.player.once(this.shootAnimationCompleteEvent, this.shootAnimationCompleteHandler);
    this.player.anims.play(animationKey);
  }

  shoot() {
    if (this.currentWeapon === 'fists') {
      this.handleFistComboInput();
      return;
    }
    if (this.isGameOver || this.isPaused || !this.canShoot || this.isShooting || this.isFallen || (this.isProne && !this.isProneActive)) return;

    // Check if we have ammo (fists don't need ammo)
    if (this.currentWeapon === 'gun' && this.gunAmmo <= 0) {
      this.showOutOfAmmo();
      return;
    }
    if (this.currentWeapon === 'shotgun' && this.shotgunAmmo <= 0) {
      this.showOutOfAmmo();
      return;
    }

    this.canShoot = false;
    const firingWeapon = this.currentWeapon;
    const cooldown = firingWeapon === 'fists'
      ? this.punchCooldown
      : firingWeapon === 'shotgun' ? this.shotgunCooldown : this.shootCooldown;
    this.time.delayedCall(cooldown, () => {
      this.canShoot = true;
    });

    let attackX = this.player.x;
    let attackY = this.player.y - 32;
    const proneShot = this.isProneActive;
    const shotFacingRight = this.facingRight;

    if (proneShot) {
      attackY = this.player.y - this.playerBodyHeight / 2;
    } else {
      const offsetX = shotFacingRight ? this.playerBodyWidth / 2 : -this.playerBodyWidth / 2;
      attackX = this.player.x + offsetX;
    }

    if (firingWeapon === 'fists') {
      if (proneShot) return;
      this.playPlayerAttackAnimation('player_attack_fists');
      this.time.delayedCall(200, () => {
        if (!this.player?.active || this.isGameOver || this.isFallen) return;
        this.performPunch(attackX, attackY);
      });
    } else {
      const animationKey = firingWeapon === 'gun' ? 'player_attack_gun' : 'player_attack_shotgun';
      const windup = proneShot ? 0 : 200;
      if (!proneShot) {
        this.playPlayerAttackAnimation(animationKey);
      }

      // Release the shot on the recoil frame instead of at the start of the pose.
      this.time.delayedCall(windup, () => {
        if (!this.player?.active || this.isGameOver || this.isFallen) return;
        if (firingWeapon === 'gun') {
          const target = this.getEnemiesInShotLine(attackX, attackY, shotFacingRight, proneShot)[0];
          if (target && this.zombies.includes(target)) {
            this.damageZombie(target, this.gunDamage, { knockback: true, keepMoving: true });
          } else if (target) {
            this.applyWerewolfDamage(target, this.gunDamage);
          }
          this.gunAmmo--;
        } else {
          const targets = this.getEnemiesInShotLine(attackX, attackY, shotFacingRight, proneShot, 24);
          const firstTargetDamage = this.shotgunDamage * 3;
          targets.forEach((target, index) => {
            const damage = firstTargetDamage * (index === 0 ? 1 : 0.25 ** index);
            if (this.zombies.includes(target)) {
              this.damageZombie(target, damage, {
                knockback: true,
                knockdown: index === 0,
                keepMoving: index > 0,
                showBalloon: index === 0,
              });
            } else {
              this.applyWerewolfDamage(target, damage, true);
            }
          });
          this.shotgunAmmo--;
        }
        this.updateAmmoDisplay();
        if (!proneShot && this.isPlayerOnDirt() && Math.random() < this.fallChance) {
          this.playerFall();
        }
        this.showMuzzleFlash(firingWeapon, proneShot, shotFacingRight);
      });
    }
  }

  handleFistComboInput() {
    if (this.isGameOver || this.isPaused || this.isPlayerHurt || this.isFallen || this.isProne) return;

    const now = this.time.now;
    if (this.fistComboActive && now > this.fistComboDeadline) {
      this.cancelFistCombo();
    }
    if (!this.fistComboActive) {
      this.fistComboActive = true;
      this.fistComboCurrentStep = 0;
      this.fistComboRequestedSteps = 0;
    }
    if (this.fistComboRequestedSteps >= 3) return;

    this.fistComboRequestedSteps += 1;
    this.fistComboDeadline = now + this.fistComboWindowMs;
    if (!this.isShooting) this.startNextFistComboStep();
  }

  startNextFistComboStep() {
    if (!this.fistComboActive || this.fistComboCurrentStep >= this.fistComboRequestedSteps) return;

    const step = ++this.fistComboCurrentStep;
    const animationKey = [null, 'player_combo_right', 'player_combo_left', 'player_combo_uppercut'][step];
    if (!this.anims.exists(animationKey)) {
      this.cancelFistCombo();
      return;
    }

    this.isShooting = true;
    this.isRunning = false;
    this.stopRunTween();
    this.player.anims.stop();
    this.player.setOrigin(0.5, 0.703125);
    this.player.setFlipX(!this.facingRight);

    if (this.fistComboCompleteHandler) {
      this.player.off(this.fistComboCompleteEvent, this.fistComboCompleteHandler);
      this.fistComboCompleteHandler = null;
    }
    this.fistComboCompleteEvent = `animationcomplete-${animationKey}`;
    this.fistComboCompleteHandler = () => {
      this.fistComboCompleteHandler = null;
      this.isShooting = false;
      if (!this.player?.active || this.isGameOver || this.isFallen) return;

      if (this.fistComboCurrentStep < this.fistComboRequestedSteps) {
        this.startNextFistComboStep();
      } else if (step >= 3 || this.time.now > this.fistComboDeadline) {
        this.cancelFistCombo({ stopAnimation: false });
        this.setIdlePlayerTexture();
        this.player.setFlipX(!this.facingRight);
      } else {
        this.setIdlePlayerTexture();
        this.player.setFlipX(!this.facingRight);
      }
    };
    this.player.once(this.fistComboCompleteEvent, this.fistComboCompleteHandler);
    this.player.anims.play(animationKey);

    const attackX = this.player.x + (this.facingRight ? this.playerBodyWidth / 2 : -this.playerBodyWidth / 2);
    const attackY = this.player.y - (step === 3 ? 50 : 32);
    const damage = this.fistDamage * (step === 1 ? 1 : step === 2 ? 2 : 3);
    this.fistComboImpactHandler = (animation, frame) => {
      if (animation.key !== animationKey || frame.index < 3 || !this.fistComboImpactHandler) return;
      this.player.off('animationupdate', this.fistComboImpactHandler);
      this.fistComboImpactHandler = null;
      if (!this.fistComboActive || this.fistComboCurrentStep !== step || !this.player?.active || this.isGameOver || this.isFallen) return;
      this.performPunch(attackX, attackY, damage, step === 3);
    };
    this.player.on('animationupdate', this.fistComboImpactHandler);
  }

  cancelFistCombo({ stopAnimation = true } = {}) {
    this.fistComboActive = false;
    this.fistComboCurrentStep = 0;
    this.fistComboRequestedSteps = 0;
    this.fistComboDeadline = 0;
    if (this.fistComboImpactHandler) {
      this.player?.off('animationupdate', this.fistComboImpactHandler);
      this.fistComboImpactHandler = null;
    }
    if (this.fistComboCompleteHandler) {
      this.player?.off(this.fistComboCompleteEvent, this.fistComboCompleteHandler);
      this.fistComboCompleteHandler = null;
    }
    if (stopAnimation && this.player?.active && this.isShooting) {
      this.player.anims.stop();
      this.isShooting = false;
    }
  }

  showMuzzleFlash(weapon, proneShot, shotFacingRight) {
    const facing = shotFacingRight ? 1 : -1;
    // The attack atlas is 192x128 with the player's origin at local y=90.
    // These offsets follow the muzzle positions in the firing frames.
    const muzzle = weapon === 'shotgun' ? { x: 44, y: 66 } : { x: 34, y: 56 };
    const muzzleX = proneShot
      ? this.player.x
      : this.player.x + facing * muzzle.x;
    const muzzleY = proneShot
      ? this.player.y - this.playerBodyHeight / 2 - 12
      : this.player.y - muzzle.y;
    const flash = this.add.image(muzzleX, muzzleY, 'muzzle_flash')
      .setDepth(this.player.depth + 1)
      .setFlipX(!shotFacingRight)
      .setScale(0.65);
    if (proneShot) flash.setRotation(-Math.PI / 2);

    this.tweens.add({
      targets: flash,
      alpha: 0,
      scale: 1.15,
      duration: 100,
      onComplete: () => flash.destroy(),
    });
  }

  performPunch(x, y, damage = this.fistDamage, knockback = true) {
    const punchRange = 58;
    const candidates = this.getEnemiesInShotLine(x, y, this.facingRight)
      .filter(enemy => {
        const halfWidth = enemy.visualHalfWidth ?? enemy.width / 2;
        const offsetX = (enemy.visualOffsetX ?? 0) * (enemy.facingRight ? 1 : -1);
        const distance = this.facingRight
          ? enemy.x + offsetX - halfWidth - x
          : x - (enemy.x + offsetX + halfWidth);
        return Math.max(0, distance) <= punchRange;
      });
    const target = candidates[0];
    if (target) {
      const halfWidth = target.visualHalfWidth ?? target.width / 2;
      const halfHeight = target.visualHalfHeight ?? target.height / 2;
      const offsetX = (target.visualOffsetX ?? 0) * (target.facingRight ? 1 : -1);
      const contactX = this.facingRight
        ? Math.max(x, target.x + offsetX - halfWidth)
        : Math.min(x, target.x + offsetX + halfWidth);
      const contactY = Phaser.Math.Clamp(y, target.y - halfHeight, target.y + halfHeight);
      const punchEffect = this.add.sprite(contactX, contactY, 'punch_effect');
      punchEffect.setDepth(target.depth + 1);
      punchEffect.setFlipX(!this.facingRight);
      this.tweens.add({
        targets: punchEffect,
        alpha: 0,
        scale: 1.5,
        duration: 150,
        onComplete: () => punchEffect.destroy(),
      });
    }

    if (target && this.zombies.includes(target)) {
      this.damageZombie(target, damage, { knockback });
    } else if (target) {
      this.applyWerewolfDamage(target, damage);
    }

    // Chance to fall if punching on dirt/mud
    if (this.isPlayerOnDirt() && Math.random() < 0.15) {
      this.playerFall();
    }
  }

  showOutOfAmmo() {
    // Create balloon background
    const balloonX = this.player.x;
    const balloonY = this.player.y - this.playerBodyHeight / 2 - 20;

    const balloon = this.add.graphics();
    balloon.fillStyle(0xffffff, 0.9);
    balloon.fillRoundedRect(-24, -12, 48, 24, 6);
    // Small triangle pointer
    balloon.fillTriangle(-4, 12, 4, 12, 0, 18);
    balloon.x = balloonX;
    balloon.y = balloonY;
    balloon.setDepth(2000);

    const clickText = this.add.text(balloonX, balloonY, 'click', {
      fontSize: '14px',
      fontStyle: 'bold',
      fill: '#cc0000',
    }).setOrigin(0.5, 0.5).setDepth(2001);

    // Fade out and destroy after 1 second
    this.tweens.add({
      targets: [balloon, clickText],
      alpha: 0,
      y: balloonY - 10,
      duration: 800,
      delay: 200,
      onComplete: () => {
        balloon.destroy();
        clickText.destroy();
      }
    });
  }

  showZombieHuhBalloon(zombie) {
    // Create balloon above zombie
    const balloonX = zombie.x;
    const balloonY = zombie.y - (zombie.visualHalfHeight ?? zombie.height / 2) - 15;

    const balloon = this.add.graphics();
    balloon.fillStyle(0xffffff, 0.9);
    balloon.fillRoundedRect(-20, -10, 40, 20, 5);
    // Small triangle pointer
    balloon.fillTriangle(-3, 10, 3, 10, 0, 15);
    balloon.x = balloonX;
    balloon.y = balloonY;
    balloon.setDepth(2000);

    const huhText = this.add.text(balloonX, balloonY, 'huh?', {
      fontSize: '12px',
      fontStyle: 'bold',
      fill: '#333333',
    }).setOrigin(0.5, 0.5).setDepth(2001);

    // Fade out and destroy
    this.tweens.add({
      targets: [balloon, huhText],
      alpha: 0,
      y: balloonY - 8,
      duration: 400,
      delay: 200,
      onComplete: () => {
        balloon.destroy();
        huhText.destroy();
      }
    });
  }

  getPlayerBounds() {
    return {
      left: this.player.x - this.playerBodyWidth / 2,
      right: this.player.x + this.playerBodyWidth / 2,
      top: this.player.y - this.playerBodyHeight / 2,
      bottom: this.player.y + this.playerBodyHeight / 2,
    };
  }

  getObstacleBounds(obstacle) {
    const height = obstacle.hitHeight ?? obstacle.displayHeight ?? obstacle.height;
    const centerY = obstacle.hitY ?? obstacle.y;
    return {
      left: obstacle.x - (obstacle.hitWidth ?? obstacle.displayWidth ?? obstacle.width) / 2,
      right: obstacle.x + (obstacle.hitWidth ?? obstacle.displayWidth ?? obstacle.width) / 2,
      top: centerY - height / 2,
      bottom: centerY + height / 2,
      footY: obstacle.footY,
    };
  }

  isZombieOverlappingObstacle(zombie, x, y) {
    const offsetX = zombie.visualOffsetX * (zombie.facingRight ? 1 : -1);
    const left = x + offsetX - zombie.visualHalfWidth;
    const right = x + offsetX + zombie.visualHalfWidth;
    const footY = y + zombie.visualHalfHeight;

    for (const obstacle of this.obstacles) {
      if (!obstacle?.active) continue;
      const bounds = this.getObstacleBounds(obstacle);
      const tolerance = obstacle.collisionTolerance ?? this.depthTolerance;
      const horizontalOverlap = right > bounds.left && left < bounds.right;
      const depthOverlap = footY > bounds.top - tolerance && footY < bounds.bottom + tolerance;
      if (horizontalOverlap && depthOverlap) return true;
    }
    return false;
  }

  checkDepthCollision(newX, newY) {
    const playerFoot = newY + this.playerBodyHeight / 2;
    const playerSpriteLeft = newX - this.playerSpriteHalfWidth;
    const playerSpriteRight = newX + this.playerSpriteHalfWidth;

    for (const zombie of this.zombies) {
      if (!zombie.active || !zombie.activated || zombie.isEmerging) continue;
      const zombieOffsetX = zombie.visualOffsetX * (zombie.facingRight ? 1 : -1);
      const zombieLeft = zombie.x + zombieOffsetX - zombie.visualHalfWidth;
      const zombieRight = zombie.x + zombieOffsetX + zombie.visualHalfWidth;
      const overlapsX = playerSpriteRight > zombieLeft && playerSpriteLeft < zombieRight;
      const sameDepth = Math.abs(playerFoot - zombie.footY) < this.depthTolerance;
      if (overlapsX && sameDepth) return zombie;
    }

    for (const obstacle of this.obstacles) {
      const obs = this.getObstacleBounds(obstacle);

      // Use the visible body edges so the hero can approach the wreck closely.
      const horizontalOverlap = playerSpriteRight > obs.left && playerSpriteLeft < obs.right;

      // Use the character's foot line for depth, matching the game's 2.5D sorting.
      const tolerance = obstacle.collisionTolerance ?? this.depthTolerance;
      const depthOverlap = playerFoot > obs.top - tolerance
        && playerFoot < obs.bottom + tolerance;

      if (horizontalOverlap && depthOverlap) {
        return obstacle;
      }
    }
    return null;
  }

  update(time, delta) {
    if (this.parallaxDiagnosticsVisible) this.updateParallaxDiagnostics();
    this.updateTreeShadows();
    this.updateMoonLight();
    if (!this.player) return;

    if (!this.levelTransitioning && this.levelIndex === 0 && this.player.x >= this.levelWidth - 40) {
      this.levelTransitioning = true;
      this.input.keyboard.enabled = false;
      this.player.anims.stop();
      this.stopRunTween();
      this.showForestSign();
      return;
    }

    if (this.levelTransitioning) {
      return;
    }

    if (this.isPaused) {
      return;
    }

    // Update dirt particles
    this.updateDirtParticles(delta);

    // Update zombies
    this.updateZombies(delta);

    // Update werewolves
    this.updateWerewolves(delta);
    this.updateFireHazards(time);
    this.updateActorShadows();

    // If fallen or prone, don't allow movement
    if (this.isFallen || this.isProne) {
      return;
    }

    if (this.isShooting) return;

    // Check if player is over a pit
    const currentPit = this.isPlayerOverPit();
    let speedMultiplier = 1;

    if (currentPit) {
      speedMultiplier = this.pitSpeedMultiplier;

      // Spawn dirt particles periodically
      if (time - this.lastDirtSpawn > this.dirtSpawnInterval) {
        this.spawnDirtParticle(currentPit);
        this.lastDirtSpawn = time;
      }
    }

    const playerBottom = this.player.y + this.playerBodyHeight / 2;
    const atTopBoundary = playerBottom <= this.getRoadPlayAreaTopAt(this.player.x);
    const atBottomBoundary = playerBottom >= this.getRoadPlayAreaBottomAt(this.player.x);

    // Calculate desired velocity (with pit slowdown)
    let vx = 0;
    let vy = 0;

    if (!this.isPlayerHurt) {
      if (this.cursors.left.isDown || this.wasd.left.isDown) {
        vx = -this.playerSpeed * speedMultiplier;
        this.facingRight = false;
        this.player.setFlipX(true);
      } else if (this.cursors.right.isDown || this.wasd.right.isDown) {
        vx = this.playerSpeed * speedMultiplier;
        this.facingRight = true;
        this.player.setFlipX(false);
      }

      if ((this.cursors.up.isDown || this.wasd.up.isDown) && !atTopBoundary) {
        vy = -this.playerSpeed * speedMultiplier;
      } else if ((this.cursors.down.isDown || this.wasd.down.isDown) && !atBottomBoundary) {
        vy = this.playerSpeed * speedMultiplier;
      }
    }

    const isMoving = vx !== 0 || vy !== 0;
    this.updatePlayerRunState(isMoving);

    // Calculate new position
    const deltaSeconds = delta / 1000;
    let newX = this.player.x + (vx + this.playerKnockbackVelocityX) * deltaSeconds;
    let newY = this.player.y + (vy + this.playerKnockbackVelocityY) * deltaSeconds;
    const playerKnockbackDamping = Math.pow(0.9, deltaSeconds * 60);
    this.playerKnockbackVelocityX *= playerKnockbackDamping;
    this.playerKnockbackVelocityY *= playerKnockbackDamping;
    if (Math.abs(this.playerKnockbackVelocityX) < 3) this.playerKnockbackVelocityX = 0;
    if (Math.abs(this.playerKnockbackVelocityY) < 3) this.playerKnockbackVelocityY = 0;

    // Check collision at new position
    const collision = this.checkDepthCollision(newX, newY);

    if (collision) {
      // Try moving only horizontally
      const hCollision = this.checkDepthCollision(newX, this.player.y);
      // Try moving only vertically
      const vCollision = this.checkDepthCollision(this.player.x, newY);

      if (!hCollision) {
        newX = newX;
        newY = this.player.y;
      } else if (!vCollision) {
        newX = this.player.x;
        newY = newY;
      } else {
        // Can't move at all
        newX = this.player.x;
        newY = this.player.y;
      }
    }

    // Apply boundary constraints
    const newBottom = newY + this.playerBodyHeight / 2;
    const roadTop = this.getRoadPlayAreaTopAt(newX);
    const roadBottom = this.getRoadPlayAreaBottomAt(newX);
    if (newBottom < roadTop) {
      newY = roadTop - this.playerBodyHeight / 2;
    }
    if (newBottom > roadBottom) {
      newY = roadBottom - this.playerBodyHeight / 2;
    }

    // Keep player in level bounds horizontally
    const halfWidth = this.playerBodyWidth / 2;
    if (newX < halfWidth) newX = halfWidth;
    if (newX > this.levelWidth - halfWidth) newX = this.levelWidth - halfWidth;

    // Update position
    this.player.x = newX;
    this.player.y = newY;

    // Update depth based on Y position for proper layering
    this.player.setDepth(this.player.y + this.playerBodyHeight / 2);
    this.updateActorShadows();

    // Update player health bar position
    this.playerHealthBarBg.x = this.player.x;
    this.playerHealthBarBg.y = this.player.y - 86;
    this.playerHealthBarBg.setDepth(this.player.depth + 1);
    this.playerHealthBarFill.x = this.player.x - 17;
    this.playerHealthBarFill.y = this.player.y - 86;
    this.playerHealthBarFill.setDepth(this.player.depth + 2);
  }
}
