'use client'

import { getImageProps } from 'next/image'
import { type MouseEvent, useCallback, useEffect, useRef, useState } from 'react'

type Photo = { src?: string; alt?: string; thumbnailWidth?: number }
type PreviewPhoto = { src: string; alt?: string; thumbnail?: string; position: number }

function handlePhotoLink(event: MouseEvent<HTMLAnchorElement>, activate?: () => void) {
    if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    activate?.()
}

// Match the gallery's mobile stack and its desktop rows within the 48rem container.
function thumbnailSizes(photoCount: number) {
    const columns = Math.min(photoCount, 3)
    return `(min-width: 768px) calc((48rem - 2.5rem - ${columns - 1}rem) / ${columns}), calc(100vw - 2.5rem)`
}

function GalleryThumbnail({ src, alt, thumbnailWidth, count }: {
    src: string
    alt: string
    thumbnailWidth?: number
    count: number
}) {
    const responsive = thumbnailWidth ? getImageProps({
        src,
        alt,
        fill: true,
        sizes: thumbnailSizes(count),
        loader: ({ src, width }) => `${src.replace(/\/media\/([^/]+)$/, '/media/thumbnails/$1')}/${width}.webp`,
    }).props : undefined

    const srcSet = responsive?.srcSet?.split(', ')
        .filter(candidate => Number(candidate.split(' ').at(-1)?.slice(0, -1)) <= (thumbnailWidth ?? 0))
        .join(', ') || undefined

    // Keep the existing intrinsic layout and original URL as the fallback.
    // eslint-disable-next-line @next/next/no-img-element
    return <img alt={alt} loading={srcSet ? responsive?.loading : undefined} sizes={srcSet ? responsive?.sizes : undefined}
        srcSet={srcSet} src={src} />
}

function PreviewImage({ src, alt, thumbnail }: PreviewPhoto) {
    const [originalReady, setOriginalReady] = useState(false)

    useEffect(() => {
        if (!thumbnail) return

        const original = new Image()
        let active = true
        original.src = src
        original.decode().then(() => {
            if (active) setOriginalReady(true)
        }, () => {})

        return () => {
            active = false
            original.removeAttribute('src')
        }
    }, [src, thumbnail])

    // Show the selected thumbnail until its full-resolution image is ready.
    return (
        <a className="md-photo-original" href={src} target="_blank" rel="noreferrer"
            aria-label={alt ? undefined : 'Open original image'}
            onClick={event => {
                if (event.detail !== 0) handlePhotoLink(event)
            }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={originalReady ? src : thumbnail || src} alt={alt ?? ''} />
        </a>
    )
}

export default function PhotoGallery({ photos }: { photos: Photo[] }) {
    const gallery = useRef<HTMLDivElement>(null)
    const dialog = useRef<HTMLDialogElement>(null)
    const [preview, setPreview] = useState<{ row: PreviewPhoto[]; index: number }>()

    function openPreview(index: number) {
        const figures = Array.from(gallery.current?.children ?? [])
        const top = figures[index].getBoundingClientRect().top
        const row = photos.flatMap(({ src, alt }, position) => {
            const figure = figures[position]
            if (!src || Math.abs(figure.getBoundingClientRect().top - top) >= 1) return []

            const image = figure.querySelector('img')
            const thumbnail = image?.srcset && (image.currentSrc || image.srcset.split(' ')[0])
            return [{ src, alt, thumbnail, position }]
        })
        setPreview({ row, index: row.findIndex(photo => photo.position === index) })
        dialog.current?.showModal()
    }

    const move = useCallback((direction: number) => {
        setPreview(current => {
            if (!current) return current
            const index = current.index + direction
            return index >= 0 && index < current.row.length ? { ...current, index } : current
        })
    }, [setPreview])

    const previewOpen = preview !== undefined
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

    const photo = preview && preview.row[preview.index]

    return (
        <>
            <div className="md-gallery" ref={gallery}>
                {photos.map(({ src, alt, thumbnailWidth }, index) => (
                    <figure className="md-figure" key={index}>
                        {src && (
                            <a className="md-photo-trigger" href={src}
                                aria-label={alt ? `Preview: ${alt}` : 'Preview image'}
                                aria-haspopup="dialog"
                                onClick={event => handlePhotoLink(event, () => openPreview(index))}
                                onKeyDown={event => {
                                    if (event.key === ' ') {
                                        event.preventDefault()
                                        openPreview(index)
                                    }
                                }}>
                                <GalleryThumbnail src={src} alt={alt ?? ''} thumbnailWidth={thumbnailWidth} count={photos.length} />
                            </a>
                        )}
                        {alt && <figcaption>{alt}</figcaption>}
                    </figure>
                ))}
            </div>
            <dialog className="md-photo-preview" ref={dialog} aria-label="Image preview"
                onClose={() => setPreview(undefined)}>
                <button className="md-photo-close" type="button" aria-label="Close preview"
                    autoFocus onClick={() => dialog.current?.close()}>x</button>
                {preview && preview.row.length > 1 && (
                    <>
                        <button className="md-photo-previous" type="button" aria-label="Previous image"
                            aria-disabled={preview.index === 0} onClick={() => move(-1)}>{'<-'}</button>
                        <button className="md-photo-next" type="button" aria-label="Next image"
                            aria-disabled={preview.index === preview.row.length - 1} onClick={() => move(1)}>{'->'}</button>
                    </>
                )}
                {photo && <PreviewImage key={photo.position} {...photo} />}
            </dialog>
        </>
    )
}
