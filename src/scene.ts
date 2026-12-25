import { galaxy, clusterCount } from './galaxy'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Camera,
  Color,
  NormalBlending,
  Points,
  Scene,
  ShaderMaterial,
  Vector3,
  WebGLRenderer,
} from 'three'

export type Layout = {
  galaxy: ReturnType<typeof galaxy>
  w: number
  h: number
  top: number
  height: number
}
export function measure(greetingBottom = 0): Layout {
  const w = innerWidth,
    h = innerHeight
  const base = h - Math.max(h * 0.16, h < 530 ? 82 : 125)
  const greeting = w <= h * 1.2 ? Math.min(278, 118 + h * 0.13) : 0
  const top = Math.max(h * 0.132, w < 710 ? 111 : 53, base - w * 1.33, greeting, greetingBottom + 22)
  return { w, h, galaxy: galaxy(w, h), top, height: Math.max(96, base - top) }
}

const tau = Math.PI * 2
const axis = new Vector3(0, 1, 0)
const polar = (a: number, r: number, y: number) => new Vector3(Math.sin(a) * r, y, Math.cos(a) * r)

function randomGenerator() {
  let seed = 710
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

const marks = [
  [0.09, 0.53],
  [0.69, 0.26],
  [-0.72, 0.74],
  [-0.61, 0.36],
  [0.35, 0.83],
  [-0.29, 0.63],
  [0.08, 0.18],
  [0.83, 0.68],
  [-0.6, 0.87],
]
function lamps(count: number, gilt: boolean) {
  const random = randomGenerator()
  const points = Array.from({ length: Math.min(count, gilt ? marks.length : 36) }, (_, i) => {
    const [u, y] = marks[i] ?? [random() * 1.75 - 0.875, 0.22 + random() * 0.66]
    const angle = Math.asin(u)
    const point = polar(angle, 0.033 + y * 0.335, y)
    if (gilt && i % 2) point.z *= -1
    return point
  })
  // Keep the original composition for the sample album. Space extra stars
  // across the canopy in both the initial view and the rotating 3D tree.
  while (gilt && points.length < count) {
    let best = -1
    let pick = new Vector3()
    for (let trial = 0; trial < 32; trial++) {
      const y = 0.13 + 0.76 * random() ** 0.67
      const candidate = polar(Math.asin(random() * 1.88 - 0.94), 0.033 + y * 0.335, y)
      if (points.length % 2) candidate.z *= -1
      let gap = Infinity
      for (const other of points) {
        const dx = candidate.x - other.x
        const dy = candidate.y - other.y + (candidate.z - other.z) * 0.083
        gap = Math.min(gap, dx * dx + dy * dy, candidate.distanceToSquared(other))
      }
      if (gap > best) {
        best = gap
        pick = candidate
      }
    }
    points.push(pick)
  }
  return points
}

type Grain = {
  source: Vector3
  arrival: number
  cluster: number
  sky: Vector3
  radius: number
  power: number
  tone: number
  phase: number
  star: boolean
  lamp: boolean
  background?: boolean
  sway?: [strength: number, phase: number]
}

// Print dark evergreen first, then flecks of brass and round champagne lights.
const inks = ['#08251e', '#19503c', '#587955', '#b7a067', '#ebc38f', '#fbe9c8', '#fff9ed']
const pineFraction = 0.76

// Both the topper and the smaller four-point stars use two faces of each
// tapered ray: champagne on one side and warm white on the other.
function rayGrain(random: () => number) {
  const t = 1 - random() ** 0.64
  const across = (random() - 0.5) * 0.013 * (1 - t) ** 2
  return { t, across, tone: across > 0 ? 4 : 6 }
}

// Sample the whole viewport, thinning the scatter towards the edges.
// A separate seed keeps the dust in place when photos are added or removed.
function backgroundDust(density: number) {
  const random = randomGenerator()
  const dust: Grain[] = []
  for (let i = 0; i < 6600 * density; i++) {
    const x = random(), y = random()
    const distanceSquared = (x - 0.5) ** 2 + (y - 0.5) ** 2
    if (random() > Math.exp(-9 * distanceSquared)) continue
    const point = new Vector3(x, y, random())
    const glint = random() ** 6
    dust.push({
      background: true, source: point, sky: point, cluster: -1, arrival: 0,
      star: false, lamp: false, phase: random() * tau,
      radius: 0.45 + random() * 0.41 + glint * 1.05,
      power: 0.21 + random() * 0.36 + glint * 0.22,
      tone: glint > 0.75 ? 5 : random() < 0.6 ? 3 : 4,
    })
  }
  return dust
}

function gild(grains: Grain[], density: number) {
  const random = randomGenerator()
  const pine: Grain[] = []
  const gold: Grain[] = []
  for (const g of grains) {
    const u = g.tone
    if (!g.star) {
      g.source.x *= 0.89
      g.source.z *= 0.89
    }
    if (g.star) {
      // Cross two sprays at right angles so the star stays legible in profile.
      const ray = Math.floor(u * 8)
      const angle = ray * tau / 8 + 0.13
      const { t, across, tone } = rayGrain(random)
      const along = t * (ray % 2 ? 0.024 : 0.03)
      const lateral = Math.sin(angle) * along + Math.cos(angle) * across
      const side = random() < 0.5
      g.source.set(
        side ? 0 : lateral,
        -Math.cos(angle) * along + Math.sin(angle) * across,
        side ? lateral : 0,
      )
      g.tone = tone
    } else if (g.lamp) {
      g.tone = 4
      g.power *= 0.48
    } else if (u < pineFraction) {
      g.tone = u < 0.32 ? 0 : u < 0.65 ? 1 : 2
      g.radius *= 1.72
      g.power *= 1.16
      pine.push(g)
      continue
    } else if (u < 0.991) {
      g.tone = u < 0.909 ? 3 : u < 0.973 ? 4 : 5
      g.radius *= 0.94
      g.power *= 0.86
      // Feather the outline with sparse, windblown gold dust.
      const drift = random() ** 3.5
      if (drift > 0.3 && g.tone === 5) {
        g.radius *= 1.65
        g.power *= 1.7
        g.sway = [drift, g.phase]
      }
      g.source.x += (random() - 0.5) * drift * 0.78
      g.source.z += (random() - 0.5) * drift * 0.78
      g.source.y -= drift * random() * 0.22
    } else {
      g.tone = u < 0.994 ? 4 : u < 0.998 ? 5 : 6
      g.radius = 1.5 + 1.35 * random()
      g.power = 0.9 + 0.38 * random()
    }
    gold.push(g)
  }
  return backgroundDust(density).concat(pine, gold)
}

// Both endpoints belong to the same grain. All dimensions on the spruce use its height as a unit.
function makeCloud(photoCount: number, density: number, gilt: boolean) {
  const random = randomGenerator()
  const noise = () => random() + random() + random() - 1.5
  const grains: Grain[] = []
  const markers = lamps(photoCount, gilt)

  function add(source: Vector3, radius: number, power: number, star = false, lamp = false) {
    // Keep a sparse field behind the galaxy. Split the rest between diffuse
    // clouds around the photos and narrow, broken streams of stardust.
    const u = random() - 0.5
    const v = noise()
    const spread = random()
    const group = random()
    let x = u * 1.08
    let y: number
    let cluster = -1
    if (group < 0.36) {
      cluster = Math.floor((group / 0.36) * clusterCount)
      const width = 0.14 + 0.28 * spread
      x = u * width
      y = v * width * 0.57 - x * 0.68 + 0.026 * Math.sin(x * 36 + cluster)
    } else if (group < 0.49) {
      y = random() * 1.08 - 0.04
    } else {
      const arm = random()
      const ridge = 0.46 - x * 0.79 + 0.089 * Math.sin(10 * x + 0.25)
      const ripple = Math.sin(23 * x + arm * 3) + 0.44 * Math.sin(49 * x)
      const width = 0.017 + 0.235 * spread ** 3 + 0.046 * Math.sin(16 * x) ** 2
      y = ridge + v * width + ripple * 0.019 + (arm > 0.71 ? 0.16 * Math.cos(x * 6) : 0)
    }
    const sky = new Vector3(x, y, random() ** 3)
    const grain: Grain = {
      source,
      // Light travels outwards from the heart of the tree, reaching the star last.
      arrival: star
        ? 0.75
        : Math.min(0.7, Math.hypot(source.x, source.y - 0.46, source.z * 0.45) * 1.08),
      sky,
      cluster,
      radius,
      power,
      tone: random(),
      phase: random() * tau,
      star,
      lamp,
    }
    grains.push(grain)
    return grain
  }

  // A wider lower canopy needs more grains per unit of height than the narrow crown.
  // Keep the core inside the notches between the sweeping outer boughs.
  for (let i = 0; i < 36500 * density; i++) {
    const y = 0.041 + 0.879 * random() ** 0.63
    const spread = 0.003 + (y - 0.04) * 0.31
    const r = spread * Math.sqrt(random()) * (0.96 + noise() * 0.1)
    add(
      polar(random() * tau, r, y + noise() * 0.014),
      0.34 + random() ** 3 * 1.03,
      (0.37 + random() * 0.79) * (0.84 - 0.48 * y),
    )
  }

  // Tip height, reach, inner radius, drop from the collar, and offset of the shorter tips.
  const tiers = [
    [0.145, 0.073, 0.002, 0.115, -0.022],
    [0.24, 0.134, 0.027, 0.133, 0.027],
    [0.358, 0.19, 0.058, 0.139, -0.027],
    [0.467, 0.249, 0.09, 0.148, 0.031],
    [0.621, 0.33, 0.12, 0.194, -0.06],
    [0.774, 0.396, 0.16, 0.202, -0.056],
    [0.887, 0.445, 0.212, 0.17, 0.044],
  ]
  // Three small sprays, anchored in tree space so they turn with their branches.
  const movingTips = new Map([[2, 1.4], [4, 4.6], [5, 1.85]])
  tiers.forEach(([level, reach, root, drop, offset], tier) => {
    const tipAngle = movingTips.get(tier)
    const count = (530 + 41400 * reach) * density
    for (let i = 0; i < count; i++) {
      const angle = random() * tau
      const secondary = random() < 0.25
      const phase = angle * 10 + tier * 2.4 + (secondary ? Math.PI : 0)
      const lobe = (1 + Math.cos(phase)) * 0.5
      const length = reach * (secondary ? 0.812 : 1) * (0.966 + 0.034 * lobe)
      const u = random() ** 0.8
      const r = root + (length - root) * u
      const tip =
        level +
        (secondary ? offset : 0) +
        level * (0.015 * Math.sin(3 * angle + tier) + 0.005 * (1 - lobe))
      // Both edges meet at the curled tip, with shorter sprays staggered between layers.
      const sweep = (0.013 + 0.027 * level) * u * u * (1 - u ** 5)
      const upper = -drop * (1 - u) ** 1.55
      const lower = (0.016 + 0.057 * level) * Math.sqrt(1 - u)
      const thickness = secondary ? 0.46 : 1
      const y = tip + (sweep + upper + (lower - upper) * random()) * thickness + noise() * 0.008
      const light = (0.42 + 0.21 * u + 0.085 * level) * (0.8 + 0.35 * lobe) * (secondary ? 0.82 : 1)
      const grain = add(polar(angle, r, y), 0.41 + random() ** 3 * 1.04, light * (0.57 + random() * 0.62))
      if (gilt && tipAngle !== undefined && !secondary && u > 0.8 && grain.tone < pineFraction) {
        const edge = 1 - Math.abs(angle - tipAngle) / 0.22
        if (edge > 0) grain.sway = [0.32 * edge * ((u - 0.8) / 0.2) ** 2, tier]
      }
    }
  })

  // A sparse corona of larger, individually visible sparks beyond the tree silhouette.
  for (let i = 0; i < 1600 * density; i++) {
    const y = 0.03 + random() * 0.98
    const r = (0.115 + 0.32 * y) * Math.sqrt(random()) * (0.72 + random() * 0.6)
    add(
      polar(random() * tau, r, y + noise() * 0.162),
      0.4 + random() ** 5 * 1.53,
      0.23 + random() * 0.82,
    )
  }
  for (let i = 0; i < 635 * density; i++) {
    const point = polar(random() * tau, random() * 0.228, noise() * 0.155 + 0.042)
    add(point, 0.42 + random() ** 4 * 1.12, 0.36 + random() * 0.73)
  }

  // Five uneven sprays of stardust, with a soft core and a few sparks beyond each tip.
  const rays = [
    // angle from vertical, length, sideways bend, depth at the tip
    [0.08, 0.051, -0.003, 0.002],
    [1.21, 0.043, 0.002, -0.007],
    [2.45, 0.039, -0.003, 0.008],
    [3.72, 0.048, 0.004, -0.005],
    [5.09, 0.044, -0.002, 0.006],
  ]
  for (const [angle, length, bend, depth] of rays) {
    const sin = Math.sin(angle),
      cos = Math.cos(angle)
    for (let i = 0; i < 370 * density; i++) {
      const u = 1 - random() ** 0.66
      const scatter = 0.002 + random() ** 8 * 0.016
      const along = u * length + noise() * scatter
      const across = bend * Math.sin(Math.PI * u) + noise() * (0.026 * (1 - u) ** 1.5 + scatter)
      const z = depth * u + noise() * (0.015 - 0.011 * u + scatter)
      const point = new Vector3(sin * along + cos * across, -cos * along + sin * across, z)
      add(point, 0.36 + 0.64 * random(), 0.44 + random() * 0.54, true)
    }
  }

  // A compact knot of sparks marks each photo.
  for (const mark of markers) {
    for (let i = 0; i < 45; i++) {
      const spread = 0.005 + 0.027 * random() ** 3
      const pos = mark.clone().add(new Vector3(noise(), noise(), noise()).multiplyScalar(spread))
      add(pos, 0.51 + random() * 0.87, 0.4 + random() * 0.56, false, true)
    }
    if (gilt) {
      mark.x *= 0.89
      mark.z *= 0.89
    } else add(mark, 4.15, 1, false, true)
  }
  return { grains: gilt ? gild(grains, density) : grains, markers }
}

// Project only when the view, rotation or transition changes. Idle shimmer runs in the shader.
function project(
  grains: Grain[],
  data: Float32Array,
  view: Layout,
  angle: number,
  p: number,
  gpu: boolean,
  ignition: number,
) {
  const { w, h, top, height } = view
  const scale = Math.max(0.65, Math.min(1.55, height / 620))
  const width = Math.min(height, w * 1.07)
  const sin = Math.sin(angle),
    cos = Math.cos(angle)
  const spin = p * (1 - p)
  const dustLight = (0.22 + 0.78 * ignition) * (1 - p) ** 2
  for (let i = 0; i < grains.length; i++) {
    const { source, sky, radius, power, phase, lamp, star } = grains[i]
    const offset = i * 4
    if (grains[i].background) {
      data[offset] = source.x * w
      data[offset + 1] = source.y * h
      data[offset + 2] = radius * scale
      data[offset + 3] = power * dustLight
      continue
    }
    const x = source.x * cos + source.z * sin
    const z = source.z * cos - source.x * sin
    const y = top + height * (source.y + z * 0.083)
    const lateral = x * (star ? height : width)
    const depth = Math.max(0.21, Math.min(1, 0.87 + z * 1.47))
    const anchor = !gpu && grains[i].cluster >= 0 ? view.galaxy.stars[grains[i].cluster] : undefined
    const skyX = sky.x + (anchor?.x ?? 0)
    const skyY = sky.y + (anchor?.y ?? 0)
    const near = sky.z
    const t = p + spin * (near - 0.35)
    const drift = spin * (0.35 + near * 0.39)
    const startSize = radius * scale * (0.88 + depth * 0.15)
    const endSize = (0.34 + near ** 4 * 1.29) * scale
    const light = lamp && z < -0.03 ? 0.12 : depth
    // Limit the brightness where the star's particles overlap in profile.
    let startLight = power * light * (star ? 0.55 + 0.45 * Math.abs(cos) : 1)
    if (ignition < 1) {
      const age = ignition - grains[i].arrival - (0.065 * phase) / tau
      const t = Math.min(1, Math.max(0, age / 0.18))
      const dim = star || lamp ? 0.04 : 0.11 + 0.11 * source.y
      // Add a short crest of extra brightness at the leading edge.
      startLight *= dim + (1 - dim) * t + 2.6 * t * (1 - t)
    }
    const endLight = (0.127 + 0.57 * near ** 2) * (0.73 + 0.27 * Math.sin(phase))
    data[offset] = w * 0.5 + lateral * (1 - t) + skyX * w * t - (skyY - 0.5) * h * drift
    data[offset + 1] = y * (1 - t) + skyY * h * t + skyX * w * drift
    data[offset + 2] = startSize * (1 - p) + endSize * p
    data[offset + 3] = startLight * (1 - p) + endLight * p
  }
}

function gpuCloud(canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true })
  const camera = new Camera()
  const scene = new Scene()
  const geometry = new BufferGeometry()
  const uniforms = {
    centers: { value: new Float32Array(clusterCount * 2) },
    screenSize: { value: [0, 0] },
    motionScale: { value: 0 },
    pixel: { value: 1 },
    time: { value: 0 },
    progress: { value: 0 },
    gilt: { value: false },
    inks: { value: inks.map(hex => new Color(hex).convertLinearToSRGB()) },
  }
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: AdditiveBlending,
    uniforms,
    vertexShader: `
      uniform vec2 screenSize;
      uniform float motionScale;
      uniform float pixel, time, progress;
      uniform bool gilt;
      uniform vec3 inks[${inks.length}];
      attribute vec4 projected;
      attribute vec4 style;
      attribute vec2 sway;
      uniform vec2 centers[${clusterCount}];
      varying vec4 light;
      varying float halo;
      varying float radius;
      varying float feather;
      void main(){
        float phase=style.y;
        float depth=style.z;
        float beat=sin(time*(.68+depth)+phase);
        vec2 shift=vec2(sin(time*.21+phase),cos(time*.17+phase))*progress*(2.+depth*12.);
        if (motionScale > 0. && sway.x > 0.) {
          float offset=sway.y*6.283185;
          shift+=motionScale*sway.x*vec2(sin(time*1.26+offset),.65*sin(time*1.61+offset*2.));
        }
        // The moving dust uses the same interpolation as the CPU projection.
        if (style.w >= 0. && progress > 0.) {
          vec2 c=centers[int(style.w)]*screenSize;
          float spin=progress*(1.-progress);
          shift+=c*(progress+spin*(depth-.35))+vec2(-c.y,c.x)*spin*(.35+depth*.39);
        }
        vec2 uv=(projected.xy+shift)/screenSize;
        gl_Position=vec4(uv.x*2.-1.,1.-uv.y*2.,0.,1.);
        float energy=projected.w*(.88+.12*beat);
        float glow=gilt ? 0. : smoothstep(.88,1.65,projected.z);
        radius=max(.62,projected.z*pixel);
        // Keep printed edges about one device pixel wide, even on large lights.
        feather=gilt ? mix(min(.48,.6/radius),.48,progress) : .48;
        float size=ceil(radius*2.+2.+glow*radius*8.);
        gl_PointSize=size;
        radius/=size;
        vec3 tint=mix(vec3(1.,.57,.17),vec3(1.,.855,.53),style.x);
        tint=mix(tint,vec3(1.,.98,.89),smoothstep(.76,1.,style.x));
        if (gilt) {
          tint=inks[int(style.x)];
          // Isolated needles lose the brightness of overlapping grains. Lift
          // their original hues without giving the whole galaxy a gold wash.
          if (style.x < 3.) tint*=1.+progress*(.65+.35*depth);
        }
        light=vec4(tint,energy*min(1.,projected.z*pixel*1.7));
        halo=glow;
      }`,
    fragmentShader: `
      varying vec4 light;
      varying float halo;
      varying float radius;
      varying float feather;
      void main(){
        float distanceFromCenter=length(gl_PointCoord-.5)/radius;
        float core=1.-smoothstep(.78-feather,.78+feather,distanceFromCenter);
        float bloom=halo*.30*exp(-distanceFromCenter*distanceFromCenter*.18);
        gl_FragColor=vec4(light.rgb,(core+bloom)*light.a);
      }`,
  })
  const points = new Points(geometry, material)
  points.frustumCulled = false
  scene.add(points, camera)
  return {
    setGrains(grains: Grain[], data: Float32Array, gilt: boolean) {
      geometry.dispose()
      uniforms.gilt.value = gilt
      material.blending = gilt ? NormalBlending : AdditiveBlending
      const style = new Float32Array(grains.length * 4)
      const sway = new Uint8Array(grains.length * 2)
      grains.forEach((g, i) => {
        style.set([g.tone, g.phase, g.sky.z, g.cluster], i * 4)
        if (g.sway) {
          sway[i * 2] = Math.round(g.sway[0] * 255)
          sway[i * 2 + 1] = Math.round(g.sway[1] / tau * 255)
        }
      })
      geometry.setAttribute('sway', new BufferAttribute(sway, 2, true))
      geometry.setAttribute('projected', new BufferAttribute(data, 4))
      geometry.setAttribute('style', new BufferAttribute(style, 4))
      geometry.setDrawRange(0, grains.length)
    },
    resize({ w, h }: Layout, scale: number) {
      uniforms.screenSize.value = [w, h]
      uniforms.pixel.value = scale
      renderer.setPixelRatio(scale)
      renderer.setSize(w, h, false)
    },
    draw(time: number, p: number, changed: boolean, view: Layout, ignition: number) {
      view.galaxy.stars.forEach(({ x, y }, i) => {
        uniforms.centers.value[i * 2] = x
        uniforms.centers.value[i * 2 + 1] = y
      })
      if (changed) geometry.getAttribute('projected').needsUpdate = true
      uniforms.time.value = time
      uniforms.progress.value = p
      uniforms.motionScale.value = uniforms.gilt.value && time !== 0
        ? Math.min(4, view.height * 0.005) * ignition * Math.max(0, 1 - p * 4) ** 2
        : 0
      renderer.render(scene, camera)
    },
  }
}

// Use the same positions, star and return path on devices without WebGL 2.
function canvasCloud(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  let positions: Float32Array
  let colors: string[]
  let printed = false
  return {
    setGrains(grains: Grain[], data: Float32Array, gilt: boolean) {
      positions = data
      printed = gilt
      ctx.globalCompositeOperation = gilt ? 'source-over' : 'lighter'
      colors = grains.map((g) =>
        gilt ? inks[g.tone] : g.tone > 0.74 ? '#fff8dc' : g.tone > 0.28 ? '#ffde94' : '#ffac52',
      )
    },
    resize({ w, h }: Layout, scale: number) {
      const blending = ctx.globalCompositeOperation
      canvas.width = Math.round(w * scale)
      canvas.height = Math.round(h * scale)
      ctx.scale(scale, scale)
      ctx.globalCompositeOperation = blending
    },
    draw(_time: number, _p: number, changed: boolean) {
      if (!changed) return
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      for (let i = 0; i < colors.length; i++) {
        const offset = i * 4
        const x = positions[offset],
          y = positions[offset + 1],
          r = positions[offset + 2]
        const alpha = positions[offset + 3] * (r > 2 ? 1 : 0.59)
        ctx.globalAlpha = alpha
        ctx.fillStyle = colors[i]
        if (r < 0.94) ctx.fillRect(x - r, y - r, r * 2, r * 2)
        else {
          ctx.beginPath()
          ctx.arc(x, y, r, 0, tau)
          ctx.fill()
          if (printed) continue
          ctx.globalAlpha = alpha * 0.13
          ctx.beginPath()
          ctx.arc(x, y, r * 2.4, 0, tau)
          ctx.fill()
        }
      }
    },
  }
}

const verticalRay = 41

// A hanging star has a shorter pair of rays in depth, like the crossed
// sprays of the topper. Album stars keep their original flat projection.
function fourPointStar(yaw?: number) {
  const random = randomGenerator()
  const thickness = randomGenerator()
  const cos = Math.cos(yaw ?? 0), sin = Math.sin(yaw ?? 0)
  const sprite = document.createElement('canvas')
  sprite.width = sprite.height = 96
  const ctx = sprite.getContext('2d')!
  ctx.translate(48, 48)
  const haze = ctx.createRadialGradient(0, 0, 0, 0, 0, 48)
  haze.addColorStop(0, '#ffda9466')
  haze.addColorStop(0.48, '#ffce7c12')
  haze.addColorStop(1, '#ffcb7500')
  ctx.fillStyle = haze
  ctx.fillRect(-48, -48, 96, 96)
  for (let ray = 0; ray < (yaw === undefined ? 4 : 6); ray++) {
    const depthRay = ray >= 4
    const angle = (ray + 1) * tau / 4
    const dx = Math.sin(angle), dy = -Math.cos(angle)
    for (let i = 0; i < (depthRay ? 108 : 166); i++) {
      const { t, across, tone } = rayGrain(random)
      const scatter = random() ** 6 * 13
      const lateral = across * 2040 + (random() - 0.5) * scatter
      const along = t * (depthRay ? 21 : ray % 2 ? verticalRay : 35) - (random() - 0.5) * scatter
      // Taper in both planes so even edge-on rays have a full base and a pinned tip.
      const spread = yaw === undefined ? 0 : (thickness() - 0.5) * 18 * (1 - t) ** 2
      const x = depthRay ? spread : dx * along - dy * lateral
      const y = depthRay ? lateral : dy * along + dx * lateral
      const z = depthRay ? (ray === 4 ? along : -along) : spread
      const depth = z * cos - x * sin
      ctx.fillStyle = inks[tone]
      ctx.globalAlpha = (0.45 + random() * 0.55) * (1 + Math.min(0, depth) * 0.018)
      ctx.beginPath()
      ctx.arc(x * cos + z * sin, y + depth * 0.083, 0.8 + random() * 1.55, 0, tau)
      ctx.fill()
    }
  }
  return sprite
}

const baubleLoop = 34

// Stipple the matte surface with diffuse shading and a few brass flecks.
function paintBauble(pigments: string[], random: () => number) {
  const image = document.createElement('canvas')
  image.width = image.height = 80
  const ctx = image.getContext('2d')!
  ctx.translate(40, 40)
  ctx.strokeStyle = inks[3]
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.arc(0, -baubleLoop, 3.7, 0, tau)
  ctx.stroke()
  ctx.fillStyle = inks[3]
  ctx.fillRect(-6, -33, 12, 7)
  ctx.fillStyle = inks[4]
  ctx.fillRect(-4, -32, 3, 5)

  for (let i = 0; i < 1450; i++) {
    const angle = random() * tau
    const r = Math.sqrt(random())
    const x = r * Math.cos(angle), y = r * Math.sin(angle)
    const z = Math.sqrt(1 - r * r)
    const light = 0.58 * z - 0.24 * x - 0.29 * y + (random() - 0.5) * 0.87
    const pigment = light < 0.14 ? 0 : light < 0.74 ? 1 : 2
    ctx.fillStyle = random() < 0.009 ? inks[3] : pigments[pigment]
    ctx.globalAlpha = 0.38 + random() * 0.59
    ctx.beginPath()
    ctx.arc(x * 28, y * 28, 0.7 + random() ** 2 * 2.2, 0, tau)
    ctx.fill()
  }
  return image
}

function createStarlight(ctx: CanvasRenderingContext2D) {
  const sprite = fourPointStar()
  // Share a bounded set of views across all photos. Swinging reuses the same view.
  const views = new Array<HTMLCanvasElement>(96)
  function hangingStar(yaw: number) {
    const index = Math.round((yaw / tau + 1) * views.length) % views.length
    return views[index] ??= fourPointStar(index * tau / views.length)
  }
  const swingingStars = new Set([0, 1, 2, 3, 4, 7])
  const random = randomGenerator()
  // A shell with fixed positions, independent of photo count and selection.
  const count = 80
  const goldenAngle = Math.PI * (3 - Math.sqrt(5))
  const stars = Array.from({ length: count }, (_, i) => {
    const y = 1 - 2 * (i + random()) / count
    const direction = polar(i * goldenAngle + random() * 0.52, Math.sqrt(1 - y * y), y)
    return {
      point: direction.multiplyScalar(0.77 + 0.32 * random()),
      size: 9 + 21 * random() ** 2,
      tilt: random() * 0.9 - 0.45,
    }
  })
  const gold = paintBauble(['#926531', '#c49651', '#e0b975'], random)
  const red = paintBauble(['#842725', '#b4392d', '#d6533c'], random)
  const palette = [gold, red, red, red, gold, red, gold]
  const sizes = [29, 32, 21, 27, 36]
  const baubleCount = 28
  const baubles = Array.from({ length: baubleCount }, (_, i) => {
    const y = 0.173 + 0.72 * ((i + 0.4) / baubleCount) ** 0.8
    const latitude = 2 * (i + 0.15 + random() * 0.7) / baubleCount - 1
    const sky = polar(i * goldenAngle + random() * 0.65, Math.sqrt(1 - latitude ** 2), latitude)
    return {
      angle: i * goldenAngle + 3.4,
      y,
      radius: 0.016 + 0.35 * y,
      size: sizes[i % sizes.length] + 4 * y,
      image: palette[i % palette.length],
      // Stagger alternate baubles independently of the first eight star phases.
      swingIndex: i % 2 === 0 ? i + 8 : undefined,
      sky: sky.multiplyScalar(0.65 + random() * 0.34),
    }
  })
  const v = new Vector3()
  function stamp(
    image: HTMLCanvasElement, x: number, y: number, size: number,
    tilt: number, opacity: number, swing = 0, pivotOffset = verticalRay,
  ) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(tilt)
    if (swing) {
      // Keep the star tip or brass loop fixed in the sprite's local frame.
      const pivot = size * pivotOffset / image.height
      ctx.translate(0, -pivot)
      ctx.rotate(swing)
      ctx.translate(0, pivot)
    }
    ctx.globalAlpha = opacity
    ctx.drawImage(image, -size / 2, -size / 2, size, size)
    ctx.restore()
  }
  return (view: Layout, lights: Vector3[], p: number, ignition: number, time: number, turn: number) => {
    const { w, h, height, galaxy } = view
    const scale = Math.max(0.7, Math.min(1.5, height / 620))
    const width = Math.min(height, w * 1.07)
    const size = scale * Math.max(23, Math.min(37, 190 / Math.sqrt(lights.length)))
    const lit = 0.04 + 0.96 * Math.min(1, Math.max(0, (ignition - 0.28) / 0.48))
    const fade = Math.max(0, 1 - p * 6)
    const swingAmount = time === 0 ? 0 : 0.1 * ignition * fade
    const pendulum = (i: number) => swingAmount * Math.sin(time * (1.85 + (i % 8) * 0.07) + i * 1.7)
    for (const ball of baubles) {
      const angle = ball.angle + turn
      const front = Math.cos(angle)
      const x = w * 0.5 + Math.sin(angle) * ball.radius * width
      const y = view.top + height * (ball.y + front * ball.radius * 0.083)
      const diameter = ball.size * scale * (0.87 + 0.13 * front)
      // Only the tree occludes ornaments. Even the back ones have a place in the sky.
      let visibility = Math.min(1, front * 3)
      if (p < 1 && visibility > 0) {
        const clearance = 0.39 * (diameter + size)
        for (const star of lights) {
          const gap = Math.hypot(x - star.x, y - star.y) / clearance
          visibility = Math.min(visibility, (gap - 0.62) / 0.46)
        }
      }
      if (p === 0 && visibility <= 0) continue
      v.copy(ball.sky).applyQuaternion(galaxy.rotation)
      const perspective = 1.74 / (2 - v.z)
      const depth = (1 + v.z) / 2
      const dx = w / 2 + v.x * w * 0.48 * perspective - x
      const dy = galaxy.center + v.y * galaxy.center * 0.96 * perspective - y
      const arc = p * (1 - p) * 0.52
      const skySize = ball.size * scale * (0.37 + 0.54 * depth)
      const opacity = Math.max(0, visibility) * (1 - p) + (0.45 + 0.53 * depth) * p
      stamp(ball.image, x + dx * p - dy * arc, y + dy * p + dx * arc,
        diameter * (1 - p) + skySize * p, 0, lit * opacity,
        ball.swingIndex === undefined ? 0 : pendulum(ball.swingIndex), baubleLoop)
    }
    if (p < 0.17) {
      lights.forEach(({ x, y, z }, i) => {
        const depth = Math.min(1, 0.91 + z * 0.84)
        const swing = swingingStars.has(i) ? pendulum(i) : 0
        // Face outward along the rotated branch, before applying the pendulum.
        const yaw = Math.atan2((x - w * 0.5) / width, z)
        const diameter = size * (0.92 + 0.09 * depth) * fade
        stamp(hangingStar(yaw), x, y, diameter, 0.22 * Math.sin(i * 8), lit * depth * fade, swing)
      })
    }
    if (p <= 0.24) return
    const emerge = (p - 0.24) / 0.76
    for (const star of stars) {
      v.copy(star.point).applyQuaternion(galaxy.rotation)
      const perspective = 1.74 / (2 - v.z)
      const depth = (v.z + 1.1) / 2.2
      const x = w / 2 + v.x * w * 0.54 * perspective * p
      const y = galaxy.center + v.y * h * 0.61 * perspective * p
      const size = star.size * scale * (0.55 + depth * 0.64) * emerge
      stamp(sprite, x, y, size, star.tilt, (0.36 + 0.6 * depth) * emerge)
    }
  }
}

export function createTree(canvas: HTMLCanvasElement, lights: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false })
  const renderer = gl ? gpuCloud(canvas, gl) : canvasCloud(canvas)
  const overlay = lights.getContext('2d')!
  let drawStarlight: ReturnType<typeof createStarlight> | undefined
  const density = innerWidth < 640 ? 0.56 : 1
  let view: Layout
  let grains: Grain[] = []
  let markers: Vector3[] = []
  let data = new Float32Array()
  let lampCount = -1
  let gilt = false
  let lastAngle = Infinity
  let lastProgress = -1
  let lastIgnition = -1
  let lastSwingFrame = 0
  const projected: Vector3[] = []
  function resize(layout: Layout) {
    view = layout
    const pixel = Math.min(devicePixelRatio, 2)
    renderer.resize(layout, pixel)
    lights.width = Math.round(layout.w * pixel)
    lights.height = Math.round(layout.h * pixel)
    overlay.scale(pixel, pixel)
    lastProgress = -1
  }
  function setPhotos(count: number, useGilt = gilt) {
    if (lampCount === count && gilt === useGilt) return
    lampCount = count
    gilt = useGilt
    const cloud = makeCloud(count, density, gilt)
    grains = cloud.grains
    markers = cloud.markers
    data = new Float32Array(grains.length * 4)
    renderer.setGrains(grains, data, gilt)
    lastProgress = -1
  }
  function draw(time: number, angle: number, p: number, moved: boolean, ignition = 1) {
    if (!grains.length) return
    const changed =
      ignition !== lastIgnition || angle !== lastAngle || p !== lastProgress || (!gl && p > 0 && moved)
    if (changed) {
      project(grains, data, view, angle, p, !!gl, ignition)
      lastIgnition = ignition
      lastAngle = angle
      lastProgress = p
      if (p === 0 || (!gilt && p < 0.54)) projectLights(angle)
      else if (p === 1 || !gilt) projected.length = 0
    }
    if (changed || moved || time !== 0) renderer.draw(time, p, changed, view, ignition)
    const swingFrame = Math.floor(time * 30)
    const swinging = p === 0 && ignition > 0 && swingFrame !== lastSwingFrame
    if (gilt && (changed || moved || swinging)) {
      lastSwingFrame = swingFrame
      overlay.clearRect(0, 0, view.w, view.h)
      drawStarlight ??= createStarlight(overlay)
      drawStarlight(view, projected, p, ignition, time, angle)
    }
  }
  function projectLights(angle: number) {
    projected.length = markers.length
    markers.forEach((mark, i) => {
      const v = (projected[i] ??= new Vector3())
      v.copy(mark).applyAxisAngle(axis, angle)
      v.x = view.w * 0.5 + v.x * Math.min(view.height, view.w * 1.07)
      v.y = view.top + view.height * (v.y + v.z * 0.083)
    })
    return projected
  }
  return {
    resize,
    setPhotos,
    photoOrigins: (angle: number) => gilt ? projectLights(angle) : undefined,
    setGilt(enabled: boolean) {
      if (gilt && !enabled) overlay.clearRect(0, 0, view.w, view.h)
      if (lampCount < 0) gilt = enabled
      else setPhotos(lampCount, enabled)
    },
    draw,
    hit(x: number, y: number) {
      let nearest = -1
      let distance = 20
      projected.forEach((m, i) => {
        const d = Math.hypot(x - m.x, y - m.y)
        if ((gilt || m.z >= -0.03) && d < distance) {
          nearest = i
          distance = d
        }
      })
      return nearest
    },
  }
}
