import { TLTheme, TLThemeId, TLThemes } from '@tldraw/tlschema'
import { vi } from 'vitest'
import { TestEditor } from '../../../test/TestEditor'
import { DEFAULT_THEME } from './defaultThemes'
import { resolveThemes, ThemeManager } from './ThemeManager'

const UNREGISTERED_THEME_ID = 'does-not-exist' as TLThemeId

const oceanTheme: TLTheme = { ...DEFAULT_THEME, id: 'ocean' as TLThemeId }
const themesWithOcean = { default: DEFAULT_THEME, ocean: oceanTheme } as TLThemes

let editor: TestEditor

beforeEach(() => {
	editor = new TestEditor()
	vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
	vi.restoreAllMocks()
	editor.dispose()
})

describe('ThemeManager.setCurrentTheme', () => {
	it('falls back to default so getCurrentTheme is defined when the id is not registered', () => {
		const manager = new ThemeManager(editor, {
			themes: resolveThemes(),
			initial: 'default',
		})

		manager.setCurrentTheme(UNREGISTERED_THEME_ID)

		expect(manager.getCurrentTheme()).toBeDefined()
		expect(manager.getCurrentTheme()).toBe(DEFAULT_THEME)
		expect(manager.getCurrentThemeId()).toBe('default')
	})

	it('falls back to default even when another registered theme is current', () => {
		const manager = new ThemeManager(editor, {
			themes: themesWithOcean,
			initial: 'ocean' as TLThemeId,
		})

		manager.setCurrentTheme(UNREGISTERED_THEME_ID)

		expect(manager.getCurrentTheme()).toBe(DEFAULT_THEME)
		expect(manager.getCurrentThemeId()).toBe('default')
	})

	it('switches to a registered theme', () => {
		const manager = new ThemeManager(editor, {
			themes: themesWithOcean,
			initial: 'default',
		})

		manager.setCurrentTheme('ocean' as TLThemeId)

		expect(manager.getCurrentTheme()).toBe(oceanTheme)
		expect(manager.getCurrentThemeId()).toBe('ocean')
	})
})

describe('editor.setCurrentTheme / getCurrentTheme', () => {
	it('falls back to default so getCurrentTheme is defined when the id is not registered', () => {
		editor.setCurrentTheme(UNREGISTERED_THEME_ID)

		expect(editor.getCurrentTheme()).toBeDefined()
		expect(editor.getCurrentTheme()).toEqual(DEFAULT_THEME)
		expect(editor.getCurrentThemeId()).toBe('default')
	})

	it('switches to a registered theme', () => {
		editor.updateTheme(oceanTheme)
		expect(editor.setCurrentTheme('ocean' as TLThemeId)).toBe(editor)
		expect(editor.getCurrentTheme()).toEqual(oceanTheme)
		expect(editor.getCurrentThemeId()).toBe('ocean')
	})
})
