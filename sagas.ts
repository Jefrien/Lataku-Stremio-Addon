type Saga = { start: number; name: string }

// Cada saga termina justo antes del inicio de la siguiente.
export const sagasBySlug = new Map<string, readonly Saga[]>([
  ['one-piece-latino', [
    { start: 1, name: 'East Blue' },
    { start: 62, name: 'Arabasta' },
    { start: 136, name: 'Skypiea' },
    { start: 207, name: 'Water 7' },
    { start: 326, name: 'Thriller Bark' },
    { start: 385, name: 'Guerra de Marineford' },
    { start: 517, name: 'Isla Gyojin' },
    { start: 575, name: 'Dressrosa' },
    { start: 747, name: 'Whole Cake Island' },
    { start: 890, name: 'País de Wano' },
    { start: 1086, name: 'Egghead' },
    { start: 1156, name: 'Elbaf' },
  ]],
])

export function validateSagas(sagas: readonly Saga[]) {
  if (sagas[0]?.start !== 1 || sagas.some(({ start, name }, i) =>
    !name.trim() || !Number.isSafeInteger(start) || start <= (sagas[i - 1]?.start ?? 0)
  )) throw Error('Configuración de sagas inválida')
}

for (const sagas of sagasBySlug.values()) validateSagas(sagas)
