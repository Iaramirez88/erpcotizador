"use client"

import { useEffect, useRef, useState } from "react"
import type { CSSProperties } from "react"
import {
  CAPACITY_ROWS,
  SHARED_PLAN_INCLUDES,
  formatCapacityValue,
  type PlanCapacityLimits,
} from "@/lib/plan-marketing"

// Configuración del video (archivo propio del servidor).
// Para cambiarlo, edita VIDEO_SRC, VIDEO_POSTER y VIDEO_DUR.
const VIDEO_DUR = "0:08"
const VIDEO_SRC = "/videos/joinclap-demo.mp4"
const VIDEO_POSTER = "https://joinclap.com.co/videos/joinclap-demo.jpg"

type PublicPlan = {
  tier: string
  nombre: string
  descripcion: string
  tagline: string
  forWho: string
  precioMensualCOP: number
  incluye: Array<{ title: string; items: string[] }>
  alcance: string[]
  storageLimitGb: number | null
  limits: PlanCapacityLimits
}

type GsapVars = {
  [key: string]: unknown
  duration?: number
  ease?: string
  onUpdate?: () => void
}

type GsapTimeline = {
  to: (target: unknown, vars: GsapVars, position?: number | string) => GsapTimeline
  add: (value: unknown, position?: number | string) => GsapTimeline
  restart: () => GsapTimeline
  pause: (time?: number) => GsapTimeline
}

type GsapApi = {
  registerPlugin: (plugin: unknown) => void
  ticker: {
    add: (callback: (time: number) => void) => void
    lagSmoothing: (value: number) => void
  }
  to: (target: unknown, vars: GsapVars) => unknown
  from: (target: unknown, vars: GsapVars) => unknown
  fromTo: (target: unknown, fromVars: GsapVars, toVars: GsapVars) => unknown
  set: (target: unknown, vars: GsapVars) => unknown
  timeline: (vars?: GsapVars) => GsapTimeline
  killTweensOf: (target: unknown) => void
}

type ScrollTriggerState = {
  isActive: boolean
  direction: number
  getVelocity: () => number
}

type ScrollTriggerVars = {
  [key: string]: unknown
  trigger?: unknown
  start?: string
  end?: string
  once?: boolean
  onToggle?: (state: ScrollTriggerState) => void
  onEnter?: () => void
  onEnterBack?: () => void
  onLeave?: () => void
  onLeaveBack?: () => void
  onUpdate?: (state: ScrollTriggerState) => void
}

type ScrollTriggerApi = {
  config: (config: { ignoreMobileResize: boolean }) => void
  create: (vars: ScrollTriggerVars) => unknown
  update: () => void
  refresh: () => void
}

type LenisApi = {
  on: (event: "scroll", callback: () => void) => void
  raf: (time: number) => void
}

type LandingWindow = Window & {
  gsap?: GsapApi
  ScrollTrigger?: ScrollTriggerApi
  Lenis?: new (options: { lerp: number }) => LenisApi
}

function formatCOP(value: number) {
  return "$" + value.toLocaleString("es-CO")
}

function runLanding(plans: PublicPlan[]) {
  const landingWindow = window as LandingWindow
  const gsap = landingWindow.gsap
  const ScrollTrigger = landingWindow.ScrollTrigger
  const Lenis = landingWindow.Lenis
  if (!gsap || !ScrollTrigger) return

  gsap.registerPlugin(ScrollTrigger)
  ScrollTrigger.config({ ignoreMobileResize: true })
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches
  const $ = (s: string) => [...document.querySelectorAll<HTMLElement>(s)]

  if (Lenis && !reduce) {
    const l = new Lenis({ lerp: 0.09 })
    l.on("scroll", ScrollTrigger.update)
    gsap.ticker.add((t: number) => l.raf(t * 1000))
    gsap.ticker.lagSmoothing(0)
  }

  /* Datos de demostración: tipos de negocio */
  const PZ: Record<string, { k: [string, number, string][]; f: [string, string, string][] }> = {
    Comercio: {
      k: [["Oportunidades", 128, "↗ En seguimiento"], ["Órdenes activas", 36, "● En proceso"], ["Equipo", 12, "● Conectado"]],
      f: [["↗", "Nueva oportunidad", "Consulta de un cliente nuevo"], ["✓", "Orden actualizada", "Pedido #1043 · pagado"], ["✦", "Sugerencia IA", "Contactar 3 clientes inactivos"], ["↗", "Nueva oportunidad", "Cotización solicitada"]],
    },
    Servicios: {
      k: [["Propuestas", 54, "↗ Enviadas"], ["Proyectos activos", 21, "● En curso"], ["Equipo", 9, "● Conectado"]],
      f: [["↗", "Propuesta aceptada", "Proyecto de implementación"], ["✓", "Tarea completada", "Informe mensual entregado"], ["✦", "Sugerencia IA", "Reasignar 2 tareas atrasadas"], ["↗", "Nueva oportunidad", "Reunión agendada"]],
    },
    Manufactura: {
      k: [["Órdenes de producción", 48, "● En proceso"], ["Referencias", 212, "▦ En inventario"], ["Equipo", 26, "● Conectado"]],
      f: [["✓", "Orden terminada", "Lote #218 listo para despacho"], ["▦", "Stock bajo", "Materia prima por reponer"], ["✦", "Sugerencia IA", "Adelantar la orden #221"], ["↗", "Nuevo pedido", "Cliente recurrente"]],
    },
    Distribución: {
      k: [["Pedidos del día", 87, "↗ Por despachar"], ["Sedes", 5, "▦ Sincronizadas"], ["Equipo", 34, "● Conectado"]],
      f: [["↗", "Nuevo pedido", "Ruta norte · 12 ítems"], ["▦", "Movimiento de inventario", "Traslado entre sedes"], ["✦", "Sugerencia IA", "Consolidar 2 rutas cercanas"], ["✓", "Entrega confirmada", "Pedido #5521"]],
    },
  }

  const kps = $("#kps")[0]
  const feed = $("#feed")[0]
  const biz = $("#biz")[0]
  let cur = ""
  let fi = 0
  let fTimer: number | undefined
  let vis = true

  function count(el: HTMLElement, to: number) {
    if (reduce || !gsap) { el.textContent = String(to); return }
    const o = { v: 0 }
    gsap.to(o, { v: to, duration: 1.4, ease: "power2.out", onUpdate: () => { el.textContent = String(Math.round(o.v)) } })
  }
  function item(a: [string, string, string]) {
    const d = document.createElement("div")
    d.className = "fi"
    d.innerHTML = `<i>${a[0]}</i><div><b>${a[1]}</b><span>${a[2]}</span></div>`
    return d
  }
  function setBiz(n: string) {
    cur = n
    const p = PZ[n]
    kps.innerHTML = p.k.map((k) => `<div class="kp"><small>${k[0]}</small><b>0</b><em>${k[2]}</em></div>`).join("")
    ;($("#kps b")).forEach((b, i) => count(b, p.k[i][1]))
    feed.innerHTML = ""
    fi = 0
    for (let i = 0; i < 3; i++) feed.append(item(p.f[i % p.f.length]))
    fi = 3
    $("#biz button").forEach((b) => b.classList.toggle("on", b.textContent === n))
  }
  Object.keys(PZ).forEach((n) => {
    const b = document.createElement("button")
    b.textContent = n
    b.onclick = () => setBiz(n)
    biz.append(b)
  })
  setBiz("Comercio")
  if (!reduce) {
    fTimer = window.setInterval(() => {
      if (!vis) return
      const p = PZ[cur]
      const e = item(p.f[fi++ % p.f.length])
      feed.prepend(e)
      gsap.from(e, { opacity: 0, y: -14, duration: 0.6, ease: "expo.out" })
      if (feed.children.length > 3) feed.lastChild?.remove()
    }, 2600)
    new IntersectionObserver((en) => { vis = en[0].isIntersecting }).observe($("#hw")[0])
  }

  /* Titulares por palabras */
  function split(el: HTMLElement) {
    const parts = el.innerHTML.split(/<br\s*\/?>/i)
    el.setAttribute("aria-label", el.textContent?.trim() ?? "")
    el.innerHTML = parts
      .map((p) => p.replace(/<[^>]+>/g, " ").trim().split(/\s+/).map((w) => `<span class="w" aria-hidden="true"><span>${w}</span></span>`).join(" "))
      .join("<br>")
  }
  const heads = $("h1,h2")
  heads.forEach(split)
  const reveal = (el: HTMLElement) => gsap.to(el.querySelectorAll(".w>span"), { yPercent: 0, duration: 1.1, ease: "expo.out", stagger: 0.04 })

  /* Módulos (sticky) */
  const pn = $(".pn")
  const mt = ["CRM · Ventas", "Inventario", "Órdenes de trabajo", "Equipo"]
  function setMod(i: number) {
    pn.forEach((p, k) => p.classList.toggle("on", k === i))
    const el = $("#mt")[0]
    if (el) el.textContent = mt[i]
  }
  setMod(0)
  $(".mi").forEach((el, i) => ScrollTrigger.create({
    trigger: el,
    start: "top 55%",
    end: "bottom 55%",
    onToggle: (s: ScrollTriggerState) => { el.classList.toggle("on", s.isActive); if (s.isActive) setMod(i) },
  }))

  /* Red operativa (SVG generado) */
  const N: { x: number; y: number; t: string; c?: number }[] = [
    { x: 300, y: 210, t: "Tu empresa", c: 1 },
    { x: 110, y: 70, t: "Equipo" },
    { x: 490, y: 70, t: "Aliado" },
    { x: 90, y: 340, t: "Cliente" },
    { x: 510, y: 340, t: "Proveedor" },
    { x: 300, y: 380, t: "Otra empresa" },
  ]
  const ns = "http://www.w3.org/2000/svg"
  N.slice(1).forEach((n) => {
    const l = document.createElementNS(ns, "line")
    l.setAttribute("x1", "300"); l.setAttribute("y1", "210")
    l.setAttribute("x2", String(n.x)); l.setAttribute("y2", String(n.y))
    l.setAttribute("class", "nl"); l.setAttribute("pathLength", "1")
    $("#lines")[0].append(l)
    const c = document.createElementNS(ns, "circle")
    c.setAttribute("r", "5"); c.setAttribute("cx", "300"); c.setAttribute("cy", "210")
    c.setAttribute("class", "pu")
    c.dataset.x = String(n.x); c.dataset.y = String(n.y)
    $("#pulses")[0].append(c)
  })
  N.forEach((n) => {
    const g = document.createElementNS(ns, "g")
    g.setAttribute("class", "nd" + (n.c ? " c" : ""))
    const w = n.c ? 130 : 110
    g.innerHTML = `<rect x="${n.x - w / 2}" y="${n.y - 22}" width="${w}" height="44" rx="22"/><text x="${n.x}" y="${n.y + 5}">${n.t}</text>`
    $("#nodes")[0].append(g)
  })

  /* Chat de IA que se reproduce solo */
  const type = (sel: string, txt: string, dur: number) => {
    const el = $(sel)[0]
    const o = { n: 0 }
    return gsap.to(o, { n: txt.length, duration: dur, ease: "none", onUpdate: () => { el.textContent = txt.slice(0, Math.round(o.n)) } })
  }

  /* Pasos */
  const chips = $(".cs span")
  const sets = [[0, 1], [0, 1, 2, 3], [0, 1, 2, 3, 4]]
  function setStep(i: number) {
    chips.forEach((c, k) => c.classList.toggle("on", sets[i].includes(k)))
  }
  $(".sx").forEach((s, i) => ScrollTrigger.create({
    trigger: s,
    start: "top 65%",
    onEnter: () => { s.classList.add("on"); setStep(i) },
    onLeaveBack: () => { s.classList.remove("on"); i ? setStep(i - 1) : chips.forEach((c) => c.classList.remove("on")) },
  }))

  if (reduce) {
    $(".mi").forEach((m) => m.classList.add("on"))
    $(".sx").forEach((s) => s.classList.add("on"))
    $("#rf")[0].style.transform = "scaleY(1)"
    chips.forEach((c) => c.classList.add("on"))
    $(".pulses").forEach((p) => p.remove())
  } else {
    gsap.set(".w>span", { yPercent: 118 })
    reveal(heads[0])
    heads.slice(1).forEach((el) => ScrollTrigger.create({ trigger: el, start: "top 88%", once: true, onEnter: () => reveal(el) }))
    gsap.from(".fu", { y: 26, opacity: 0, duration: 1, ease: "expo.out", stagger: 0.1, delay: 0.5 })
    gsap.from("#cp", { strokeDasharray: 1, strokeDashoffset: 1, duration: 2.2, ease: "power2.out", delay: 1 })
    gsap.fromTo("#hw", { rotationX: 24, scale: 0.9, y: 50, transformPerspective: 1400, transformOrigin: "50% 0" }, { rotationX: 0, scale: 1, y: 0, ease: "none", scrollTrigger: { trigger: ".hwrap", start: "top 95%", end: "top 30%", scrub: true } })
    gsap.to(".fl", { y: "+=14", repeat: -1, yoyo: true, duration: 2.4, ease: "sine.inOut", stagger: 0.4 })
    const P = ["¿Qué oportunidades necesitan seguimiento hoy?", "¿Qué órdenes están retrasadas esta semana?", "¿Qué productos tienen el inventario más bajo?"]
    const ty = $("#ty")[0]
    const tl = gsap.timeline({ repeat: -1 })
    P.forEach((s) => {
      const o = { n: 0 }
      tl.to(o, { n: s.length, duration: s.length * 0.045, ease: "none", onUpdate: () => { ty.textContent = s.slice(0, Math.round(o.n)) } })
        .to({}, { duration: 1.6 })
        .to(o, { n: 0, duration: 0.5, ease: "power1.in", onUpdate: () => { ty.textContent = s.slice(0, Math.round(o.n)) } })
    })
    const mi = $("#mqi")[0]
    mi.innerHTML = mi.innerHTML.repeat(3)
    const mq = gsap.to(mi, { xPercent: -33.333, ease: "none", duration: 26, repeat: -1 })
    ScrollTrigger.create({ onUpdate: (s: ScrollTriggerState) => {
      const d = s.direction > 0 ? 1 : -1
      const v = Math.min(7, Math.abs(s.getVelocity()) / 220)
      gsap.killTweensOf(mq)
      gsap.timeline().to(mq, { timeScale: d * (1 + v), duration: 0.25 }).to(mq, { timeScale: d, duration: 1.4, ease: "power2.out" })
    }})
    gsap.set(".nl", { strokeDasharray: 1, strokeDashoffset: 1 })
    gsap.set(".nd", { opacity: 0, transformOrigin: "50% 50%", scale: 0.6 })
    gsap.set(".pu", { opacity: 0 })
    ScrollTrigger.create({ trigger: ".net svg", start: "top 70%", once: true, onEnter: () => {
      gsap.to(".nd", { opacity: 1, scale: 1, duration: 0.7, ease: "back.out(2)", stagger: 0.1 })
      gsap.to(".nl", { strokeDashoffset: 0, duration: 1.2, ease: "power2.out", stagger: 0.12, delay: 0.3 })
      $(".pu").forEach((c, i) => {
        gsap.set(c, { opacity: 1 })
        gsap.to(c, { attr: { cx: +(c.dataset.x || 0), cy: +(c.dataset.y || 0) }, duration: 2.2, repeat: -1, ease: "power1.inOut", delay: 1.4 + i * 0.35, repeatDelay: 0.6 })
      })
    }})
    gsap.set(".msg,.th,.op", { autoAlpha: 0, y: 12 })
    const ct = gsap.timeline({ paused: true })
    ct.to("#c1", { autoAlpha: 1, y: 0, duration: 0.4 }).add(type("#c1 .tx", "¿Qué oportunidades necesitan seguimiento hoy?", 1.3))
      .to(".th", { autoAlpha: 1, y: 0, stagger: 0.55, duration: 0.3 }, "+=.2").to("#cth", { autoAlpha: 0, height: 0, duration: 0.35 }, "+=.5")
      .to("#c2", { autoAlpha: 1, y: 0, duration: 0.5 }).to("#c3", { autoAlpha: 1, y: 0, duration: 0.4 }, "+=.8").add(type("#c3 .tx", "Sí, organiza mi lista.", 0.9))
      .to("#c4", { autoAlpha: 1, y: 0, duration: 0.5 }, "+=.4").to(".op", { autoAlpha: 1, y: 0, stagger: 0.2, duration: 0.5 })
    ScrollTrigger.create({ trigger: "#chat", start: "top 70%", end: "bottom 10%", onEnter: () => ct.restart(), onEnterBack: () => ct.restart(), onLeave: () => ct.pause(0), onLeaveBack: () => ct.pause(0) })
    gsap.to("#rf", { scaleY: 1, ease: "none", scrollTrigger: { trigger: ".rail", start: "top 60%", end: "bottom 70%", scrub: true } })
  }

  /* Video: se carga solo al pulsar reproducir */
  ;(() => {
    const v = $("#vv")[0] as HTMLVideoElement
    const o = $("#vo")[0]
    const ve = $("#ve")[0]
    const vp = $("#vp")[0] as HTMLImageElement
    vp.src = VIDEO_POSTER
    const vdur = $("#vdur")[0]
    if (vdur) vdur.textContent = VIDEO_DUR
    $("#vb")[0].onclick = () => {
      ve.hidden = true
      v.src = VIDEO_SRC
      v.hidden = false
      o.classList.add("off")
      v.play().catch(() => {})
    }
    v.onerror = () => { v.hidden = true; o.classList.remove("off"); ve.hidden = false }
    new IntersectionObserver((en) => { if (!en[0].isIntersecting) v.pause() }, { threshold: 0.1 }).observe($("#vf")[0])
    if (!reduce) {
      gsap.fromTo("#vf", { scale: 0.86, borderRadius: "64px" }, { scale: 1, borderRadius: "32px", ease: "none", scrollTrigger: { trigger: "#vf", start: "top 95%", end: "top 35%", scrub: true } })
      gsap.fromTo("#vp", { scale: 1.15 }, { scale: 1, ease: "none", scrollTrigger: { trigger: "#vf", start: "top bottom", end: "bottom top", scrub: true } })
    }
  })()
  /* Menú móvil */
  const nav = $("#nav")[0]
  const bg = $("#bg")[0]
  bg.onclick = () => {
    const o = nav.classList.toggle("open")
    bg.setAttribute("aria-expanded", String(o))
    bg.textContent = o ? "✕" : "☰"
  }
  $("#menu a").forEach((a) => a.addEventListener("click", () => { nav.classList.remove("open"); bg.textContent = "☰" }))

  /* Precios: mensual / anual */
  const PR = plans.map((p) => p.precioMensualCOP)
  const fmt = (n: number) => "$" + n.toLocaleString("es-CO")
  function setBill(a: boolean) {
    $(".tg button").forEach((b) => b.classList.toggle("on", (b.dataset.m === "a") === a))
    $(".pp").forEach((el, i) => {
      const to = PR[i] * (a ? 10 : 1)
      const o = { v: +(el.dataset.v || 0) }
      el.dataset.v = String(to)
      if (reduce) el.textContent = fmt(to)
      else if (gsap) gsap.to(o, { v: to, duration: 0.6, ease: "power2.out", onUpdate: () => { el.textContent = fmt(Math.round(o.v)) } })
    })
    $(".pold").forEach((e, i) => { e.textContent = fmt(PR[i] * 12) })
    $(".pmo").forEach((e, i) => { e.textContent = a ? "Equivale a " + fmt(Math.round((PR[i] * 10) / 12)) + " por mes" : "" })
    $(".per").forEach((e) => { e.textContent = a ? "por año" : "por mes" })
    $("#precios")[0].classList.toggle("an", a)
  }
  $(".tg button").forEach((b) => { b.onclick = () => setBill(b.dataset.m === "a") })
  if (!reduce) {
    gsap.from(".pc", { y: 60, opacity: 0, duration: 1.1, ease: "expo.out", stagger: 0.12, scrollTrigger: { trigger: ".pg", start: "top 82%" } })
    gsap.from(".fql details", { y: 22, opacity: 0, duration: 0.8, ease: "expo.out", stagger: 0.06, scrollTrigger: { trigger: ".fql", start: "top 82%" } })
  }

  addEventListener("load", () => ScrollTrigger.refresh())


}

let landingInitialized = false

export default function JoinclapHome() {
  const [plans, setPlans] = useState<PublicPlan[]>([])
  const [scriptsReady, setScriptsReady] = useState(false)
  const ranRef = useRef(false)

  useEffect(() => {
    if (landingInitialized) return
    landingInitialized = true

    const pre1 = document.createElement("link")
    pre1.rel = "preconnect"
    pre1.href = "https://fonts.googleapis.com"
    const pre2 = document.createElement("link")
    pre2.rel = "preconnect"
    pre2.href = "https://fonts.gstatic.com"
    pre2.crossOrigin = "anonymous"
    const font = document.createElement("link")
    font.rel = "stylesheet"
    font.href = "https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;700;800&display=swap"
    document.head.append(pre1, pre2, font)

    const libs = [
      "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js",
      "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js",
      "https://cdn.jsdelivr.net/npm/lenis@1.1.13/dist/lenis.min.js",
    ]
    const load = (src: string) =>
      new Promise<void>((resolve) => {
        const s = document.createElement("script")
        s.src = src
        s.async = false
        s.onload = () => resolve()
        s.onerror = () => resolve()
        document.head.appendChild(s)
      })

    const fetchPlans = async (): Promise<PublicPlan[]> => {
      try {
        const res = await fetch("/api/public/plans", { cache: "no-store" })
        const json = (await res.json().catch(() => ({}))) as { ok?: boolean; plans?: PublicPlan[] }
        return res.ok && json.ok && Array.isArray(json.plans) ? json.plans : []
      } catch {
        return []
      }
    }

    ;(async () => {
      // Scripts en orden (GSAP → ScrollTrigger → Lenis) y catálogo en paralelo.
      const [fetchedPlans] = await Promise.all([
        fetchPlans(),
        (async () => {
          for (const src of libs) await load(src)
        })(),
      ])
      setPlans(fetchedPlans)
      setScriptsReady(true)
    })()
  }, [])

  useEffect(() => {
    if (!scriptsReady || ranRef.current) return
    ranRef.current = true
    const landingWindow = window as LandingWindow
    if (landingWindow.gsap && landingWindow.ScrollTrigger) runLanding(plans)
  }, [scriptsReady, plans])

  return (
    <div className="jcland">
      <nav id="nav">
        <a className="lgo" href="#hero" aria-label="Joinclap">
          <img src="/brand/logo-joinclap.png" alt="Joinclap" height="30" onError={(e) => e.currentTarget.replaceWith(document.createTextNode("joinclap."))} />
        </a>
        <ul id="menu">
          <li><a href="#plataforma">Plataforma</a></li>
          <li><a href="#red">Red operativa</a></li>
          <li><a href="#ia">Inteligencia artificial</a></li>
          <li><a href="#como-funciona">Cómo funciona</a></li>
          <li><a href="#precios">Precios</a></li>
          <li><a href="https://joinclap.com.co/auth/login">Iniciar sesión</a></li>
        </ul>
        <a className="btn nbtn" href="https://wa.me/?text=Hola%2C%20quiero%20conocer%20Joinclap%20y%20agendar%20una%20demo.">Solicitar demostración</a>
        <button className="bg" id="bg" aria-label="Abrir menú" aria-expanded="false" aria-controls="menu">☰</button>
      </nav>

      <main>
        <section className="hero wrap" id="hero">
          <div className="pill fu"><i></i>Una nueva forma de operar</div>
          <h1>Tu negocio.<br />Todo conectado.</h1>
          <p className="fu">Joinclap reúne clientes, ventas, inventario, equipos y procesos en una sola plataforma. Un ERP + CRM que trabaja contigo y una red operativa impulsada por inteligencia artificial.</p>
          <div className="ask fu" aria-hidden="true"><span id="ty">¿Qué oportunidades necesitan seguimiento hoy?</span><em></em><b>↗</b></div>
          <div className="ctas fu"><a className="btn" href="#contacto">Conoce Joinclap ↗</a><a className="lnk" href="#plataforma">Explorar la plataforma ↓</a></div>
          <div className="hwrap">
            <span className="fl a">CRM</span><span className="fl b">ERP</span><span className="fl c">AI</span>
            <div className="win" id="hw">
              <div className="tb"><b></b><b></b><b></b><span>joinclap. workspace</span></div>
              <div className="bd">
                <aside aria-hidden="true"><span className="lg">J·</span><i>⌂</i><i>◎</i><i>▦</i><i>↗</i><i>⌘</i></aside>
                <div className="mn">
                  <div><small>Resumen de operación</small><h3>Una vista clara de lo que mueve tu negocio</h3></div>
                  <div className="kps" id="kps"></div>
                  <div className="row2">
                    <div className="ch"><small>Actividad operativa</small><svg viewBox="0 0 300 90" preserveAspectRatio="none" aria-hidden="true"><path id="cp" d="M0 70 C30 60 50 75 80 50 S130 55 160 35 S220 45 250 20 S285 25 300 10" fill="none" stroke="#4d7c0f" strokeWidth="3" pathLength="1" vectorEffect="non-scaling-stroke" /></svg></div>
                    <div className="fd2"><small>Actividad reciente</small><div id="feed"></div></div>
                  </div>
                  <div className="ai"><span>✦</span> <b>IA integrada</b> · lista para ayudarte</div>
                </div>
              </div>
            </div>
          </div>
          <div className="biz fu" id="biz"><span>Míralo en tu tipo de negocio:</span></div>
        </section>

        <div className="mq" aria-hidden="true"><div id="mqi"><span>CRM</span><span>ERP</span><span>Inteligencia artificial</span><span>Ventas</span><span>Inventario</span><span>Órdenes</span><span>Equipo</span><span>Red operativa</span></div></div>

        <section className="pf wrap" id="plataforma">
          <h2>Menos herramientas aisladas. Más negocio en movimiento.</h2>
          <p>Deja de perseguir información entre aplicaciones. Joinclap conecta las áreas de tu empresa para que cada persona sepa qué hacer y cada proceso tenga continuidad.</p>
          <div className="sg">
            <div>
              <div className="mi"><small>01</small><h3>CRM &amp; ventas</h3><p>Centraliza clientes, conversaciones, oportunidades, cotizaciones y seguimiento comercial. Convierte cada contacto en una relación que avanza.</p></div>
              <div className="mi"><small>02</small><h3>Inventario &amp; operaciones</h3><p>Controla productos, existencias, movimientos y sedes. Mantén la información operativa conectada con las decisiones de tu equipo.</p></div>
              <div className="mi"><small>03</small><h3>Órdenes &amp; producción</h3><p>Organiza órdenes de trabajo, tareas, proyectos y tiempos. Sigue cada trabajo desde que entra hasta que se entrega.</p></div>
              <div className="mi"><small>04</small><h3>Equipo &amp; gestión</h3><p>Asigna responsables, coordina actividades y consulta el estado de la operación con una visión compartida del negocio.</p></div>
            </div>
            <div className="mw" aria-hidden="true"><div className="win">
              <div className="tb"><b></b><b></b><b></b><span id="mt">CRM · Ventas</span><em className="live"><i></i>EN VIVO</em></div>
              <div className="pn"><div className="kb">
                <div className="kc"><b>Nuevo</b><div className="cd mv">Oportunidad · Cotización solicitada</div><div className="cd">Cliente nuevo · Primer contacto</div></div>
                <div className="kc"><b>Cotizado</b><div className="cd">Propuesta enviada · seguimiento</div></div>
                <div className="kc"><b>Cerrado</b><div className="cd">Venta confirmada</div></div></div></div>
              <div className="pn">
                <div className="r2"><b>Producto A</b><div className="br"><i style={{ ["--a" as string]: ".8", ["--b" as string]: ".45" } as CSSProperties} /></div><span>120</span></div>
                <div className="r2"><b>Producto B</b><div className="br"><i style={{ ["--a" as string]: ".5", ["--b" as string]: ".25" } as CSSProperties} /></div><span>64</span></div>
                <div className="r2"><b>Producto C</b><div className="br"><i style={{ ["--a" as string]: ".2", ["--b" as string]: ".08" } as CSSProperties} /></div><span className="low">Stock bajo</span></div>
                <div className="r2"><b>Sede Norte</b><div className="br"><i style={{ ["--a" as string]: ".9", ["--b" as string]: ".7" } as CSSProperties} /></div><span>Sincronizada</span></div></div>
              <div className="pn">
                <div className="r2"><b>Orden #1043</b><div className="br of"><i style={{ animationDelay: "0s" }} /></div><span>En proceso</span></div>
                <div className="r2"><b>Orden #1044</b><div className="br of"><i style={{ animationDelay: ".8s" }} /></div><span>En proceso</span></div>
                <div className="r2"><b>Orden #1045</b><div className="br of"><i style={{ animationDelay: "1.6s" }} /></div><span>En cola</span></div>
                <div className="r2"><b>Proyecto Q4</b><div className="br of"><i style={{ animationDelay: "2.4s" }} /></div><span>Entrega viernes</span></div></div>
              <div className="pn">
                <div className="tm"><span className="av">A</span><span>Preparar cotización · Ana</span><span className="ck" style={{ animationDelay: "0s" }} /></div>
                <div className="tm"><span className="av" style={{ background: "var(--mint)" }}>C</span><span>Revisar inventario · Carlos</span><span className="ck" style={{ animationDelay: "1s" }} /></div>
                <div className="tm"><span className="av" style={{ background: "var(--ink)", color: "var(--lime)" }}>L</span><span>Confirmar entrega · Laura</span><span className="ck" style={{ animationDelay: "2s" }} /></div>
                <div className="tm"><span className="av" style={{ background: "#d9480f", color: "#fff" }}>M</span><span>Seguimiento a cliente · Mateo</span><span className="ck" style={{ animationDelay: "3s" }} /></div></div>
            </div></div>
          </div>
        </section>

        <section className="net wrap" id="red">
          <div className="ng">
            <div><h2>No solo conectamos áreas. Conectamos negocios.</h2>
              <p>Joinclap evoluciona más allá de un ERP tradicional: una red operativa donde empresas, equipos y aliados pueden coordinar actividades, compartir oportunidades y construir relaciones de trabajo. Un espacio para que las PYMES no tengan que crecer solas.</p>
              <a className="btn" href="#contacto">Descubre la red operativa ↗</a></div>
            <svg viewBox="0 0 600 420" role="img" aria-label="Red de empresas, equipos y aliados conectados">
              <g id="lines" /><g id="pulses" /><g id="nodes" />
            </svg>
          </div>
        </section>

        <section className="ia wrap" id="ia">
          <div className="ig">
            <div><small className="k">03 / Inteligencia artificial</small><h2>Tu operación también puede pensar contigo.</h2>
              <p style={{ color: "var(--mut)", marginTop: 18, maxWidth: "46ch" }}>La IA de Joinclap está pensada para ayudarte a consultar información, encontrar patrones, agilizar tareas y tomar mejores decisiones desde el contexto real de tu empresa.</p>
              <ul><li><b>Asistencia contextual</b><span>Respuestas basadas en la información de tu operación.</span></li><li><b>Menos tareas manuales</b><span>Apoyo para organizar, resumir y acelerar procesos.</span></li><li><b>Mejores decisiones</b><span>Información más clara para actuar a tiempo.</span></li><li><b>Un sistema que evoluciona</b><span>La inteligencia conectada con tus flujos de trabajo.</span></li></ul></div>
            <div className="win" id="chat"><div className="tb"><b></b><b></b><b></b><span>joinclap. asistente</span><em className="live"><i></i>IA ACTIVA</em></div>
              <div className="chat">
                <div className="msg u" id="c1"><span className="tx">¿Qué oportunidades necesitan seguimiento hoy?</span></div>
                <div id="cth"><div className="th">Revisando tu CRM</div><div className="th">Cruzando la actividad reciente</div><div className="th">Priorizando por valor y fecha de contacto</div></div>
                <div className="msg a" id="c2">He identificado 8 oportunidades sin actividad reciente. Tres tienen alta probabilidad de cierre. ¿Quieres priorizarlas por valor y fecha de contacto?</div>
                <div className="msg u" id="c3"><span className="tx">Sí, organiza mi lista.</span></div>
                <div className="msg a" id="c4">Listo para preparar una vista priorizada con próximos pasos sugeridos.</div>
                <div className="op"><b>Propuesta · Cliente 1</b><em>92%</em><div className="br"><i style={{ ["--a" as string]: ".92", ["--b" as string]: ".92", transform: "scaleX(.92)" } as CSSProperties} /></div></div>
                <div className="op"><b>Cotización · Cliente 2</b><em>81%</em><div className="br"><i style={{ transform: "scaleX(.81)" }} /></div></div>
                <div className="op"><b>Renovación · Cliente 3</b><em>74%</em><div className="br"><i style={{ transform: "scaleX(.74)" }} /></div></div>
              </div></div>
          </div>
        </section>

        <section className="st wrap" id="como-funciona">
          <div className="sx2">
            <div><h2>Una plataforma que crece contigo.</h2><p style={{ color: "var(--mut)", marginTop: 18, maxWidth: "42ch" }}>Empieza por lo que tu empresa necesita hoy. Conecta nuevas áreas y capacidades a medida que tu operación evoluciona.</p>
              <div className="rail"><em id="rf"></em>
                <div className="sx"><small>PASO 01 / CONECTA</small><h3>Ordena tu operación</h3><p>Centraliza clientes, procesos, tareas y datos en un entorno de trabajo común.</p></div>
                <div className="sx"><small>PASO 02 / COORDINA</small><h3>Activa a tu equipo</h3><p>Define responsables, comparte avances y mantén cada actividad en movimiento.</p></div>
                <div className="sx"><small>PASO 03 / EVOLUCIONA</small><h3>Crece con inteligencia</h3><p>Incorpora automatización e IA para liberar tiempo y tomar mejores decisiones.</p></div>
              </div></div>
            <div className="cs" aria-hidden="true"><span>CRM &amp; ventas</span><span>Inventario</span><span>Órdenes</span><span>Equipo</span><span className="x">IA ✦</span></div>
          </div>
        </section>

        <section className="vd wrap" id="video">
          <div className="vf" id="vf">
            <img className="vp" id="vp" alt="" width="960" height="540" />
            <video className="vv" id="vv" controls playsInline preload="none" hidden />
            <div className="ve" id="ve" hidden>No se pudo cargar el video. Inténtalo de nuevo más tarde.</div>
            <div className="vo" id="vo">
              <h2>Mira cómo funciona Joinclap</h2>
              <p>Un video corto: cómo conecta tus clientes, ventas, inventario y equipo en un solo lugar.</p>
              <button className="vb" id="vb" type="button"><span className="pl2"><svg viewBox="0 0 24 24" fill="none" stroke="#0b1220" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 5.6v12.8a1 1 0 0 0 1.5.86l10.2-6.4a1 1 0 0 0 0-1.72L9.5 4.74A1 1 0 0 0 8 5.6z" /></svg></span><span>Mira cómo funciona<span className="hd2"> Joinclap</span></span><em id="vdur"></em></button>
            </div>
          </div>
        </section>

        <section className="pr wrap" id="precios">
          <h2>Un plan para cada momento de tu negocio.</h2>
          <p className="sub">Todos los planes incluyen los módulos ERP y CRM, la red operativa y la IA. La diferencia está en la capacidad y el volumen que tu operación necesita.</p>
          <div className="tg" role="group" aria-label="Periodo de facturación"><button data-m="m" className="on">Mensual</button><button data-m="a">Anual <em>2 meses gratis</em></button></div>
          <div className="pg">
            {plans.map((plan, index) => {
              const isHot = index === 1
              const features = plan.incluye.flatMap((group) => group.items)
              return (
                <article key={plan.tier} className={`pc${isHot ? " hot" : ""}`}>
                  {isHot ? <span className="best">Más elegido</span> : null}
                  <small>{plan.tagline}</small>
                  <h3>{plan.nombre}</h3>
                  <div className="pa"><s className="pold"></s><span className="pfree">2 meses gratis</span></div>
                  <div className="pp" data-v={plan.precioMensualCOP}>{formatCOP(plan.precioMensualCOP)}</div>
                  <div className="pm">COP · <span className="per">por mes</span></div>
                  <div className="pmo"></div>
                  <p className="pdesc">{plan.descripcion}</p>
                  <p className="inc">Incluye:</p>
                  <ul>{features.map((item) => <li key={item}>{item}</li>)}</ul>
                  <p className="prom">{plan.forWho}</p>
                  <a className={isHot ? "btn" : "btn d"} href={`/dashboard/configuracion/plan?plan=${plan.tier}`}>Solicitar demo</a>
                </article>
              )
            })}
          </div>
          <section className="shared-includes">
            <h3 className="shared-includes-title">Un ecosistema de soluciones para tu empresa</h3>
            <div className="shared-includes-grid">
              {SHARED_PLAN_INCLUDES.map((item) => (
                <div key={item.title} className="shared-includes-item">
                  <b>{item.title}</b>
                  <span>{item.desc}</span>
                </div>
              ))}
            </div>
          </section>

          <details className="capacity-compare">
            <summary>Comparar capacidades por plan</summary>
            <div className="capacity-table-wrap">
              <table className="capacity-table">
                <thead>
                  <tr>
                    <th>Capacidad</th>
                    {plans.map((p) => <th key={p.tier}>{p.nombre}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {CAPACITY_ROWS.map((row) => (
                    <tr key={row.key}>
                      <td>{row.label}</td>
                      {plans.map((p) => <td key={p.tier}>{formatCapacityValue(p.limits[row.key], row.suffix)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>

        </section>
        <section className="qa wrap" id="preguntas">
          <h2>Preguntas frecuentes.</h2>
          <div className="fql">
            <details><summary>¿Qué es Joinclap?</summary><p>Es una plataforma ERP + CRM con inteligencia artificial integrada que reúne clientes, ventas, inventario, equipos y procesos en un solo lugar, y que además funciona como una red operativa para conectar negocios.</p></details>
            <details><summary>¿Qué módulos incluye?</summary><p>CRM y ventas, inventario y operaciones, órdenes y producción, y equipo y gestión. Todos los planes incluyen los módulos ERP y CRM y el acceso a la red operativa. El plan Esencial conecta 1 canal de comunicación; los planes Crecimiento y Empresarial incluyen CRM omnicanal con varios canales.</p></details>
            <details><summary>¿Qué diferencia hay entre los planes?</summary><p>Todos incluyen los módulos ERP y CRM, la red operativa y la IA. La diferencia está en la capacidad: usuarios, sedes, clientes, productos, documentos, automatizaciones, créditos de IA y nivel de soporte que tu operación necesita.</p></details>
            <details><summary>¿Qué incluye el plan Empresarial?</summary><p>Todo lo del plan Crecimiento, con 12 usuarios y hasta 5 sedes, automatizaciones avanzadas y agentes autónomos, mayor bolsa mensual de créditos de IA, analítica consolidada, integraciones y API según el alcance contratado, y prioridad de soporte y acompañamiento.</p></details>
            <details><summary>¿El pago anual tiene descuento?</summary><p>Sí. Con el pago anual pagas 10 meses y los otros 2 van por nuestra cuenta: ves el total del año ya con el descuento aplicado y, debajo, a cuánto equivale cada mes.</p></details>
            <details><summary>¿Puedo cambiar de plan después?</summary><p>Sí, puedes escalar tu plan cuando tu operación lo requiera.</p></details>
            <details><summary>¿Qué es la red operativa?</summary><p>Es un espacio donde empresas, equipos y aliados pueden coordinar actividades, compartir oportunidades y construir relaciones de trabajo, para que las PYMES no tengan que crecer solas.</p></details>
            <details><summary>¿Cómo funciona la inteligencia artificial?</summary><p>La IA te ayuda a consultar información, encontrar patrones, agilizar tareas y tomar mejores decisiones, siempre a partir del contexto real de tu empresa y de los datos de tu operación.</p></details>
            <details><summary>¿Cómo empiezo con Joinclap?</summary><p>Solicita una demostración y te mostramos la plataforma. Normalmente se empieza ordenando la operación, luego se activa al equipo y después se incorpora automatización e IA a medida que el negocio lo necesita.</p></details>
          </div>
        </section>

        <section className="end wrap" id="contacto">
          <h2>Haz que tu negocio funcione como un solo equipo.</h2>
          <p>Conoce Joinclap y descubre cómo una operación conectada puede cambiar la forma en que trabajas.</p>
          <a className="btn d" href="https://wa.me/?text=Hola%2C%20quiero%20conocer%20Joinclap%20y%20agendar%20una%20demo.">Solicitar una demostración ↗</a>
        </section>


      </main>
      <footer><b style={{ color: "#fff" }}>joinclap.</b><span>ERP + CRM + Red Operativa con IA integrada</span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 22px" }}><a href="https://joinclap.com.co/precios">Precios</a><a href="https://joinclap.com.co/documentacion">Documentación</a><a href="#contacto">Contacto</a><a href="https://joinclap.com.co/terminos-de-servicio">Términos de servicio</a><a href="https://joinclap.com.co/politica-de-privacidad">Política de privacidad</a><a href="https://joinclap.com.co/garantia-de-devolucion">Garantía de devolución</a><a href="https://joinclap.com.co/politica-de-reembolso">Política de reembolso</a></div>
        <span>© 2026 Joinclap. Todos los derechos reservados. · Prototipo: datos de demostración.</span></footer>

    </div>
  )
}
