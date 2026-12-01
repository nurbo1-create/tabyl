import type { ReactNode } from 'react'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import styles from './PageHeader.module.css'

/** Беттің тақырыбы (h1) және қысқа сипаттамасы; браузер қойындысының атауын да орнатады. */
export function PageHeader({ title, lead }: { title: string; lead?: ReactNode }) {
  useDocumentTitle(title)
  return (
    <header className={styles.header}>
      <h1 className={styles.title}>{title}</h1>
      {lead ? <p className={styles.lead}>{lead}</p> : null}
    </header>
  )
}
