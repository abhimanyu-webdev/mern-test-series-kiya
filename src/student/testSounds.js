const soundFiles = {
  correct: "/sounds/correct.mp3",
  lock: "/sounds/lock.mp3",
  tick: "/sounds/tick.mp3",
  win: "/sounds/win.mp3",
  wrong: "/sounds/wrong.mp3",
}

export function playTestSound(name) {
  const source = soundFiles[name]
  if (!source) throw new Error(`Unknown test sound: ${name}`)

  const audio = new Audio(source)
  audio.volume = 0.65
  audio.play().catch((error) => {
    console.warn(`Could not play the ${name} test sound.`, error)
  })
}

export function playTestSoundSequence(names) {
  let index = 0
  let currentAudio = null
  let cancelled = false

  function playNext() {
    if (cancelled || index >= names.length) return

    const name = names[index]
    const source = soundFiles[name]
    if (!source) {
      console.error(`Unknown test sound: ${name}`)
      index += 1
      playNext()
      return
    }

    currentAudio = new Audio(source)
    currentAudio.volume = 0.65
    let advanced = false
    const advance = () => {
      if (advanced) return
      advanced = true
      index += 1
      playNext()
    }
    currentAudio.addEventListener("ended", advance, { once: true })
    currentAudio.addEventListener("error", () => {
      console.error(`Could not load the ${name} test sound.`)
      advance()
    }, { once: true })
    currentAudio.play().catch((error) => {
      console.warn(`Could not play the ${name} test sound.`, error)
      advance()
    })
  }

  playNext()
  return () => {
    cancelled = true
    currentAudio?.pause()
  }
}
