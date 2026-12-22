// The flat pieces for the 2D board, drawn as SVG: bold shapes with a dark edge that stay clear on a small square.
// Each piece is a list of [colour, shape] on a 100 by 100 square, back to front. Colours: body, trim, or a name in EXTRA.
const SIDES = {
  white: { body: '#fbfaf6', shade: '#d3cfc4', edge: '#45413c', trim: '#e8b53a', trimShade: '#c08c1c', eye: '#45413c' },
  black: { body: '#5a5653', shade: '#3e3b39', edge: '#1f1d1b', trim: '#c9d2e6', trimShade: '#98a3bd', eye: '#f4f1ea' },
};
const EXTRA = { pink: ['#f36bab', '#cc4084'], green: ['#3cbf73', '#239152'], gold: ['#f2bd3b', '#c98f16'] };
const round = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;
const ball = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const base = round(21, 79, 58, 13, 5), stem = (top, half) => `M${50 - half} ${top}Q${50 - half} 68 27 80H73Q${50 + half} 68 ${50 + half} ${top}z`;

const HEAD = 'M51 14C64 13 75 22 78 37C81 52 79 66 78 80H26C26 68 34 62 40 54C42 51 42 48 39 47C34 47 30 51 25 53C19 55 13 51 14 45C15 39 21 35 25 29C28 23 30 20 34 17L36 7L44 14z';
const MANE = 'M44 14C62 7 79 18 83 36C86 50 85 62 82 72C78 74 74 71 74 67C76 62 75 58 72 55C75 49 74 44 70 41C71 35 68 31 63 29C62 24 57 21 50 22z';
const horse = (mane, extra = []) => [['body', HEAD], [mane, MANE], ...extra, ['body', base]];
const EYE = [ball(36, 32, 3), ball(20, 45, 1.6)];
const SHAPES = {
  1: { parts: [['body', ball(50, 32, 15)], ['body', stem(48, 9)], ['body', round(35, 45, 30, 7, 3.5)], ['body', base]] },
  2: { parts: horse('body'), eye: EYE },
  3: { parts: [['trim', ball(50, 12, 5.5)], ['body', 'M50 17C35 27 29 38 34 47Q38 54 50 54Q62 54 66 47C71 38 65 27 50 17z'], ['body', stem(54, 9)], ['trim', round(33, 51, 34, 7, 3.5)], ['body', base]], cut: 'M56 25L49 38' },
  4: { parts: [['body', 'M35 40H65L69 80H31z'], ['body', 'M25 13H37V21H44V13H56V21H63V13H75V34Q75 41 67 42H33Q25 41 25 34z'], ['body', base]] },
  5: { parts: [['body', 'M17 27L33 52H67L83 27L67 40L63 19L50 38L37 19L33 40z'], ['trim', ball(16, 24, 5.5)], ['trim', ball(37, 16, 5.5)], ['trim', ball(63, 16, 5.5)], ['trim', ball(84, 24, 5.5)], ['body', 'M32 50H68Q62 66 73 80H27Q38 66 32 50z'], ['trim', round(29, 49, 42, 7, 3.5)], ['body', base]] },
  6: { parts: [['trim', 'M46 5H54V11H61V19H54V28H46V19H39V11H46z'], ['body', 'M50 24C60 24 80 26 78 40C77 48 70 52 67 57H33C30 52 23 48 22 40C20 26 40 24 50 24z'], ['body', 'M34 56H66Q61 68 73 80H27Q39 68 34 56z'], ['trim', round(29, 53, 42, 7, 3.5)], ['body', base]], cut: 'M50 31V47' },
  7: { parts: [['gold', 'M23 30L13 2L35 19z'], ...horse('pink')], eye: EYE },
  8: { parts: [['green', 'M52 50C52 34 60 20 76 7C77 13 79 16 83 19C85 24 88 27 92 29C90 34 90 39 92 45C86 45 82 48 80 53C74 50 68 51 63 57z'],
    ['trim', 'M41 19C45 13 52 9 61 7C57 13 53 19 49 24z'],
    ['body', 'M35 66C38 56 45 50 44 43C43 40 39 40 35 42C28 45 20 46 14 43C10 40 10 35 14 32C20 29 25 26 29 21C34 15 45 14 52 20C60 27 62 36 60 46C59 53 61 59 65 66z'],
    ['body', 'M33 68H67L71 80H29z'], ['body', 'M26 54H36V60H45V54H55V60H64V54H74V66Q74 72 66 72H34Q26 72 26 66z'], ['green', base]], eye: [ball(36, 27, 3), ball(16.5, 36, 1.5)] },
};

const urls = {};
// The picture of a piece as an image URL. p: a piece number, negative for Black
export function pieceURL(p) {
  if (urls[p]) return urls[p];
  const c = SIDES[p > 0 ? 'white' : 'black'], { parts, eye = [], cut } = SHAPES[Math.abs(p)];
  const tone = k => EXTRA[k] || (k === 'trim' ? [c.trim, c.trimShade] : [c.body, c.shade]);
  // Every part: its dark edge, its shaded colour, then the light colour moved a little to the left, so the right side stays shaded.
  const art = parts.map(([k, d], i) => { const [a, b] = tone(k); return `<clipPath id="c${i}"><path d="${d}"/></clipPath><path d="${d}" fill="${b}" stroke="${c.edge}" stroke-width="5" stroke-linejoin="round"/><g clip-path="url(#c${i})"><path d="${d}" fill="${b}"/><path d="${d}" fill="${a}" transform="translate(-5 -1.5)"/></g>`; }).join('');
  const more = (cut ? `<path d="${cut}" stroke="${c.edge}" stroke-width="4" stroke-linecap="round"/>` : '') + eye.map(d => `<path d="${d}" fill="${c.eye}"/>`).join('');
  return urls[p] = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="384" height="384" viewBox="0 0 100 100">${art}${more}</svg>`);
}
