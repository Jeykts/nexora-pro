'use client'

import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ArrowRight, Check, FileText, FolderKanban, LogOut, Plus, Receipt, Send, TicketCheck } from 'lucide-react'
import { createPortalRequest, getPortalData } from '@/app/actions/portal'
import { authClient } from '@/lib/auth-client'

type PortalData = Awaited<ReturnType<typeof getPortalData>>
const currency = (value: string | number) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(Number(value))
const dateLabel = (value: string | Date | null) => value ? new Date(value).toLocaleDateString('es-AR') : '—'

export function ClientPortal({ initialData }: { initialData: PortalData }) {
  const router = useRouter()
  const [data, setData] = useState(initialData)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [modal, setModal] = useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setNotice('')
    try {
      await createPortalRequest(Object.fromEntries(new FormData(event.currentTarget).entries()))
      setData(await getPortalData())
      setModal(false)
      setNotice('Tu solicitud fue enviada al equipo de Nexora.')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'No pudimos enviar la solicitud.')
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    await authClient.signOut()
    router.push('/sign-in?portal=1')
  }

  const pending = data.invoices.filter((invoice) => invoice.status !== 'Pagada').reduce((sum, invoice) => sum + Number(invoice.amount), 0)
  return <main className="portal-page">
    <header className="portal-header"><a href="/portal"><Image src="/logo.png" alt="Nexora Soluciones" width={144} height={126} priority /></a><div><span>{data.client.company || data.client.name}</span><strong>{data.user.name}</strong><button className="icon-button" aria-label="Cerrar sesión" onClick={logout}><LogOut size={17} /></button></div></header>
    <div className="portal-content">
      <section className="portal-hero"><div><div className="eyebrow">PORTAL DE CLIENTES</div><h1>Hola, {data.client.name.split(' ')[0]}</h1><p>Consultá el avance, documentación y movimientos de tu cuenta.</p></div><button className="primary-button" onClick={() => setModal(true)}><Plus size={17} />Nueva solicitud</button></section>
      {notice && <div className="notice-banner" role="status"><Check size={16} />{notice}<button aria-label="Cerrar aviso" onClick={() => setNotice('')}>×</button></div>}
      <section className="metric-grid portal-metrics"><div className="metric-card"><span className="metric-icon blue"><FolderKanban size={17} /></span><span className="metric-label">Proyectos activos</span><strong className="metric-value">{data.projects.filter((project) => project.status !== 'Finalizado').length}</strong><span className="metric-detail">en ejecución</span></div><div className="metric-card"><span className="metric-icon amber"><Receipt size={17} /></span><span className="metric-label">Saldo pendiente</span><strong className="metric-value">{currency(pending)}</strong><span className="metric-detail">{data.invoices.filter((invoice) => invoice.status !== 'Pagada').length} movimientos</span></div><div className="metric-card"><span className="metric-icon violet"><FileText size={17} /></span><span className="metric-label">Contratos</span><strong className="metric-value">{data.contracts.length}</strong><span className="metric-detail">documentación vinculada</span></div><div className="metric-card"><span className="metric-icon green"><TicketCheck size={17} /></span><span className="metric-label">Solicitudes abiertas</span><strong className="metric-value">{data.requests.filter((request) => request.status !== 'Resuelta').length}</strong><span className="metric-detail">seguimiento con Nexora</span></div></section>
      <div className="portal-grid">
        <section className="panel table-panel"><div className="table-toolbar"><div><h2>Mis proyectos</h2><p>Avance y fechas de entrega</p></div></div>{data.projects.length === 0 ? <div className="empty-state"><h3>Sin proyectos publicados</h3><p>Los proyectos vinculados a tu cuenta aparecerán acá.</p></div> : <div className="portal-project-list">{data.projects.map((project) => <article key={project.id}><div><span className="status-pill status-blue">{project.status}</span><strong>{project.name}</strong><p>{project.description || 'Proyecto en gestión por Nexora.'}</p></div><div className="project-progress-label"><span>Avance</span><strong>{project.progress}%</strong></div><div className="progress-track"><span style={{ width: `${project.progress}%` }} /></div><small>Responsable: {project.owner || 'Equipo Nexora'} · Entrega: {dateLabel(project.dueDate)}</small></article>)}</div>}</section>
        <section className="panel table-panel"><div className="table-toolbar"><div><h2>Documentación</h2><p>Contratos y presupuestos</p></div></div><div className="portal-docs">{data.contracts.map((contract) => <div key={contract.id}><FileText size={17} /><span><strong>{contract.title}</strong><small>{contract.number} · {contract.status}</small></span></div>)}{data.quotations.map((quote) => <div key={quote.id}><FileText size={17} /><span><strong>{quote.service}</strong><small>{quote.number} · {currency(quote.total)} · {quote.status}</small></span></div>)}{data.contracts.length + data.quotations.length === 0 && <p>No hay documentos publicados.</p>}</div></section>
        <section className="panel table-panel"><div className="table-toolbar"><div><h2>Facturas y pagos</h2><p>{currency(pending)} pendientes</p></div></div>{data.invoices.length === 0 ? <div className="empty-state"><h3>Sin movimientos</h3><p>Las facturas de tu cuenta aparecerán acá.</p></div> : <div className="table-scroll"><table><thead><tr><th>CONCEPTO</th><th>VENCIMIENTO</th><th>IMPORTE</th><th>ESTADO</th></tr></thead><tbody>{data.invoices.map((invoice) => <tr key={invoice.id}><td>{invoice.description}</td><td>{dateLabel(invoice.dueDate)}</td><td><strong>{currency(invoice.amount)}</strong></td><td><span className="status-pill status-blue">{invoice.status}</span></td></tr>)}</tbody></table></div>}</section>
        <section className="panel table-panel"><div className="table-toolbar"><div><h2>Mis solicitudes</h2><p>Cambios, consultas y comprobantes</p></div><button className="secondary-button" onClick={() => setModal(true)}><Plus size={15} />Enviar</button></div>{data.requests.length === 0 ? <div className="empty-state"><h3>Sin solicitudes</h3><p>Podés enviar cambios o adjuntar referencias de comprobantes.</p></div> : <div className="portal-requests">{data.requests.map((request) => <div key={request.id}><span><strong>{request.title}</strong><small>{request.type} · {dateLabel(request.createdAt)}</small></span><span className="status-pill status-amber">{request.status}</span></div>)}</div>}</section>
      </div>
    </div>
    {modal && <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setModal(false)}><section className="record-modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><div className="eyebrow">PORTAL DE CLIENTES</div><h2>Nueva solicitud</h2><p>Tu mensaje quedará registrado para el equipo.</p></div></div><form onSubmit={submit}><div className="modal-fields"><label className="form-field"><span>Tipo</span><select name="type"><option>Cambio solicitado</option><option>Comprobante de pago</option><option>Consulta</option></select></label><label className="form-field"><span>Proyecto</span><select name="projectId"><option value="">Sin vincular</option>{data.projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label><label className="form-field"><span>Asunto *</span><input name="title" required /></label><label className="form-field"><span>Detalle *</span><input name="description" required /></label><label className="form-field full-field"><span>Referencia del adjunto</span><input name="attachmentReference" placeholder="URL o referencia del comprobante" /></label></div><div className="modal-footer"><button type="button" className="secondary-button" onClick={() => setModal(false)}>Cancelar</button><button className="primary-button" disabled={busy}>{busy ? 'Enviando…' : 'Enviar solicitud'} <Send size={15} /></button></div></form></section></div>}
  </main>
}
