import { mkdir, rm, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const settingsUploadDirectory = fileURLToPath(new URL('../uploads/settings/', import.meta.url))

const imageSignatures = [
  {
    extension: 'png',
    matches: (buffer) => buffer.length >= 8
      && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    extension: 'jpg',
    matches: (buffer) => buffer.length >= 3 && buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
  },
  {
    extension: 'webp',
    matches: (buffer) => buffer.length >= 12
      && buffer.toString('ascii', 0, 4) === 'RIFF'
      && buffer.toString('ascii', 8, 12) === 'WEBP',
  },
  {
    extension: 'ico',
    matches: (buffer) => buffer.length >= 6
      && buffer.subarray(0, 4).equals(Buffer.from([0x00, 0x00, 0x01, 0x00])),
  },
]

export function getVerifiedImageExtension(file) {
  const image = imageSignatures.find(({ matches }) => matches(file.buffer))
  if (!image) return ''

  const acceptedMimeTypes = {
    png: ['image/png'],
    jpg: ['image/jpeg', 'image/jpg'],
    webp: ['image/webp'],
    ico: ['image/x-icon', 'image/vnd.microsoft.icon'],
  }
  return acceptedMimeTypes[image.extension].includes(file.mimetype) ? image.extension : ''
}

export async function saveSettingsImage(file, extension) {
  await mkdir(settingsUploadDirectory, { recursive: true })
  const fileName = `${randomUUID()}.${extension}`
  await writeFile(join(settingsUploadDirectory, fileName), file.buffer, { flag: 'wx' })
  return `/api/uploads/settings/${fileName}`
}

export async function removeSettingsImage(url) {
  const prefix = '/api/uploads/settings/'
  if (typeof url !== 'string' || !url.startsWith(prefix)) return

  const fileName = url.slice(prefix.length)
  if (!fileName || basename(fileName) !== fileName) return
  await rm(join(settingsUploadDirectory, fileName), { force: true })
}
