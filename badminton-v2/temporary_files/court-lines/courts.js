// The court options of the POC. Each draws one complete court with the pen of the real share image. Returns false = the court of today.
globalThis.drawCourt = (pen, game, y, h) => {
  const opt = globalThis.courtOption
  if (opt === 'now') return false
  const WHITE = '#FFFFFF', SOFT = '#FFFFFF8C', FLOOR = '#2E674D', DARK = '#4E2A61', INK = '#29131A', SILVER = '#D8DDE5', PURPLE = '#6F3E87', YELLOW = '#FFEB6F'
  const x = 48, w = 984, mid = 540, r = (n) => Math.round(n)
  const rings = ['ink', 'purple', 'purple']
  pen.box(x, y, w, h, WHITE)
  pen.box(x + 6, y + 6, w - 12, h - 12, FLOOR)
  if (opt === 'D') {
    // The net goes across: one team above it, one team below it. Real lines for a net in this direction.
    const cy = r(y + h / 2)
    pen.box(x + 40, y + 6, 6, h - 12, SOFT); pen.box(x + w - 46, y + 6, 6, h - 12, SOFT)
    for (let nx = x - 12; nx < x + w + 12; nx += 12) { pen.box(nx, cy - 9, 6, 18, INK); pen.box(nx + 6, cy - 9, 6, 18, SILVER) }
    ;[game.team1, game.team2].forEach((team, side) => {
      const line = r(y + h * (side === 0 ? 0.23 : 0.77))
      team.forEach((p, i) => { const fx = i === 0 ? x + 62 : x + w - 166; pen.face(p, fx, line - 52, 4, rings); pen.name(p.name, i === 0 ? fx + 122 : fx - 18, line, w / 2 - 224, [48, 40, 32], WHITE, i === 0 ? 'left' : 'right') })
      pen.text('&', mid, line - 18 + (side === 0 ? -14 : 14), 40, YELLOW, 'center')
    })
    pen.frame(mid - 88, cy - 28, 176, 56, PURPLE)
    pen.text(`Game ${game.gameNumber}`, mid, cy - 14, 32, YELLOW, 'center')
    return true
  }
  // True proportions of a doubles court (13.40 x 6.10 m), net in the middle.
  const short = r((1.98 / 6.7) * (w / 2)), back = r((0.76 / 6.7) * (w / 2)), sideLine = r((0.46 / 6.1) * h)
  if (opt === 'B') pen.box(mid, y + 6, w / 2 - 6, h - 12, DARK)
  const ink = SOFT
  pen.box(x + 6, y + sideLine, w - 12, 6, ink); pen.box(x + 6, y + h - sideLine - 6, w - 12, 6, ink)
  for (const s of [-1, 1]) {
    const sx = s < 0 ? mid - short - 3 : mid + short - 3, bx = s < 0 ? x + back : x + w - back - 6
    pen.box(sx, y + 6, 6, h - 12, ink)
    pen.box(bx, y + 6, 6, h - 12, ink)
    if (opt !== 'C') { const from = s < 0 ? x + 6 : sx + 6, to = s < 0 ? sx : x + w - 6; pen.box(from, y + h / 2 - 3, to - from, 6, ink) }
  }
  for (let net = y - 9; net < y + h + 9; net += 12) { pen.box(mid - 9, net, 18, 6, INK); pen.box(mid - 9, net + 6, 18, 6, SILVER) }
  ;[game.team1, game.team2].forEach((team, side) => team.forEach((p, i) => {
    const line = r(y + h * (i === 0 ? 0.27 : 0.73)), fx = side === 0 ? x + 22 : x + w - 126
    pen.face(p, fx, line - 52, 4, rings)
    // The short service line has a gap where a long name crosses it.
    const max = w / 2 - 228, whole = pen.wide(p.name, 32) <= max, wide = whole ? pen.wide(...pen.fit(p.name, max, [48, 40, 32])) : Math.max(...p.name.split(/(?<=[ -])/).map((t) => pen.wide(t, 32)))
    if (144 + wide > w / 2 - short - 12) pen.box(side === 0 ? mid - short - 3 : mid + short - 3, line - (whole ? 27 : 40), 6, whole ? 54 : 80, side === 1 && opt === 'B' ? DARK : FLOOR)
    pen.name(p.name, side === 0 ? fx + 122 : fx - 18, line, w / 2 - 228, [48, 40, 32], WHITE, side === 0 ? 'left' : 'right')
  }))
  pen.frame(mid - 69, y + h / 2 - 54, 138, 108, PURPLE)
  pen.text('Game', mid, y + h / 2 - 38, 32, WHITE, 'center')
  pen.text(String(game.gameNumber), mid, y + h / 2 - 1, 48, YELLOW, 'center')
  return true
}
