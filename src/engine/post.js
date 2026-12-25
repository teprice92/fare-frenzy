// Bloom and a light grade. Off, the same scene goes straight to the screen with the same tone curve, only without the glow.
import * as THREE from 'three';

/** Colours pass unchanged up to 0.8, so rings and price plates match the HUD. Only highlights roll off. */
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) {
  color *= toneMappingExposure; float peak = max( color.r, max( color.g, color.b ) ); if ( peak < .8 ) return color;
  float soft = 1. - .04 / ( peak - .6 ); return mix( color * soft / peak, vec3( soft ), 1. - 1. / ( .12 * ( peak - soft ) + 1. ) );
}`);
export const TONE = THREE.CustomToneMapping;

const VS = 'varying vec2 u; void main() { u = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (uniforms, fragmentShader, toneMapped = false) => new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])), vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, toneMapped });
export class Post {
  constructor(renderer) {
    this.r = renderer; this.on = true; const half = { type: THREE.HalfFloatType, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.a = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, half)); this.b = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, half));
    this.cam = new THREE.Camera(); this.quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); this.quad.frustumCulled = false;
    // Only what is brighter than paper-white glows: lamps, beams, sun glints. Signs and price plates stay sharp.
    this.bright = pass({ t: null, px: new THREE.Vector2() }, 'varying vec2 u; uniform sampler2D t; uniform vec2 px; void main() { vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i % 2, i / 2) * 2. - 1.; vec3 s = min(texture2D(t, u + o * px).rgb, vec3(6.)); float l = max(s.r, max(s.g, s.b)); c += s * smoothstep(1.3, 2.2, l); } gl_FragColor = vec4(c * .25, 1.); }');
    this.blur = pass({ t: null, d: new THREE.Vector2() }, 'varying vec2 u; uniform sampler2D t; uniform vec2 d; void main() { vec3 c = texture2D(t, u).rgb * .227; c += (texture2D(t, u + d * 1.385).rgb + texture2D(t, u - d * 1.385).rgb) * .316; c += (texture2D(t, u + d * 3.231).rgb + texture2D(t, u - d * 3.231).rgb) * .0703; gl_FragColor = vec4(c, 1.); }');
    this.out = pass({ t: null, a: null, b: null }, `varying vec2 u; uniform sampler2D t, a, b; void main() {
      vec3 c = texture2D(t, u).rgb + texture2D(a, u).rgb * .35 + texture2D(b, u).rgb * .45; vec2 q = u - .5;
      c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, 1.08) * (1. - dot(q, q) * .28); gl_FragColor = vec4(max(c, 0.), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`, true);
  }
  resize(w, h) { this.main.setSize(w, h); this.a.forEach((t) => t.setSize(w >> 2 || 1, h >> 2 || 1)); this.b.forEach((t) => t.setSize(w >> 4 || 1, h >> 4 || 1)); }
  draw(material, target) { this.quad.material = material; this.r.setRenderTarget(target); this.r.render(this.quad, this.cam); }
  smooth(from, pair) {
    const { width: w, height: h } = pair[0], { t, d } = this.blur.uniforms;
    t.value = from.texture; d.value.set(1 / w, 0); this.draw(this.blur, pair[1]); t.value = pair[1].texture; d.value.set(0, 1 / h); this.draw(this.blur, pair[0]);
  }
  render(scene, camera) {
    const { r, main, a, b } = this; if (!this.on) { r.setRenderTarget(null); r.render(scene, camera); return; }
    r.setRenderTarget(main); r.render(scene, camera);
    this.bright.uniforms.t.value = main.texture; this.bright.uniforms.px.value.set(1 / main.width, 1 / main.height); this.draw(this.bright, a[0]);
    this.smooth(a[0], a); this.smooth(a[0], b);
    const o = this.out.uniforms; o.t.value = main.texture; o.a.value = a[0].texture; o.b.value = b[0].texture; this.draw(this.out, null);
  }
}
