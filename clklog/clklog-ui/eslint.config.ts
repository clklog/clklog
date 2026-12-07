import { globalIgnores } from 'eslint/config'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import pluginVue from 'eslint-plugin-vue'
import skipFormatting from '@vue/eslint-config-prettier/skip-formatting'

export default defineConfigWithVueTs(
  {
    name: 'app/files-to-lint',
    files: ['**/*.{ts,mts,tsx,vue}'],
  },

  globalIgnores(['**/dist/**', '**/dist-ssr/**', '**/coverage/**', '**/v2/**', 'public/config.js']),

  pluginVue.configs['flat/recommended'],
  vueTsConfigs.recommended,
  skipFormatting,

  {
    name: 'clklog/rules',
    rules: {
      // 类型与未使用变量：按 error 强制
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': [
        'error',
        {
          'ts-nocheck': true,
          'ts-ignore': true,
          'ts-expect-error': 'allow-with-description',
          minimumDescriptionLength: 10,
        },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' },
      ],

      // 规则构建器（analysis-model / custom-analysis / userReview）采用「父传 modelObject、子组件就地改内部字段」的数据流，
      // 与单向 props 约定冲突；降为 warn，避免误伤现有联动逻辑。
      'vue/no-mutating-props': 'warn',

      // FilterBar 开关属性使用 PascalCase（ByArea / ByData 等）。
      // 开启 hyphenation 的 --fix 会改成短横线写法，与现有声明对不上，导致筛选开关失效。
      'vue/attribute-hyphenation': 'off',

      // 存量代码中 == / != 较多，先 warn，再按模块收紧为 === / !==
      eqeqeq: ['warn', 'always', { null: 'ignore' }],
      'no-console': ['warn', { allow: ['warn', 'error'] }],

      // 允许单词组件名（历史命名）；其余保持推荐配置
      'vue/multi-word-component-names': 'off',
      'vue/attributes-order': 'warn',
      'vue/max-attributes-per-line': 'off',
      'vue/singleline-html-element-content-newline': 'off',
      'vue/html-self-closing': 'off',
    },
  },
)
