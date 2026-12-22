import { createProject, deleteProject } from '@/infrastructure/storage'
import { importMediaLibraryService } from '@/features/project-bundle/deps/media-library'
import { createLogger } from '@/shared/logging/logger'
import type { Project } from '@/types/project'
import type { MediaMetadata } from '@/types/storage'
import {
  applyGeneratedMediaToComplexProject,
  type GeneratedFixtureMediaByRole,
} from './complex-fixture-media'
import {
  createGeneratedFixtureMediaFiles,
  type GeneratedFixtureMediaFiles,
} from './generated-fixture-media'
import { generateFixture, type FixtureOptions, type FixtureType } from './test-fixtures'

const logger = createLogger('FixtureProjectService')
const GENERATED_MEDIA_TAGS = ['sigvid-demo', 'generated-fixture']

type MediaLibraryService = Awaited<
  ReturnType<typeof importMediaLibraryService>
>['mediaLibraryService']

async function importGeneratedFixtureMedia(
  mediaLibraryService: MediaLibraryService,
  project: Project,
  files: GeneratedFixtureMediaFiles,
  importedMedia: MediaMetadata[],
): Promise<GeneratedFixtureMediaByRole> {
  const importVideo = async (file: File): Promise<MediaMetadata> => {
    const media = await mediaLibraryService.importGeneratedVideo(file, project.id, {
      fps: project.metadata.fps,
      tags: GENERATED_MEDIA_TAGS,
    })
    importedMedia.push(media)
    return media
  }

  const mainA = await importVideo(files.mainA)
  const mainB = await importVideo(files.mainB)
  const mainC = await importVideo(files.mainC)
  const overlayA = await importVideo(files.overlayA)
  const overlayB = await importVideo(files.overlayB)

  const still = await mediaLibraryService.importGeneratedImage(files.still, project.id, {
    width: 1280,
    height: 720,
    tags: GENERATED_MEDIA_TAGS,
    codec: 'png',
  })
  importedMedia.push(still)

  const importAudio = async (file: File): Promise<MediaMetadata> => {
    const media = await mediaLibraryService.importGeneratedAudio(file, project.id, {
      tags: GENERATED_MEDIA_TAGS,
      codec: 'wav',
    })
    importedMedia.push(media)
    return media
  }

  const score = await importAudio(files.score)
  const guideA = await importAudio(files.guideA)
  const guideB = await importAudio(files.guideB)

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

async function rollbackFixtureProject(
  projectId: string,
  importedMedia: MediaMetadata[],
  mediaLibraryService: MediaLibraryService | undefined,
): Promise<void> {
  if (mediaLibraryService && importedMedia.length > 0) {
    const results = await Promise.allSettled(
      importedMedia.map((media) => mediaLibraryService.deleteMediaFromProject(projectId, media.id)),
    )

    for (const result of results) {
      if (result.status === 'rejected') {
        logger.error('Failed to roll back generated fixture media', result.reason)
      }
    }
  }

  try {
    await deleteProject(projectId)
  } catch (error) {
    logger.error('Failed to roll back generated fixture project', error)
  }
}

export async function createFixtureProject(
  type: FixtureType,
  options: FixtureOptions = {},
): Promise<Project> {
  if (type !== 'complex') {
    throw new Error(
      `Fixture project creation only supports the complex fixture with generated media. Received: ${type}`,
    )
  }

  const fixtureOptions = { name: 'SigVid Demo', ...options }
  const { project } = generateFixture(type, fixtureOptions)

  const importedMedia: MediaMetadata[] = []
  let mediaLibraryService: MediaLibraryService | undefined

  try {
    const files = await createGeneratedFixtureMediaFiles({
      fps: project.metadata.fps,
      itemDurationFrames: fixtureOptions.itemDuration ?? 90,
      projectDurationFrames: project.duration,
    })
    ;({ mediaLibraryService } = await importMediaLibraryService())

    const mediaByRole = await importGeneratedFixtureMedia(
      mediaLibraryService,
      project,
      files,
      importedMedia,
    )
    const hydratedProject = applyGeneratedMediaToComplexProject(project, mediaByRole)

    await createProject(hydratedProject)
    return hydratedProject
  } catch (error) {
    await rollbackFixtureProject(project.id, importedMedia, mediaLibraryService)
    throw error
  }
}
