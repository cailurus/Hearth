import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
  },
  {
    // These named exports are the registration API colocated with each view.
    files: ['src/components/widgets/*Widget.tsx', 'src/contexts/*Context.tsx'],
    rules: {
      'react-refresh/only-export-components': ['error', {
        allowExportNames: [
          'currencyWidget', 'dockerWidget', 'holidaysWidget', 'marketsWidget',
          'notesWidget', 'rssWidget', 'timezonesWidget', 'weatherWidget',
          'useVpnModeEnabled', 'useWidgetData', 'useWidgetSlice',
        ],
      }],
    },
  },
])
