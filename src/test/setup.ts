import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// O autocomplete espera 300 ms (debounce) com timers de verdade. Na primeira execução, com o Vite ainda
// transformando os arquivos, o 1 s padrão do findBy/waitFor fica apertado e o teste falha às vezes.
configure({ asyncUtilTimeout: 3000 })

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
