import { useEffect } from 'react'

/** Sets the browser tab title to "<page> · Tabyl" while the page is shown. */
export function useDocumentTitle(title: string | null | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · Tabyl` : 'Tabyl'
  }, [title])
}
