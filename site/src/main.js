import '@fontsource-variable/unbounded'
import '@fontsource-variable/golos-text'
import '@fontsource/ibm-plex-mono/latin-500.css'
import '@fontsource/ibm-plex-mono/cyrillic-500.css'
import './style.css'
import { translateReader } from './reader.js'
import { stories } from './story.js'

const demo = document.querySelector('.demo')
const stage = document.querySelector('#stage')
const transcript = document.querySelector('#conversation')
const action = document.querySelector('#action')
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const locationState = new URL(location.href)
const languageButtons = [...document.querySelectorAll('[data-lang]')]
const steps = [...document.querySelectorAll('[data-step]')]

const requestedLang = locationState.searchParams.get('lang')
const browserLang = (navigator.language || '').toLowerCase().startsWith('ru') ? 'ru' : 'en'
let locale = requestedLang === 'en' || requestedLang === 'ru' ? requestedLang : browserLang
let scene = 0
let advanceTimer
let copyTimer
let robot
let paused = false

function setText(language) {
  locale = language
  const story = stories[locale]
  document.documentElement.lang = locale
  translateReader(story)
  for (const link of document.querySelectorAll('[data-install]')) {
    link.href = 'https://github.com/offflinerpsy/suddenly-got-it' +
      (locale === 'ru' ? '/blob/main/README.ru.md#установка' : '#install')
  }
  document.title = `${story.titleFirst} ${story.titleSecond}`
  document.querySelector('.wordmark').setAttribute('aria-label', document.title)
  for (const element of document.querySelectorAll('[data-text]')) {
    const key = element.dataset.text
    if (key === 'titleSecond') {
      const period = document.createElement('span')
      period.textContent = '.'
      element.replaceChildren(story[key], period)
    } else {
      element.textContent = story[key]
    }
  }
  for (const element of document.querySelectorAll('[data-aria]')) {
    element.setAttribute('aria-label', story[element.dataset.aria])
  }
  for (const button of languageButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.lang === locale))
  }
  render()
}

function message([kind, label, line, details]) {
  const item = document.createElement('li')
  item.className = `message ${kind}`
  const sender = document.createElement('div')
  sender.className = 'sender'
  sender.textContent = label
  const body = document.createElement('p')
  body.textContent = line
  item.append(sender)
  if (kind === 'kick') {
    const command = document.createElement('code')
    command.textContent = document.querySelector('.command code').textContent
    item.append(command)
  }
  item.append(body)
  if (details) {
    const evidence = document.createElement('p')
    evidence.className = 'evidence'
    evidence.textContent = details
    item.append(evidence)
  }
  return item
}

function render() {
  const story = stories[locale]
  demo.dataset.stage = scene
  document.querySelector('#stage-label').textContent = story.stages[scene]
  document.querySelector('#robot-status').textContent = story.robot[scene]
  transcript.replaceChildren(...story.messages.slice(0, scene + 2).map(message))
  for (const button of steps) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.step) === scene))
  }
  document.querySelector('#action-label').textContent = advanceTimer ? story.pause : story.actions[scene]
  document.querySelector('#action-icon').textContent = advanceTimer ? 'Ⅱ' : ['↳', '→', '↻'][scene]
  robot?.setScene(scene, paused)
}

function selectScene(index, play = false, freeze = false) {
  clearTimeout(advanceTimer)
  advanceTimer = undefined
  scene = index
  paused = freeze
  if (play) advanceTimer = setTimeout(() => selectScene(2), 2400)
  render()
}

for (const button of languageButtons) {
  button.addEventListener('click', () => {
    clearTimeout(copyTimer)
    document.querySelector('#copy-status').textContent = ''
    locationState.hash = location.hash
    locationState.searchParams.set('lang', button.dataset.lang)
    if (location.protocol !== 'file:') history.replaceState(null, '', locationState)
    setText(button.dataset.lang)
  })
}
for (const button of steps) {
  button.addEventListener('click', () => selectScene(Number(button.dataset.step)))
}
action.addEventListener('click', () => {
  if (advanceTimer) selectScene(1, false, true)
  else if (scene === 0) selectScene(1, !motion.matches)
  else selectScene(scene === 1 ? 2 : 0)
})
motion.addEventListener('change', () => {
  if (motion.matches && advanceTimer) selectScene(1)
})

for (const button of document.querySelectorAll('[data-copy]')) {
  button.addEventListener('click', async () => {
    const command = document.querySelector(button.dataset.copy)
    let feedback = 'copied'
    try {
      await navigator.clipboard.writeText(command.textContent)
    } catch {
      const range = document.createRange()
      range.selectNodeContents(command)
      window.getSelection()?.removeAllRanges()
      window.getSelection()?.addRange(range)
      feedback = 'copyError'
    }
    button.textContent = stories[locale][feedback]
    document.querySelector(button.dataset.status).textContent = button.textContent
    clearTimeout(copyTimer)
    copyTimer = setTimeout(() => { button.textContent = stories[locale].copy }, 1500)
  })
}

setText(locale)

import('./robot.js')
  .then(({ buildRobot }) => {
    robot = buildRobot(stage, motion)
    robot.setScene(scene, paused)
  })
  .catch(() => { stage.dataset.render = 'fallback' })
