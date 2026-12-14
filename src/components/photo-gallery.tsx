'use client'

import { useRef, useState } from 'react'

type Photo = { src?: string; alt?: string }

export default function PhotoGallery({ photos }: { photos: Photo[] }) {
    const gallery = useRef<HTMLDivElement>(null)
    const dialog = useRef<HTMLDialogElement>(null)
    const [preview, setPreview] = useState<{ row: Photo[]; index: number }>()

    function openPreview(index: number) {
        const figures = Array.from(gallery.current?.children ?? [])
        const top = figures[index].getBoundingClientRect().top
        const row = photos.filter((photo, position) =>
            photo.src && Math.abs(figures[position].getBoundingClientRect().top - top) < 1
        )
        setPreview({ row, index: row.indexOf(photos[index]) })
        dialog.current?.showModal()
    }

    function move(direction: number) {
        setPreview(current => {
            if (!current) return current
            const index = current.index + direction
            return index >= 0 && index < current.row.length ? { ...current, index } : current
        })
    }

    const photo = preview && preview.row[preview.index]

    return (
        <>
            <div className="md-gallery" ref={gallery}>
                {photos.map(({ src, alt }, index) => (
                    <figure className="md-figure" key={index}>
                        {src && (
                            <button className="md-photo-trigger" type="button"
                                aria-label={alt ? `Preview: ${alt}` : 'Preview image'}
                                aria-haspopup="dialog" onClick={() => openPreview(index)}>
                                <img src={src} alt={alt ?? ''} />
                            </button>
                        )}
                        {alt && <figcaption>{alt}</figcaption>}
                    </figure>
                ))}
            </div>
            <dialog className="md-photo-preview" ref={dialog} aria-label="Image preview"
                onClose={() => setPreview(undefined)}
                onKeyDown={event => {
                    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                        event.preventDefault()
                        move(event.key === 'ArrowLeft' ? -1 : 1)
                    }
                }}>
                <div className="md-photo-controls">
                    <button type="button" autoFocus onClick={() => dialog.current?.close()}>Close</button>
                    {preview && preview.row.length > 1 && (
                        <>
                            <button type="button" aria-disabled={preview.index === 0}
                                onClick={() => move(-1)}>Previous</button>
                            <button type="button" aria-disabled={preview.index === preview.row.length - 1}
                                onClick={() => move(1)}>Next</button>
                        </>
                    )}
                </div>
                {photo && <img src={photo.src} alt={photo.alt ?? ''} />}
            </dialog>
        </>
    )
}
