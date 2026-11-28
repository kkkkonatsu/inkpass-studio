import { describe, expect, it } from 'vitest'
import {
  HEADER_COMPACT_START_Y,
  HEADER_DOWN_THRESHOLD,
  HEADER_TOP_EXPAND_Y,
  HEADER_UP_THRESHOLD,
  nextHeaderScrollState,
  type HeaderScrollState,
} from './Header'

const INITIAL: HeaderScrollState = {
  isCompact: false,
  lastScrollY: 0,
  anchorY: 0,
  direction: null,
}

const VIEWPORT = { viewportHeight: 800, documentHeight: 2400 }

describe('nextHeaderScrollState', () => {
  it('stays expanded near the top of the page', () => {
    const s1 = nextHeaderScrollState(INITIAL, { ...VIEWPORT, scrollY: HEADER_TOP_EXPAND_Y })
    expect(s1.isCompact).toBe(false)

    const s2 = nextHeaderScrollState(s1, { ...VIEWPORT, scrollY: HEADER_COMPACT_START_Y - 1 })
    expect(s2.isCompact).toBe(false)
  })

  it('compacts when scrolling down past start and down threshold', () => {
    const s1 = nextHeaderScrollState(INITIAL, { ...VIEWPORT, scrollY: 50 })
    const s2 = nextHeaderScrollState(s1, {
      ...VIEWPORT,
      scrollY: HEADER_COMPACT_START_Y + HEADER_DOWN_THRESHOLD,
    })
    expect(s2.isCompact).toBe(true)
  })

  it('expands when scrolling up past the upward threshold', () => {
    const down = nextHeaderScrollState(INITIAL, { ...VIEWPORT, scrollY: 300 })
    expect(down.isCompact).toBe(true)

    // Small upward jitter below threshold stays compact
    const jitter = nextHeaderScrollState(down, {
      ...VIEWPORT,
      scrollY: 300 - (HEADER_UP_THRESHOLD - 4),
    })
    expect(jitter.isCompact).toBe(true)

    // Deliberate upward scroll restores full header
    const up = nextHeaderScrollState(jitter, {
      ...VIEWPORT,
      scrollY: 300 - HEADER_UP_THRESHOLD - 4,
    })
    expect(up.isCompact).toBe(false)
  })

  it('ignores upward elastic bounce at the very bottom of the page', () => {
    const atBottom = nextHeaderScrollState(INITIAL, { ...VIEWPORT, scrollY: 1600 })
    expect(atBottom.isCompact).toBe(true)

    // Rubber-band bounce slightly upward within bottom margin stays compact
    const bounced = nextHeaderScrollState(atBottom, { ...VIEWPORT, scrollY: 1592 })
    expect(bounced.isCompact).toBe(true)

    // Continuing to scroll genuinely upward away from bottom expands header
    const scrolledUp = nextHeaderScrollState(bounced, { ...VIEWPORT, scrollY: 1560 })
    expect(scrolledUp.isCompact).toBe(false)
  })

  it('always expands when returning to top of page (including negative overscroll)', () => {
    const down = nextHeaderScrollState(INITIAL, { ...VIEWPORT, scrollY: 400 })
    expect(down.isCompact).toBe(true)

    const backToTop = nextHeaderScrollState(down, { ...VIEWPORT, scrollY: -10 })
    expect(backToTop.isCompact).toBe(false)
  })
})
