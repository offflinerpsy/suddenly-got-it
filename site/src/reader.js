import rail from './prints/switchyard.webp'
import press from './prints/stop-press.webp'
import boot from './prints/arcade.webp'

const comic = document.querySelector('.comic')
const page = comic.querySelector('.page')
const picture = page.querySelector('img')
const prints = [picture.src, rail, press, boot]
const panels = [...comic.querySelectorAll('.panels button')]
const viewer = document.querySelector('dialog')
const canvas = viewer.querySelector('.canvas')
const zoom = viewer.querySelector('#zoom')
let current = 0
let story

export function translateReader(copy) {
  story = copy
  document.querySelector('.cover img').alt = story.coverAlt
  panels.forEach((panel, index) => {
    panel.setAttribute('aria-label', story.chapters[index][0])
  })
  turn(current)
}

function turn(index) {
  current = (index + prints.length) % prints.length
  const [title, narration, description] = story.chapters[current]
  if (picture.getAttribute('src') !== prints[current] && picture.src !== prints[current]) {
    picture.src = prints[current]
  }
  picture.alt = description
  comic.querySelector('#chapter').textContent = title
  comic.querySelector('#narration').textContent = narration
  panels.forEach((panel, i) => panel.setAttribute('aria-pressed', String(i === current)))
}

panels.forEach((panel, i) => panel.addEventListener('click', () => turn(i)))
comic.querySelector('#next').addEventListener('click', () => turn(current + 1))
comic.querySelector('#prev').addEventListener('click', () => turn(current - 1))
comic.addEventListener('keydown', event => {
  if (event.altKey || event.metaKey || event.ctrlKey) return
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault()
    turn(current + (event.key === 'ArrowRight' ? 1 : -1))
    if (panels.includes(event.target)) panels[current].focus()
  }
})

let start
page.addEventListener('touchstart', event => {
  start = event.touches.length === 1 ? event.touches[0] : null
}, { passive: true })
page.addEventListener('touchend', event => {
  if (!start) return
  const dx = event.changedTouches[0].clientX - start.clientX
  const dy = event.changedTouches[0].clientY - start.clientY
  if (Math.abs(dx) > 45 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
    if (event.cancelable) event.preventDefault()
    turn(current + (dx < 0 ? 1 : -1))
  }
  start = null
})

function setZoom(large) {
  canvas.classList.toggle('large', large)
  zoom.textContent = large ? story.fit : story.full
  canvas.scrollTo(0, 0)
  updateArrows()
}

for (const print of document.querySelectorAll('.print')) {
  print.addEventListener('click', () => {
    const source = print.querySelector('img')
    const image = canvas.querySelector('img')
    image.src = source.src
    image.alt = source.alt
    viewer.querySelector('#viewer-title').textContent = print === page ? story.chapters[current][0] : story.how
    viewer.showModal()
    setZoom(canvas.clientWidth < 1000)
    canvas.focus({ preventScroll: true })
  })
}
zoom.addEventListener('click', () => setZoom(!canvas.classList.contains('large')))
viewer.querySelector('#close').addEventListener('click', () => viewer.close())

const left = viewer.querySelector('#left')
const right = viewer.querySelector('#right')
function updateArrows() {
  left.setAttribute('aria-disabled', String(canvas.scrollLeft <= 0))
  right.setAttribute('aria-disabled', String(canvas.scrollLeft + canvas.clientWidth >= canvas.scrollWidth - 1))
}
canvas.addEventListener('scroll', updateArrows)
new ResizeObserver(updateArrows).observe(canvas)
for (const button of [left, right]) {
  button.addEventListener('click', () => {
    canvas.scrollBy((button === left ? -1 : 1) * canvas.clientWidth * .8, 0)
  })
}
