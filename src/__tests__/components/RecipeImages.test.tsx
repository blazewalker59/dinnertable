import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'

import { RecipeImages } from '@/components/RecipeImages'

// Server functions are the client's network boundary (RPC over HTTP to the
// Worker) and need the Start runtime to import, so they're stubbed here, as
// is the router, which needs mounting.
const invalidate = vi.fn()
vi.mock('@tanstack/react-router', () => ({
  useRouter: () => ({ invalidate }),
}))
const deleteImage = vi.fn()
vi.mock('@/server/images', () => ({
  deleteImage: (...a: Array<unknown>) => deleteImage(...a),
  uploadImage: vi.fn(),
}))

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  deleteImage.mockReset()
})

const images = [
  { id: 'a', width: 100, height: 100 },
  { id: 'b', width: 100, height: 100 },
]

function openViewer() {
  render(<RecipeImages recipeId={1} title="Pot roast" images={images} />)
  fireEvent.click(screen.getAllByRole('button', { name: 'View photo' })[0])
  return screen.getByRole('dialog')
}

describe('RecipeImages', () => {
  it('can remove a photo from the viewer (reachable on touch)', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    deleteImage.mockResolvedValue(undefined)
    const dialog = openViewer()
    await act(async () => {
      fireEvent.click(
        within(dialog).getByRole('button', { name: 'Remove photo' }),
      )
    })
    expect(deleteImage).toHaveBeenCalledWith({ data: 'a' })
  })

  it('swipes to the next photo without closing the viewer', () => {
    const dialog = openViewer()
    fireEvent.pointerDown(dialog, { clientX: 300, clientY: 200 })
    fireEvent.pointerUp(dialog, { clientX: 100, clientY: 210 })
    fireEvent.click(dialog)
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.getByText('2 / 2')).toBeTruthy()
  })

  it('still closes on a plain tap of the backdrop', () => {
    const dialog = openViewer()
    fireEvent.pointerDown(dialog, { clientX: 100, clientY: 100 })
    fireEvent.pointerUp(dialog, { clientX: 102, clientY: 101 })
    fireEvent.click(dialog)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
