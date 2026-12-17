"use strict";

// Tela do mapa: planta > sala > trecho > mureta. So consulta, nao grava nada.

import { CenaMuretas } from "./cena-muretas";
import { GRAVIDADE, Linha, Mureta, Muretas, NOME, Situacao } from "./muretas";
import { PLANTA } from "./planta";

const esc = (t: unknown) => String(t).replace(/[&<>"']/g, x => "&#" + x.charCodeAt(0) + ";");
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const faixa = (a: Mureta[]) => `${a[0].forno}–${a[a.length - 1].forno}`;
const curto = (s: string) => s.replace(" ", "");

export class Mapa {
    public cena: CenaMuretas | null = null;
    public readonly estado = { sala: null as string | null, lado: 0, bloco: null as number | null, sel: null as number | null, planta: true };
    public readonly muretas = new Muretas(PLANTA);
    private enquadrar = true;
    private animar = false;
    private falhou = false;
    private remontar = false;
    private toque3d = -1e4;
    private ultimaSel: number | null = null;
    private salasAntes = "";

    constructor(private raiz: HTMLElement) {
        raiz.classList.add("mur3d");
        raiz.innerHTML = `<div class="cv"></div><div class="labs"></div><div class="dica"></div>
            <div class="faixa" role="group" aria-label="Trechos do lado" hidden></div>
            <div class="topo"><button class="vol" data-a="volta" hidden></button><div class="seg" hidden></div><div class="leg"></div></div>
            <div class="ficha" hidden></div><div class="msg">Carregando o mapa…</div>`;
        raiz.addEventListener("click", e => this.aoClicar(e));
    }

    private el(classe: string): HTMLElement { return this.raiz.querySelector("." + classe); }
    private get celular(): boolean { return this.raiz.clientWidth < 600; }
    private visiveis(): Mureta[] {
        const s = this.estado;
        return s.planta ? this.muretas.todas : s.bloco !== null ? this.muretas.trecho(s.sala, s.lado, s.bloco) : this.muretas.lado(s.sala, s.lado);
    }

    public aviso(t: string): void { this.el("msg").hidden = !t; this.el("msg").textContent = t; }
    public destruir(): void { if (this.cena) this.cena.destruir(); this.cena = null; this.raiz.innerHTML = ""; }
    public ajustar(): void { if (this.cena && this.redimensionar()) { this.enquadrar = this.enquadrar || this.estado.sel === null; this.desenhar(); } }

    // ---------- dados ----------
    public carregar(linhas: Linha[]): void {
        if (!linhas.length) { this.aviso("Nenhuma mureta com esses filtros."); return; }
        const M = this.muretas, s = this.estado;
        M.carregar(linhas);
        this.remontar = true;
        if (!this.cena && !this.falhou) {
            if (!this.raiz.clientWidth) return;
            try { this.montarCena(); } catch (e) {
                console.error(e);
                this.falhou = true;
                this.aviso("O mapa 3D não abriu neste aparelho. A página Muretas tem a mesma informação em lista.");
            }
        }
        if (this.falhou) return;
        this.aviso("");
        this.cena.esquecerFrente();
        const ativas = M.salas.filter(x => M.comDado(M.sala(x)));
        const sumiu = !s.planta && !ativas.includes(s.sala);
        if (sumiu || (s.sel !== null && M.porForno(s.sel)?.st === Situacao.SemDado)) s.sel = null;
        if (sumiu) { s.planta = true; this.enquadrar = true; }
        // filtro de uma sala so ja abre nela
        const chave = ativas.join();
        if (chave !== this.salasAntes) {
            this.salasAntes = chave;
            if (ativas.length === 1) { this.abrir(ativas[0]); return; }
            Object.assign(s, { planta: true, sel: null, bloco: null });
            this.enquadrar = true;
        }
        this.desenhar();
    }

    private montarCena(): void {
        const nada = () => { /* este visual nao usa */ };
        let pronta = false;
        const cena = new CenaMuretas(this.el("cv"), this.muretas, {
            renderizou: () => { if (pronta) this.rotulos(); },
            camera: () => { if (pronta) cena.limparFrente(); },
            passouForno: nada, passouPredio: nada, menu: nada, duploForno: nada,
            clicouVazio: () => { if (this.estado.sel !== null) { this.estado.sel = null; this.desenhar(); } },
            clicouForno: i => {
                this.toque3d = performance.now();
                const m = this.muretas.todas[i], s = this.estado;
                if (s.bloco !== m.bloco) { s.bloco = m.bloco; this.enquadrar = true; }
                s.sel = m.forno; s.lado = m.lado;
                this.desenhar();
            },
            clicouPredio: pid => {
                this.toque3d = performance.now();
                const p = PLANTA.predios[pid];
                if (this.estado.planta && this.muretas.comDado(this.muretas.sala(p.nome))) this.abrir(p.nome);
            }
        });
        this.cena = cena;
        cena.definirResolucao(Math.min(window.devicePixelRatio || 1, this.celular ? 1.5 : 2));
        this.redimensionar();
        cena.montar(PLANTA, [], { terreno: true, floresta: !this.celular, corSilo: "#F2C94C" });
        cena.atualizarCores([], []);
        pronta = true;
    }

    private redimensionar(): boolean {
        const w = this.el("cv").clientWidth, h = this.el("cv").clientHeight, c = this.cena.canvas;
        if (!w || !h || (w === c.clientWidth && h === c.clientHeight && c.dataset.ok === `${w}x${h}`)) return false;
        this.cena.redimensionar(w, h);
        c.dataset.ok = `${w}x${h}`;
        return true;
    }

    public abrir(sala: string): void {
        Object.assign(this.estado, { sala, lado: this.muretas.ladoInicial(sala), bloco: null, sel: null, planta: false });
        this.enquadrar = true;
        this.desenhar();
    }

    private aoClicar(e: MouseEvent): void {
        if (performance.now() - this.toque3d < 450) return;   // o toque no 3D abre a ficha embaixo do dedo e o click caia nela
        const b = (e.target as HTMLElement).closest("button");
        if (!b) return;
        const d = b.dataset, s = this.estado;
        if (d.s) { this.abrir(d.s); return; }
        if (d.a === "fecha") s.sel = null;
        else {
            if (d.l) Object.assign(s, { lado: Number(d.l), bloco: null });
            else if (d.b) s.bloco = Number(d.b);
            else if (s.bloco !== null) s.bloco = null;
            else s.planta = true;
            s.sel = null;
            this.enquadrar = true;
        }
        this.desenhar();
    }

    // sala que existe na fabrica mas nao tem mureta na lista: so avisa quando nao tem filtro
    private semCadastro(s: string): boolean {
        const M = this.muretas;
        return !this.celular && !M.comDado(M.sala(s)) && M.salas.filter(x => M.comDado(M.sala(x))).length >= 7;
    }

    // ---------- desenho ----------
    private desenhar(): void {
        const s = this.estado, M = this.muretas, k = this.celular, lista = this.visiveis();
        this.raiz.classList.toggle("cel", k);
        this.raiz.classList.toggle("sala", !s.planta);
        const vol = this.el("vol"), seg = this.el("seg"), fx = this.el("faixa"), ficha = this.el("ficha"), dica = this.el("dica");
        vol.hidden = seg.hidden = fx.hidden = s.planta;
        vol.textContent = s.bloco !== null ? "‹ Lado todo" : "‹ Todas as salas";
        if (!s.planta) {
            seg.innerHTML = [0, 1].filter(l => M.comDado(M.lado(s.sala, l)))
                .map(l => `<button data-l="${l}" aria-pressed="${s.lado === l}">${k ? "" : "Lado "}${faixa(M.lado(s.sala, l))}</button>`).join("");
            // mesma ordem de quem olha da rua: no lado da linha menor o numero cresce pra esquerda
            const daRua = <T>(a: T[]) => (s.lado ? a : a.slice().reverse());
            fx.innerHTML = daRua([...new Set(M.lado(s.sala, s.lado).map(m => m.bloco))]).map(b => {
                const t = M.trecho(s.sala, s.lado, b);
                const rot = `Trecho ${faixa(t)}, ${plural(M.conta(t, Situacao.Quebrada), "quebrada", "quebradas")} e ${plural(M.conta(t, Situacao.Parcial), "parcial", "parciais")}`;
                return `<button data-b="${b}" style="flex-grow:${t.length}" aria-pressed="${s.bloco === b}" aria-label="${rot}"><span>${daRua(t).map(m => `<i class="c${m.st}"></i>`).join("")}</span><small>${faixa(t)}</small></button>`;
            }).join("");
        }
        const titulo = s.planta ? "Todas as salas" : curto(s.sala) + (s.bloco !== null ? " · " + faixa(lista) : "");
        this.el("leg").innerHTML = `<div class="tit">${titulo}</div>`
            + GRAVIDADE.filter(q => q !== Situacao.SemRegistro || M.conta(lista, q)).map(q => `<div><span class="pt c${q}"></span>${NOME[q]}<b>${M.conta(lista, q)}</b></div>`).join("")
            + (s.planta && M.foraDoMapa ? `<div>Fora do mapa<b>${M.foraDoMapa}</b></div>` : "");
        const m = s.sel !== null ? M.porForno(s.sel) : null;
        ficha.hidden = !m;
        if (m) {
            const l = m.linha;
            ficha.innerHTML = `<button class="fx" data-a="fecha" aria-label="Fechar">×</button><span class="pil c${m.st}">${NOME[m.st]}</span><h2>Mureta ${m.forno}</h2>`
                + `<p>${curto(m.sala)} · trecho ${faixa(M.trecho(m.sala, m.lado, m.bloco))}</p>`
                + [l.desde, l.inspecao, l.observacao && `“${l.observacao}”`].filter(t => !!t).map(t => `<p>${esc(t)}</p>`).join("");
        }
        dica.hidden = !!m;
        dica.textContent = s.planta ? (k ? "Toque numa sala pra abrir" : "Arraste pra andar, rolagem dá zoom, botão direito gira. Clique numa sala pra abrir")
            : s.bloco !== null ? (k ? "Toque numa mureta" : "Clique numa mureta pra ver o detalhe")
                : k ? "Arraste pra andar pela rua" : "Arraste pra andar pela rua ou escolha um trecho embaixo";
        if (this.cena) this.atualizarCena();
    }

    private atualizarCena(): void {
        const s = this.estado, M = this.muretas, k = this.celular, c = this.cena;
        if (this.redimensionar()) this.enquadrar = true;
        c.mostrar({ sala: s.planta ? null : s.sala, lado: s.lado, bloco: s.bloco, sel: s.sel }, this.remontar);
        if (!s.planta) this.remontar = false;
        c.definirMargens({ esq: 0, dir: 0, topo: s.planta ? (k ? 110 : 20) : 50, base: s.planta ? 0 : s.sel !== null && k ? 215 : 80 });
        if (this.enquadrar || (s.sel !== null && k && this.ultimaSel !== s.sel)) {
            this.enquadrar = false;
            const an = this.animar && !window.matchMedia("(prefers-reduced-motion:reduce)").matches;
            if (s.planta) {
                const salas = M.salas.filter(x => M.comDado(M.sala(x)) || this.semCadastro(x));
                c.verPlanta(salas.length ? salas : M.salas, an, k);
            } else if (s.sel !== null && k) c.verRua([M.porForno(s.sel)], an, .12, 15, 2.2);
            else if (s.bloco !== null) { const t = this.visiveis(); c.verRua(k ? t.slice(2, 7) : t, an, .3, 10); }
            else c.verRua(this.visiveis().slice(0, k ? 12 : 18), an, k ? 1.8 : 1.25, k ? 18 : 13);
            this.animar = true;
        }
        this.ultimaSel = s.sel;
        c.limparFrente();
        c.pedirRender();
    }

    // numeros e nomes por cima do 3D, sem encavalar
    private rotulos(): void {
        const s = this.estado, M = this.muretas, c = this.cena, k = this.celular;
        const w = c.canvas.clientWidth, alt = c.canvas.clientHeight, ocupado: [number, number, number][] = [];
        const bate = (x: number, y: number, l: number, h: number) => ocupado.some(q => Math.abs(q[0] - x) < (q[2] + l) / 2 && Math.abs(q[1] - y) < h);
        const em = (x: number, y: number) => `style="transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)"`;
        let h = "";
        if (s.planta) {
            if (k) ocupado.push([w / 2, 35, w]);
            const ponto: Record<string, number> = k ? { "S04": .9, "S03": .95, "S02": .1 } : {};
            for (const sala of M.salas) {
                const lista = M.sala(sala), tem = M.comDado(lista), p = M.predio.get(sala), q = M.conta(lista, Situacao.Quebrada), f = ponto[sala] || .5;
                const r = c.projetar(c.mundo(p.x + p.ux * p.comp * f, p.y + p.uy * p.comp * f, 34));
                if ((!tem && !this.semCadastro(sala)) || !r.ok || r.x < 0 || r.x > w || r.y < 0 || r.y > alt) continue;
                const l = (k ? .9 : 1) * (q ? 108 : tem ? 78 : 148), x = Math.min(w - l / 2 - 6, Math.max(l / 2 + 6, r.x));
                let y = r.y;
                while (bate(r.x, y, l, 40)) y -= 41;
                ocupado.push([r.x, y, l]);
                h += tem ? `<button data-s="${sala}" aria-label="Abrir ${curto(sala)}, ${plural(q, "quebrada", "quebradas")}" ${em(x, y)}>${curto(sala)}${q ? `<b>${q}</b>` : ""}</button>`
                    : `<em ${em(x, y)}>${curto(sala)} sem cadastro</em>`;
            }
        } else {
            const ordem = this.visiveis().slice().sort((a, b) => Number(b.forno === s.sel) - Number(a.forno === s.sel) || GRAVIDADE.indexOf(a.st) - GRAVIDADE.indexOf(b.st));
            for (const m of ordem) {
                if (m.st === Situacao.SemDado) continue;
                const sel = m.forno === s.sel, r = c.projetar(c.rotulo(m)), l = sel ? 60 : 40;
                if (!r.ok || r.x < l / 2 || r.x > w - l / 2 || r.y < 14 || r.y > alt - 14) continue;
                // no lado todo, so as que tem problema
                if (!sel && ((s.bloco === null && (m.st === Situacao.OK || m.st === Situacao.SemRegistro)) || bate(r.x, r.y, l, 22))) continue;
                ocupado.push([r.x, r.y, l]);
                h += `<i class="c${m.st} ${sel ? "sel" : ""}" ${em(r.x, r.y)}>${m.forno}</i>`;
            }
        }
        this.el("labs").innerHTML = h;
        // a ficha fica do lado contrario ao da mureta escolhida
        const lado = { left: "", right: "" };
        if (s.sel !== null && !k) Object.assign(lado, c.projetar(c.posicao(M.porForno(s.sel))).x > w / 2 ? { left: "12px", right: "auto" } : { left: "auto", right: "12px" });
        Object.assign(this.el("ficha").style, lado);
    }
}
