'use client'

import { useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { ArrowRight, LockKeyhole, Mail } from 'lucide-react'
import { authClient } from '@/lib/auth-client'

type AuthFormProps = { mode: 'sign-in' | 'sign-up' }

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const isSignUp = mode === 'sign-up'

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setBusy(true)
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name') || '').trim()
    const email = String(form.get('email') || '').trim()
    const password = String(form.get('password') || '')
    try {
      const result = isSignUp
        ? await authClient.signUp.email({ name, email, password })
        : await authClient.signIn.email({ email, password })
      if (result.error) {
        setMessage('No pudimos validar tus datos. Revisá la información e intentá nuevamente.')
        return
      }
      router.push('/')
      router.refresh()
    } catch {
      setMessage('No pudimos conectar con el servicio. Intentá nuevamente en unos minutos.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <a className="auth-brand" href="/" aria-label="Nexora OS inicio">
          <Image className="auth-logo" src="/logo.png" alt="Nexora Soluciones" width={176} height={154} priority />
        </a>
        <div className="auth-kicker">WORKSPACE EMPRESARIAL</div>
        <h1>{isSignUp ? 'Creá tu espacio de trabajo' : 'Bienvenido de nuevo'}</h1>
        <p className="auth-subtitle">{isSignUp ? 'Centralizá la operación de Nexora en un solo lugar.' : 'Ingresá para continuar con la gestión de Nexora.'}</p>
        <form className="auth-form" onSubmit={handleSubmit}>
          {isSignUp && <label>Nombre completo<input name="name" autoComplete="name" required placeholder="Tu nombre" /></label>}
          <label>Correo electrónico<span className="auth-input"><Mail size={16} /><input name="email" type="email" autoComplete="email" required placeholder="nombre@empresa.com" /></span></label>
          <label>Contraseña<span className="auth-input"><LockKeyhole size={16} /><input name="password" type="password" autoComplete={isSignUp ? 'new-password' : 'current-password'} minLength={8} required placeholder="Mínimo 8 caracteres" /></span></label>
          {message && <div className="auth-error" role="alert">{message}</div>}
          <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Ingresando…' : isSignUp ? 'Crear espacio' : 'Ingresar'} <ArrowRight size={16} /></button>
        </form>
        <div className="auth-switch">{isSignUp ? '¿Ya tenés una cuenta?' : '¿Primera vez en Nexora OS?'} <a href={isSignUp ? '/sign-in' : '/sign-up'}>{isSignUp ? 'Iniciá sesión' : 'Crear cuenta'}</a></div>
        <div className="auth-switch">¿Sos cliente? <a href="/portal">Ingresá a tu portal</a></div>
        <div className="auth-footnote"><LockKeyhole size={13} /> Acceso cifrado y protegido</div>
      </section>
    </main>
  )
}
