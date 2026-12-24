# Fold Up

A calm Japanese paper folding puzzle, made for [Tinkerbin](https://tinkerbin.co.uk).

Each sheet is printed on both sides: washi patterns on the front, plain colours on the back. Tap a crease tab to fold the sheet along that line. The flap swings over and shows its back. Keep folding until the top of your paper looks exactly like the card. The order matters, because each fold hides whatever it covers.

- 20 sheets, from a two-square Fan to a 6 × 4 Crane that takes five folds.
- Every sheet was checked by a solver, so the "best" number is the real shortest fold count.
- **Unfold** takes back a fold. **Hint** makes the next right crease glow.
- Three stars for matching the best count without a hint. Each sheet you solve unlocks the next.

Play it at **https://plan2pixel.github.io/fold-up/**

Works in a sandboxed iframe, on phones and in the 16:9 Tinkerbin player. Progress in `localStorage`, sound after the first tap with a mute button, and pause with ❚❚, P or Esc. Z or Backspace unfolds.

```bash
npm install
npm run dev
npm run build
npm run levels   # regenerate src/levels.json
```

Vite and TypeScript with no runtime libraries. MIT licence.
