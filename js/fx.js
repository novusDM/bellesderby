// Texas Belles Home Run Derby - picture quality: glow around bright things, soft background blur, vignette.
// Three quality levels so slower phones can drop the expensive parts:
//   2 = shadows + glow + background blur     1 = shadows + glow     0 = plain (how the game looked originally)
(function () {
  'use strict';
  const BD = window.BD, THREE = window.THREE;
  let renderer, rtScene = null, rtA, rtB, rtC, rtD, quad, qScene, qCam, mBright, mBlur, mOut, depthOK = false;
  const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const BRIGHT = [
    'uniform sampler2D tDiffuse; uniform vec2 px; varying vec2 vUv;',
    'void main(){',
    '  vec3 c = (texture2D(tDiffuse, vUv + px * vec2(-1.0, -1.0)).rgb + texture2D(tDiffuse, vUv + px * vec2(1.0, -1.0)).rgb + texture2D(tDiffuse, vUv + px * vec2(-1.0, 1.0)).rgb + texture2D(tDiffuse, vUv + px * vec2(1.0, 1.0)).rgb) * 0.25;',
    '  float l = max(c.r, max(c.g, c.b));',
    '  gl_FragColor = vec4(c * smoothstep(0.74, 1.0, l), 1.0);',
    '}'].join('\n');
  const BLUR = [
    'uniform sampler2D tDiffuse; uniform vec2 dir; varying vec2 vUv;',
    'void main(){',
    '  vec3 c = texture2D(tDiffuse, vUv).rgb * 0.227027;',
    '  c += (texture2D(tDiffuse, vUv + dir * 1.3846).rgb + texture2D(tDiffuse, vUv - dir * 1.3846).rgb) * 0.316216;',
    '  c += (texture2D(tDiffuse, vUv + dir * 3.2308).rgb + texture2D(tDiffuse, vUv - dir * 3.2308).rgb) * 0.070270;',
    '  gl_FragColor = vec4(c, 1.0);',
    '}'].join('\n');
  const OUT = [
    'uniform sampler2D tScene; uniform sampler2D tBloom; uniform sampler2D tBlur; uniform sampler2D tDepth;',
    'uniform float near; uniform float far; uniform float focus; uniform float range; uniform float amount; uniform float bloom; varying vec2 vUv;',
    'void main(){',
    '  vec3 c = texture2D(tScene, vUv).rgb;',
    '  if (amount > 0.01) {',
    '    float d = texture2D(tDepth, vUv).x;',
    '    float z = near * far / (far - d * (far - near));',
    '    c = mix(c, texture2D(tBlur, vUv).rgb, clamp((z - focus) / range, 0.0, 1.0) * amount);',
    '  }',
    '  c += texture2D(tBloom, vUv).rgb * bloom;',
    '  vec2 q = vUv - 0.5;',
    '  c *= 1.0 - 0.3 * smoothstep(0.35, 0.95, length(q) * 1.3);',
    '  c = (c - 0.5) * 1.06 + 0.5;',
    '  gl_FragColor = vec4(c, 1.0);',
    '}'].join('\n');

  const FX = BD.FX = {
    quality: 2, locked: false, sun: null,
    dof: { focus: 20, range: 80, amount: 0 },     // set by whoever owns the camera, every frame

    init: function (r) {
      renderer = r;
      qScene = new THREE.Scene(); qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const mk = function (frag, uniforms) { return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms: uniforms, depthTest: false, depthWrite: false }); };
      mBright = mk(BRIGHT, { tDiffuse: { value: null }, px: { value: new THREE.Vector2() } });
      mBlur = mk(BLUR, { tDiffuse: { value: null }, dir: { value: new THREE.Vector2() } });
      mOut = mk(OUT, { tScene: { value: null }, tBloom: { value: null }, tBlur: { value: null }, tDepth: { value: null }, near: { value: 0.3 }, far: { value: 4000 }, focus: { value: 20 }, range: { value: 80 }, amount: { value: 0 }, bloom: { value: 0.6 } });
      quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mBright); quad.frustumCulled = false; qScene.add(quad);
      depthOK = !!renderer.capabilities.isWebGL2;
      const m = /[?&]q=([0-2])/.exec(location.search), saved = BD.Store.data.opts.q;
      if (m) { FX.quality = +m[1]; FX.locked = true; }          // ?q=0..2 pins the level (used for testing)
      else if (saved !== undefined) { FX.quality = saved.q; FX.locked = !!saved.locked; }
    },
    resize: function () {
      if (!renderer) return;
      const v = renderer.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(8, v.x), h = Math.max(8, v.y);
      [rtScene, rtA, rtB, rtC, rtD].forEach(function (t) { if (t) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); } });
      const o = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
      const so = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, samples: depthOK ? 4 : 0 };
      if (depthOK) so.depthTexture = new THREE.DepthTexture(w, h);
      rtScene = new THREE.WebGLRenderTarget(w, h, so);
      rtA = new THREE.WebGLRenderTarget(w >> 2, h >> 2, o); rtB = new THREE.WebGLRenderTarget(w >> 2, h >> 2, o);
      rtC = new THREE.WebGLRenderTarget(w >> 1, h >> 1, o); rtD = new THREE.WebGLRenderTarget(w >> 1, h >> 1, o);
    },
    setQuality: function (q, byHand) {
      FX.quality = Math.max(0, Math.min(2, q));
      if (byHand) FX.locked = true;
      if (FX.sun) FX.sun.castShadow = FX.quality >= 1;
      BD.Store.data.opts.q = { q: FX.quality, locked: FX.locked }; BD.Store.save();
    },
    label: function () { return ['FAST', 'GOOD', 'BEST'][FX.quality]; },

    render: function (scene, camera) {
      if (FX.quality === 0 || !rtScene) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
      const pass = function (mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(qScene, qCam); };
      renderer.setRenderTarget(rtScene); renderer.render(scene, camera);
      // glow: keep only the bright parts at quarter size, blur them, add them back
      mBright.uniforms.tDiffuse.value = rtScene.texture; mBright.uniforms.px.value.set(1 / rtScene.width, 1 / rtScene.height); pass(mBright, rtA);
      mBlur.uniforms.tDiffuse.value = rtA.texture; mBlur.uniforms.dir.value.set(1 / rtA.width, 0); pass(mBlur, rtB);
      mBlur.uniforms.tDiffuse.value = rtB.texture; mBlur.uniforms.dir.value.set(0, 1 / rtA.height); pass(mBlur, rtA);
      // background blur: a half-size blurred copy, mixed in by distance from the camera
      const d = FX.dof, blur = FX.quality >= 2 && depthOK && d.amount > 0.01;
      if (blur) {
        mBlur.uniforms.tDiffuse.value = rtScene.texture; mBlur.uniforms.dir.value.set(2.2 / rtC.width, 0); pass(mBlur, rtC);
        mBlur.uniforms.tDiffuse.value = rtC.texture; mBlur.uniforms.dir.value.set(0, 2.2 / rtC.height); pass(mBlur, rtD);
      }
      const u = mOut.uniforms;
      u.tScene.value = rtScene.texture; u.tBloom.value = rtA.texture; u.tBlur.value = rtD.texture; u.tDepth.value = depthOK ? rtScene.depthTexture : null;
      u.near.value = camera.near; u.far.value = camera.far; u.focus.value = d.focus; u.range.value = Math.max(1, d.range); u.amount.value = blur ? d.amount : 0;
      pass(mOut, null);
    }
  };
})();
