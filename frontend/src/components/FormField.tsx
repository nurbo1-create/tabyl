import type { ReactNode } from 'react'
import styles from './FormField.module.css'

export interface FieldIds {
  id: string
  hintId?: string
  errorId?: string
}

/** Ids to wire a control to its hint and error, for aria-describedby. */
export function describedBy(ids: FieldIds, hasError: boolean): string | undefined {
  const parts = [ids.hintId, hasError ? ids.errorId : undefined].filter(Boolean)
  return parts.length ? parts.join(' ') : undefined
}

export function FormField({
  id,
  label,
  hint,
  error,
  optionalLabel,
  children,
}: {
  id: string
  label: string
  hint?: string
  error?: string
  optionalLabel?: string
  children: ReactNode
}) {
  return (
    <div className={styles.field} data-invalid={Boolean(error)}>
      <label htmlFor={id} className={styles.label}>
        {label}
        {optionalLabel ? <span className={styles.optional}> · {optionalLabel}</span> : null}
      </label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className={styles.error}>
          {error}
        </p>
      ) : null}
    </div>
  )
}
