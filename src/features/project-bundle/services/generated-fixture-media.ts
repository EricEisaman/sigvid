import type { VideoCodec } from 'mediabunny'

const VIDEO_WIDTH = 1280
const VIDEO_HEIGHT = 720
const AUDIO_SAMPLE_RATE = 48000
const VIDEO_CODEC_PREFERENCE: VideoCodec[] = ['avc', 'hevc', 'vp9', 'av1']

export interface GeneratedFixtureMediaFiles {
  mainA: File
  mainB: File
  mainC: File
  overlayA: File
  overlayB: File
  still: File
  score: File
  guideA: File
  guideB: File
}

export type GeneratedFixtureMediaRole = keyof GeneratedFixtureMediaFiles

interface GeneratedFixtureMediaOptions {
  fps: number
  itemDurationFrames: number
  projectDurationFrames: number
}

type SceneVariant = 'mainA' | 'mainB' | 'mainC' | 'overlayA' | 'overlayB' | 'still'

interface ScenePalette {
  backgroundStart: string
  backgroundEnd: string
  primary: string
  secondary: string
  accent: string
}

const SCENE_PALETTES: Record<SceneVariant, ScenePalette> = {
  mainA: {
    backgroundStart: '#061826',
    backgroundEnd: '#0b3550',
    primary: '#2bb3e6',
    secondary: '#7dd3fc',
    accent: '#f8fafc',
  },
  mainB: {
    backgroundStart: '#160b2e',
    backgroundEnd: '#312e81',
    primary: '#a78bfa',
    secondary: '#2bb3e6',
    accent: '#f0abfc',
  },
  mainC: {
    backgroundStart: '#04211d',
    backgroundEnd: '#134e4a',
    primary: '#2dd4bf',
    secondary: '#a3e635',
    accent: '#ecfeff',
  },
  overlayA: {
    backgroundStart: '#2a0a2e',
    backgroundEnd: '#701a75',
    primary: '#e879f9',
    secondary: '#fb7185',
    accent: '#fff7ed',
  },
  overlayB: {
    backgroundStart: '#2b1603',
    backgroundEnd: '#713f12',
    primary: '#fbbf24',
    secondary: '#2bb3e6',
    accent: '#fef3c7',
  },
  still: {
    backgroundStart: '#0f172a',
    backgroundEnd: '#164e63',
    primary: '#2bb3e6',
    secondary: '#facc15',
    accent: '#f8fafc',
  },
}

type MediabunnyModule = typeof import('mediabunny')
type AudioSampleRenderer = (time: number, channel: number, duration: number) => number

function createSceneCanvas(): {
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
} {
  const canvas = document.createElement('canvas')
  canvas.width = VIDEO_WIDTH
  canvas.height = VIDEO_HEIGHT

  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('Canvas 2D is not available in this browser')
  }

  return { canvas, context }
}

function drawSceneBackground(
  context: CanvasRenderingContext2D,
  palette: ScenePalette,
  width: number,
  height: number,
): void {
  const background = context.createLinearGradient(0, 0, width, height)
  background.addColorStop(0, palette.backgroundStart)
  background.addColorStop(1, palette.backgroundEnd)
  context.fillStyle = background
  context.fillRect(0, 0, width, height)

  context.save()
  context.strokeStyle = 'rgba(255, 255, 255, 0.08)'
  context.lineWidth = 1
  for (let x = 0; x <= width; x += 80) {
    context.beginPath()
    context.moveTo(x, 0)
    context.lineTo(x, height)
    context.stroke()
  }
  for (let y = 0; y <= height; y += 80) {
    context.beginPath()
    context.moveTo(0, y)
    context.lineTo(width, y)
    context.stroke()
  }
  context.restore()
}

function drawSceneDiagonal(
  context: CanvasRenderingContext2D,
  palette: ScenePalette,
  width: number,
  height: number,
  progress: number,
): void {
  context.save()
  context.globalAlpha = 0.16
  context.fillStyle = palette.secondary
  context.beginPath()
  context.moveTo(width * (0.08 + progress * 0.18), height)
  context.lineTo(width * (0.42 + progress * 0.18), 0)
  context.lineTo(width * (0.58 + progress * 0.18), 0)
  context.lineTo(width * (0.24 + progress * 0.18), height)
  context.closePath()
  context.fill()
  context.restore()
}

function drawSceneOrb(
  context: CanvasRenderingContext2D,
  palette: ScenePalette,
  width: number,
  height: number,
  progress: number,
  phase: number,
): void {
  const orbX = width * (0.24 + progress * 0.52)
  const orbY = height * (0.34 + Math.sin(phase) * 0.08)
  const orbRadius = 92 + Math.sin(phase * 2) * 10
  const orbGradient = context.createRadialGradient(
    orbX - orbRadius * 0.35,
    orbY - orbRadius * 0.35,
    8,
    orbX,
    orbY,
    orbRadius,
  )
  orbGradient.addColorStop(0, palette.accent)
  orbGradient.addColorStop(0.35, palette.primary)
  orbGradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
  context.fillStyle = orbGradient
  context.beginPath()
  context.arc(orbX, orbY, orbRadius, 0, Math.PI * 2)
  context.fill()
}

function drawSceneRings(
  context: CanvasRenderingContext2D,
  palette: ScenePalette,
  width: number,
  height: number,
  phase: number,
): void {
  context.save()
  context.strokeStyle = palette.primary
  context.lineWidth = 3
  for (let ring = 0; ring < 3; ring += 1) {
    context.globalAlpha = 0.55 - ring * 0.14
    context.beginPath()
    context.arc(
      width * 0.78,
      height * 0.3,
      58 + ring * 42 + Math.sin(phase + ring) * 7,
      0,
      Math.PI * 2,
    )
    context.stroke()
  }
  context.restore()
}

function drawSceneWave(
  context: CanvasRenderingContext2D,
  palette: ScenePalette,
  width: number,
  height: number,
  phase: number,
  wave: number,
): void {
  context.save()
  context.globalAlpha = 0.82 - wave * 0.2
  context.strokeStyle = wave === 1 ? palette.secondary : palette.primary
  context.lineWidth = wave === 0 ? 7 : 4
  context.beginPath()
  for (let x = 0; x <= width; x += 16) {
    const normalizedX = x / width
    const y =
      height * (0.62 + wave * 0.055) +
      Math.sin(normalizedX * Math.PI * 4 + phase + wave * 0.8) * (34 - wave * 6) +
      Math.sin(normalizedX * Math.PI * 11 - phase * 1.4) * 9
    if (x === 0) {
      context.moveTo(x, y)
    } else {
      context.lineTo(x, y)
    }
  }
  context.stroke()
  context.restore()
}

function drawSceneWaves(
  context: CanvasRenderingContext2D,
  palette: ScenePalette,
  width: number,
  height: number,
  phase: number,
): void {
  for (let wave = 0; wave < 3; wave += 1) {
    drawSceneWave(context, palette, width, height, phase, wave)
  }
}

function drawSceneBars(
  context: CanvasRenderingContext2D,
  palette: ScenePalette,
  width: number,
  height: number,
  phase: number,
): void {
  const barCount = 28
  const barGap = 10
  const barWidth = (width - barGap * (barCount + 1)) / barCount
  for (let index = 0; index < barCount; index += 1) {
    const level =
      0.28 +
      Math.abs(Math.sin(index * 1.37 + phase * 2)) * 0.52 +
      Math.abs(Math.sin(index * 0.43 - phase)) * 0.2
    const barHeight = 34 + level * 118
    const x = barGap + index * (barWidth + barGap)
    const y = height - barHeight - 28

    context.save()
    context.globalAlpha = 0.28 + level * 0.5
    context.fillStyle = index % 5 === 0 ? palette.accent : palette.primary
    context.fillRect(x, y, barWidth, barHeight)
    context.restore()
  }
}

function drawSceneVignette(context: CanvasRenderingContext2D, width: number, height: number): void {
  const vignette = context.createRadialGradient(
    width / 2,
    height / 2,
    height * 0.32,
    width / 2,
    height / 2,
    width * 0.72,
  )
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)')
  vignette.addColorStop(1, 'rgba(0, 0, 0, 0.42)')
  context.fillStyle = vignette
  context.fillRect(0, 0, width, height)
}

function drawScene(
  context: CanvasRenderingContext2D,
  variant: SceneVariant,
  progress: number,
): void {
  const palette = SCENE_PALETTES[variant]
  const width = VIDEO_WIDTH
  const height = VIDEO_HEIGHT
  const phase = progress * Math.PI * 2

  drawSceneBackground(context, palette, width, height)
  drawSceneDiagonal(context, palette, width, height, progress)
  drawSceneOrb(context, palette, width, height, progress, phase)
  drawSceneRings(context, palette, width, height, phase)
  drawSceneWaves(context, palette, width, height, phase)
  drawSceneBars(context, palette, width, height, phase)
  drawSceneVignette(context, width, height)
}

async function selectVideoCodec(mediabunny: MediabunnyModule): Promise<VideoCodec> {
  for (const codec of VIDEO_CODEC_PREFERENCE) {
    const canEncode = await mediabunny.canEncodeVideo(codec, {
      width: VIDEO_WIDTH,
      height: VIDEO_HEIGHT,
      quality: mediabunny.QUALITY_HIGH,
    })
    if (canEncode) {
      return codec
    }
  }

  throw new Error('No supported MP4 video codec is available in this browser')
}

async function encodeSceneVideo(
  mediabunny: MediabunnyModule,
  variant: Exclude<SceneVariant, 'still'>,
  fileName: string,
  durationSeconds: number,
  fps: number,
  codec: VideoCodec,
): Promise<File> {
  const { canvas, context } = createSceneCanvas()
  const target = new mediabunny.BufferTarget()
  const output = new mediabunny.Output({
    format: new mediabunny.Mp4OutputFormat({ fastStart: 'in-memory' }),
    target,
  })
  const source = new mediabunny.VideoSampleSource({
    codec,
    quality: mediabunny.QUALITY_HIGH,
    keyFrameInterval: 1,
  })

  output.addVideoTrack(source, { frameRate: fps })
  await output.start()

  const frameCount = Math.max(1, Math.round(durationSeconds * fps))
  for (let frame = 0; frame < frameCount; frame += 1) {
    const progress = frameCount === 1 ? 0 : frame / (frameCount - 1)
    drawScene(context, variant, progress)

    const sample = new mediabunny.VideoSample(canvas, {
      timestamp: frame / fps,
      duration: 1 / fps,
    })
    try {
      await source.add(sample)
    } finally {
      sample.close()
    }
  }

  await output.finalize()

  if (!target.buffer) {
    throw new Error('Generated video encoding produced no data')
  }

  return new File([target.buffer], fileName, { type: 'video/mp4' })
}

async function createStillImage(): Promise<File> {
  const { canvas, context } = createSceneCanvas()
  drawScene(context, 'still', 0.38)

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) {
        resolve(result)
      } else {
        reject(new Error('Generated still image encoding produced no data'))
      }
    }, 'image/png')
  })

  return new File([blob], 'sigvid-generated-still-insert.png', {
    type: 'image/png',
  })
}

function writeAscii(view: DataView, offset: number, value: string): void {
  for (let index = 0; index < value.length; index += 1) {
    view.setUint8(offset + index, value.charCodeAt(index))
  }
}

function createWavFile(
  fileName: string,
  durationSeconds: number,
  renderSample: AudioSampleRenderer,
): File {
  const channelCount = 2
  const bytesPerSample = 2
  const frameCount = Math.max(1, Math.round(durationSeconds * AUDIO_SAMPLE_RATE))
  const dataSize = frameCount * channelCount * bytesPerSample
  const buffer = new ArrayBuffer(44 + dataSize)
  const view = new DataView(buffer)

  writeAscii(view, 0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeAscii(view, 8, 'WAVE')
  writeAscii(view, 12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, channelCount, true)
  view.setUint32(24, AUDIO_SAMPLE_RATE, true)
  view.setUint32(28, AUDIO_SAMPLE_RATE * channelCount * bytesPerSample, true)
  view.setUint16(32, channelCount * bytesPerSample, true)
  view.setUint16(34, 16, true)
  writeAscii(view, 36, 'data')
  view.setUint32(40, dataSize, true)

  let offset = 44
  for (let frame = 0; frame < frameCount; frame += 1) {
    const time = frame / AUDIO_SAMPLE_RATE
    for (let channel = 0; channel < channelCount; channel += 1) {
      const sample = Math.max(-1, Math.min(1, renderSample(time, channel, durationSeconds)))
      view.setInt16(offset, Math.round(sample * 32767), true)
      offset += bytesPerSample
    }
  }

  return new File([buffer], fileName, { type: 'audio/wav' })
}

function renderScoreSample(time: number, channel: number, duration: number): number {
  const chords = [
    [220, 261.63, 329.63],
    [174.61, 220, 261.63],
    [196, 246.94, 293.66],
    [164.81, 196, 246.94],
  ]
  const chordIndex = Math.floor(time / 2) % chords.length
  const chord = chords[chordIndex] ?? [220, 261.63, 329.63]
  const envelope = Math.min(1, time / 0.4, Math.max(0, duration - time) / 0.8)

  let sample = 0
  for (const frequency of chord) {
    sample += Math.sin(Math.PI * 2 * frequency * time + channel * 0.16) * 0.11
  }

  const rootFrequency = chord[0] ?? 220
  sample += Math.sin(Math.PI * 2 * (rootFrequency / 2) * time) * 0.17

  const step = Math.floor(time * 4)
  const stepPhase = time % 0.25
  const arpeggioFrequency = (chord[step % chord.length] ?? 440) * 2
  const arpeggioPan = step % 2 === channel ? 1 : 0.42
  sample +=
    Math.sin(Math.PI * 2 * arpeggioFrequency * time) * Math.exp(-stepPhase * 9) * 0.11 * arpeggioPan

  return sample * envelope
}

function createGuideRenderer(baseFrequency: number): AudioSampleRenderer {
  return (time, channel, duration) => {
    const pulseIndex = Math.floor(time / 0.5)
    const pulsePhase = time % 0.5
    if (pulsePhase > 0.3) {
      return 0
    }

    const frequency = pulseIndex % 4 === 2 ? baseFrequency * 1.335 : baseFrequency
    const envelope =
      Math.sin((pulsePhase / 0.3) * Math.PI) * Math.min(1, Math.max(0, duration - time) / 0.2)
    const fundamental = Math.sin(Math.PI * 2 * frequency * time + channel * 0.08)
    const harmonic = Math.sin(Math.PI * 2 * frequency * 2 * time) * 0.18

    return (fundamental + harmonic) * envelope * 0.2
  }
}

export async function createGeneratedFixtureMediaFiles(
  options: GeneratedFixtureMediaOptions,
): Promise<GeneratedFixtureMediaFiles> {
  const mediabunny = await import('mediabunny')
  const codec = await selectVideoCodec(mediabunny)
  const itemDurationSeconds = options.itemDurationFrames / options.fps
  const projectDurationSeconds = options.projectDurationFrames / options.fps
  const mainDurationSeconds = itemDurationSeconds + 1
  const overlayDurationSeconds = Math.max(2.5, itemDurationSeconds)

  const mainA = await encodeSceneVideo(
    mediabunny,
    'mainA',
    'sigvid-generated-motion-a.mp4',
    mainDurationSeconds,
    options.fps,
    codec,
  )
  const mainB = await encodeSceneVideo(
    mediabunny,
    'mainB',
    'sigvid-generated-motion-b.mp4',
    mainDurationSeconds,
    options.fps,
    codec,
  )
  const mainC = await encodeSceneVideo(
    mediabunny,
    'mainC',
    'sigvid-generated-motion-c.mp4',
    mainDurationSeconds,
    options.fps,
    codec,
  )
  const overlayA = await encodeSceneVideo(
    mediabunny,
    'overlayA',
    'sigvid-generated-overlay-motion-1.mp4',
    overlayDurationSeconds,
    options.fps,
    codec,
  )
  const overlayB = await encodeSceneVideo(
    mediabunny,
    'overlayB',
    'sigvid-generated-overlay-motion-2.mp4',
    overlayDurationSeconds,
    options.fps,
    codec,
  )
  const still = await createStillImage()
  const score = createWavFile(
    'sigvid-generated-synth-score.wav',
    projectDurationSeconds,
    renderScoreSample,
  )
  const guideA = createWavFile(
    'sigvid-generated-guide-tone-1.wav',
    Math.max(2, itemDurationSeconds - 1),
    createGuideRenderer(660),
  )
  const guideB = createWavFile(
    'sigvid-generated-guide-tone-2.wav',
    Math.max(1.5, itemDurationSeconds - 2),
    createGuideRenderer(740),
  )

  return {
    mainA,
    mainB,
    mainC,
    overlayA,
    overlayB,
    still,
    score,
    guideA,
    guideB,
  }
}
