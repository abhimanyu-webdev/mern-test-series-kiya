import { mkdir, rm, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const questionUploadDirectory = fileURLToPath(new URL('../uploads/questions/', import.meta.url))

const imageSignatures = [
  {
    extension: 'png',
    matches: (buffer) => buffer.length >= 8
      && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    mimeTypes: ['image/png'],
  },
  {
    extension: 'jpg',
    matches: (buffer) => buffer.length >= 3 && buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
    mimeTypes: ['image/jpeg', 'image/jpg'],
  },
  {
    extension: 'webp',
    matches: (buffer) => buffer.length >= 12
      && buffer.toString('ascii', 0, 4) === 'RIFF'
      && buffer.toString('ascii', 8, 12) === 'WEBP',
    mimeTypes: ['image/webp'],
  },
]

export function getVerifiedQuestionImageExtension(file) {
  const image = imageSignatures.find(({ matches }) => matches(file.buffer))
  return image?.mimeTypes.includes(file.mimetype) ? image.extension : ''
}

export async function saveQuestionImage(file, extension) {
  await mkdir(questionUploadDirectory, { recursive: true })
  const fileName = `${randomUUID()}.${extension}`
  await writeFile(join(questionUploadDirectory, fileName), file.buffer, { flag: 'wx' })
  return `/api/uploads/questions/${fileName}`
}

export async function removeQuestionImage(url) {
  const prefix = '/api/uploads/questions/'
  if (typeof url !== 'string' || !url.startsWith(prefix)) return

  const fileName = url.slice(prefix.length)
  if (!fileName || basename(fileName) !== fileName) return
  await rm(join(questionUploadDirectory, fileName), { force: true })
}
