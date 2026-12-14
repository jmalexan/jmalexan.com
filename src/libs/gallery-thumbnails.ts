import { join } from 'node:path'
import sharp from 'sharp'

export async function thumbnailWidth(directory: string, image: { name: string; type: string }) {
    if (image.type !== 'image/jpeg') return undefined
    const metadata = await sharp(join(directory, image.name)).metadata()
    return metadata.autoOrient.width
}
