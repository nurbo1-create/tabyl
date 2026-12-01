import { useEffect } from 'react'

/** Бет көрсетіліп тұрғанда браузер қойындысының атауын "<бет> · Tabyl" етеді. */
export function useDocumentTitle(title: string | null | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · Tabyl` : 'Tabyl'
  }, [title])
}
