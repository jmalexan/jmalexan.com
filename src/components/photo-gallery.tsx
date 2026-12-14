'use client'

import { getImageProps } from 'next/image'
import { type CSSProperties, type ReactEventHandler, useCallback, useEffect, useRef, useState } from 'react'

type Photo = { src?: string; alt?: string; aspectRatio?: number; thumbnailWidth?: number }

const PHOTOS_PER_ROW = 3

function photoWidth(container: string, ratio: number, rowRatio: number, columns: number, previousRowRatio?: number) {
    const fullRowWidth = `calc((${container} - ${columns - 1}rem) * ${ratio / rowRatio})`
    if (previousRowRatio === undefined) return fullRowWidth

    // Keep a partial row at the previous row's height when it fits.
    const previousRowWidth = `calc((${container} - ${PHOTOS_PER_ROW - 1}rem) * ${ratio / previousRowRatio})`
    return `min(${fullRowWidth}, ${previousRowWidth})`
}

function GalleryThumbnail({ src, alt, thumbnailWidth, aspectRatio, desktopWidth, onLoad }: {
    src: string
    alt: string
    thumbnailWidth?: number
    aspectRatio?: number
    desktopWidth: string
    onLoad?: ReactEventHandler<HTMLImageElement>
}) {
    const responsive = thumbnailWidth ? getImageProps({
        src,
        alt,
        fill: true,
        sizes: `(min-width: 768px) ${desktopWidth}, calc(100vw - 2.5rem)`,
        loader: ({ src, width }) => `${src.replace(/\/media\/([^/]+)$/, '/media/thumbnails/$1')}/${width}.webp`,
    }).props : undefined

    const srcSet = responsive?.srcSet?.split(', ')
        .filter(candidate => Number(candidate.split(' ').at(-1)?.slice(0, -1)) <= (thumbnailWidth ?? 0))
        .join(', ') || undefined

    // eslint-disable-next-line @next/next/no-img-element
    return <img alt={alt} loading={srcSet ? responsive?.loading : undefined} sizes={srcSet ? responsive?.sizes : undefined}
        srcSet={srcSet} src={src} style={{ aspectRatio }} onLoad={onLoad} />
}

export default function PhotoGallery({ photos }: { photos: Photo[] }) {
    const dialog = useRef<HTMLDialogElement>(null)
    const previewPhotos = photos.filter(photo => photo.src)
    const photoCount = previewPhotos.length
    const [previewIndex, setPreviewIndex] = useState<number>()
    const [loadedRatios, setLoadedRatios] = useState<ReadonlyMap<string, number>>(new Map())
    const rows = Array.from({ length: Math.ceil(photos.length / PHOTOS_PER_ROW) }, (_, index) =>
        photos.slice(index * PHOTOS_PER_ROW, (index + 1) * PHOTOS_PER_ROW)
    )
    const aspectRatio = (photo: Photo) => photo.aspectRatio ?? loadedRatios.get(photo.src ?? '')
    const rowRatios = rows.map(row => row.reduce((sum, photo) => sum + (aspectRatio(photo) ?? 1), 0))

    function recordAspectRatio(src: string, image: HTMLImageElement) {
        const ratio = image.naturalWidth / image.naturalHeight
        if (!Number.isFinite(ratio) || ratio <= 0) return

        setLoadedRatios(current => {
            if (current.get(src) === ratio) return current
            return new Map(current).set(src, ratio)
        })
    }

    function openPreview(photo: Photo) {
        setPreviewIndex(previewPhotos.indexOf(photo))
        dialog.current?.showModal()
    }

    const move = useCallback((direction: number) => {
        setPreviewIndex(current => {
            if (current === undefined) return current
            const index = current + direction
            return index >= 0 && index < photoCount ? index : current
        })
    }, [photoCount, setPreviewIndex])

    const previewOpen = previewIndex !== undefined
    useEffect(() => {
        if (!previewOpen) return

        function handleArrowKey(event: KeyboardEvent) {
            if (!dialog.current?.open || event.altKey || event.ctrlKey || event.metaKey) return
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return

            event.preventDefault()
            move(event.key === 'ArrowLeft' ? -1 : 1)
        }

        window.addEventListener('keydown', handleArrowKey, true)
        return () => window.removeEventListener('keydown', handleArrowKey, true)
    }, [previewOpen, move])

    const photo = previewIndex === undefined ? undefined : previewPhotos[previewIndex]

    return (
        <>
            <div className="md-gallery">
                {rows.map((row, rowIndex) => (
                    <div className="md-gallery-row" key={rowIndex}>
                        {row.map((photo, index) => {
                            const { src, alt, thumbnailWidth } = photo
                            const ratio = aspectRatio(photo)
                            const previousRowRatio = row.length < PHOTOS_PER_ROW ? rowRatios[rowIndex - 1] : undefined
                            const width = (container: string) =>
                                photoWidth(container, ratio ?? 1, rowRatios[rowIndex], row.length, previousRowRatio)
                            return (
                                <figure className="md-figure" key={index}
                                    style={{ '--md-photo-width': width('100%') } as CSSProperties}>
                                    {src && (
                                        <button className="md-photo-trigger" type="button"
                                            aria-label={alt ? `Preview: ${alt}` : 'Preview image'}
                                            aria-haspopup="dialog" onClick={() => openPreview(photo)}>
                                            <GalleryThumbnail src={src} alt={alt ?? ''} thumbnailWidth={thumbnailWidth}
                                                aspectRatio={ratio} desktopWidth={width('45.5rem')}
                                                onLoad={photo.aspectRatio ? undefined :
                                                    event => recordAspectRatio(src, event.currentTarget)} />
                                        </button>
                                    )}
                                    {alt && <figcaption>{alt}</figcaption>}
                                </figure>
                            )
                        })}
                    </div>
                ))}
            </div>
            <dialog className="md-photo-preview" ref={dialog} aria-label="Image preview"
                onClose={() => setPreviewIndex(undefined)}>
                <button className="md-photo-close" type="button" aria-label="Close preview"
                    autoFocus onClick={() => dialog.current?.close()}>x</button>
                {photo && photoCount > 1 && (
                    <>
                        <button className="md-photo-previous" type="button" aria-label="Previous image"
                            aria-disabled={previewIndex === 0} onClick={() => move(-1)}>{'<-'}</button>
                        <button className="md-photo-next" type="button" aria-label="Next image"
                            aria-disabled={previewIndex === photoCount - 1} onClick={() => move(1)}>{'->'}</button>
                    </>
                )}
                {photo && (
                    // The preview uses the full-resolution original.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={photo.src} src={photo.src} alt={photo.alt ?? ''} />
                )}
            </dialog>
        </>
    )
}
