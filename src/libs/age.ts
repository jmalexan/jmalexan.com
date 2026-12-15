export function ageOn(date: Date): number {
    const beforeBirthday = date.getMonth() === 0 && date.getDate() < 17
    return date.getFullYear() - 1999 - Number(beforeBirthday)
}
