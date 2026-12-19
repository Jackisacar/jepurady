import type { Block, Category, Clue, Content, Game } from '../types'
import { uid } from './ids'

const t = (text: string): Block => ({ id: uid(), type: 'text', text })
const img = (src: string, alt: string): Block => ({ id: uid(), type: 'image', src, alt })
const clue = (value: number, question: Content, answer: Content): Clue => ({ id: uid(), value, question, answer })
const q = (s: string, a: string) => (v: number) => clue(v, [t(s)], [t(a)])
const cat = (name: string, items: Clue[]): Category => ({ id: uid(), name, clues: items })

const b64 = (svg: string) => 'data:image/svg+xml;base64,' + btoa(svg)

/** Plot of y = x^2 - 4x + 3 on [-1,5], optionally with the tangent line at x = 3. */
function graphSvg(tangent: boolean): string {
  const X = (x: number) => 60 + (x + 1) * 80
  const Y = (y: number) => 240 - (y + 2) * 36
  let pts = ''
  for (let x = -0.4; x <= 4.4001; x += 0.1) pts += `${X(x).toFixed(1)},${Y(x * x - 4 * x + 3).toFixed(1)} `
  let ticks = ''
  for (let x = -1; x <= 5; x++) ticks += `<line x1="${X(x)}" y1="${Y(-2)}" x2="${X(x)}" y2="${Y(6)}" stroke="#e1e4ee"/><text x="${X(x)}" y="${Y(0) + 18}" font-size="13" text-anchor="middle" fill="#555">${x}</text>`
  for (let y = -2; y <= 6; y += 2) ticks += `<line x1="${X(-1)}" y1="${Y(y)}" x2="${X(5)}" y2="${Y(y)}" stroke="#e1e4ee"/><text x="${X(0) - 10}" y="${Y(y) + 4}" font-size="13" text-anchor="end" fill="#555">${y}</text>`
  const tan = tangent
    ? `<line x1="${X(2)}" y1="${Y(-1)}" x2="${X(4)}" y2="${Y(3)}" stroke="#d6336c" stroke-width="2.5" stroke-dasharray="7 5"/><circle cx="${X(3)}" cy="${Y(0)}" r="5.5" fill="#d6336c"/>`
    : `<circle cx="${X(3)}" cy="${Y(0)}" r="5.5" fill="#1c7ed6"/><text x="${X(3) + 10}" y="${Y(0) + 22}" font-size="14" fill="#1c7ed6">P</text>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="320" viewBox="0 0 640 320"><rect width="640" height="320" fill="#fff"/>${ticks}<line x1="${X(-1)}" y1="${Y(0)}" x2="${X(5)}" y2="${Y(0)}" stroke="#333" stroke-width="1.5"/><line x1="${X(0)}" y1="${Y(-2)}" x2="${X(0)}" y2="${Y(6)}" stroke="#333" stroke-width="1.5"/><polyline points="${pts}" fill="none" stroke="#1c7ed6" stroke-width="3"/>${tan}</svg>`
}

export function sampleGame(): Game {
  const graphClue = clue(
    300,
    [
      t('The curve below is the graph of a parabola. Point $P$ lies on it where $x = 3$.'),
      img(b64(graphSvg(false)), 'Upward-opening parabola crossing the x-axis at x = 1 and x = 3, with point P marked at (3, 0).'),
      t('The parabola is described by'),
      t('$$f(x) = x^2 - 4x + 3.$$'),
      t('What is the slope of the tangent line to the curve at $P$?'),
    ],
    [
      t('The slope is 2. Differentiate and substitute:'),
      t('$$f\'(x) = 2x - 4 \\quad\\Longrightarrow\\quad f\'(3) = 2(3) - 4 = 2.$$'),
      t('Since $f(3) = 9 - 12 + 3 = 0$, the tangent line is $y = 2(x - 3)$, drawn dashed here:'),
      img(b64(graphSvg(true)), 'The same parabola with the dashed tangent line y = 2(x − 3) touching it at (3, 0).'),
    ],
  )

  const derivatives = cat('Derivatives', [
    clue(100, [t('Differentiate $f(x) = x^5$.')], [t('$f\'(x) = 5x^4$')]),
    clue(200, [t('What is $\\dfrac{d}{dx}\\sin x$?')], [t('$\\cos x$')]),
    graphClue,
    clue(400, [t('Find $\\dfrac{d}{dx}\\left(x^2 e^{x}\\right)$.')], [t('By the product rule: $$2xe^{x} + x^2e^{x} = e^{x}\\,x(x+2).$$')]),
  ])
  const geometry = cat('Geometry', [
    clue(100, [t('A rectangle is 12 in by 5 in. How long is its diagonal?')], [t('$\\sqrt{12^2 + 5^2} = \\sqrt{169} = 13$ inches')]),
    clue(200, [t('What is the area of a circle with radius $r = 3$ ft? Leave the answer in terms of $\\pi$.')], [t('$A = \\pi r^2 = 9\\pi$ square feet')]),
    clue(300, [t('How many degrees are in each interior angle of a regular hexagon?')], [t('$\\dfrac{(6-2)\\cdot 180^\\circ}{6} = 120^\\circ$')]),
  ])
  const numbers = cat('Number sense', [
    q('What is the smallest prime number?', '2')(200),
    q('Evaluate $\\dfrac{3}{4} + \\dfrac{5}{6}$.', '$\\dfrac{9}{12} + \\dfrac{10}{12} = \\dfrac{19}{12}$')(400),
    q('How many positive divisors does $36$ have?', '9 — namely 1, 2, 3, 4, 6, 9, 12, 18 and 36.')(600),
    q('What is $2^{10}$?', '1024')(800),
    q('What is the sum $1 + 2 + 3 + \\dots + 100$?', '$\\dfrac{100\\cdot 101}{2} = 5050$')(1000),
  ])
  const linalg = cat('Matrices', [
    clue(200, [t('Compute the determinant of'), t('$$\\begin{bmatrix} 3 & 1 \\\\ 2 & 4 \\end{bmatrix}.$$')], [t('$3\\cdot 4 - 1\\cdot 2 = 10$')]),
    clue(400, [t('What is the product'), t('$$\\begin{bmatrix} 1 & 2 \\\\ 0 & 1 \\end{bmatrix}\\begin{bmatrix} 1 & 0 \\\\ 3 & 1 \\end{bmatrix}?$$')], [t('$$\\begin{bmatrix} 7 & 2 \\\\ 3 & 1 \\end{bmatrix}$$')]),
  ])

  const round2 = [
    cat('Everyday math', [
      q('A car travels 150 miles in 2.5 hours. What is its average speed in miles per hour?', '60 mph')(400),
      q('A recipe needs $\\frac{3}{4}$ cup of flour. How much flour is needed to make 3 batches?', '$\\frac{9}{4} = 2\\frac{1}{4}$ cups')(800),
      q('A 20 ft ladder leans against a wall with its base 12 ft from the wall. How high up the wall does it reach?', '$\\sqrt{20^2-12^2}=16$ feet')(1200),
    ]),
    cat('Limits & series', [
      q('Evaluate $\\displaystyle\\lim_{x\\to 0}\\frac{\\sin x}{x}$.', '$1$')(400),
      q('What is $\\displaystyle\\sum_{n=0}^{\\infty} \\left(\\tfrac12\\right)^n$?', '$2$')(800),
    ]),
    cat('Probability', [
      q('Two fair dice are rolled. What is the probability that the sum is 7?', '$\\dfrac{6}{36} = \\dfrac{1}{6}$')(400),
      q('How many ways can 5 people be seated in a row?', '$5! = 120$')(800),
      q('What is $\\dbinom{6}{2}$?', '15')(1200),
      q('What is the expected value of one roll of a fair six-sided die?', '$\\dfrac{1+2+\\cdots+6}{6} = 3.5$')(1600),
    ]),
  ]

  return {
    id: uid(),
    title: 'Sample: Math Night',
    updatedAt: Date.now(),
    rounds: [
      { id: uid(), name: 'Round 1', categories: [derivatives, geometry, numbers, linalg] },
      { id: uid(), name: 'Double round', categories: round2 },
    ],
    finals: [
      {
        id: uid(),
        category: 'Famous identities',
        wagering: true,
        value: 1000,
        prompt: [t('This identity links five fundamental constants, and is named for a Swiss mathematician:'), t('$$e^{i\\pi} + 1 = ?$$')],
        answer: [t('$e^{i\\pi} + 1 = 0$ — Euler\'s identity.')],
      },
    ],
  }
}
