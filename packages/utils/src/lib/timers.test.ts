import { afterEach, describe, expect, it, vi } from 'vitest'
import { Timers } from './timers'

function trackedIds(
	timers: Timers,
	kind: 'timeouts' | 'intervals' | 'rafs',
	contextId: string
): number[] {
	return [...((timers as any)[kind].get(contextId) ?? [])]
}

describe('Timers', () => {
	afterEach(() => {
		vi.useRealTimers()
		vi.unstubAllGlobals()
	})

	it('tracks timers by context and disposes them correctly', () => {
		const timers = new Timers()
		const mockClearTimeout = vi.fn()
		const mockClearInterval = vi.fn()
		const mockCancelAnimationFrame = vi.fn()

		// Mock only the clear functions since those are what we need to verify
		vi.stubGlobal('setTimeout', vi.fn().mockReturnValueOnce(1).mockReturnValueOnce(2))
		vi.stubGlobal('setInterval', vi.fn().mockReturnValue(3))
		vi.stubGlobal('requestAnimationFrame', vi.fn().mockReturnValue(4))
		vi.stubGlobal('clearTimeout', mockClearTimeout)
		vi.stubGlobal('clearInterval', mockClearInterval)
		vi.stubGlobal('cancelAnimationFrame', mockCancelAnimationFrame)

		// Create timers in different contexts
		timers.setTimeout('context1', () => {}, 1000)
		timers.setTimeout('context1', () => {}, 2000)
		timers.setInterval('context1', () => {}, 500)
		timers.requestAnimationFrame('context2', () => {})

		// Dispose one context
		timers.dispose('context1')

		// Should clear timers for context1 but not context2
		expect(mockClearTimeout).toHaveBeenCalledWith(1)
		expect(mockClearTimeout).toHaveBeenCalledWith(2)
		expect(mockClearInterval).toHaveBeenCalledWith(3)
		expect(mockCancelAnimationFrame).not.toHaveBeenCalled()

		vi.unstubAllGlobals()
	})

	it('disposes all contexts with disposeAll', () => {
		const timers = new Timers()
		const mockClearTimeout = vi.fn()
		const mockClearInterval = vi.fn()

		vi.stubGlobal('setTimeout', vi.fn().mockReturnValueOnce(1).mockReturnValueOnce(2))
		vi.stubGlobal('setInterval', vi.fn().mockReturnValue(3))
		vi.stubGlobal('clearTimeout', mockClearTimeout)
		vi.stubGlobal('clearInterval', mockClearInterval)

		timers.setTimeout('context1', () => {}, 1000)
		timers.setTimeout('context2', () => {}, 2000)
		timers.setInterval('context1', () => {}, 500)

		timers.disposeAll()

		expect(mockClearTimeout).toHaveBeenCalledWith(1)
		expect(mockClearTimeout).toHaveBeenCalledWith(2)
		expect(mockClearInterval).toHaveBeenCalledWith(3)

		vi.unstubAllGlobals()
	})

	it('provides context-bound methods via forContext', () => {
		const timers = new Timers()
		const mockClearTimeout = vi.fn()

		vi.stubGlobal('setTimeout', vi.fn().mockReturnValue(1))
		vi.stubGlobal('clearTimeout', mockClearTimeout)

		const contextTimers = timers.forContext('test-context')
		contextTimers.setTimeout(() => {}, 1000)
		contextTimers.dispose()

		expect(mockClearTimeout).toHaveBeenCalledWith(1)

		vi.unstubAllGlobals()
	})

	it('removes a timeout id after it fires', () => {
		vi.useFakeTimers()
		const timers = new Timers()
		const handler = vi.fn()

		const id = timers.setTimeout('ctx', handler, 50)
		expect(trackedIds(timers, 'timeouts', 'ctx')).toEqual([id])

		vi.advanceTimersByTime(50)
		expect(handler).toHaveBeenCalledOnce()
		expect(trackedIds(timers, 'timeouts', 'ctx')).toEqual([])
	})

	it('removes an animation frame id after it fires', () => {
		vi.useFakeTimers()
		const timers = new Timers()
		const callback = vi.fn()

		const id = timers.requestAnimationFrame('ctx', callback)
		expect(trackedIds(timers, 'rafs', 'ctx')).toEqual([id])

		vi.advanceTimersToNextFrame()
		expect(callback).toHaveBeenCalledOnce()
		expect(trackedIds(timers, 'rafs', 'ctx')).toEqual([])
	})

	it('does not accumulate fired timeout ids across many completions', () => {
		vi.useFakeTimers()
		const timers = new Timers()

		for (let i = 0; i < 5; i++) {
			timers.setTimeout('ctx', () => {}, 10)
			vi.advanceTimersByTime(10)
		}

		expect(trackedIds(timers, 'timeouts', 'ctx')).toEqual([])
	})

	it('removes a timeout id when it is cleared', () => {
		vi.useFakeTimers()
		const timers = new Timers()
		const handler = vi.fn()

		const id = timers.setTimeout('ctx', handler, 50)
		expect(trackedIds(timers, 'timeouts', 'ctx')).toEqual([id])

		timers.clearTimeout('ctx', id)
		expect(trackedIds(timers, 'timeouts', 'ctx')).toEqual([])

		vi.advanceTimersByTime(50)
		expect(handler).not.toHaveBeenCalled()
	})

	it('removes an interval id when it is cleared', () => {
		vi.useFakeTimers()
		const timers = new Timers()
		const handler = vi.fn()

		const id = timers.setInterval('ctx', handler, 50)
		expect(trackedIds(timers, 'intervals', 'ctx')).toEqual([id])

		vi.advanceTimersByTime(50)
		expect(handler).toHaveBeenCalledOnce()
		expect(trackedIds(timers, 'intervals', 'ctx')).toEqual([id])

		timers.clearInterval('ctx', id)
		expect(trackedIds(timers, 'intervals', 'ctx')).toEqual([])

		vi.advanceTimersByTime(50)
		expect(handler).toHaveBeenCalledOnce()
	})

	it('removes an animation frame id when it is cancelled', () => {
		vi.useFakeTimers()
		const timers = new Timers()
		const callback = vi.fn()

		const id = timers.requestAnimationFrame('ctx', callback)
		expect(trackedIds(timers, 'rafs', 'ctx')).toEqual([id])

		timers.cancelAnimationFrame('ctx', id)
		expect(trackedIds(timers, 'rafs', 'ctx')).toEqual([])

		vi.advanceTimersToNextFrame()
		expect(callback).not.toHaveBeenCalled()
	})

	it('exposes context-bound clear helpers via forContext', () => {
		vi.useFakeTimers()
		const timers = new Timers()
		const contextTimers = timers.forContext('ctx')
		const handler = vi.fn()

		const timeoutId = contextTimers.setTimeout(handler, 50)
		contextTimers.clearTimeout(timeoutId)
		expect(trackedIds(timers, 'timeouts', 'ctx')).toEqual([])

		vi.advanceTimersByTime(50)
		expect(handler).not.toHaveBeenCalled()
	})

	it('still disposes pending timers after others have fired or been cleared', () => {
		vi.useFakeTimers()
		const timers = new Timers()
		const mockClearTimeout = vi.fn()
		const mockClearInterval = vi.fn()
		vi.stubGlobal('clearTimeout', mockClearTimeout)
		vi.stubGlobal('clearInterval', mockClearInterval)

		const fired = vi.fn()
		const pending = vi.fn()
		const repeating = vi.fn()

		timers.setTimeout('ctx', fired, 10)
		const pendingId = timers.setTimeout('ctx', pending, 100)
		const intervalId = timers.setInterval('ctx', repeating, 20)

		vi.advanceTimersByTime(10)
		expect(fired).toHaveBeenCalledOnce()

		timers.dispose('ctx')
		expect(mockClearTimeout).toHaveBeenCalledTimes(1)
		expect(mockClearTimeout).toHaveBeenCalledWith(pendingId)
		expect(mockClearInterval).toHaveBeenCalledWith(intervalId)
		expect(pending).not.toHaveBeenCalled()
	})
})
