// Enchaînement des phases du pomodoro (fonction pure, testée).

export function nextPhase(phase, cycle, cfg) {
  if (phase === 'travail') {
    return cycle % cfg.every === 0
      ? { phase: 'pause-longue', cycle, minutes: cfg.long }
      : { phase: 'pause', cycle, minutes: cfg.short };
  }
  return { phase: 'travail', cycle: cycle + 1, minutes: cfg.work };
}
