import { join } from 'node:path'
import sharp from 'sharp'

export async function galleryImageDimensions(directory: string, name: string) {
    const metadata = await sharp(join(directory, name)).metadata()
    return metadata.autoOrient
}

export async function thumbnailWidth(directory: string, image: { name: string; type: string }) {
    if (image.type !== 'image/jpeg') return undefined
    return (await galleryImageDimensions(directory, image.name)).width
}
