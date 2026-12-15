'use client'

import { useSyncExternalStore } from 'react'
import { ageOn } from '@/libs/age'

function subscribe(onChange: () => void) {
    const timer = window.setInterval(onChange, 60_000)
    return () => window.clearInterval(timer)
}

function getSnapshot() {
    return ageOn(new Date())
}

export default function CurrentAge({ initialAge }: { initialAge: number }) {
    return useSyncExternalStore(subscribe, getSnapshot, () => initialAge)
}
