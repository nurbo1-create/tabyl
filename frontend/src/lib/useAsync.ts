import { useCallback, useEffect, useState } from 'react'

// Жүктеу күйі: жүктелуде, сәтті (деректермен) немесе қате.
export type AsyncState<T> =
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; error: unknown }

/**
 * `key` өзгерген сайын `load` функциясын іске қосады, алдыңғы сұранысты тоқтатады
 * және қайта жүктеуге арналған `retry` береді. `load` тек `key`-ге тәуелді болуы керек.
 */
export function useAsync<T>(key: string, load: (signal: AbortSignal) => Promise<T>) {
  const [state, setState] = useState<AsyncState<T>>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setState({ status: 'loading' })
    // Жауап келгенде сұраныс әлі тоқтатылмаған болса ғана күйді жаңартамыз.
    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ status: 'success', data })
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setState({ status: 'error', error })
      },
    )
    return () => controller.abort()
    // `load` `key` арқылы анықталады; оның сілтемесіне тәуелді болсақ, әр рендерде қайта жүктелер еді.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  return { state, retry }
}
