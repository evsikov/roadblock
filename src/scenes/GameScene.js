import Phaser from 'phaser';

export class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
    this.player = null;
    this.cursors = null;
    this.obstacles = [];
    this.pits = [];
    this.dirtParticles = [];
    this.playerSpeed = 200;
    this.pitSpeedMultiplier = 0.4;  // Slow down to 40% over pits
    this.enemyVisibleHeight = 104;
    this.zombieAtlasSourceHeight = 104;
    this.werewolfVisibleSourceHeight = 47;

    // Play area boundaries (where player can walk)
    this.playAreaTop = 350;
    this.playAreaBottom = 550;

    // Depth collision tolerance (how close feet need to be in Y to collide)
    this.depthTolerance = 15;

    // Character collision radius (for zombie-zombie collision)
    this.zombieCollisionRadius = 16;
    this.playerSpriteHalfWidth = 32;
    this.playerVisualHalfHeight = 52;
    this.playerVisualCenterOffsetY = -26;
    this.zombieBodyFrontExtent = 32;
    this.zombieAttackContactFrame = 3;

    // Weapons
    this.currentWeapon = 'fists';
    this.canShoot = true;
    this.isShooting = false;
    this.shootCooldown = 640;
    this.shotgunCooldown = 760;
    this.punchCooldown = 400; // ms

    // Damage values
    this.fistDamage = 1;    // 5 hits to kill zombie
    this.gunDamage = 3;     // 2 hits to kill zombie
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
    this.zombieSpeed = 60;  // Slow movement speed
    this.zombieSpawnCount = 30;  // Number of zombies to spawn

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
    this.canShoot = true;
    this.playerHealth = this.playerMaxHealth;

    this.zombies = [];
    this.werewolves = [];
    this.dirtParticles = [];
    this.pits = [];
    this.obstacles = [];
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
      this.load.image(`player_action_${character}`, `assets/generated/sprites/lead-${weapon}-attack/run/sprite-sheet-alpha.png`);
      this.load.json(`player_action_manifest_${character}`, `assets/generated/sprites/lead-${weapon}-attack/run/manifest.json`);
      this.load.image(`player_motion_${character}`, `assets/generated/sprites/lead-${weapon}-fall-prone/run/sprite-sheet-alpha.png`);
      this.load.json(`player_motion_manifest_${character}`, `assets/generated/sprites/lead-${weapon}-fall-prone/run/manifest.json`);
    }
    this.load.json('level1_map', 'assets/maps/level1.json');
    this.load.json('level2_map', 'assets/maps/level2.json');
    this.load.image('zombie_atlas', 'assets/generated/sprites/zombie/sprite-sheet-alpha.png');
    this.load.json('zombie_manifest', 'assets/generated/sprites/zombie/manifest.json');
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
    this.load.image('roadside_field', 'assets/tiles/roadside_field.png');
    this.load.image('roadside_forest', 'assets/tiles/roadside_forest.png');
    this.load.image('starry_night', 'assets/backgrounds/starry_night.png');
    this.load.image('night_clouds', 'assets/backgrounds/night_clouds_tile.png');
    this.load.image('full_moon', 'assets/backgrounds/full_moon.png');
    this.load.image('castle_cliff_panorama', 'assets/backgrounds/castle_cliff_panorama.png');
    this.load.image('car_wreck_red', 'assets/sprites/car_wreck_red_iso.png');
    this.load.image('car_wreck_wagon', 'assets/sprites/car_wreck_wagon_iso.png');
    this.load.image('car_wreck_pickup', 'assets/sprites/car_wreck_pickup_iso.png');
    this.load.image('roadside_corn', 'assets/sprites/roadside_corn_clump.png');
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
    this.createZombies();
    this.createWerewolves();
    this.createPlayerAtlasFrames();
    this.createPlayer();
    this.createAnimations();
    this.zombies.forEach(zombie => zombie.anims.play('zombie_idle'));
    this.setIdlePlayerTexture();
    this.createUI();
    this.setupInput();
    this.setupCamera();
    this.setupVisibilityPause();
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

  setupCamera() {
    // Camera follows player
    this.cameras.main.setBounds(0, 0, this.levelWidth, this.screenHeight);
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
  }

  createLevel() {
    const height = this.screenHeight;
    const isForestLevel = this.levelIndex === 1;

    // Star field stays fixed to the camera while clouds drift independently.
    this.backgroundLayer = this.add.tileSprite(this.screenWidth / 2, 140, this.screenWidth, 280, 'starry_night')
      .setScrollFactor(0)
      .setDepth(-100);
    this.backgroundLayer.tilePositionX = 540;
    this.backgroundLayer.tilePositionY = 260;

    this.moon = this.add.image(this.screenWidth - 135, 120, 'full_moon')
      .setDisplaySize(240, 240)
      .setScrollFactor(0)
      .setDepth(-98);

    const cloudLayer = this.add.tileSprite(this.screenWidth / 2, 140, this.screenWidth, 280, 'night_clouds')
      .setScrollFactor(0)
      .setAlpha(0.36)
      .setDepth(-97);
    cloudLayer.tilePositionY = 150;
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
        .setOrigin(0, 0)
        .setScale(1, 0.4)
        .setScrollFactor(0.18)
        .setDepth(-96);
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

    // Road edge markers across entire level
    this.add.rectangle(this.levelWidth / 2, this.playAreaTop, this.levelWidth, 4, 0x4a3a25)
      .setOrigin(0.5, 0.5)
      .setDepth(-5);
    this.add.rectangle(this.levelWidth / 2, this.playAreaBottom, this.levelWidth, 4, 0x2a4a15)
      .setOrigin(0.5, 0.5)
      .setDepth(-5);
  }

  renderTileLayers() {
    const layers = this.mapData.layers.filter(layer => layer.type === 'tilelayer');
    const tileWidth = this.mapData.tilewidth;
    const tileHeight = this.mapData.tileheight;
    const width = this.mapData.width;
    const groundFirstGid = this.getTilesetFirstGid('ground.tsx');
    const roadFirstRow = 11;
    const roadRowCount = 6;
    const roadsideTexture = this.levelIndex === 1 ? 'roadside_forest' : 'roadside_field';

    for (const layer of layers) {
      if (!layer.visible) continue;
      const data = layer.data || [];
      for (let index = 0; index < data.length; index++) {
        const gid = data[index];
        if (!gid) continue;
        const frame = gid - groundFirstGid;
        if (frame < 0 || frame > 3) continue;
        const row = Math.floor(index / width);
        if (row >= roadFirstRow && row < roadFirstRow + roadRowCount) continue;
        if ((row >= 9 && row <= 10) || (row >= 17 && row <= 18)) continue;
        const x = (index % width) * tileWidth + tileWidth / 2;
        const y = row * tileHeight + tileHeight / 2;
        this.add.image(x, y, 'ground_tiles', frame).setDepth(-10);
      }
    }

    const roadWidth = width * tileWidth;
    const roadHeight = roadRowCount * tileHeight;
    const roadTop = roadFirstRow * tileHeight;
    this.add.tileSprite(roadWidth / 2, roadTop + roadHeight / 2, roadWidth, roadHeight, 'dirt_road')
      .setDepth(-10);
    this.add.tileSprite(roadWidth / 2, 320, roadWidth, 64, roadsideTexture)
      .setDepth(-10);
    const bottomShoulder = this.add.tileSprite(roadWidth / 2, 576, roadWidth, 64, roadsideTexture)
      .setDepth(-10);
    bottomShoulder.tilePositionY = 384;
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
          const car = this.add.image(centerX, obj.y, variant);
          car.setScale(desiredWidth / car.width);
          car.y = obj.y - car.displayHeight / 2;
          car.hitWidth = car.displayWidth;
          car.footY = obj.y;
          // The artwork includes the car body above its ground footprint.
          // Only the lower portion should block characters moving in depth.
          car.hitHeight = Math.min(34, car.displayHeight * 0.32);
          car.hitY = car.footY - car.hitHeight / 2;
          car.setDepth(car.footY);
          this.obstacles.push(car);
        }
      }

      if (layer.name === 'dirt_streams') {
        for (const obj of layer.objects || []) {
          const x = obj.x + obj.width / 2;
          const y = obj.y - obj.height / 2;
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
        }
      }

      if (layer.name === 'corn') {
        for (const obj of layer.objects || []) {
          if (!obj.gid) continue;
          const corn = this.add.image(obj.x + obj.width / 2, obj.y, 'roadside_corn');
          const width = 42 + (obj.id % 4) * 4;
          corn.setScale(width / corn.width);
          corn.y = obj.y - corn.displayHeight / 2;
          corn.setFlipX(obj.id % 2 === 0);
          corn.setDepth(obj.y);
        }
      }
    }

    if (this.levelIndex === 1) {
      this.createForestRoadsideProps();
    } else {
      this.createFieldRoadsideProps();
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
      for (const [side, y] of [['top', 310 + (seed - 0.5) * 24], ['bottom', 578 + (seed - 0.5) * 24]]) {
        const prop = this.add.image(x, y, propKey);
        prop.setScale(width / prop.width);
        prop.setFlipX((i + (side === 'bottom' ? 1 : 0)) % 2 === 1);
        prop.setRotation((seed - 0.5) * 0.18);
        prop.setDepth(-6);
      }
    }
  }

  createFieldRoadsideProps() {
    const propCount = 14;
    const usableWidth = this.levelWidth - 500;
    for (let i = 0; i < propCount; i++) {
      const seed = Math.abs(Math.sin((i + 7) * 12.73) * 24634.6345) % 1;
      const x = 250 + (i / (propCount - 1)) * usableWidth + (seed - 0.5) * 150;
      const y = 566 + (seed - 0.5) * 28;
      const wood = this.add.image(x, y, 'roadside_wood');
      wood.setScale((74 + seed * 54) / wood.width);
      wood.setFlipX(i % 2 === 1);
      wood.setRotation((seed - 0.5) * 0.28);
      wood.setDepth(-6);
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
        const finalY = y + jitterY;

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

    for (let i = 0; i < this.zombieSpawnCount; i++) {
      const x = startX + Math.random() * (endX - startX);
      const y = this.playAreaTop + 20 + Math.random() * (this.playAreaBottom - this.playAreaTop - 40);

      const zombie = this.add.sprite(x, y, 'zombie_atlas', 'side_idle_0');
      zombie.baseScale = this.enemyVisibleHeight / this.zombieAtlasSourceHeight;
      zombie.visualHalfHeight = this.enemyVisibleHeight / 2;
      this.setZombieCollisionPose(zombie, 'idle');
      zombie.setScale(zombie.baseScale);
      zombie.footY = zombie.y + zombie.visualHalfHeight;
      zombie.setDepth(zombie.footY);
      zombie.facingRight = Math.random() > 0.5;  // Random initial direction
      zombie.setFlipX(!zombie.facingRight);
      zombie.maxHealth = 5;
      zombie.health = 5;  // Zombies take 5 fist hits to kill
      zombie.stunned = false;
      zombie.knockbackVelocityX = 0;
      zombie.knockbackVelocityY = 0;

      // Attack properties
      zombie.isAttacking = false;
      zombie.attackTimer = 0;
      zombie.attackDuration = 1000;
      zombie.attackCount = 0;

      // Create health bar
      zombie.healthBarBg = this.add.rectangle(x, y - zombie.visualHalfHeight - 10, 48, 5, 0x000000);
      zombie.healthBarBg.setDepth(zombie.footY + 1);
      zombie.healthBarFill = this.add.rectangle(x - 22, y - zombie.visualHalfHeight - 10, 44, 3, 0x00ff00);
      zombie.healthBarFill.setOrigin(0, 0.5);  // Left-aligned
      zombie.healthBarFill.setDepth(zombie.footY + 2);

      this.zombies.push(zombie);
    }
  }

  createWerewolves() {
    if (this.levelIndex !== 1) return;

    const startX = this.screenWidth + 200;
    const endX = this.levelWidth - 200;

    for (let i = 0; i < this.werewolfSpawnCount; i++) {
      const x = startX + Math.random() * (endX - startX);
      const y = this.playAreaTop + 20 + Math.random() * (this.playAreaBottom - this.playAreaTop - 40);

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

    this.isFallen = true;
    this.isShooting = false;
    if (this.shootAnimationCompleteHandler) {
      this.player.off(this.shootAnimationCompleteEvent, this.shootAnimationCompleteHandler);
      this.shootAnimationCompleteHandler = null;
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

      // Slow down and fade
      dirt.velocityY += 60 * deltaSeconds;  // Gravity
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

      // Check collision with other zombies
      for (let j = 0; j < this.zombies.length; j++) {
        if (i === j) continue;
        const other = this.zombies[j];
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

      // Apply new position
      zombie.x = newX;
      zombie.y = newY;

      // Keep within play area bounds
      const zombieBottom = zombie.y + zombie.visualHalfHeight;
      if (zombieBottom < this.playAreaTop) {
        zombie.y = this.playAreaTop - zombie.visualHalfHeight;
      }
      if (zombieBottom > this.playAreaBottom) {
        zombie.y = this.playAreaBottom - zombie.visualHalfHeight;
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
      if (werewolfBottom < this.playAreaTop) {
        werewolf.y = this.playAreaTop - werewolf.height / 2;
      }
      if (werewolfBottom > this.playAreaBottom) {
        werewolf.y = this.playAreaBottom - werewolf.height / 2;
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

  damageZombie(zombie, damage, { knockback = false, showBalloon = true } = {}) {
    if (!zombie?.active) return;
    zombie.health -= damage;
    if (zombie.health <= 0) {
      this.killZombie(zombie);
      return;
    }

    this.updateZombieHealthBar(zombie);
    zombie.setTint(0xff0000);
    zombie.stunned = true;
    if (zombie.isAttacking) {
      zombie.isAttacking = false;
      zombie.attackTimer = 0;
      this.stopZombieAttackAnimation(zombie);
    }
    this.playZombieHitAnimation(zombie);
    if (showBalloon) this.showZombieHuhBalloon(zombie);

    if (knockback) {
      const dx = zombie.x - this.player.x;
      const dy = zombie.y - this.player.y;
      const distance = Math.sqrt(dx * dx + dy * dy) || 1;
      zombie.knockbackVelocityX = (dx / distance) * 150;
      zombie.knockbackVelocityY = (dy / distance) * 45;
    }

    this.time.delayedCall(100, () => {
      if (zombie.active) zombie.clearTint();
    });
    this.time.delayedCall(knockback ? 300 : 600, () => {
      if (!zombie.active) return;
      zombie.stunned = false;
      zombie.knockbackVelocityX = 0;
      zombie.knockbackVelocityY = 0;
    });
  }

  getEnemiesInShotLine(x, y, facingRight, proneShot = false, spread = 0) {
    const enemies = [...this.zombies, ...this.werewolves].filter(enemy => enemy.active);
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
    zombie.healthBarBg.destroy();
    zombie.healthBarFill.destroy();
    zombie.stunned = true;
    zombie.anims.stop();
    zombie.clearTint();
    zombie.setRotation(0);
    zombie.setScale(zombie.baseScale, zombie.baseScale);
    zombie.anims.play('zombie_death', true);
  }

  startZombieAttackAnimation(zombie) {
    zombie.attackCount++;
    zombie.attackDuration = 1000;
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
    zombie.once('animationcomplete-zombie_attack', () => {
      if (zombie.active && zombie.isAttacking && !zombie.stunned) {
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

    // Flash zombie white briefly for the hit
    zombie.setTint(0xffffff);
    this.time.delayedCall(100, () => {
      if (zombie.active) {
        zombie.clearTint();
      }
    });

    // Reduce player health
    this.playerHealth--;
    this.updatePlayerHealthBar();

    // Check for death
    if (this.playerHealth <= 0) {
      this.playerDeath();
    } else {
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
    const startY = (this.playAreaTop + this.playAreaBottom) / 2;

    this.playerBodyWidth = 40;
    this.playerBodyHeight = 52;
    this.player = this.add.sprite(startX, startY, 'player_atlas_fists');
    this.player.setOrigin(0.5, 0.703125);
    this.player.setSize(this.playerBodyWidth, this.playerBodyHeight);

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
    if (this.isShooting) return;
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

    // Weapon selection
    this.input.keyboard.on('keydown-ONE', () => {
      if (this.isGameOver || this.isShooting || this.isFallen || this.isProne) return;
      this.currentWeapon = 'fists';
      this.setPlayerTextureForWeapon();
      this.updateAmmoDisplay();
      if (this.isRunning) {
        this.player.anims.play(this.getRunAnimationKey(), true);
      }
    });

    this.input.keyboard.on('keydown-TWO', () => {
      if (this.isGameOver || this.isShooting || this.isFallen || this.isProne) return;
      this.currentWeapon = 'gun';
      this.setPlayerTextureForWeapon();
      this.updateAmmoDisplay();
      if (this.isRunning) {
        this.player.anims.play(this.getRunAnimationKey(), true);
      }
    });

    this.input.keyboard.on('keydown-THREE', () => {
      if (this.isGameOver || this.isShooting || this.isFallen || this.isProne) return;
      this.currentWeapon = 'shotgun';
      this.setPlayerTextureForWeapon();
      this.updateAmmoDisplay();
      if (this.isRunning) {
        this.player.anims.play(this.getRunAnimationKey(), true);
      }
    });

    // Shooting
    this.input.keyboard.on('keydown-SPACE', () => {
      this.shoot();
    });
    this.input.keyboard.on('keydown-Z', () => {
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
            this.damageZombie(target, this.gunDamage);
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
              this.damageZombie(target, damage, { showBalloon: index === 0 });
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

  performPunch(x, y) {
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
      this.damageZombie(target, this.fistDamage, { knockback: true });
    } else if (target) {
      this.applyWerewolfDamage(target, this.fistDamage);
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

  checkDepthCollision(newX, newY) {
    const playerFoot = newY + this.playerBodyHeight / 2;
    const playerLeft = newX - this.playerBodyWidth / 2;
    const playerRight = newX + this.playerBodyWidth / 2;
    const playerSpriteLeft = newX - this.playerSpriteHalfWidth;
    const playerSpriteRight = newX + this.playerSpriteHalfWidth;

    for (const zombie of this.zombies) {
      if (!zombie.active) continue;
      const zombieOffsetX = zombie.visualOffsetX * (zombie.facingRight ? 1 : -1);
      const zombieLeft = zombie.x + zombieOffsetX - zombie.visualHalfWidth;
      const zombieRight = zombie.x + zombieOffsetX + zombie.visualHalfWidth;
      const overlapsX = playerSpriteRight > zombieLeft && playerSpriteLeft < zombieRight;
      const sameDepth = Math.abs(playerFoot - zombie.footY) < this.depthTolerance;
      if (overlapsX && sameDepth) return zombie;
    }

    for (const obstacle of this.obstacles) {
      const obs = this.getObstacleBounds(obstacle);

      // Check if horizontally overlapping
      const horizontalOverlap = playerRight > obs.left && playerLeft < obs.right;

      // Use the character's foot line for depth, matching the game's 2.5D sorting.
      const depthOverlap = playerFoot > obs.top - this.depthTolerance
        && playerFoot < obs.bottom + this.depthTolerance;

      if (horizontalOverlap && depthOverlap) {
        return obstacle;
      }
    }
    return null;
  }

  update(time, delta) {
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
    const atTopBoundary = playerBottom <= this.playAreaTop;
    const atBottomBoundary = playerBottom >= this.playAreaBottom;

    // Calculate desired velocity (with pit slowdown)
    let vx = 0;
    let vy = 0;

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

    const isMoving = vx !== 0 || vy !== 0;
    this.updatePlayerRunState(isMoving);

    // Calculate new position
    const deltaSeconds = delta / 1000;
    let newX = this.player.x + vx * deltaSeconds;
    let newY = this.player.y + vy * deltaSeconds;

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
    if (newBottom < this.playAreaTop) {
      newY = this.playAreaTop - this.playerBodyHeight / 2;
    }
    if (newBottom > this.playAreaBottom) {
      newY = this.playAreaBottom - this.playerBodyHeight / 2;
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

    // Update player health bar position
    this.playerHealthBarBg.x = this.player.x;
    this.playerHealthBarBg.y = this.player.y - 86;
    this.playerHealthBarBg.setDepth(this.player.depth + 1);
    this.playerHealthBarFill.x = this.player.x - 17;
    this.playerHealthBarFill.y = this.player.y - 86;
    this.playerHealthBarFill.setDepth(this.player.depth + 2);
  }
}
