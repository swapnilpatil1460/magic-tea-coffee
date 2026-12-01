/**
 * Magic Tea & Coffee — Real-Time Three.js 3D Engine
 * 1. RitualScene: Scroll-scrubbed 4-step pour animation (Brass Filter Coffee Tumbler->Davara & Masala Chai Kettle->Kulhad)
 * 2. PacksFloatScene: Floating 3D coffee beans, tea leaves & cardamom pods with mouse/scroll parallax
 */
(function (global) {
  'use strict';

  if (typeof THREE === 'undefined') {
    console.warn('Three.js not loaded; 3D scenes skipped gracefully.');
    global.Magic3D = { initRitual: function () {}, initPacks: function () {} };
    return;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function smoothstep(edge0, edge1, x) {
    var t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  /**
   * Procedural warm studio equirectangular environment texture so metallic brass
   * reflects rich warm highlights and deep espresso contrast without external HDR files.
   */
  function createStudioEnvTexture() {
    var canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    var ctx = canvas.getContext('2d');

    var grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#ffe9c6');
    grad.addColorStop(0.28, '#d98c4a');
    grad.addColorStop(0.52, '#5a2b14');
    grad.addColorStop(0.75, '#2b1308');
    grad.addColorStop(1.0, '#160904');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Warm softbox highlights for authentic brass specular bands
    var spots = [
      { x: 110, y: 74, rx: 52, ry: 95, c: 'rgba(255, 246, 224, 0.95)' },
      { x: 355, y: 68, rx: 40, ry: 85, c: 'rgba(255, 232, 185, 0.85)' },
      { x: 240, y: 118, rx: 120, ry: 22, c: 'rgba(255, 198, 120, 0.45)' },
      { x: 460, y: 92, rx: 32, ry: 72, c: 'rgba(255, 240, 210, 0.72)' }
    ];
    for (var i = 0; i < spots.length; i++) {
      var s = spots[i];
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(1, s.ry / s.rx);
      var rg = ctx.createRadialGradient(0, 0, 2, 0, 0, s.rx);
      rg.addColorStop(0, s.c);
      rg.addColorStop(1, 'rgba(255, 220, 170, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, s.rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    var tex = new THREE.CanvasTexture(canvas);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    if ('colorSpace' in tex && THREE.SRGBColorSpace) {
      tex.colorSpace = THREE.SRGBColorSpace;
    } else if ('encoding' in tex && THREE.sRGBEncoding) {
      tex.encoding = THREE.sRGBEncoding;
    }
    return tex;
  }

  /**
   * Procedural micro-bubble froth texture for coffee & masala chai foam crowns
   */
  function createFrothTexture(baseHex, foamHex, bubbleHex) {
    var canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    var ctx = canvas.getContext('2d');

    var rg = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
    rg.addColorStop(0, foamHex);
    rg.addColorStop(0.68, baseHex);
    rg.addColorStop(1, '#5d2d11');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, 256, 256);

    for (var i = 0; i < 320; i++) {
      var ang = Math.random() * Math.PI * 2;
      var dist = Math.sqrt(Math.random()) * 116;
      var x = 128 + Math.cos(ang) * dist;
      var y = 128 + Math.sin(ang) * dist;
      var r = 1 + Math.random() * 4.4;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 248, 228, 0.55)' : bubbleHex;
      ctx.fill();
    }

    var tex = new THREE.CanvasTexture(canvas);
    if ('colorSpace' in tex && THREE.SRGBColorSpace) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    return tex;
  }

  /**
   * Procedural soft radial sprite for aromatic steam wisps
   */
  function createSteamSpriteTexture() {
    var canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    var ctx = canvas.getContext('2d');
    var rg = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    rg.addColorStop(0, 'rgba(255, 246, 234, 0.45)');
    rg.addColorStop(0.45, 'rgba(255, 242, 224, 0.16)');
    rg.addColorStop(1, 'rgba(255, 242, 224, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(canvas);
  }

  /**
   * Brushed metallic bump texture so brass catches realistic circumferential sheen
   */
  function createBrushedBumpTexture() {
    var canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (var y = 0; y < 256; y += 2) {
      var v = 115 + Math.floor(Math.random() * 28);
      ctx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
      ctx.fillRect(0, y, 256, 1);
    }
    var tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 4);
    return tex;
  }

  /**
   * Builds the South Indian Brass Davara + Tumbler assembly
   */
  function buildCoffeeRig(brassMat, darkBrassMat, coffeeFrothTex) {
    var root = new THREE.Group();

    // --- DAVARA (Wide lower bowl) ---
    var davaraGroup = new THREE.Group();
    var davPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.76, 0.0),
      new THREE.Vector2(0.84, 0.06),
      new THREE.Vector2(0.95, 0.22),
      new THREE.Vector2(1.03, 0.56),
      new THREE.Vector2(1.06, 0.84),
      new THREE.Vector2(1.24, 0.94), // wide flared rim
      new THREE.Vector2(1.25, 0.98),
      new THREE.Vector2(1.18, 0.99),
      new THREE.Vector2(0.98, 0.87),
      new THREE.Vector2(0.94, 0.54),
      new THREE.Vector2(0.82, 0.18),
      new THREE.Vector2(0.68, 0.10),
      new THREE.Vector2(0.0, 0.09)
    ];
    var davGeo = new THREE.LatheGeometry(davPts, 72);
    var davMesh = new THREE.Mesh(davGeo, brassMat);
    davMesh.castShadow = true;
    davMesh.receiveShadow = true;
    davaraGroup.add(davMesh);

    // Liquid inside Davara (rises & turns golden frothy on pour)
    var davLiquidMat = new THREE.MeshStandardMaterial({
      map: coffeeFrothTex,
      roughness: 0.22,
      metalness: 0.06,
      color: new THREE.Color('#c8823c')
    });
    var davLiquidGeo = new THREE.CircleGeometry(0.97, 64);
    davLiquidGeo.rotateX(-Math.PI / 2);
    var davLiquid = new THREE.Mesh(davLiquidGeo, davLiquidMat);
    davLiquid.position.y = 0.34;
    davaraGroup.add(davLiquid);

    // Froth ring foam inside Davara
    var frothRingGeo = new THREE.TorusGeometry(0.66, 0.12, 16, 48);
    frothRingGeo.rotateX(Math.PI / 2);
    var frothRingMat = new THREE.MeshStandardMaterial({
      color: '#f2c885',
      roughness: 0.45,
      metalness: 0.02,
      transparent: true,
      opacity: 0.0
    });
    var frothRing = new THREE.Mesh(frothRingGeo, frothRingMat);
    frothRing.position.y = 0.72;
    frothRing.scale.set(1, 0.35, 1);
    davaraGroup.add(frothRing);

    root.add(davaraGroup);

    // --- TUMBLER (Upper brass glass that lifts & tilts) ---
    var tumblerGroup = new THREE.Group();
    var tumPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.56, 0.0),
      new THREE.Vector2(0.61, 0.08),
      new THREE.Vector2(0.66, 0.55),
      new THREE.Vector2(0.73, 1.25),
      new THREE.Vector2(0.78, 1.56),
      new THREE.Vector2(0.90, 1.66), // rolled flared lip
      new THREE.Vector2(0.91, 1.70),
      new THREE.Vector2(0.84, 1.71),
      new THREE.Vector2(0.71, 1.57),
      new THREE.Vector2(0.65, 1.20),
      new THREE.Vector2(0.58, 0.55),
      new THREE.Vector2(0.52, 0.11),
      new THREE.Vector2(0.0, 0.10)
    ];
    var tumGeo = new THREE.LatheGeometry(tumPts, 72);
    var tumMesh = new THREE.Mesh(tumGeo, brassMat);
    tumMesh.castShadow = true;
    tumMesh.receiveShadow = true;
    tumblerGroup.add(tumMesh);

    // Subtle decorative engraved rings around tumbler waist
    var ringGeo = new THREE.TorusGeometry(0.735, 0.013, 10, 64);
    ringGeo.rotateX(Math.PI / 2);
    var ring1 = new THREE.Mesh(ringGeo, darkBrassMat);
    ring1.position.y = 1.26;
    tumblerGroup.add(ring1);

    // Coffee surface inside tumbler
    var tumLiquidMat = new THREE.MeshStandardMaterial({
      map: coffeeFrothTex,
      roughness: 0.25,
      metalness: 0.05,
      color: new THREE.Color('#eab068')
    });
    var tumLiquidGeo = new THREE.CircleGeometry(0.70, 48);
    tumLiquidGeo.rotateX(-Math.PI / 2);
    var tumLiquid = new THREE.Mesh(tumLiquidGeo, tumLiquidMat);
    tumLiquid.position.y = 1.53;
    tumblerGroup.add(tumLiquid);

    // Pour spout marker on left edge of tumbler rim (-X side when tilted left)
    var spoutMarker = new THREE.Object3D();
    spoutMarker.position.set(-0.85, 1.68, 0.0);
    tumblerGroup.add(spoutMarker);

    tumblerGroup.position.set(0, 0.14, 0);
    root.add(tumblerGroup);

    return {
      root: root,
      davara: davaraGroup,
      tumbler: tumblerGroup,
      davLiquid: davLiquid,
      tumLiquid: tumLiquid,
      frothRing: frothRing,
      frothRingMat: frothRingMat,
      spoutMarker: spoutMarker
    };
  }

  /**
   * Builds the Traditional Brass Chai Kettle + Terracotta Kulhad assembly
   */
  function buildChaiRig(brassMat, darkBrassMat, chaiFrothTex) {
    var root = new THREE.Group();

    // --- TERRACOTTA KULHAD + BRASS COASTER ---
    var kulhadGroup = new THREE.Group();

    // Coaster plate
    var coasterPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.85, 0.0),
      new THREE.Vector2(0.95, 0.06),
      new THREE.Vector2(0.98, 0.09),
      new THREE.Vector2(0.80, 0.08),
      new THREE.Vector2(0.0, 0.06)
    ];
    var coaster = new THREE.Mesh(new THREE.LatheGeometry(coasterPts, 64), darkBrassMat);
    kulhadGroup.add(coaster);

    // Clay material for traditional Kulhad
    var clayMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#c2613a'),
      roughness: 0.82,
      metalness: 0.03
    });
    var kulPts = [
      new THREE.Vector2(0.0, 0.08),
      new THREE.Vector2(0.46, 0.08),
      new THREE.Vector2(0.54, 0.25),
      new THREE.Vector2(0.58, 0.48),
      new THREE.Vector2(0.55, 0.51),
      new THREE.Vector2(0.60, 0.56),
      new THREE.Vector2(0.71, 0.92),
      new THREE.Vector2(0.76, 1.12),
      new THREE.Vector2(0.79, 1.15),
      new THREE.Vector2(0.73, 1.16),
      new THREE.Vector2(0.65, 0.90),
      new THREE.Vector2(0.52, 0.48),
      new THREE.Vector2(0.41, 0.16),
      new THREE.Vector2(0.0, 0.15)
    ];
    var kulhad = new THREE.Mesh(new THREE.LatheGeometry(kulPts, 64), clayMat);
    kulhad.castShadow = true;
    kulhad.receiveShadow = true;
    kulhadGroup.add(kulhad);

    var kulLiquidMat = new THREE.MeshStandardMaterial({
      map: chaiFrothTex,
      roughness: 0.26,
      metalness: 0.04,
      color: new THREE.Color('#df9951')
    });
    var kulLiquidGeo = new THREE.CircleGeometry(0.69, 48);
    kulLiquidGeo.rotateX(-Math.PI / 2);
    var kulLiquid = new THREE.Mesh(kulLiquidGeo, kulLiquidMat);
    kulLiquid.position.y = 0.52;
    kulhadGroup.add(kulLiquid);

    var frothRingGeo = new THREE.TorusGeometry(0.44, 0.09, 14, 42);
    frothRingGeo.rotateX(Math.PI / 2);
    var frothRingMat = new THREE.MeshStandardMaterial({
      color: '#f7d8a8',
      roughness: 0.5,
      metalness: 0.02,
      transparent: true,
      opacity: 0.0
    });
    var frothRing = new THREE.Mesh(frothRingGeo, frothRingMat);
    frothRing.position.y = 1.03;
    frothRing.scale.set(1, 0.35, 1);
    kulhadGroup.add(frothRing);

    root.add(kulhadGroup);

    // --- BRASS CHAI KETTLE ---
    var kettleGroup = new THREE.Group();
    var bodyPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.68, 0.0),
      new THREE.Vector2(0.74, 0.07),
      new THREE.Vector2(0.95, 0.42),
      new THREE.Vector2(0.92, 0.85),
      new THREE.Vector2(0.68, 1.18),
      new THREE.Vector2(0.55, 1.24),
      new THREE.Vector2(0.58, 1.32),
      new THREE.Vector2(0.32, 1.44),
      new THREE.Vector2(0.08, 1.48),
      new THREE.Vector2(0.14, 1.62), // lid knob
      new THREE.Vector2(0.0, 1.65)
    ];
    var kettleBody = new THREE.Mesh(new THREE.LatheGeometry(bodyPts, 64), brassMat);
    kettleBody.castShadow = true;
    kettleGroup.add(kettleBody);

    // Gooseneck spout pointing toward -X
    var spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.78, 0.42, 0),
      new THREE.Vector3(-1.14, 0.72, 0),
      new THREE.Vector3(-1.26, 1.15, 0),
      new THREE.Vector3(-1.38, 1.26, 0)
    ]);
    var spoutGeo = new THREE.TubeGeometry(spoutCurve, 28, 0.085, 16, false);
    var spoutMesh = new THREE.Mesh(spoutGeo, brassMat);
    kettleGroup.add(spoutMesh);

    // Arched handle over kettle
    var handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.56, 1.16, 0),
      new THREE.Vector3(-0.48, 1.88, 0),
      new THREE.Vector3(0.0, 2.04, 0),
      new THREE.Vector3(0.48, 1.88, 0),
      new THREE.Vector3(0.56, 1.16, 0)
    ]);
    var handleMesh = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 32, 0.048, 12, false), darkBrassMat);
    kettleGroup.add(handleMesh);

    // Walnut wood grip at top of handle
    var gripMat = new THREE.MeshStandardMaterial({ color: '#3b1d0e', roughness: 0.55, metalness: 0.05 });
    var gripCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.24, 1.99, 0),
      new THREE.Vector3(0.0, 2.04, 0),
      new THREE.Vector3(0.24, 1.99, 0)
    ]);
    var gripMesh = new THREE.Mesh(new THREE.TubeGeometry(gripCurve, 14, 0.072, 12, false), gripMat);
    kettleGroup.add(gripMesh);

    var spoutMarker = new THREE.Object3D();
    spoutMarker.position.set(-1.38, 1.26, 0);
    kettleGroup.add(spoutMarker);

    kettleGroup.position.set(1.38, 0.05, -0.15);
    root.add(kettleGroup);

    return {
      root: root,
      kulhad: kulhadGroup,
      kettle: kettleGroup,
      kulLiquid: kulLiquid,
      frothRing: frothRing,
      frothRingMat: frothRingMat,
      spoutMarker: spoutMarker
    };
  }

  /**
   * Initialize Act 2 + Act 3 Interactive 3D Pour Ritual Scene
   */
  function initRitual(canvasEl) {
    if (!canvasEl) return null;

    var renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) {
      renderer.outputColorSpace = THREE.SRGBColorSpace;
    }
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;

    var scene = new THREE.Scene();
    var envTex = createStudioEnvTexture();
    scene.environment = envTex;

    var camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.set(0, 1.85, 7.6);
    camera.lookAt(0, 1.05, 0);

    // Studio warm key + cool rim lighting
    scene.add(new THREE.AmbientLight('#ffe8cb', 0.45));
    var keyLight = new THREE.DirectionalLight('#fff2db', 2.4);
    keyLight.position.set(4.5, 7.5, 5.5);
    scene.add(keyLight);

    var rimLight = new THREE.DirectionalLight('#ffb86b', 1.6);
    rimLight.position.set(-5.0, 4.0, -3.5);
    scene.add(rimLight);

    var fillLight = new THREE.PointLight('#ff9442', 1.2, 16);
    fillLight.position.set(0, 1.2, 4.2);
    scene.add(fillLight);

    var bumpedTex = createBrushedBumpTexture();
    var brassMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e6ae4c'),
      metalness: 0.92,
      roughness: 0.21,
      bumpMap: bumpedTex,
      bumpScale: 0.008,
      envMapIntensity: 1.35
    });
    var darkBrassMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#b67828'),
      metalness: 0.88,
      roughness: 0.28,
      envMapIntensity: 1.15
    });

    var coffeeFrothTex = createFrothTexture('#ba6f2b', '#f2cf94', 'rgba(92, 44, 14, 0.35)');
    var chaiFrothTex = createFrothTexture('#d48b46', '#f9e3bd', 'rgba(130, 68, 22, 0.28)');

    var stageGroup = new THREE.Group();
    scene.add(stageGroup);

    // Subtle soft contact shadow disc beneath vessels
    var shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    var sctx = shadowCanvas.getContext('2d');
    var srg = sctx.createRadialGradient(128, 128, 12, 128, 128, 126);
    srg.addColorStop(0, 'rgba(18, 6, 2, 0.68)');
    srg.addColorStop(0.55, 'rgba(18, 6, 2, 0.25)');
    srg.addColorStop(1, 'rgba(18, 6, 2, 0)');
    sctx.fillStyle = srg;
    sctx.fillRect(0, 0, 256, 256);
    var shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 3.8),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.02;
    stageGroup.add(shadowPlane);

    var coffeeRig = buildCoffeeRig(brassMat, darkBrassMat, coffeeFrothTex);
    var chaiRig = buildChaiRig(brassMat, darkBrassMat, chaiFrothTex);
    chaiRig.root.visible = false;
    stageGroup.add(coffeeRig.root);
    stageGroup.add(chaiRig.root);

    // Dynamic Liquid Stream Mesh (updated along world-space curve during pour)
    var streamMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#7a2909'),
      emissive: new THREE.Color('#3a1002'),
      emissiveIntensity: 0.45,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.94
    });
    var streamMesh = new THREE.Mesh(new THREE.BufferGeometry(), streamMat);
    streamMesh.visible = false;
    stageGroup.add(streamMesh);

    // Aromatic Steam Particles (rising softly above cup)
    var steamTex = createSteamSpriteTexture();
    var steamCount = 22;
    var steamPositions = new Float32Array(steamCount * 3);
    var steamSeeds = [];
    for (var i = 0; i < steamCount; i++) {
      steamSeeds.push({
        phase: Math.random() * Math.PI * 2,
        speed: 0.35 + Math.random() * 0.35,
        radius: 0.08 + Math.random() * 0.25
      });
    }
    var steamGeo = new THREE.BufferGeometry();
    steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPositions, 3));
    var steamMat = new THREE.PointsMaterial({
      map: steamTex,
      size: 0.85,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    var steamPoints = new THREE.Points(steamGeo, steamMat);
    stageGroup.add(steamPoints);

    // State
    var state = {
      mode: 'coffee', // 'coffee' | 'chai'
      ritualProgress: 0, // 0..1 across the 4 steps
      heroBlend: 0, // 0 = centered hero pose, 1 = right-shifted ritual pose
      mouseX: 0,
      mouseY: 0,
      targetMouseX: 0,
      targetMouseY: 0,
      isVisible: true
    };

    var spoutWorld = new THREE.Vector3();
    var targetWorld = new THREE.Vector3();
    var streamRebuildTick = 0;

    function resize() {
      var rect = canvasEl.parentElement.getBoundingClientRect();
      var w = Math.max(1, Math.floor(rect.width));
      var h = Math.max(1, Math.floor(rect.height));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();

    var clock = new THREE.Clock();
    var rafId = 0;

    function updateStreamGeometry(startPos, endPos, radius) {
      var midX = lerp(startPos.x, endPos.x, 0.45);
      var midY = lerp(startPos.y, endPos.y, 0.32);
      var curve = new THREE.CatmullRomCurve3([
        startPos.clone(),
        new THREE.Vector3(lerp(startPos.x, endPos.x, 0.16), lerp(startPos.y, endPos.y, 0.12), 0),
        new THREE.Vector3(midX, midY, 0),
        endPos.clone()
      ]);
      if (streamMesh.geometry) streamMesh.geometry.dispose();
      streamMesh.geometry = new THREE.TubeGeometry(curve, 22, Math.max(0.012, radius), 10, false);
    }

    function animate() {
      rafId = requestAnimationFrame(animate);
      if (!state.isVisible) return;

      var t = clock.getElapsedTime();
      state.mouseX = lerp(state.mouseX, state.targetMouseX, 0.08);
      state.mouseY = lerp(state.mouseY, state.targetMouseY, 0.08);

      var p = clamp(state.ritualProgress, 0, 1);
      var isWide = window.innerWidth >= 900;

      // Smoothly glide rig from centered Hero (heroBlend=0) to right-aligned Ritual (heroBlend=1)
      var targetX = isWide ? lerp(0.0, 1.32, state.heroBlend) : 0.0;
      var targetY = isWide ? lerp(-0.18, -0.38, state.heroBlend) : lerp(-0.22, -0.78, state.heroBlend);
      var targetScale = isWide ? lerp(0.95, 1.06, state.heroBlend) : lerp(0.76, 0.78, state.heroBlend);

      stageGroup.position.x = lerp(stageGroup.position.x, targetX, 0.12);
      stageGroup.position.y = lerp(stageGroup.position.y, targetY, 0.12);
      stageGroup.scale.setScalar(lerp(stageGroup.scale.x, targetScale, 0.12));

      // Gentle breathing + mouse parallax
      stageGroup.rotation.y = state.mouseX * 0.22 + Math.sin(t * 0.65) * 0.04;
      stageGroup.rotation.x = state.mouseY * 0.08;

      var pourIntensity = 0;

      if (state.mode === 'coffee') {
        coffeeRig.root.visible = true;
        chaiRig.root.visible = false;
        streamMat.color.set('#5a1e07');
        streamMat.emissive.set('#2c0a02');

        // 4-step choreography across p (0..1): lift, shift right, and tilt so spout aligns over Davara center
        var lift = smoothstep(0.16, 0.45, p) * 1.32 + smoothstep(0.45, 0.68, p) * 0.56 - smoothstep(0.84, 1.0, p) * 0.36;
        var shiftX = smoothstep(0.16, 0.48, p) * 1.65 + smoothstep(0.48, 0.70, p) * 0.20;
        var tilt = smoothstep(0.20, 0.46, p) * 0.64 + smoothstep(0.46, 0.70, p) * 0.24 - smoothstep(0.82, 1.0, p) * 0.54;

        coffeeRig.tumbler.position.set(shiftX, 0.14 + lift, 0);
        coffeeRig.tumbler.rotation.z = tilt;

        // Pour window (0.36 -> 0.84)
        pourIntensity = smoothstep(0.35, 0.44, p) * (1 - smoothstep(0.79, 0.87, p));

        // Davara liquid fills & becomes golden frothy
        var fillFrac = smoothstep(0.38, 0.86, p);
        coffeeRig.davLiquid.position.y = lerp(0.32, 0.77, fillFrac);
        coffeeRig.davLiquid.scale.setScalar(lerp(0.84, 1.02, fillFrac));
        coffeeRig.frothRingMat.opacity = smoothstep(0.68, 0.94, p) * 0.92;
        coffeeRig.frothRing.position.y = coffeeRig.davLiquid.position.y + 0.015;

        // Update pouring stream from tumbler spout to davara liquid center
        if (pourIntensity > 0.03) {
          stageGroup.updateMatrixWorld(true);
          coffeeRig.spoutMarker.getWorldPosition(spoutWorld);
          stageGroup.worldToLocal(spoutWorld);
          targetWorld.set(0.02, coffeeRig.davLiquid.position.y - 0.03, 0);
          streamRebuildTick++;
          if (streamRebuildTick % 1 === 0) {
            var pulse = 1 + Math.sin(t * 22) * 0.08;
            updateStreamGeometry(spoutWorld, targetWorld, 0.048 * pourIntensity * pulse);
          }
          streamMesh.visible = true;
        } else {
          streamMesh.visible = false;
        }
      } else {
        coffeeRig.root.visible = false;
        chaiRig.root.visible = true;
        streamMat.color.set('#d98d44');
        streamMat.emissive.set('#6e3a10');

        // Kettle starts next to kulhad, lifts & tilts so spout centers above kulhad (-0.68)
        var kLift = smoothstep(0.16, 0.46, p) * 1.12 + smoothstep(0.46, 0.72, p) * 0.44 - smoothstep(0.84, 1.0, p) * 0.28;
        var kX = lerp(1.36, 1.18, smoothstep(0.16, 0.48, p));
        var kTilt = smoothstep(0.20, 0.50, p) * 0.46 + smoothstep(0.50, 0.72, p) * 0.22 - smoothstep(0.82, 1.0, p) * 0.48;

        chaiRig.kulhad.position.x = lerp(0.0, -0.68, smoothstep(0.0, 0.25, p) + (1 - state.heroBlend) * 0.35);
        chaiRig.kettle.position.set(kX, 0.05 + kLift, -0.1);
        chaiRig.kettle.rotation.z = kTilt;

        pourIntensity = smoothstep(0.36, 0.46, p) * (1 - smoothstep(0.79, 0.88, p));
        var cFill = smoothstep(0.38, 0.86, p);
        chaiRig.kulLiquid.position.y = lerp(0.50, 1.02, cFill);
        chaiRig.kulLiquid.scale.setScalar(lerp(0.82, 1.03, cFill));
        chaiRig.frothRingMat.opacity = smoothstep(0.70, 0.94, p) * 0.94;
        chaiRig.frothRing.position.y = chaiRig.kulLiquid.position.y + 0.015;

        if (pourIntensity > 0.03) {
          stageGroup.updateMatrixWorld(true);
          chaiRig.spoutMarker.getWorldPosition(spoutWorld);
          stageGroup.worldToLocal(spoutWorld);
          targetWorld.set(chaiRig.kulhad.position.x, chaiRig.kulLiquid.position.y - 0.02, 0);
          var cPulse = 1 + Math.sin(t * 20) * 0.07;
          updateStreamGeometry(spoutWorld, targetWorld, 0.044 * pourIntensity * cPulse);
          streamMesh.visible = true;
        } else {
          streamMesh.visible = false;
        }
      }

      // Animate rising steam wisps above vessel
      var posArr = steamGeo.attributes.position.array;
      var steamOriginX = state.mode === 'chai' ? chaiRig.kulhad.position.x : 0;
      var steamOriginY = state.mode === 'chai' ? 1.15 : (p < 0.2 ? 1.8 : 0.85);
      for (var i = 0; i < steamCount; i++) {
        var s = steamSeeds[i];
        var cycle = ((t * s.speed + s.phase) % 2.4) / 2.4; // 0..1
        posArr[i * 3] = steamOriginX + Math.sin(t * 1.4 + s.phase) * s.radius * (0.4 + cycle);
        posArr[i * 3 + 1] = steamOriginY + cycle * 1.55;
        posArr[i * 3 + 2] = Math.cos(t * 1.1 + s.phase) * 0.16;
      }
      steamGeo.attributes.position.needsUpdate = true;
      steamMat.opacity = lerp(0.46, 0.28, pourIntensity);

      renderer.render(scene, camera);
    }

    animate();

    return {
      setProgress: function (v) { state.ritualProgress = clamp(v, 0, 1); },
      setHeroBlend: function (v) { state.heroBlend = clamp(v, 0, 1); },
      setMode: function (m) { state.mode = m === 'chai' ? 'chai' : 'coffee'; },
      setPointer: function (nx, ny) { state.targetMouseX = nx; state.targetMouseY = ny; },
      setVisible: function (vis) { state.isVisible = Boolean(vis); },
      resize: resize,
      dispose: function () { cancelAnimationFrame(rafId); renderer.dispose(); }
    };
  }

  /**
   * Initialize Act 4 Floating 3D Coffee Beans, Tea Leaves & Cardamom Pods
   */
  function initPacks(canvasEl) {
    if (!canvasEl) return null;

    var renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    var scene = new THREE.Scene();
    scene.environment = createStudioEnvTexture();

    var camera = new THREE.PerspectiveCamera(42, 1, 0.1, 45);
    camera.position.set(0, 0, 9.5);

    scene.add(new THREE.AmbientLight('#fff4e4', 0.72));
    var sun = new THREE.DirectionalLight('#fff8eb', 2.0);
    sun.position.set(5, 7, 6);
    scene.add(sun);
    var warmRim = new THREE.DirectionalLight('#d97706', 1.1);
    warmRim.position.set(-6, -4, 3);
    scene.add(warmRim);

    // Sculpted 3D Roasted Coffee Bean (flattened ellipsoid + center seam)
    function createBeanMesh(mat, seamMat) {
      var g = new THREE.Group();
      var halfGeo = new THREE.SphereGeometry(0.24, 18, 14);
      halfGeo.scale(0.84, 1.24, 0.64);
      var body = new THREE.Mesh(halfGeo, mat);
      g.add(body);

      var seamGeo = new THREE.TorusGeometry(0.19, 0.022, 8, 20, Math.PI * 0.92);
      var seam = new THREE.Mesh(seamGeo, seamMat);
      seam.rotation.y = Math.PI / 2;
      seam.rotation.z = -0.15;
      seam.position.z = 0.08;
      g.add(seam);
      return g;
    }

    // Sculpted 3D Tea Leaf (curved organic silhouette)
    function createLeafMesh(mat) {
      var shape = new THREE.Shape();
      shape.moveTo(0, -0.34);
      shape.quadraticCurveTo(0.22, -0.12, 0.18, 0.12);
      shape.quadraticCurveTo(0.11, 0.30, 0, 0.42);
      shape.quadraticCurveTo(-0.11, 0.30, -0.18, 0.12);
      shape.quadraticCurveTo(-0.22, -0.12, 0, -0.34);

      var geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.022,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.01,
        bevelSegments: 2
      });
      geo.center();
      var mesh = new THREE.Mesh(geo, mat);
      mesh.scale.set(1.05, 1.05, 1.05);
      return mesh;
    }

    // Sculpted 3D Cardamom Pod
    function createPodMesh(mat) {
      var geo = new THREE.SphereGeometry(0.14, 12, 10);
      geo.scale(0.75, 1.48, 0.72);
      return new THREE.Mesh(geo, mat);
    }

    var beanMat = new THREE.MeshStandardMaterial({ color: '#45200e', roughness: 0.34, metalness: 0.08 });
    var seamMat = new THREE.MeshStandardMaterial({ color: '#1d0b04', roughness: 0.65, metalness: 0.02 });
    var leafMat = new THREE.MeshStandardMaterial({ color: '#275e32', roughness: 0.38, metalness: 0.06 });
    var podMat = new THREE.MeshStandardMaterial({ color: '#708d4b', roughness: 0.56, metalness: 0.04 });

    var items = [];
    // Keep center clear (radius around x=0) so the retail pouch stands crisp & unobstructed
    var total = 32;
    for (var i = 0; i < total; i++) {
      var kind = i % 3 === 0 ? 'leaf' : (i % 7 === 0 ? 'pod' : 'bean');
      var obj = kind === 'leaf' ? createLeafMesh(leafMat) : (kind === 'pod' ? createPodMesh(podMat) : createBeanMesh(beanMat, seamMat));

      var side = i % 2 === 0 ? -1 : 1;
      var spreadX = side * (2.25 + Math.random() * 4.4);
      var spreadY = (Math.random() - 0.5) * 6.2;
      var depthZ = (Math.random() - 0.45) * 4.8; // foreground + background depth

      obj.position.set(spreadX, spreadY, depthZ);
      obj.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      var scale = 0.65 + Math.random() * 0.75;
      obj.scale.multiplyScalar(scale);

      scene.add(obj);
      items.push({
        mesh: obj,
        kind: kind,
        baseX: spreadX,
        baseY: spreadY,
        baseZ: depthZ,
        speedX: (Math.random() - 0.5) * 0.45,
        speedY: (Math.random() - 0.5) * 0.45,
        bobAmp: 0.14 + Math.random() * 0.22,
        phase: Math.random() * Math.PI * 2
      });
    }

    var pState = {
      mode: 'coffee', // 'coffee' | 'tea' | 'mixed'
      scrollDelta: 0,
      mouseX: 0,
      mouseY: 0,
      isVisible: true
    };

    function resize() {
      var rect = canvasEl.parentElement.getBoundingClientRect();
      var w = Math.max(1, Math.floor(rect.width));
      var h = Math.max(1, Math.floor(rect.height));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();

    var clock = new THREE.Clock();
    var rafId = 0;

    function animate() {
      rafId = requestAnimationFrame(animate);
      if (!pState.isVisible) return;

      var t = clock.getElapsedTime();
      pState.scrollDelta = lerp(pState.scrollDelta, 0, 0.08);

      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        var m = it.mesh;
        m.position.y = it.baseY + Math.sin(t * 0.9 + it.phase) * it.bobAmp + pState.scrollDelta * (0.25 + (it.baseZ + 3) * 0.08);
        m.position.x = it.baseX + pState.mouseX * (0.22 + (it.baseZ + 2.5) * 0.09);
        m.rotation.x += it.speedX * 0.018;
        m.rotation.y += it.speedY * 0.022;

        // Emphasize beans for coffee, leaves & cardamom for tea, all for mixed
        var targetVis = 1.0;
        if (pState.mode === 'coffee' && it.kind === 'leaf') targetVis = 0.28;
        if (pState.mode === 'tea' && it.kind === 'bean') targetVis = 0.25;
        m.visible = targetVis > 0.3 || i % 2 === 0;
      }

      renderer.render(scene, camera);
    }

    animate();

    return {
      setMode: function (mode) { pState.mode = mode || 'mixed'; },
      nudgeScroll: function (delta) { pState.scrollDelta = clamp(pState.scrollDelta + delta * 0.008, -1.2, 1.2); },
      setPointer: function (nx, ny) { pState.mouseX = nx; pState.mouseY = ny; },
      setVisible: function (vis) { pState.isVisible = Boolean(vis); },
      resize: resize,
      dispose: function () { cancelAnimationFrame(rafId); renderer.dispose(); }
    };
  }

  global.Magic3D = {
    initRitual: initRitual,
    initPacks: initPacks
  };
})(window);
