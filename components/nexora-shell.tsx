'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { BrowserMultiFormatReader } from '@zxing/browser'
import * as XLSX from 'xlsx'
import {
  Activity, ArrowDownLeft, ArrowRight, ArrowUpRight, Bell, Boxes, Code2,
  Building2, CalendarDays, Check, ChevronDown, CircleHelp, Command, CreditCard,
  DollarSign, FileText, FolderKanban, Headset, LayoutDashboard, ListTodo, LogOut,
  Menu, Moon, MoreHorizontal, Plus, Search, Settings2, ShoppingCart, Sparkles, Sun, Users, WalletCards,
  X,
} from 'lucide-react'
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { authClient } from '@/lib/auth-client'
import { createRecord, findProductByCode, getWorkspaceData, importProducts, updateDealStage, updateInvoiceStatus, updateLeaveRequestStatus, updateProductStock, updateTaskStatus } from '@/app/actions/erp'

type WorkspaceData = Awaited<ReturnType<typeof getWorkspaceData>>
type Section = 'overview' | 'crm' | 'clients' | 'projects' | 'development' | 'support' | 'finance' | 'budgets' | 'purchases' | 'inventory' | 'team' | 'automation'
type FormKind = 'client' | 'clientAccess' | 'deal' | 'quotation' | 'project' | 'task' | 'development' | 'ticket' | 'invoice' | 'expense' | 'budget' | 'vendor' | 'asset' | 'product' | 'contract' | 'employee' | 'leave'

const navigation: { id: Section; label: string; icon: typeof LayoutDashboard; group: string }[] = [
  { id: 'overview', label: 'Resumen', icon: LayoutDashboard, group: 'GENERAL' },
  { id: 'crm', label: 'CRM y ventas', icon: Activity, group: 'CLIENTES' },
  { id: 'clients', label: 'Clientes', icon: Building2, group: 'CLIENTES' },
  { id: 'projects', label: 'Proyectos', icon: FolderKanban, group: 'OPERACIONES' },
  { id: 'development', label: 'Desarrollo', icon: Code2, group: 'OPERACIONES' },
  { id: 'support', label: 'Soporte', icon: Headset, group: 'OPERACIONES' },
  { id: 'finance', label: 'Finanzas', icon: CreditCard, group: 'GESTIÓN' },
  { id: 'budgets', label: 'Presupuestos', icon: WalletCards, group: 'GESTIÓN' },
  { id: 'purchases', label: 'Compras', icon: ShoppingCart, group: 'GESTIÓN' },
  { id: 'inventory', label: 'Inventario', icon: Boxes, group: 'GESTIÓN' },
  { id: 'team', label: 'Equipo', icon: Users, group: 'GESTIÓN' },
  { id: 'automation', label: 'Automatizaciones', icon: Sparkles, group: 'GESTIÓN' },
]

const stageOptions = ['Nuevo', 'Contactado', 'Calificado', 'Reunión', 'Propuesta enviada', 'Negociación', 'Ganado', 'Perdido']
const chartConfig = { total: { label: 'Cobros', color: 'var(--chart-1)' } }
const currency = (amount: string | number) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(Number(amount || 0))
const dateLabel = (value: Date | string | null) => value ? new Date(value).toLocaleDateString('es-AR', { day: '2-digit', month: 'short' }) : '—'

export function NexoraShell({ initialData }: { initialData: WorkspaceData }) {
  const router = useRouter()
  const [data, setData] = useState(initialData)
  const [section, setSection] = useState<Section>('overview')
  const [modal, setModal] = useState<FormKind | null>(null)
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [dark, setDark] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  const current = navigation.find((item) => item.id === section)!
  const quickSearch = search.trim().toLocaleLowerCase('es-AR')
  const filteredClients = useMemo(() => data.clients.filter((item) => `${item.name} ${item.company ?? ''} ${item.email ?? ''}`.toLocaleLowerCase('es-AR').includes(quickSearch)), [data.clients, quickSearch])
  const filteredDeals = useMemo(() => data.deals.filter((item) => `${item.clientName} ${item.company ?? ''} ${item.service}`.toLocaleLowerCase('es-AR').includes(quickSearch)), [data.deals, quickSearch])

  async function refreshData() {
    const nextData = await getWorkspaceData()
    setData(nextData)
    router.refresh()
  }

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!modal) return
    setBusy(true)
    setNotice('')
    try {
      const values = Object.fromEntries(new FormData(event.currentTarget).entries())
      await createRecord(modal, values)
      await refreshData()
      setModal(null)
      setNotice('El registro se guardó correctamente.')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'No se pudo guardar el registro.')
    } finally {
      setBusy(false)
    }
  }

  async function moveDeal(id: string, stage: string) {
    await updateDealStage(id, stage)
    await refreshData()
  }

  async function markInvoice(id: string, status: string) {
    await updateInvoiceStatus(id, status)
    await refreshData()
  }

  async function markLeaveRequest(id: string, status: string) {
    try {
      await updateLeaveRequestStatus(id, status)
      await refreshData()
      setNotice(status === 'Aprobada' ? 'La licencia fue aprobada.' : 'La solicitud fue rechazada.')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'No se pudo actualizar la solicitud.')
    }
  }

  async function markTask(id: string, status: string) {
    try {
      await updateTaskStatus(id, status)
      await refreshData()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'No se pudo actualizar la tarea.')
    }
  }

  async function logout() {
    await authClient.signOut()
    router.push('/sign-in')
    router.refresh()
  }

  function openCreate(kind: FormKind) {
    setNotice('')
    setModal(kind)
  }

  const headingAction = section === 'crm' ? ['deal', 'Nueva oportunidad'] as const
    : section === 'clients' ? ['client', 'Nuevo cliente'] as const
      : section === 'projects' ? ['project', 'Nuevo proyecto'] as const
        : section === 'development' ? ['development', 'Nuevo desarrollo'] as const
        : section === 'support' ? ['ticket', 'Crear ticket'] as const
          : section === 'finance' ? ['invoice', 'Nuevo ingreso'] as const
            : section === 'budgets' ? ['budget', 'Nuevo presupuesto'] as const
              : section === 'purchases' ? ['vendor', 'Nuevo proveedor'] as const
                : section === 'inventory' ? ['asset', 'Nuevo activo'] as const
            : section === 'team' && data.canManageTeam ? ['employee', 'Agregar persona'] as const
              : null

  return (
    <div className={`app-frame${dark ? ' dark' : ''}`}>
      {mobileOpen && <button className="mobile-scrim" aria-label="Cerrar menú" onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar${mobileOpen ? ' sidebar-open' : ''}`}>
        <a className="brand" href="/" aria-label="Nexora OS, inicio">
          <span className="brand-logo-wrap">
            <Image className="brand-logo" src="/logo.png" alt="" width={512} height={447} priority />
          </span>
          <span className="brand-name">NEXORA<span>OS</span></span>
          <span className="brand-pill">BETA</span>
        </a>
        <button className="workspace-switcher" type="button">
          <span className="workspace-icon">N</span>
          <span className="workspace-copy"><strong>Nexora Soluciones</strong><small>Workspace principal</small></span>
          <ChevronDown size={15} />
        </button>
        <nav className="side-nav" aria-label="Navegación principal">
          {['GENERAL', 'CLIENTES', 'OPERACIONES', 'GESTIÓN'].map((group) => (
            <div className="nav-group" key={group}>
              <p className="nav-group-title">{group}</p>
              {navigation.filter((item) => item.group === group).map((item) => {
                const Icon = item.icon
                return <button key={item.id} className={`nav-item${section === item.id ? ' active' : ''}`} onClick={() => { setSection(item.id); setMobileOpen(false) }} aria-current={section === item.id ? 'page' : undefined}>
                  <Icon size={17} strokeWidth={1.8} /><span>{item.label}</span>
                  {item.id === 'support' && data.metrics.openTickets > 0 && <span className="nav-count">{data.metrics.openTickets}</span>}
                </button>
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-health"><span className="health-dot" /><span>Workspace activo</span></div>
        <button className="side-help" onClick={() => setSection('automation')}><CircleHelp size={16} /> Ayuda y recursos <ArrowRight size={14} /></button>
        <div className="sidebar-user">
          <div className="user-avatar">{data.user?.name?.slice(0, 1).toUpperCase() || 'N'}</div>
          <div className="user-meta"><strong>{data.user?.name || 'Equipo Nexora'}</strong><span>{data.user?.email || 'Cuenta activa'}</span></div>
          <button className="icon-button user-menu" aria-label="Cerrar sesión" title="Cerrar sesión" onClick={logout}><LogOut size={16} /></button>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <button className="mobile-menu icon-button" aria-label="Abrir menú" onClick={() => setMobileOpen(true)}><Menu size={18} /></button>
          <div className="breadcrumbs"><span>Workspace</span><span className="breadcrumb-slash">/</span><strong>{current.label}</strong></div>
          <div className="topbar-actions">
            <label className="global-search"><Search size={16} /><input aria-label="Buscar en el workspace" placeholder="Buscar en Nexora..." value={search} onChange={(event) => setSearch(event.target.value)} /><kbd><Command size={11} /> K</kbd></label>
            <button className="icon-button theme-button" aria-label={dark ? 'Activar modo claro' : 'Activar modo oscuro'} onClick={() => setDark(!dark)}>{dark ? <Sun size={17} /> : <Moon size={17} />}</button>
            <button className="icon-button notification-button" aria-label="Notificaciones" onClick={() => setNotice('No tenés notificaciones pendientes.')}><Bell size={17} /><span /></button>
            <div className="top-avatar">{data.user?.name?.slice(0, 1).toUpperCase() || 'N'}</div>
          </div>
        </header>

        <main className="main-content">
          <div className="page-heading">
            <div><div className="eyebrow">{new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: '2-digit', month: 'long' }).format(new Date()).toLocaleUpperCase('es-AR')}</div><h1>{section === 'overview' ? `Buen día, ${data.user?.name?.split(' ')[0] || 'equipo'}` : current.label}</h1><p>{section === 'overview' ? 'Acá tenés el pulso de las operaciones de Nexora.' : pageDescription(section)}</p></div>
            {headingAction && <button className="primary-button" onClick={() => openCreate(headingAction[0])}><Plus size={17} />{headingAction[1]}</button>}
          </div>
          {notice && !modal && <div className="notice-banner" role="status"><Check size={16} />{notice}<button aria-label="Cerrar aviso" onClick={() => setNotice('')}><X size={15} /></button></div>}
          {section === 'overview' && <Overview data={data} onNavigate={setSection} onCreate={openCreate} />}
          {section === 'crm' && <CRMSection deals={filteredDeals} quotations={data.quotations} onCreate={openCreate} onStage={moveDeal} />}
          {section === 'clients' && <ClientsSection clients={filteredClients} contracts={data.contracts} accesses={data.clientAccess} onCreate={openCreate} />}
          {section === 'projects' && <ProjectsSection data={data} onCreate={openCreate} onTaskStatus={markTask} />}
          {section === 'development' && <DevelopmentsSection data={data} onCreate={() => openCreate('development')} />}
          {section === 'support' && <SupportSection data={data} onCreate={() => openCreate('ticket')} />}
          {section === 'finance' && <FinanceSection data={data} onCreate={openCreate} onStatus={markInvoice} />}
          {section === 'budgets' && <BudgetsSection data={data} onCreate={() => openCreate('budget')} />}
          {section === 'purchases' && <PurchasesSection data={data} onCreate={openCreate} />}
          {section === 'inventory' && <InventorySection data={data} onCreate={() => openCreate('asset')} onRefresh={refreshData} />}
          {section === 'team' && <TeamSection data={data} onCreate={openCreate} onLeaveStatus={markLeaveRequest} />}
          {section === 'automation' && <AutomationSection />}
          <footer className="page-footer"><span>© 2026 Nexora OS</span><span><span className="footer-dot" /> Datos actualizados en tiempo real</span><span>Morón, Buenos Aires</span></footer>
        </main>
      </div>
      {modal && <RecordModal kind={modal} busy={busy} onClose={() => setModal(null)} onSubmit={handleCreate} employees={data.employees} projects={data.projects} clients={data.clients} deals={data.deals} />}
    </div>
  )
}

function pageDescription(section: Section) {
  const descriptions: Record<Section, string> = {
    overview: 'El estado actual de las operaciones.', crm: 'Oportunidades, seguimiento y previsión comercial.', clients: 'Relaciones, contactos y actividad de clientes.',
    projects: 'Entrega, responsables y salud de cada proyecto.', development: 'Productos, repositorios, versiones y entornos.', support: 'Tickets activos y seguimiento de atención.',
    finance: 'Ingresos, egresos y cuentas pendientes.', budgets: 'Presupuesto aprobado, ejecución y desviaciones.', purchases: 'Proveedores y cuentas por pagar.',
    inventory: 'Activos, asignaciones, garantías y ubicaciones.',
    team: 'Legajos, estructura del equipo y solicitudes de licencias.', automation: 'Conectá procesos y reducí tareas repetitivas.',
  }
  return descriptions[section]
}

function Overview({ data, onNavigate, onCreate }: { data: WorkspaceData; onNavigate: (section: Section) => void; onCreate: (kind: FormKind) => void }) {
  const metrics = [
    { label: 'Clientes activos', value: data.metrics.clientCount.toString(), detail: 'en tu cartera', icon: Building2, accent: 'blue', action: () => onNavigate('clients') },
    { label: 'Pipeline comercial', value: currency(data.metrics.pipeline), detail: `${data.deals.length} oportunidades abiertas`, icon: ArrowUpRight, accent: 'violet', action: () => onNavigate('crm') },
    { label: 'Proyectos activos', value: data.metrics.activeProjects.toString(), detail: 'en ejecución', icon: FolderKanban, accent: 'green', action: () => onNavigate('projects') },
    { label: 'Por cobrar', value: currency(data.metrics.receivables), detail: `${data.invoices.filter((item) => item.status !== 'Pagada').length} cuentas pendientes`, icon: DollarSign, accent: 'amber', action: () => onNavigate('finance') },
  ]
  return <>
    <section className="metric-grid" aria-label="Indicadores principales">{metrics.map((metric) => { const Icon = metric.icon; return <button className="metric-card" key={metric.label} onClick={metric.action}><div className={`metric-icon ${metric.accent}`}><Icon size={17} /></div><span className="metric-label">{metric.label}</span><strong className="metric-value">{metric.value}</strong><span className="metric-detail">{metric.detail}</span></button> })}</section>
    <section className="dashboard-grid">
      <div className="panel revenue-panel"><div className="panel-heading"><div><h2>Ingresos cobrados</h2><p>Últimos 6 meses · datos registrados</p></div><button className="subtle-button" onClick={() => onNavigate('finance')}>Ver finanzas <ArrowRight size={14} /></button></div>
        <div className="revenue-summary"><strong>{currency(data.metrics.collected)}</strong><span><ArrowDownLeft size={14} /> Total cobrado</span></div>
        <ChartContainer config={chartConfig} className="revenue-chart"><AreaChart accessibilityLayer data={data.metrics.monthlyRevenue} margin={{ left: 0, right: 8, top: 10, bottom: 0 }}><defs><linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--color-total)" stopOpacity={0.2} /><stop offset="95%" stopColor="var(--color-total)" stopOpacity={0} /></linearGradient></defs><CartesianGrid vertical={false} strokeDasharray="3 4" stroke="var(--line)" /><XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={10} /><YAxis hide domain={[0, 'auto']} /><ChartTooltip cursor={false} content={<ChartTooltipContent formatter={(value) => currency(Number(value))} />} /><Area dataKey="total" type="monotone" stroke="var(--color-total)" strokeWidth={2.5} fill="url(#revenueFill)" /></AreaChart></ChartContainer>
      </div>
      <div className="panel attention-panel"><div className="panel-heading"><div><h2>Requiere atención</h2><p>Seguimientos pendientes</p></div><span className="live-mark"><span /> ESTADO ACTUAL</span></div>
        <div className="attention-list">
          <button className="attention-row" onClick={() => onNavigate('support')}><span className="attention-icon amber"><Headset size={16} /></span><span className="attention-copy"><strong>{data.metrics.openTickets} tickets abiertos</strong><small>Revisá solicitudes de soporte</small></span><ArrowRight size={15} /></button>
          <button className="attention-row" onClick={() => onNavigate('finance')}><span className="attention-icon rose"><DollarSign size={16} /></span><span className="attention-copy"><strong>{data.invoices.filter((invoice) => invoice.status === 'Vencida').length} facturas vencidas</strong><small>{currency(data.metrics.receivables)} pendientes de cobro</small></span><ArrowRight size={15} /></button>
          <button className="attention-row" onClick={() => onNavigate('projects')}><span className="attention-icon blue"><CalendarDays size={16} /></span><span className="attention-copy"><strong>{data.projects.filter((project) => project.dueDate && new Date(project.dueDate) < new Date() && project.status !== 'Finalizado').length} proyectos fuera de fecha</strong><small>Controlá hitos y entregas</small></span><ArrowRight size={15} /></button>
        </div>
        <div className="panel-divider" /><p className="panel-footnote"><span className="health-dot" /> Alertas calculadas a partir de tus registros</p>
      </div>
    </section>
    <section className="dashboard-grid lower-grid">
      <div className="panel activity-panel"><div className="panel-heading"><div><h2>Actividad reciente</h2><p>Últimos movimientos en tu workspace</p></div><button className="icon-button small" aria-label="Más opciones"><MoreHorizontal size={18} /></button></div>
        {data.deals.length + data.projects.length + data.tickets.length === 0 ? <EmptyState title="Tu actividad aparecerá acá" description="Cuando registres oportunidades, proyectos o tickets vas a ver el movimiento del equipo." /> : <div className="activity-list">{[...data.deals.slice(0, 3).map((item) => ({ title: `Oportunidad · ${item.clientName}`, detail: `${item.service} · ${item.stage}`, date: item.createdAt })), ...data.projects.slice(0, 2).map((item) => ({ title: `Proyecto · ${item.name}`, detail: `${item.clientName} · ${item.status}`, date: item.createdAt })), ...data.tickets.slice(0, 2).map((item) => ({ title: `Ticket ${item.ticketNumber}`, detail: `${item.subject} · ${item.status}`, date: item.createdAt }))].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 5).map((item) => <div className="activity-row" key={`${item.title}-${item.date}`}><span className="activity-bullet" /><span className="activity-copy"><strong>{item.title}</strong><small>{item.detail}</small></span><time>{dateLabel(item.date)}</time></div>)}</div>}
      </div>
      <div className="panel shortcuts-panel"><div className="panel-heading"><div><h2>Accesos rápidos</h2><p>Lo que necesitás, a mano</p></div></div>
        <div className="shortcut-grid"><button onClick={() => onCreate('deal')}><span className="shortcut-icon blue"><ArrowUpRight size={17} /></span><span><strong>Nueva oportunidad</strong><small>Sumar al pipeline</small></span><ArrowRight size={14} /></button><button onClick={() => onCreate('project')}><span className="shortcut-icon violet"><FolderKanban size={17} /></span><span><strong>Crear proyecto</strong><small>Planificar una entrega</small></span><ArrowRight size={14} /></button><button onClick={() => onCreate('ticket')}><span className="shortcut-icon amber"><Headset size={17} /></span><span><strong>Abrir ticket</strong><small>Registrar una solicitud</small></span><ArrowRight size={14} /></button><button onClick={() => onCreate('invoice')}><span className="shortcut-icon green"><FileText size={17} /></span><span><strong>Registrar ingreso</strong><small>Actualizar finanzas</small></span><ArrowRight size={14} /></button></div>
      </div>
    </section>
  </>
}

function CRMSection({ deals, quotations, onCreate, onStage }: { deals: WorkspaceData['deals']; quotations: WorkspaceData['quotations']; onCreate: (kind: FormKind) => void; onStage: (id: string, stage: string) => void }) {
  const columns = ['Nuevo', 'Contactado', 'Propuesta enviada', 'Negociación', 'Ganado']
  return <div className="section-stack"><div className="section-toolbar"><div className="section-stat"><strong>{deals.length}</strong><span>oportunidades · {currency(deals.reduce((sum, deal) => sum + Number(deal.value), 0))} en pipeline</span></div><div className="toolbar-actions"><button className="secondary-button" onClick={() => onCreate('quotation')}><FileText size={16} />Nueva propuesta</button><button className="primary-button" onClick={() => onCreate('deal')}><Plus size={17} />Nueva oportunidad</button></div></div>
    <div className="kanban-board">{columns.map((stage) => { const items = deals.filter((deal) => deal.stage === stage); return <section className="kanban-column" key={stage}><div className="kanban-heading"><span className={`stage-dot stage-${stage.toLowerCase().replaceAll(' ', '-')}`} /><h3>{stage}</h3><span className="kanban-count">{items.length}</span></div><div className="kanban-cards">{items.map((deal) => <article className="deal-card" key={deal.id}><div className="deal-card-top"><span className="deal-company">{deal.company || 'Sin empresa'}</span><button className="icon-button tiny" aria-label={`Opciones para ${deal.clientName}`}><MoreHorizontal size={16} /></button></div><h4>{deal.clientName}</h4><p>{deal.service}</p><div className="deal-value">{currency(deal.value)} <span>{deal.probability}% prob.</span></div><div className="deal-card-foot"><span className="mini-avatar">{deal.owner?.slice(0, 1) || deal.clientName.slice(0, 1)}</span><span>{deal.owner || 'Sin asignar'}</span><select aria-label={`Cambiar etapa de ${deal.clientName}`} value={deal.stage} onChange={(event) => onStage(deal.id, event.target.value)}>{stageOptions.map((option) => <option key={option}>{option}</option>)}</select></div></article>)}<button className="add-kanban-card" onClick={() => onCreate('deal')}><Plus size={14} /> Agregar oportunidad</button></div></section>})}</div>
    {deals.length === 0 && <div className="board-empty"><EmptyState title="El pipeline empieza con una oportunidad" description="Registrá un prospecto para ordenar el seguimiento comercial y proyectar el cierre." /><button className="primary-button" onClick={() => onCreate('deal')}><Plus size={16} />Crear oportunidad</button></div>}
    <div className="panel table-panel"><div className="table-toolbar"><div><h2>Presupuestos comerciales</h2><p>{quotations.length} propuestas emitidas</p></div><button className="secondary-button" onClick={() => onCreate('quotation')}><Plus size={16} />Nueva propuesta</button></div>{quotations.length === 0 ? <EmptyState title="Sin presupuestos emitidos" description="Generá propuestas con impuestos, condiciones y fecha de vigencia." /> : <div className="table-scroll"><table><thead><tr><th>NÚMERO</th><th>CLIENTE</th><th>SERVICIO</th><th>SUBTOTAL</th><th>IMPUESTOS</th><th>TOTAL</th><th>VIGENCIA</th><th>ESTADO</th></tr></thead><tbody>{quotations.map((quote) => <tr key={quote.id}><td><strong className="ticket-id">{quote.number}</strong></td><td>{quote.company || quote.clientName}</td><td><strong>{quote.service}</strong><small>{quote.description || 'Sin detalle'}</small></td><td>{currency(quote.subtotal)}</td><td>{Number(quote.taxRate)}%</td><td><strong>{currency(quote.total)}</strong></td><td>{dateLabel(quote.validUntil)}</td><td><span className="status-pill status-blue"><span />{quote.status}</span></td></tr>)}</tbody></table></div>}</div>
  </div>
}

function ClientsSection({ clients: rows, contracts, accesses, onCreate }: { clients: WorkspaceData['clients']; contracts: WorkspaceData['contracts']; accesses: WorkspaceData['clientAccess']; onCreate: (kind: FormKind) => void }) {
  return <div className="section-stack"><div className="panel table-panel"><div className="table-toolbar"><div><h2>Directorio de clientes</h2><p>{rows.length} relaciones registradas</p></div><button className="primary-button" onClick={() => onCreate('client')}><Plus size={16} />Nuevo cliente</button></div>{rows.length === 0 ? <EmptyState title="Todavía no hay clientes" description="Creá una ficha centralizada para dar seguimiento a contactos y organizaciones." action={<button className="primary-button" onClick={() => onCreate('client')}><Plus size={16} />Agregar cliente</button>} /> : <div className="table-scroll"><table><thead><tr><th>CLIENTE</th><th>CONTACTO</th><th>RUBRO</th><th>CONTRATOS</th><th>ESTADO</th><th>ALTA</th></tr></thead><tbody>{rows.map((client) => <tr key={client.id}><td><div className="table-person"><span className="table-avatar">{client.name.slice(0, 1)}</span><span><strong>{client.company || client.name}</strong><small>{client.company ? client.name : 'Contacto principal'}</small></span></div></td><td><span>{client.email || '—'}</span><small className="cell-secondary">{client.phone || 'Sin teléfono'}</small></td><td>{client.industry || '—'}</td><td>{contracts.filter((contract) => contract.clientId === client.id).length}</td><td><span className="status-pill status-green"><span />{client.status === 'active' ? 'Activo' : client.status}</span></td><td>{dateLabel(client.createdAt)}</td></tr>)}</tbody></table></div>}</div><div className="panel table-panel"><div className="table-toolbar"><div><h2>Portal de clientes</h2><p>{accesses.length} cuentas habilitadas</p></div><button className="secondary-button" onClick={() => onCreate('clientAccess')} disabled={rows.length === 0}><Plus size={16} />Habilitar acceso</button></div>{accesses.length === 0 ? <EmptyState title="Ningún portal habilitado" description="Vinculá el correo del cliente. Cuando inicie sesión con esa cuenta, verá únicamente sus datos." /> : <div className="table-scroll"><table><thead><tr><th>CLIENTE</th><th>CORREO DE ACCESO</th><th>VINCULACIÓN</th><th>ESTADO</th></tr></thead><tbody>{accesses.map((access) => <tr key={access.id}><td>{rows.find((client) => client.id === access.clientId)?.company || 'Cliente'}</td><td>{access.email}</td><td>{access.userId ? 'Cuenta vinculada' : 'Pendiente de primer ingreso'}</td><td><span className="status-pill status-green"><span />{access.status}</span></td></tr>)}</tbody></table></div>}</div><div className="panel table-panel"><div className="table-toolbar"><div><h2>Contratos</h2><p>{contracts.length} acuerdos vinculados</p></div><button className="secondary-button" onClick={() => onCreate('contract')} disabled={rows.length === 0}><FileText size={16} />Nuevo contrato</button></div>{contracts.length === 0 ? <EmptyState title="Sin contratos registrados" description="Vinculá acuerdos comerciales a clientes y proyectos para centralizar su vigencia." /> : <div className="table-scroll"><table><thead><tr><th>NÚMERO</th><th>CLIENTE</th><th>CONTRATO</th><th>VIGENCIA</th><th>IMPORTE</th><th>ESTADO</th></tr></thead><tbody>{contracts.map((contract) => <tr key={contract.id}><td><strong className="ticket-id">{contract.number}</strong></td><td>{contract.clientName}</td><td><strong>{contract.title}</strong></td><td>{dateLabel(contract.startDate)} – {dateLabel(contract.endDate)}</td><td>{currency(contract.amount)}</td><td><span className="status-pill status-blue"><span />{contract.status}</span></td></tr>)}</tbody></table></div>}</div></div>
}

function ProjectsSection({ data, onCreate, onTaskStatus }: { data: WorkspaceData; onCreate: (kind: FormKind) => void; onTaskStatus: (id: string, status: string) => void }) {
  return <div className="section-stack"><div className="section-toolbar"><div className="section-stat"><strong>{data.projects.length}</strong><span>proyectos en el workspace</span></div><div className="toolbar-actions"><button className="secondary-button" onClick={() => onCreate('task')} disabled={data.projects.length === 0}><ListTodo size={16} />Nueva tarea</button><button className="primary-button" onClick={() => onCreate('project')}><Plus size={17} />Nuevo proyecto</button></div></div>{data.projects.length === 0 ? <div className="panel"><EmptyState title="Todavía no hay proyectos" description="Convertí una venta en una entrega organizada con responsable, presupuesto y fecha objetivo." action={<button className="primary-button" onClick={() => onCreate('project')}><Plus size={16} />Crear proyecto</button>} /></div> : <><div className="project-grid">{data.projects.map((project) => { const projectItems = data.projectTasks.filter((task) => task.projectId === project.id); const completed = projectItems.filter((task) => task.status === 'Completada').length; const calculatedProgress = projectItems.length ? Math.round(completed / projectItems.length * 100) : project.progress; return <article className="panel project-card" key={project.id}><div className="project-card-head"><span className="project-symbol"><FolderKanban size={18} /></span><span className={`status-pill ${project.status === 'Finalizado' ? 'status-green' : 'status-blue'}`}><span />{project.status}</span></div><p className="project-client">{project.clientName}</p><h3>{project.name}</h3><p className="project-description">{project.description || 'Sin descripción agregada.'}</p><div className="project-progress-label"><span>{completed}/{projectItems.length} tareas</span><strong>{calculatedProgress}%</strong></div><div className="progress-track"><span style={{ width: `${calculatedProgress}%` }} /></div><div className="project-card-footer"><span><Users size={14} />{project.owner || 'Sin responsable'}</span><span><CalendarDays size={14} />{dateLabel(project.dueDate)}</span><strong>{currency(project.budget)}</strong></div></article>})}</div><div className="panel table-panel"><div className="table-toolbar"><div><h2>Tareas e hitos</h2><p>{data.projectTasks.length} entregables registrados · cronograma operativo</p></div><button className="secondary-button" onClick={() => onCreate('task')}><Plus size={16} />Agregar tarea</button></div>{data.projectTasks.length === 0 ? <EmptyState title="Sin tareas planificadas" description="Desglosá cada proyecto en entregables, responsables, fechas y horas estimadas." /> : <div className="table-scroll"><table><thead><tr><th>PROYECTO</th><th>TAREA</th><th>RESPONSABLE</th><th>PRIORIDAD</th><th>PERÍODO</th><th>HORAS</th><th>ESTADO</th></tr></thead><tbody>{data.projectTasks.map((task) => <tr key={task.id}><td>{data.projects.find((project) => project.id === task.projectId)?.name || 'Proyecto'}</td><td><strong>{task.title}</strong><small>{task.type}</small></td><td>{task.assignee || 'Sin asignar'}</td><td><span className={`priority-pill priority-${task.priority.toLowerCase()}`}>{task.priority}</span></td><td>{dateLabel(task.startDate)} – {dateLabel(task.dueDate)}</td><td>{task.actualHours}/{task.estimatedHours} h</td><td><select className="status-select" aria-label={`Estado de ${task.title}`} value={task.status} onChange={(event) => onTaskStatus(task.id, event.target.value)}><option>Pendiente</option><option>En curso</option><option>Bloqueada</option><option>Completada</option></select></td></tr>)}</tbody></table></div>}</div></>}</div>
}

function DevelopmentsSection({ data, onCreate }: { data: WorkspaceData; onCreate: () => void }) {
  return <div className="panel table-panel">
    <div className="table-toolbar"><div><h2>Productos y desarrollos</h2><p>{data.developments.length} iniciativas técnicas registradas</p></div><button className="primary-button" onClick={onCreate}><Plus size={16} />Nuevo desarrollo</button></div>
    {data.developments.length === 0 ? <EmptyState title="Sin desarrollos registrados" description="Centralizá repositorios, versiones, entornos y responsables técnicos." action={<button className="primary-button" onClick={onCreate}><Plus size={16} />Registrar desarrollo</button>} /> :
      <div className="table-scroll"><table><thead><tr><th>DESARROLLO</th><th>PROYECTO</th><th>ENTORNO</th><th>VERSIÓN</th><th>REPOSITORIO</th><th>ESTADO</th></tr></thead><tbody>{data.developments.map((item) => <tr key={item.id}><td><strong>{item.name}</strong><small>{item.owner || 'Sin responsable'}</small></td><td>{item.projectName || 'Interno'}</td><td>{item.environment}</td><td><span className="code-pill">{item.version}</span></td><td>{item.repositoryUrl ? <a className="table-link" href={item.repositoryUrl} target="_blank" rel="noreferrer">{item.branch} ↗</a> : 'Sin conectar'}</td><td><span className="status-pill status-blue"><span />{item.status}</span></td></tr>)}</tbody></table></div>}
  </div>
}

function SupportSection({ data, onCreate }: { data: WorkspaceData; onCreate: () => void }) {
  return <div className="section-stack"><div className="panel table-panel"><div className="table-toolbar"><div><h2>Mesa de ayuda</h2><p>{data.metrics.openTickets} solicitudes abiertas</p></div><button className="primary-button" onClick={onCreate}><Plus size={16} />Crear ticket</button></div>{data.tickets.length === 0 ? <EmptyState title="La mesa de ayuda está despejada" description="Los tickets que ingresen desde el equipo o los clientes aparecerán acá con su prioridad y responsable." action={<button className="primary-button" onClick={onCreate}><Plus size={16} />Abrir ticket</button>} /> : <div className="table-scroll"><table><thead><tr><th>TICKET</th><th>CLIENTE</th><th>ASUNTO</th><th>PRIORIDAD</th><th>ESTADO</th><th>FECHA</th></tr></thead><tbody>{data.tickets.map((ticket) => <tr key={ticket.id}><td><strong className="ticket-id">{ticket.ticketNumber}</strong></td><td>{ticket.clientName}</td><td><strong>{ticket.subject}</strong><small className="cell-secondary">{ticket.category}</small></td><td><span className={`priority-pill priority-${ticket.priority.toLowerCase()}`}>{ticket.priority}</span></td><td><span className={`status-pill ${ticket.status === 'Resuelto' || ticket.status === 'Cerrado' ? 'status-green' : 'status-amber'}`}><span />{ticket.status}</span></td><td>{dateLabel(ticket.createdAt)}</td></tr>)}</tbody></table></div>}</div><div className="panel table-panel"><div className="table-toolbar"><div><h2>Solicitudes del portal</h2><p>{data.portalRequests.filter((request) => request.status !== 'Resuelta').length} pendientes de atención</p></div></div>{data.portalRequests.length === 0 ? <EmptyState title="Sin solicitudes del portal" description="Los cambios, consultas y comprobantes enviados por clientes aparecerán acá." /> : <div className="table-scroll"><table><thead><tr><th>CLIENTE</th><th>TIPO</th><th>ASUNTO</th><th>DETALLE / ADJUNTO</th><th>FECHA</th><th>ESTADO</th></tr></thead><tbody>{data.portalRequests.map((request) => <tr key={request.id}><td>{data.clients.find((client) => client.id === request.clientId)?.company || 'Cliente'}</td><td>{request.type}</td><td><strong>{request.title}</strong></td><td>{request.description}<small>{request.attachmentReference || 'Sin referencia adjunta'}</small></td><td>{dateLabel(request.createdAt)}</td><td><span className="status-pill status-amber">{request.status}</span></td></tr>)}</tbody></table></div>}</div></div>
}

function FinanceSection({ data, onCreate, onStatus }: { data: WorkspaceData; onCreate: (kind: FormKind) => void; onStatus: (id: string, status: string) => void }) {
  return <div className="section-stack">
    <section className="finance-summary-grid"><div className="panel finance-summary-card"><span>Cobrado</span><strong>{currency(data.metrics.collected)}</strong><small><ArrowDownLeft size={13} /> Ingresos pagados</small></div><div className="panel finance-summary-card"><span>Cuentas por pagar</span><strong>{currency(data.metrics.expenses)}</strong><small><CreditCard size={13} /> Egresos registrados</small></div><div className="panel finance-summary-card"><span>Resultado operativo</span><strong className={data.metrics.operatingResult < 0 ? 'negative-value' : ''}>{currency(data.metrics.operatingResult)}</strong><small><Activity size={13} /> Cobrado menos egresos</small></div></section>
    <div className="panel table-panel"><div className="table-toolbar"><div><h2>Ingresos y cuentas por cobrar</h2><p>{currency(data.metrics.receivables)} pendientes</p></div><button className="primary-button" onClick={() => onCreate('invoice')}><Plus size={16} />Nuevo ingreso</button></div>{data.invoices.length === 0 ? <EmptyState title="Sin ingresos registrados todavía" description="Registrá un ingreso para empezar a consultar lo cobrado y las cuentas pendientes." /> : <div className="table-scroll"><table><thead><tr><th>CLIENTE</th><th>CONCEPTO</th><th>VENCIMIENTO</th><th>IMPORTE</th><th>ESTADO</th></tr></thead><tbody>{data.invoices.map((invoice) => <tr key={invoice.id}><td><strong>{invoice.clientName}</strong></td><td>{invoice.description}</td><td>{dateLabel(invoice.dueDate)}</td><td><strong>{currency(invoice.amount)}</strong></td><td><select className="status-select" aria-label={`Estado del ingreso de ${invoice.clientName}`} value={invoice.status} onChange={(event) => onStatus(invoice.id, event.target.value)}><option>Pendiente</option><option>Pagada</option><option>Vencida</option></select></td></tr>)}</tbody></table></div>}</div>
    <div className="panel table-panel"><div className="table-toolbar"><div><h2>Egresos y cuentas por pagar</h2><p>{data.expenses.length} movimientos registrados</p></div><button className="secondary-button" onClick={() => onCreate('expense')}><Plus size={16} />Nuevo egreso</button></div>{data.expenses.length === 0 ? <EmptyState title="Sin egresos registrados" description="Agregá proveedores, vencimientos e importes para medir el resultado operativo." /> : <div className="table-scroll"><table><thead><tr><th>PROVEEDOR</th><th>CONCEPTO</th><th>CATEGORÍA</th><th>VENCIMIENTO</th><th>IMPORTE</th><th>ESTADO</th></tr></thead><tbody>{data.expenses.map((expense) => <tr key={expense.id}><td><strong>{expense.supplier}</strong></td><td>{expense.description}</td><td>{expense.category}</td><td>{dateLabel(expense.dueDate)}</td><td><strong>{currency(expense.amount)}</strong></td><td><span className="status-pill status-amber"><span />{expense.status}</span></td></tr>)}</tbody></table></div>}</div>
  </div>
}

function BudgetsSection({ data, onCreate }: { data: WorkspaceData; onCreate: () => void }) {
  return <div className="panel table-panel"><div className="table-toolbar"><div><h2>Presupuesto y ejecución</h2><p>{data.budgets.length} líneas de planificación</p></div><button className="primary-button" onClick={onCreate}><Plus size={16} />Nuevo presupuesto</button></div>{data.budgets.length === 0 ? <EmptyState title="Todavía no hay presupuestos" description="Definí importes aprobados por período, área y categoría para controlar las desviaciones." action={<button className="primary-button" onClick={onCreate}><Plus size={16} />Crear presupuesto</button>} /> : <div className="table-scroll"><table><thead><tr><th>PRESUPUESTO</th><th>PERÍODO</th><th>ÁREA</th><th>CATEGORÍA</th><th>APROBADO</th><th>EJECUTADO</th><th>DESVIACIÓN</th></tr></thead><tbody>{data.budgets.map((item) => { const deviation = Number(item.executedAmount) - Number(item.approvedAmount); return <tr key={item.id}><td><strong>{item.name}</strong></td><td>{item.period}</td><td>{item.department}</td><td>{item.category}</td><td>{currency(item.approvedAmount)}</td><td>{currency(item.executedAmount)}</td><td><span className={`status-pill ${deviation > 0 ? 'status-amber' : 'status-green'}`}>{currency(deviation)}</span></td></tr> })}</tbody></table></div>}</div>
}

function PurchasesSection({ data, onCreate }: { data: WorkspaceData; onCreate: (kind: FormKind) => void }) {
  return <div className="section-stack"><div className="panel table-panel"><div className="table-toolbar"><div><h2>Proveedores</h2><p>{data.vendors.length} proveedores registrados</p></div><button className="primary-button" onClick={() => onCreate('vendor')}><Plus size={16} />Nuevo proveedor</button></div>{data.vendors.length === 0 ? <EmptyState title="Sin proveedores todavía" description="Creá un directorio central para compras, cotizaciones y cuentas por pagar." /> : <div className="table-scroll"><table><thead><tr><th>PROVEEDOR</th><th>CATEGORÍA</th><th>CONTACTO</th><th>CUIT</th><th>ESTADO</th></tr></thead><tbody>{data.vendors.map((vendor) => <tr key={vendor.id}><td><strong>{vendor.name}</strong></td><td>{vendor.category}</td><td>{vendor.contactName || vendor.email || vendor.phone || '—'}</td><td>{vendor.taxId || '—'}</td><td><span className="status-pill status-green"><span />{vendor.status}</span></td></tr>)}</tbody></table></div>}</div><div className="panel purchase-next"><div><div className="eyebrow">CIRCUITO DE COMPRAS</div><h2>Cuentas por pagar conectadas</h2><p>Registrá egresos contra proveedores para que queden reflejados automáticamente en Finanzas.</p></div><button className="secondary-button" onClick={() => onCreate('expense')}><Plus size={16} />Nueva cuenta por pagar</button></div></div>
}

function InventorySection({ data, onCreate, onRefresh }: { data: WorkspaceData; onCreate: () => void; onRefresh: () => Promise<void> }) {
  const [scanOpen, setScanOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [notice, setNotice] = useState('')
  async function changeStock(id: string, delta: number) {
    try {
      await updateProductStock(id, delta)
      await onRefresh()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'No se pudo actualizar el stock.')
    }
  }
  const lowStock = data.products.filter((product) => product.stock <= product.minimumStock).length
  return <div className="section-stack">
    {notice && <div className="notice-banner" role="alert">{notice}<button aria-label="Cerrar aviso" onClick={() => setNotice('')}>×</button></div>}
    <section className="finance-summary-grid"><div className="panel finance-summary-card"><span>Productos</span><strong>{data.products.length}</strong><small><Boxes size={13} /> códigos registrados</small></div><div className="panel finance-summary-card"><span>Stock total</span><strong>{data.products.reduce((sum, product) => sum + product.stock, 0)}</strong><small><FolderKanban size={13} /> unidades disponibles</small></div><div className="panel finance-summary-card"><span>Stock bajo</span><strong className={lowStock ? 'negative-value' : ''}>{lowStock}</strong><small><Bell size={13} /> requiere reposición</small></div></section>
    <div className="panel table-panel"><div className="table-toolbar"><div><h2>Productos escaneables</h2><p>Escaneá, consultá stock o incorporá productos nuevos</p></div><div className="toolbar-actions"><button className="secondary-button" onClick={() => setImportOpen(true)}><FileText size={16} />Importar Excel</button><button className="primary-button" onClick={() => setScanOpen(true)}><Search size={16} />Escanear código</button></div></div>{data.products.length === 0 ? <EmptyState title="Inventario listo para escanear" description="Usá la cámara para leer un código de barras o QR, o importá todo tu inventario desde Excel." action={<button className="primary-button" onClick={() => setScanOpen(true)}><Search size={16} />Abrir escáner</button>} /> : <div className="table-scroll"><table><thead><tr><th>PRODUCTO</th><th>CÓDIGO</th><th>CATEGORÍA</th><th>STOCK</th><th>AJUSTAR</th><th>ORIGEN</th></tr></thead><tbody>{data.products.map((product) => <tr key={product.id}><td><div className="table-person"><span className="table-avatar">{product.name.slice(0, 1)}</span><span><strong>{product.name}</strong><small>{product.brand || 'Sin marca'}</small></span></div></td><td><span className="code-pill">{product.code}</span></td><td>{product.category}</td><td><span className={`status-pill ${product.stock <= product.minimumStock ? 'status-amber' : 'status-green'}`}><span />{product.stock} {product.unit}</span></td><td><div className="stock-actions"><button className="secondary-button" onClick={() => changeStock(product.id, -1)} disabled={product.stock === 0}>−1</button><button className="primary-button" onClick={() => changeStock(product.id, 1)}>+1</button></div></td><td>{product.source}</td></tr>)}</tbody></table></div>}</div>
    <div className="panel table-panel"><div className="table-toolbar"><div><h2>Activos de la empresa</h2><p>{data.assets.length} bienes valorizados en {currency(data.assets.reduce((sum, item) => sum + Number(item.purchaseValue), 0))}</p></div><button className="secondary-button" onClick={onCreate}><Plus size={16} />Nuevo activo</button></div>{data.assets.length === 0 ? <EmptyState title="Sin activos registrados" description="Equipos, licencias, muebles y otros bienes se administran separados de los productos comerciales." /> : <div className="table-scroll"><table><thead><tr><th>ACTIVO</th><th>CATEGORÍA</th><th>SERIE</th><th>UBICACIÓN</th><th>RESPONSABLE</th><th>VALOR</th><th>ESTADO</th></tr></thead><tbody>{data.assets.map((asset) => <tr key={asset.id}><td><strong>{asset.code}</strong><small>{asset.name}</small></td><td>{asset.category}</td><td>{asset.serialNumber || '—'}</td><td>{asset.location || '—'}</td><td>{asset.assignee || 'Sin asignar'}</td><td>{currency(asset.purchaseValue)}</td><td><span className="status-pill status-blue"><span />{asset.status}</span></td></tr>)}</tbody></table></div>}</div>
    {scanOpen && <ProductScanner onClose={() => setScanOpen(false)} onRefresh={onRefresh} />}
    {importOpen && <ProductImporter onClose={() => setImportOpen(false)} onRefresh={onRefresh} />}
  </div>
}

function ProductImporter({ onClose, onRefresh }: { onClose: () => void; onRefresh: () => Promise<void> }) {
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [fileName, setFileName] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  function downloadTemplate() {
    const sheet = XLSX.utils.json_to_sheet([
      { codigo: '7791234567890', nombre: 'Papas fritas clásicas', marca: 'Ejemplo', categoria: 'Snacks', unidad: 'unidad', stock: 12, stock_minimo: 3 },
    ])
    const book = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(book, sheet, 'Productos')
    XLSX.writeFile(book, 'plantilla-productos-nexora.xlsx')
  }

  async function readFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setBusy(true)
    setMessage('')
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', raw: false })
      const worksheet = workbook.Sheets[workbook.SheetNames[0]]
      const parsed = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: '' })
      setRows(parsed)
      setFileName(file.name)
      if (!parsed.length) setMessage('La primera hoja no contiene productos.')
    } catch {
      setMessage('No pudimos leer el archivo. Usá XLSX, XLS o CSV.')
    } finally {
      setBusy(false)
    }
  }

  async function confirm() {
    setBusy(true)
    setMessage('')
    try {
      const result = await importProducts(rows)
      await onRefresh()
      setMessage(`${result.created} productos creados y ${result.updated} actualizados (${result.total} procesados).`)
      setRows([])
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo importar el archivo.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="record-modal scanner-modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><div className="eyebrow">INVENTARIO · IMPORTACIÓN</div><h2>Importar productos</h2><p>Los códigos existentes se actualizarán; los nuevos se crearán.</p></div><button className="icon-button" aria-label="Cerrar" onClick={onClose}><X size={18} /></button></div><div className="import-body"><button className="secondary-button" onClick={downloadTemplate}><FileText size={16} />Descargar plantilla Excel</button><label className="file-drop"><ArrowUpRight size={25} /><strong>{fileName || 'Seleccioná un Excel o CSV'}</strong><span>Primera hoja · máximo 5.000 productos</span><input type="file" accept=".xlsx,.xls,.csv" onChange={readFile} /></label><div className="import-columns"><strong>Columnas admitidas</strong><p><code>codigo</code>, <code>nombre</code>, <code>marca</code>, <code>categoria</code>, <code>unidad</code>, <code>stock</code>, <code>stock_minimo</code>, <code>origen</code>.</p></div>{rows.length > 0 && <div className="scanner-message"><strong>{rows.length} productos detectados.</strong> Se previsualizan los primeros 3:</div>}{rows.length > 0 && <div className="import-preview">{rows.slice(0, 3).map((row, index) => <div key={index}>{Object.entries(row).slice(0, 7).map(([key, value]) => <span key={key}><small>{key}</small>{String(value || '—')}</span>)}</div>)}</div>}{message && <div className="scanner-message" role="status">{message}</div>}</div><div className="modal-footer"><button className="secondary-button" onClick={onClose}>Cerrar</button><button className="primary-button" disabled={busy || rows.length === 0} onClick={confirm}>{busy ? 'Procesando…' : `Importar ${rows.length || ''} productos`} <ArrowUpRight size={15} /></button></div></section></div>
}

type ProductSuggestion = { code: string; name: string; brand: string; category: string; source: string }
function ProductScanner({ onClose, onRefresh }: { onClose: () => void; onRefresh: () => Promise<void> }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const scannerControlsRef = useRef<{ stop: () => void } | null>(null)
  const [code, setCode] = useState('')
  const [camera, setCamera] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [product, setProduct] = useState<WorkspaceData['products'][number] | null>(null)
  const [suggestion, setSuggestion] = useState<ProductSuggestion | null>(null)

  async function stopCamera() {
    scannerControlsRef.current?.stop()
    scannerControlsRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setCamera(false)
  }

  useEffect(() => () => {
    scannerControlsRef.current?.stop()
    streamRef.current?.getTracks().forEach((track) => track.stop())
  }, [])

  async function startCamera() {
    setMessage('')
    if (!window.isSecureContext) {
      setMessage('La cámara solo está disponible en HTTPS o localhost. Abrí Nexora en una conexión segura.')
      return
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage('Tu navegador no permite acceder a la cámara. Podés ingresar el código manualmente.')
      return
    }
    try {
      setMessage('El navegador te solicitará permiso para usar la cámara.')
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      streamRef.current = stream
      if (!videoRef.current) {
        await stopCamera()
        return
      }
      videoRef.current.srcObject = stream
      await videoRef.current.play()
      setCamera(true)
      setMessage('Cámara habilitada. Mantené el código nítido, bien enfocado y dentro del recuadro.')
      const reader = new BrowserMultiFormatReader()
      scannerControlsRef.current = await reader.decodeFromStream(stream, videoRef.current, (result) => {
        if (!result) return
        const rawValue = result.getText().trim()
        if (!rawValue) return
        setCode(rawValue)
        void stopCamera()
        void searchCode(rawValue)
      })
    } catch (error) {
      await stopCamera()
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        setMessage('Acceso a la cámara bloqueado. Permitilo desde el candado o los permisos del sitio y volvés a activarla.')
      } else if (error instanceof DOMException && error.name === 'NotFoundError') {
        setMessage('No encontramos una cámara disponible en este dispositivo.')
      } else if (error instanceof DOMException && error.name === 'NotReadableError') {
        setMessage('La cámara está siendo usada por otra aplicación. Cerrala e intentá nuevamente.')
      } else {
        setMessage('No pudimos acceder a la cámara. Revisá los permisos del sitio o ingresá el código manualmente.')
      }
    }
  }

  async function searchCode(value = code) {
    if (!value.trim()) {
      setMessage('Ingresá o escaneá un código.')
      return
    }
    setBusy(true)
    setMessage('')
    setProduct(null)
    setSuggestion(null)
    try {
      const result = await findProductByCode(value.trim())
      setProduct(result.product)
      setSuggestion(result.suggestion)
      if (!result.product && !result.suggestion) setMessage('Código sin coincidencias en la nube. Completá los datos para crear el producto.')
      if (result.product) setMessage(`Producto encontrado con ${result.product.stock} ${result.product.unit} en stock.`)
      if (result.suggestion) setMessage('Producto reconocido. Revisá los datos y confirmá el alta.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo buscar el código.')
      setSuggestion({ code: value.trim(), name: '', brand: '', category: 'General', source: 'manual' })
    } finally {
      setBusy(false)
    }
  }

  async function addStock(quantity: number) {
    if (!product) return
    setBusy(true)
    try {
      await updateProductStock(product.id, quantity)
      await onRefresh()
      const next = { ...product, stock: product.stock + quantity }
      setProduct(next)
      setMessage(`Stock actualizado: ${next.stock} ${next.unit}.`)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo actualizar el stock.')
    } finally {
      setBusy(false)
    }
  }

  async function createProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    try {
      await createRecord('product', Object.fromEntries(new FormData(event.currentTarget).entries()))
      await onRefresh()
      setMessage('Producto creado. Ahora podés escanearlo nuevamente para consultar o actualizar su stock.')
      setSuggestion(null)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo crear el producto.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) { void stopCamera(); onClose() } }}><section className="record-modal scanner-modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><div className="eyebrow">INVENTARIO · CÓDIGOS</div><h2>Escanear producto</h2><p>Al activar la cámara, el navegador te pedirá permiso.</p></div><button className="icon-button" aria-label="Cerrar" onClick={() => { void stopCamera(); onClose() }}><X size={18} /></button></div><div className="scanner-body"><div className={`camera-frame${camera ? ' active' : ''}`}><video ref={videoRef} playsInline muted />{!camera && <div><Search size={26} /><span>Al tocar “Activar cámara” aparecerá la solicitud de permiso</span></div>}<span className="scan-guide" /></div><div className="scanner-controls"><button className="secondary-button" onClick={camera ? stopCamera : startCamera}>{camera ? 'Detener cámara' : 'Activar cámara'}</button><div className="manual-code"><input value={code} onChange={(event) => setCode(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && void searchCode()} placeholder="Código de barras o QR" inputMode="numeric" /><button className="primary-button" disabled={busy} onClick={() => searchCode()}>Buscar</button></div></div>{message && <div className="scanner-message" role="status">{message}</div>}
      {product && <div className="found-product"><div><strong>{product.name}</strong><small>{product.brand || 'Sin marca'} · {product.code}</small></div><span><b>{product.stock}</b> {product.unit}</span><div className="stock-actions"><button className="secondary-button" disabled={busy || product.stock === 0} onClick={() => addStock(-1)}>−1</button><button className="primary-button" disabled={busy} onClick={() => addStock(1)}>+1</button></div></div>}
      {!product && !suggestion && code.trim() && !busy && <button className="secondary-button scanner-create" onClick={() => setSuggestion({ code: code.trim(), name: '', brand: '', category: 'General', source: 'manual' })}><Plus size={15} />Crear este producto</button>}
      {suggestion && <form className="product-create-form" onSubmit={createProduct}><div className="modal-fields"><label className="form-field"><span>Código *</span><input name="code" value={suggestion.code} readOnly required /></label><label className="form-field"><span>Nombre *</span><input name="name" defaultValue={suggestion.name} required autoFocus /></label><label className="form-field"><span>Marca</span><input name="brand" defaultValue={suggestion.brand} /></label><label className="form-field"><span>Categoría</span><input name="category" defaultValue={suggestion.category} /></label><label className="form-field"><span>Unidad</span><input name="unit" defaultValue="unidad" /></label><label className="form-field"><span>Stock inicial</span><input name="stock" type="number" min="0" defaultValue="1" required /></label><label className="form-field"><span>Stock mínimo</span><input name="minimumStock" type="number" min="0" defaultValue="0" required /></label><input name="source" type="hidden" value={suggestion.source} /></div><div className="modal-footer"><button type="button" className="secondary-button" onClick={() => setSuggestion(null)}>Volver</button><button type="submit" className="primary-button" disabled={busy}>{busy ? 'Guardando…' : 'Crear producto'} <ArrowRight size={15} /></button></div></form>}
    </div></section></div>
}

function TeamSection({ data, onCreate, onLeaveStatus }: { data: WorkspaceData; onCreate: (kind: FormKind) => void; onLeaveStatus: (id: string, status: string) => void }) {
  const user = data.user
  if (!data.canManageTeam) return <div className="panel team-note"><h2>Acceso restringido</h2><p>Los legajos y solicitudes de licencias están disponibles solo para responsables del workspace.</p></div>
  return <div className="section-stack team-grid">
    <div className="panel profile-panel"><div className="profile-avatar">{user?.name?.slice(0, 1).toUpperCase() || 'N'}</div><div><div className="eyebrow">PERFIL ACTIVO</div><h2>{user?.name || 'Usuario'}</h2><p>{user?.email}</p></div><span className="status-pill status-green"><span />Sesión protegida</span></div>
    <div className="team-hr-grid">
      <div className="panel table-panel"><div className="table-toolbar"><div><h2>Legajos del equipo</h2><p>{data.employees.length} personas · información laboral básica</p></div><button className="primary-button" onClick={() => onCreate('employee')}><Plus size={16} />Agregar persona</button></div>
        {data.employees.length === 0 ? <EmptyState title="Todavía no hay legajos" description="Incorporá a las personas de Nexora para organizar áreas, roles y fechas de ingreso." action={<button className="primary-button" onClick={() => onCreate('employee')}><Plus size={16} />Crear primer legajo</button>} /> : <div className="table-scroll"><table><thead><tr><th>PERSONA</th><th>ÁREA Y PUESTO</th><th>MODALIDAD</th><th>INGRESO</th><th>ESTADO</th></tr></thead><tbody>{data.employees.map((employee) => <tr key={employee.id}><td><div className="table-person"><span className="table-avatar">{employee.fullName.slice(0, 1)}</span><span><strong>{employee.fullName}</strong><small>{employee.email || 'Sin correo'}</small></span></div></td><td><strong>{employee.department}</strong><small className="cell-secondary">{employee.jobTitle}</small></td><td>{employee.employmentType}</td><td>{dateLabel(employee.startDate)}</td><td><span className="status-pill status-green"><span />{employee.status}</span></td></tr>)}</tbody></table></div>}
      </div>
      <div className="panel table-panel"><div className="table-toolbar"><div><h2>Vacaciones y licencias</h2><p>{data.leaveRequests.filter((item) => item.status === 'Pendiente').length} solicitudes pendientes</p></div><button className="primary-button" onClick={() => onCreate('leave')} disabled={data.employees.length === 0}><Plus size={16} />Nueva solicitud</button></div>
        {data.leaveRequests.length === 0 ? <EmptyState title="Sin solicitudes todavía" description={data.employees.length ? 'Registrá una licencia para iniciar el seguimiento y aprobación.' : 'Primero agregá una persona al equipo.'} /> : <div className="table-scroll"><table><thead><tr><th>PERSONA</th><th>TIPO</th><th>PERÍODO</th><th>ESTADO</th><th>REVISIÓN</th></tr></thead><tbody>{data.leaveRequests.map((request) => <tr key={request.id}><td><strong>{request.employeeName}</strong><small className="cell-secondary">{request.reason || 'Sin observaciones'}</small></td><td>{request.leaveType}</td><td>{dateLabel(request.startDate)} – {dateLabel(request.endDate)}</td><td><span className={`status-pill ${request.status === 'Aprobada' ? 'status-green' : request.status === 'Pendiente' ? 'status-amber' : 'status-blue'}`}><span />{request.status}</span></td><td>{request.status === 'Pendiente' ? <div className="leave-actions"><button className="secondary-button" onClick={() => onLeaveStatus(request.id, 'Rechazada')}>Rechazar</button><button className="primary-button" onClick={() => onLeaveStatus(request.id, 'Aprobada')}>Aprobar</button></div> : <span className="cell-secondary">{request.reviewedAt ? dateLabel(request.reviewedAt) : '—'}</span>}</td></tr>)}</tbody></table></div>}
      </div>
    </div>
    <div className="panel team-note"><div className="panel-heading"><div><h2>Privacidad de RR. HH.</h2><p>Acceso limitado al rol administrador</p></div><Users size={18} /></div><p>Los legajos y las licencias se guardan por workspace y solo se consultan desde acciones de servidor con rol de administración. Las liquidaciones laborales y los datos salariales no se calculan en esta etapa.</p><div className="security-note"><LockKeyholeIcon /> No se almacenan sueldos ni documentación sensible en este módulo inicial.</div></div>
  </div>
}

function AutomationSection() {
  return <div className="automation-layout"><div className="automation-intro"><span className="automation-emblem"><Sparkles size={22} /></span><div className="eyebrow">CENTRO DE AUTOMATIZACIÓN</div><h2>Menos tareas repetidas.<br />Más tiempo para crecer.</h2><p>Prepará flujos que conecten las operaciones de Nexora. Cada automatización se activa solo cuando sus integraciones y permisos estén configurados.</p></div><div className="automation-cards"><article className="panel automation-card"><span className="automation-card-icon blue"><Bell size={17} /></span><div><h3>Recordatorios de cobro</h3><p>Avisos automáticos antes y después del vencimiento.</p></div><span className="coming-soon">CONFIGURACIÓN PENDIENTE</span></article><article className="panel automation-card"><span className="automation-card-icon violet"><Activity size={17} /></span><div><h3>Seguimiento comercial</h3><p>Próximos pasos cuando una oportunidad cambia de etapa.</p></div><span className="coming-soon">CONFIGURACIÓN PENDIENTE</span></article><article className="panel automation-card"><span className="automation-card-icon green"><FolderKanban size={17} /></span><div><h3>Alertas de proyectos</h3><p>Recordatorios al equipo sobre fechas e hitos clave.</p></div><span className="coming-soon">CONFIGURACIÓN PENDIENTE</span></article><div className="integration-note"><Sparkles size={16} /><span>Las conexiones de WhatsApp, correo y n8n se habilitarán al registrar las credenciales del servicio.</span></div></div></div>
}

function LockKeyholeIcon() { return <Settings2 size={15} /> }

function EmptyState({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return <div className="empty-state"><span className="empty-icon"><ListTodo size={20} /></span><h3>{title}</h3><p>{description}</p>{action}</div>
}

const forms: Record<FormKind, { title: string; description: string; fields: { name: string; label: string; placeholder?: string; type?: string; required?: boolean; options?: string[] }[] }> = {
  client: { title: 'Nuevo cliente', description: 'Agregá una persona u organización al directorio.', fields: [{ name: 'name', label: 'Nombre del contacto', required: true }, { name: 'company', label: 'Empresa', placeholder: 'Razón social o nombre comercial' }, { name: 'email', label: 'Correo electrónico', type: 'email' }, { name: 'phone', label: 'Teléfono' }, { name: 'industry', label: 'Rubro' }, { name: 'taxId', label: 'CUIT' }] },
  clientAccess: { title: 'Habilitar portal', description: 'Asigná un correo para que el cliente acceda solo a su información.', fields: [{ name: 'clientId', label: 'Cliente', required: true }, { name: 'email', label: 'Correo autorizado', type: 'email', required: true }] },
  deal: { title: 'Nueva oportunidad', description: 'Registrá el prospecto y su próximo paso comercial.', fields: [{ name: 'clientName', label: 'Nombre del contacto', required: true }, { name: 'company', label: 'Empresa' }, { name: 'email', label: 'Correo', type: 'email' }, { name: 'service', label: 'Servicio de interés', required: true, placeholder: 'Ej. Automatización de procesos' }, { name: 'value', label: 'Valor estimado (ARS)', type: 'number', required: true }, { name: 'probability', label: 'Probabilidad (%)', type: 'number', placeholder: '10' }, { name: 'owner', label: 'Responsable comercial' }, { name: 'nextStep', label: 'Próximo paso' }] },
  quotation: { title: 'Nuevo presupuesto comercial', description: 'Definí una propuesta con impuestos y condiciones comerciales.', fields: [{ name: 'dealId', label: 'Oportunidad vinculada' }, { name: 'clientName', label: 'Nombre del cliente', required: true }, { name: 'company', label: 'Empresa' }, { name: 'service', label: 'Servicio', required: true }, { name: 'description', label: 'Descripción y alcance' }, { name: 'subtotal', label: 'Subtotal (ARS)', type: 'number', required: true }, { name: 'taxRate', label: 'Impuestos (%)', type: 'number', placeholder: '0' }, { name: 'validUntil', label: 'Válido hasta', type: 'date' }, { name: 'terms', label: 'Condiciones' }, { name: 'status', label: 'Estado', options: ['Borrador', 'Enviado', 'Aceptado', 'Rechazado', 'Revisión solicitada'] }] },
  project: { title: 'Nuevo proyecto', description: 'Definí el alcance inicial de una entrega.', fields: [{ name: 'name', label: 'Nombre del proyecto', required: true }, { name: 'clientName', label: 'Cliente', required: true }, { name: 'description', label: 'Descripción', placeholder: 'Objetivo o alcance inicial' }, { name: 'owner', label: 'Responsable' }, { name: 'priority', label: 'Prioridad', options: ['Baja', 'Media', 'Alta', 'Urgente'] }, { name: 'budget', label: 'Presupuesto (ARS)', type: 'number', required: true }, { name: 'dueDate', label: 'Fecha objetivo', type: 'date' }] },
  task: { title: 'Nueva tarea o hito', description: 'Planificá un entregable dentro de un proyecto.', fields: [{ name: 'projectId', label: 'Proyecto', required: true }, { name: 'title', label: 'Tarea', required: true }, { name: 'type', label: 'Tipo', options: ['Tarea', 'Subtarea', 'Hito', 'Entregable', 'Aprobación'] }, { name: 'assignee', label: 'Responsable' }, { name: 'priority', label: 'Prioridad', options: ['Baja', 'Media', 'Alta', 'Urgente'] }, { name: 'startDate', label: 'Inicio', type: 'date' }, { name: 'dueDate', label: 'Fecha objetivo', type: 'date' }, { name: 'estimatedHours', label: 'Horas estimadas', type: 'number', required: true }] },
  development: { title: 'Nuevo desarrollo', description: 'Registrá el producto técnico, su repositorio y entorno.', fields: [{ name: 'name', label: 'Nombre del desarrollo', required: true }, { name: 'projectName', label: 'Proyecto vinculado' }, { name: 'repositoryUrl', label: 'URL del repositorio', type: 'url' }, { name: 'branch', label: 'Rama', placeholder: 'main' }, { name: 'environment', label: 'Entorno', options: ['Desarrollo', 'Pruebas', 'Producción'] }, { name: 'version', label: 'Versión', placeholder: '0.1.0' }, { name: 'owner', label: 'Responsable técnico' }] },
  ticket: { title: 'Nuevo ticket', description: 'Creá una solicitud en la mesa de ayuda.', fields: [{ name: 'clientName', label: 'Cliente', required: true }, { name: 'subject', label: 'Asunto', required: true }, { name: 'category', label: 'Categoría', options: ['Consulta', 'Incidencia', 'Implementación', 'Facturación', 'Otro'] }, { name: 'priority', label: 'Prioridad', options: ['Baja', 'Normal', 'Alta', 'Urgente'] }, { name: 'assignee', label: 'Responsable' }] },
  invoice: { title: 'Registrar ingreso', description: 'Anotá un ingreso y su fecha de vencimiento.', fields: [{ name: 'clientName', label: 'Cliente', required: true }, { name: 'description', label: 'Concepto', required: true }, { name: 'amount', label: 'Importe (ARS)', type: 'number', required: true }, { name: 'dueDate', label: 'Vencimiento', type: 'date' }] },
  expense: { title: 'Registrar egreso', description: 'Creá una cuenta por pagar o un gasto realizado.', fields: [{ name: 'supplier', label: 'Proveedor', required: true }, { name: 'description', label: 'Concepto', required: true }, { name: 'category', label: 'Categoría', options: ['Alquiler', 'Sueldos', 'Software', 'Servicios', 'Marketing', 'Compras', 'Impuestos', 'Gastos generales'] }, { name: 'amount', label: 'Importe (ARS)', type: 'number', required: true }, { name: 'dueDate', label: 'Vencimiento', type: 'date' }, { name: 'status', label: 'Estado', options: ['Pendiente', 'Pagado', 'Vencido'] }] },
  budget: { title: 'Nuevo presupuesto', description: 'Planificá y controlá la ejecución de un área o categoría.', fields: [{ name: 'name', label: 'Nombre', required: true }, { name: 'period', label: 'Período', options: ['Mensual', 'Trimestral', 'Anual'] }, { name: 'department', label: 'Departamento', options: ['General', 'Dirección', 'Tecnología', 'Comercial', 'Implementación', 'Administración', 'Soporte', 'Operaciones'] }, { name: 'category', label: 'Categoría', options: ['Gastos generales', 'Tecnología', 'Personal', 'Marketing', 'Compras', 'Proyectos'] }, { name: 'approvedAmount', label: 'Importe aprobado (ARS)', type: 'number', required: true }, { name: 'executedAmount', label: 'Ejecutado (ARS)', type: 'number', required: true, placeholder: '0' }] },
  vendor: { title: 'Nuevo proveedor', description: 'Incorporá un proveedor al directorio de compras.', fields: [{ name: 'name', label: 'Proveedor', required: true }, { name: 'category', label: 'Categoría', required: true }, { name: 'contactName', label: 'Contacto' }, { name: 'email', label: 'Correo', type: 'email' }, { name: 'phone', label: 'Teléfono' }, { name: 'taxId', label: 'CUIT' }] },
  asset: { title: 'Nuevo activo', description: 'Registrá un equipo, licencia o bien de la empresa.', fields: [{ name: 'code', label: 'Código', placeholder: 'Se genera automáticamente' }, { name: 'name', label: 'Activo', required: true }, { name: 'category', label: 'Categoría', required: true, options: ['Computadora', 'Notebook', 'Monitor', 'Celular', 'Periférico', 'Licencia', 'Redes', 'Mobiliario'] }, { name: 'serialNumber', label: 'Número de serie' }, { name: 'purchaseValue', label: 'Valor de compra (ARS)', type: 'number', required: true }, { name: 'purchaseDate', label: 'Fecha de compra', type: 'date' }, { name: 'warrantyUntil', label: 'Garantía hasta', type: 'date' }, { name: 'location', label: 'Ubicación' }, { name: 'assignee', label: 'Responsable' }, { name: 'status', label: 'Estado', options: ['Disponible', 'Asignado', 'Mantenimiento', 'Baja'] }] },
  product: { title: 'Nuevo producto', description: 'Producto con código de barras o QR y control de stock.', fields: [] },
  contract: { title: 'Nuevo contrato', description: 'Vinculá las condiciones comerciales a un cliente y proyecto.', fields: [{ name: 'clientId', label: 'Cliente', required: true }, { name: 'projectId', label: 'Proyecto vinculado' }, { name: 'title', label: 'Título del contrato', required: true }, { name: 'amount', label: 'Importe total (ARS)', type: 'number', required: true }, { name: 'startDate', label: 'Inicio', type: 'date' }, { name: 'endDate', label: 'Finalización', type: 'date' }, { name: 'terms', label: 'Condiciones' }, { name: 'status', label: 'Estado', options: ['Borrador', 'Pendiente de firma', 'Vigente', 'Finalizado', 'Rescindido'] }] },
  employee: { title: 'Agregar persona', description: 'Creá un legajo con los datos laborales básicos.', fields: [{ name: 'fullName', label: 'Nombre y apellido', required: true }, { name: 'email', label: 'Correo laboral', type: 'email' }, { name: 'department', label: 'Área', required: true, options: ['Dirección', 'Tecnología', 'Comercial', 'Implementación', 'Administración', 'Soporte', 'Operaciones'] }, { name: 'jobTitle', label: 'Puesto', required: true }, { name: 'employmentType', label: 'Modalidad', options: ['Tiempo completo', 'Medio tiempo', 'Contratista', 'Pasantía'] }, { name: 'startDate', label: 'Fecha de ingreso', type: 'date' }] },
  leave: { title: 'Nueva solicitud de licencia', description: 'Registrá el período para revisión del responsable.', fields: [{ name: 'employeeId', label: 'Persona', required: true }, { name: 'leaveType', label: 'Tipo de licencia', required: true, options: ['Vacaciones', 'Enfermedad', 'Personal', 'Estudio', 'Otro'] }, { name: 'startDate', label: 'Desde', type: 'date', required: true }, { name: 'endDate', label: 'Hasta', type: 'date', required: true }, { name: 'reason', label: 'Observaciones' }] },
}

function RecordModal({ kind, busy, onClose, onSubmit, employees, projects, clients, deals }: { kind: FormKind; busy: boolean; onClose: () => void; onSubmit: (event: React.FormEvent<HTMLFormElement>) => void; employees: WorkspaceData['employees']; projects: WorkspaceData['projects']; clients: WorkspaceData['clients']; deals: WorkspaceData['deals'] }) {
  const form = forms[kind]
  const relationOptions: Record<string, { value: string; label: string }[]> = {
    employeeId: employees.map((employee) => ({ value: employee.id, label: employee.fullName })),
    projectId: projects.map((project) => ({ value: project.id, label: `${project.name} · ${project.clientName}` })),
    clientId: clients.map((client) => ({ value: client.id, label: client.company || client.name })),
    dealId: deals.map((deal) => ({ value: deal.id, label: `${deal.clientName} · ${deal.service}` })),
  }
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="record-modal" role="dialog" aria-modal="true" aria-labelledby="record-title"><div className="modal-heading"><div><div className="eyebrow">NEXORA OS · NUEVO REGISTRO</div><h2 id="record-title">{form.title}</h2><p>{form.description}</p></div><button className="icon-button" aria-label="Cerrar" onClick={onClose}><X size={18} /></button></div><form onSubmit={onSubmit}><div className="modal-fields">{form.fields.map((field) => <label className="form-field" key={field.name}><span>{field.label}{field.required && <em> *</em>}</span>{relationOptions[field.name] ? <select name={field.name} required={field.required} defaultValue=""><option value="">{field.required ? 'Seleccioná una opción' : 'Sin vincular'}</option>{relationOptions[field.name].map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select> : field.options ? <select name={field.name} defaultValue={field.options[0]}>{field.options.map((option) => <option key={option}>{option}</option>)}</select> : <input name={field.name} type={field.type || 'text'} required={field.required} placeholder={field.placeholder} min={field.type === 'number' ? 0 : undefined} step={field.type === 'number' ? '0.01' : undefined} />}</label>)}</div><div className="modal-footer"><button type="button" className="secondary-button" onClick={onClose}>Cancelar</button><button type="submit" className="primary-button" disabled={busy}>{busy ? 'Guardando…' : 'Guardar registro'} <ArrowRight size={15} /></button></div></form></section></div>
}
