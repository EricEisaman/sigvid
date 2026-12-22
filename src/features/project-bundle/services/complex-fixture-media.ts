import type { Project, ProjectTimeline } from '@/types/project'
import type { MediaMetadata } from '@/types/storage'
import type { GeneratedFixtureMediaRole } from './generated-fixture-media'

export type GeneratedFixtureMediaByRole = Record<GeneratedFixtureMediaRole, MediaMetadata>

type TimelineItem = ProjectTimeline['items'][number]
type TimelineTrack = ProjectTimeline['tracks'][number]
type ItemTransform = NonNullable<TimelineItem['transform']>

interface MediaAssignment {
  role: GeneratedFixtureMediaRole
  label: string
  mimeTypePrefix: 'video/' | 'image/' | 'audio/'
  sourceStartSeconds?: number
  transform?: ItemTransform
}

const TRACK_PRESENTATION: Record<
  string,
  {
    order: number
    kind: 'video' | 'audio'
    height: number
    color: string
  }
> = {
  Graphics: { order: 0, kind: 'video', height: 56, color: '#a78bfa' },
  'Overlay Video': { order: 1, kind: 'video', height: 64, color: '#e879f9' },
  'Main Video': { order: 2, kind: 'video', height: 72, color: '#2bb3e6' },
  Music: { order: 3, kind: 'audio', height: 48, color: '#34d399' },
  'Guide Audio': { order: 4, kind: 'audio', height: 48, color: '#f59e0b' },
}

const MARKER_PRESENTATION = [
  { label: 'Intro', color: '#2bb3e6' },
  { label: 'Motion B', color: '#a78bfa' },
  { label: 'Motion C', color: '#2dd4bf' },
  { label: 'Outro', color: '#f59e0b' },
]

function presentTrack(track: TimelineTrack): TimelineTrack {
  const presentation = TRACK_PRESENTATION[track.name]
  if (!presentation) {
    return track
  }

  return {
    ...track,
    ...presentation,
  }
}

function createMediaAssignments(project: Project): Record<string, MediaAssignment> {
  const width = project.metadata.width
  const height = project.metadata.height
  const overlayWidth = Math.round(width * 0.292)
  const overlayHeight = Math.round((overlayWidth * 9) / 16)
  const overlayTransform: ItemTransform = {
    x: Math.round(width * 0.292),
    y: Math.round(height * 0.231),
    width: overlayWidth,
    height: overlayHeight,
    rotation: 0,
    opacity: 1,
    cornerRadius: 24,
  }
  const stillWidth = Math.round(width / 3)
  const stillTransform: ItemTransform = {
    x: Math.round(width * 0.26),
    y: Math.round(height * 0.176),
    width: stillWidth,
    height: Math.round((stillWidth * 9) / 16),
    rotation: 0,
    opacity: 1,
    cornerRadius: 24,
  }
  const mainTransform: ItemTransform = {
    x: 0,
    y: 0,
    width,
    height,
    rotation: 0,
    opacity: 1,
    cornerRadius: 0,
  }

  const assignments: MediaAssignment[] = [
    {
      role: 'mainA',
      label: 'Generated Motion A',
      mimeTypePrefix: 'video/',
      transform: mainTransform,
    },
    {
      role: 'mainB',
      label: 'Generated Motion B',
      mimeTypePrefix: 'video/',
      sourceStartSeconds: 0.5,
      transform: mainTransform,
    },
    {
      role: 'mainC',
      label: 'Generated Motion C',
      mimeTypePrefix: 'video/',
      sourceStartSeconds: 1,
      transform: mainTransform,
    },
    {
      role: 'overlayA',
      label: 'Generated Overlay Motion 1',
      mimeTypePrefix: 'video/',
      transform: overlayTransform,
    },
    {
      role: 'overlayB',
      label: 'Generated Overlay Motion 2',
      mimeTypePrefix: 'video/',
      sourceStartSeconds: 0.5,
      transform: overlayTransform,
    },
    {
      role: 'still',
      label: 'Generated Still Insert',
      mimeTypePrefix: 'image/',
      transform: stillTransform,
    },
    {
      role: 'score',
      label: 'Generated Synth Score',
      mimeTypePrefix: 'audio/',
    },
    {
      role: 'guideA',
      label: 'Generated Guide Tone 1',
      mimeTypePrefix: 'audio/',
    },
    {
      role: 'guideB',
      label: 'Generated Guide Tone 2',
      mimeTypePrefix: 'audio/',
    },
  ]

  const legacyLabels: Record<GeneratedFixtureMediaRole, string> = {
    mainA: 'Interview A',
    mainB: 'Interview B',
    mainC: 'Interview C',
    overlayA: 'B-Roll 1',
    overlayB: 'B-Roll 2',
    still: 'Photo Insert',
    score: 'Background Score',
    guideA: 'VO Take 1',
    guideB: 'VO Take 2',
  }

  const assignmentsByLabel: Record<string, MediaAssignment> = {}
  for (const assignment of assignments) {
    assignmentsByLabel[assignment.label] = assignment
    assignmentsByLabel[legacyLabels[assignment.role]] = assignment
  }

  return assignmentsByLabel
}

interface SourceTiming {
  sourceFps: number
  sourceStart: number
  sourceEnd: number
  sourceDuration: number
}

function assertMediaAssignmentType(assignment: MediaAssignment, media: MediaMetadata): void {
  if (!media.mimeType.startsWith(assignment.mimeTypePrefix)) {
    throw new Error(
      `Generated fixture media ${assignment.role} has unexpected type ${media.mimeType}`,
    )
  }
}

function positiveOrFallback<T>(value: number, fallback: T): number | T {
  return value > 0 ? value : fallback
}

function resolveSourceTiming(
  project: Project,
  item: TimelineItem,
  assignment: MediaAssignment,
  media: MediaMetadata,
): SourceTiming {
  const projectFps = project.metadata.fps
  const sourceFps = positiveOrFallback(media.fps, projectFps)
  const sourceDuration =
    item.type === 'image'
      ? Math.max(1, Math.round(projectFps * 3))
      : Math.max(1, Math.round(media.duration * sourceFps))
  const desiredSourceFrames = Math.max(
    1,
    Math.round((item.durationInFrames * sourceFps) / projectFps),
  )
  const requestedSourceStart = Math.round((assignment.sourceStartSeconds ?? 0) * sourceFps)
  const sourceStart = Math.min(
    requestedSourceStart,
    Math.max(0, sourceDuration - desiredSourceFrames),
  )
  const sourceEnd = Math.min(sourceDuration, sourceStart + desiredSourceFrames)

  return { sourceFps, sourceStart, sourceEnd, sourceDuration }
}

function resolveAssignedVolume(item: TimelineItem): TimelineItem['volume'] {
  return item.type === 'video' || item.type === 'audio' ? 0 : item.volume
}

function resolveAssignedAudioFade(
  item: TimelineItem,
  current: TimelineItem['audioFadeIn'],
): TimelineItem['audioFadeIn'] {
  return item.type === 'audio' ? 0.5 : current
}

function applyMediaAssignment(
  project: Project,
  item: TimelineItem,
  assignment: MediaAssignment,
  media: MediaMetadata,
): TimelineItem {
  assertMediaAssignmentType(assignment, media)
  const timing = resolveSourceTiming(project, item, assignment, media)

  const {
    src: _src,
    thumbnailUrl: _thumbnailUrl,
    waveformData: _waveformData,
    offset: _offset,
    ...itemWithoutStaleMediaFields
  } = item

  return {
    ...itemWithoutStaleMediaFields,
    label: assignment.label,
    mediaId: media.id,
    sourceStart: timing.sourceStart,
    sourceEnd: timing.sourceEnd,
    sourceDuration: timing.sourceDuration,
    sourceFps: timing.sourceFps,
    sourceWidth: positiveOrFallback(media.width, item.sourceWidth),
    sourceHeight: positiveOrFallback(media.height, item.sourceHeight),
    volume: resolveAssignedVolume(item),
    audioFadeIn: resolveAssignedAudioFade(item, item.audioFadeIn),
    audioFadeOut: resolveAssignedAudioFade(item, item.audioFadeOut),
    transform: assignment.transform ?? item.transform,
  }
}

function presentTextItem(project: Project, item: TimelineItem): TimelineItem {
  const widthScale = project.metadata.width / 1920
  const heightScale = project.metadata.height / 1080

  if (item.label === 'Documentary Title' || item.label === 'SigVid Demo') {
    return {
      ...item,
      label: 'SigVid Demo',
      text: 'SigVid Demo',
      fontSize: Math.round(92 * heightScale),
      fontFamily: 'Inter',
      color: '#ffffff',
      transform: {
        x: 0,
        y: Math.round(-330 * heightScale),
        width: Math.round(1200 * widthScale),
        height: Math.round(130 * heightScale),
        rotation: 0,
        opacity: 1,
      },
    }
  }

  if (item.label === 'John Smith - Director' || item.label === 'Generated media, real timeline') {
    return {
      ...item,
      label: 'Generated media, real timeline',
      text: 'Generated media, real timeline',
      fontSize: Math.round(38 * heightScale),
      fontFamily: 'Inter',
      color: '#e0f2fe',
      transform: {
        x: Math.round(-500 * widthScale),
        y: Math.round(360 * heightScale),
        width: Math.round(760 * widthScale),
        height: Math.round(84 * heightScale),
        rotation: 0,
        opacity: 1,
      },
    }
  }

  return item
}

function presentShapeItem(project: Project, item: TimelineItem): TimelineItem {
  const widthScale = project.metadata.width / 1920
  const heightScale = project.metadata.height / 1080
  const size = Math.round(180 * Math.min(widthScale, heightScale))

  return {
    ...item,
    label: 'Brand shape',
    fillColor: '#2bb3e6',
    strokeColor: '#ffffff',
    strokeWidth: 3,
    transform: {
      x: Math.round(620 * widthScale),
      y: Math.round(-300 * heightScale),
      width: size,
      height: size,
      rotation: 0,
      opacity: 1,
    },
  }
}

export function applyGeneratedMediaToComplexProject(
  project: Project,
  mediaByRole: GeneratedFixtureMediaByRole,
): Project {
  if (!project.timeline) {
    throw new Error('Complex fixture project has no timeline')
  }

  const assignmentsByLabel = createMediaAssignments(project)
  const titleItem = project.timeline.items.find(
    (item) => item.label === 'Documentary Title' || item.label === 'SigVid Demo',
  )

  const items = project.timeline.items.map((item) => {
    if (item.type === 'video' || item.type === 'audio' || item.type === 'image') {
      const assignment = assignmentsByLabel[item.label]
      if (!assignment) {
        throw new Error(`No generated media assignment for fixture item: ${item.label}`)
      }
      return applyMediaAssignment(project, item, assignment, mediaByRole[assignment.role])
    }

    if (item.type === 'text') {
      return presentTextItem(project, item)
    }

    if (item.type === 'shape') {
      return presentShapeItem(project, item)
    }

    return item
  })

  const keyframes = project.timeline.keyframes?.map((itemKeyframes) => {
    if (!titleItem || itemKeyframes.itemId !== titleItem.id) {
      return itemKeyframes
    }

    return {
      ...itemKeyframes,
      properties: itemKeyframes.properties.map((property) => {
        if (property.property !== 'y') {
          return property
        }

        return {
          ...property,
          keyframes: property.keyframes.map((keyframe) => ({
            ...keyframe,
            value: keyframe.value === 600 ? -270 : keyframe.value === 540 ? -330 : keyframe.value,
          })),
        }
      }),
    }
  })

  const markers = project.timeline.markers?.map((marker, index) => {
    const presentation = MARKER_PRESENTATION[index]
    return presentation ? { ...marker, ...presentation } : marker
  })

  return {
    ...project,
    name: project.name === 'Complex Project' ? 'SigVid Demo' : project.name,
    description:
      'Generated demo project with real imported motion, still, music, and guide-tone media.',
    metadata: {
      ...project.metadata,
      backgroundColor: '#061826',
    },
    timeline: {
      ...project.timeline,
      tracks: project.timeline.tracks.map(presentTrack),
      items,
      keyframes,
      markers,
      currentFrame: Math.min(60, Math.max(0, project.duration - 1)),
      zoomLevel: 0.8,
      scrollPosition: 0,
      inPoint: Math.min(30, Math.max(0, project.duration - 1)),
      outPoint: Math.max(0, project.duration - 30),
    },
  }
}
