import { useRef, useState } from 'react'
import type { ChangeEvent, FormEvent, ReactNode } from 'react'
import { describedBy, FormField } from '../../components/FormField'
import { useI18n } from '../../i18n/useI18n'
import type { MessageKey } from '../../i18n/kk'
import { authErrorMessage, NAME_MAX, PASSWORD_MAX, validateAuthForm } from './authValidation'
import type { AuthField, AuthFormErrors, AuthFormValues } from './authValidation'
import styles from './AuthForm.module.css'

// Форманың бастапқы бос мәндері.
const EMPTY: AuthFormValues = { display_name: '', email: '', password: '' }

/**
 * Кіру және тіркелу формасы. `onSubmit` API-мен сөйлеседі; ол лақтырған кез келген қате
 * түсінікті хабарламаға айналады (401/409/429/желі), сервердің шикі мәтіні көрсетілмейді.
 */
export function AuthForm({
  mode,
  onSubmit,
  footer,
}: {
  mode: 'login' | 'register'
  onSubmit: (values: AuthFormValues) => Promise<void>
  footer: ReactNode
}) {
  const { t } = useI18n()
  const [values, setValues] = useState<AuthFormValues>(EMPTY)
  const [errors, setErrors] = useState<AuthFormErrors>({})
  const [submitError, setSubmitError] = useState<MessageKey | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  // Тіркелуде аты да сұралады, кіруде тек email мен құпиясөз.
  const fields: AuthField[] = mode === 'register' ? ['display_name', 'email', 'password'] : ['email', 'password']
  const id = (field: AuthField) => `${mode}-${field.replace('_', '-')}`

  // Өріс өзгергенде мәнін жаңартып, сол өрістің қатесін алып тастаймыз.
  const change = (field: AuthField) => (event: ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value
    setValues((prev) => ({ ...prev, [field]: value }))
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev))
  }

  // Өріске ортақ атрибуттар: id, мән, onChange және экран оқу құралдарына арналған aria-*.
  const control = (field: AuthField, hint = false) => {
    const fieldId = id(field)
    return {
      id: fieldId,
      name: field,
      value: values[field],
      onChange: change(field),
      'aria-invalid': Boolean(errors[field]) || undefined,
      'aria-describedby': describedBy(
        { id: fieldId, hintId: hint ? `${fieldId}-hint` : undefined, errorId: `${fieldId}-error` },
        Boolean(errors[field]),
      ),
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (submitting) return
    setSubmitError(null)

    // Алдымен браузерде тексереміз; қате болса, бірінші қате өріске фокус қоямыз.
    const found = validateAuthForm(values, mode)
    setErrors(found)
    const firstInvalid = fields.find((field) => found[field])
    if (firstInvalid) {
      formRef.current?.querySelector<HTMLInputElement>(`#${id(firstInvalid)}`)?.focus()
      return
    }

    setSubmitting(true)
    try {
      await onSubmit({ ...values, email: values.email.trim(), display_name: values.display_name.trim() })
    } catch (error) {
      // Сервер қатесінен кейін құпиясөз өрісін тазалаймыз.
      setSubmitError(authErrorMessage(error, mode))
      setValues((prev) => ({ ...prev, password: '' }))
      setSubmitting(false)
    }
  }

  const errorText = (field: AuthField) => (errors[field] ? t(errors[field]) : undefined)
  const prefix = mode === 'login' ? 'login' : 'register'

  return (
    <form ref={formRef} className={styles.form} noValidate onSubmit={submit} aria-busy={submitting}>
      {submitError ? (
        <p className={styles.submitError} role="alert">
          {t(submitError)}
        </p>
      ) : null}

      {mode === 'register' ? (
        <FormField
          id={id('display_name')}
          label={t('register.displayName')}
          hint={t('register.displayNameHint')}
          error={errorText('display_name')}
        >
          <input {...control('display_name', true)} type="text" autoComplete="nickname" maxLength={NAME_MAX} />
        </FormField>
      ) : null}

      <FormField id={id('email')} label={t('auth.email')} error={errorText('email')}>
        <input
          {...control('email')}
          type="email"
          inputMode="email"
          autoComplete={mode === 'login' ? 'username' : 'email'}
          autoCapitalize="none"
          spellCheck={false}
        />
      </FormField>

      <FormField
        id={id('password')}
        label={t('auth.password')}
        hint={mode === 'register' ? t('register.passwordHint') : undefined}
        error={errorText('password')}
      >
        <input
          {...control('password', mode === 'register')}
          type="password"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          maxLength={PASSWORD_MAX}
        />
      </FormField>

      <button type="submit" className={styles.submit} disabled={submitting}>
        {t(submitting ? `${prefix}.submitting` : `${prefix}.submit`)}
      </button>

      <p className={styles.footer}>{footer}</p>
    </form>
  )
}
