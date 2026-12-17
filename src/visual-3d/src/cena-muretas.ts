"use strict";

// Cena das muretas em cima da cena base: desenha os blocos de cada mureta e cuida da camera que anda pela rua.

import * as THREE from "three";
import { Cena, EventosCena } from "./cena";
import { toon } from "./cenario";
import { sForno } from "./layout";
import { COR, Mureta, Muretas, Situacao } from "./muretas";

const ALT = 3.8, RECUO = 1.7;      // altura do vao e quanto a mureta fica pra dentro da fachada
const BLOCOS = 5, ALT_BLOCO = .52; // 2 fiadas de 5 blocos
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
// sorteio fixo por mureta: o mesmo forno cai sempre do mesmo jeito
const sorteio = (s: number) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const sinal = (lado: number) => (lado ? -1 : 1);

// parcial = faltam alguns blocos de cima; quebrada = caiu a maior parte
function falta(st: Situacao, r: (k: number) => number, fiada: number, k: number): boolean {
    if (st === Situacao.Parcial) return fiada === 1 && r(k) < .55;
    if (st === Situacao.Quebrada) return fiada === 1 || r(k) < .45;
    return false;
}

export interface Vista { sala: string | null; lado: number; bloco: number | null; sel: number | null; }

export class CenaMuretas extends Cena {
    private grupo: THREE.Group | null = null;
    private alvos: THREE.InstancedMesh | null = null;
    private marca: THREE.LineSegments | null = null;
    private lista: Mureta[] = [];
    private vista: Vista = { sala: null, lado: 0, bloco: null, sel: null };
    private apagados = "";

    constructor(el: HTMLElement, private muretas: Muretas, ev: EventosCena) { super(el, ev); }

    // o raio X do mapa termico nao entra aqui: a mureta fica do lado de fora
    protected aplicarRaioX(): boolean { return false; }

    private pid(sala: string): number { return this.muretas.predio.get(sala).id; }

    public posicao(m: Mureta, y = 1.6, fora = 0): THREE.Vector3 {
        const p = this.muretas.predio.get(m.sala);
        return this.localParaMundo(this.predios[p.id], sinal(m.lado) * (p.largura / 2 - RECUO + fora), y, sForno(p, m.vao));
    }
    // onde vai o numero: em cima do vao, na fachada
    public rotulo(m: Mureta): THREE.Vector3 { return this.posicao(m, ALT + .5, RECUO + .3); }

    public abertas(): Mureta[] {
        const v = this.vista;
        return v.sala === null ? [] : v.bloco !== null ? this.muretas.trecho(v.sala, v.lado, v.bloco) : this.muretas.lado(v.sala, v.lado);
    }

    public mostrar(v: Vista, remontar: boolean): void {
        const mudou = remontar || v.sala !== this.vista.sala || v.bloco !== this.vista.bloco || v.lado !== this.vista.lado;
        this.vista = { ...v };
        if (v.sala !== null && mudou) this.montarBlocos();
        if (!this.grupo) return;
        this.grupo.visible = v.sala !== null;
        const m = v.sel !== null ? this.muretas.porForno(v.sel) : null;
        this.marca.visible = !!m;
        if (m) { const p = this.muretas.predio.get(m.sala); this.marca.position.set(sinal(m.lado) * (p.largura / 2 - .9), ALT / 2 + .1, sForno(p, m.vao)); }
    }

    private montarBlocos(): void {
        const { sala, lado, bloco } = this.vista;
        const p = this.muretas.predio.get(sala), lista = this.lista = this.muretas.sala(sala);
        if (this.grupo) { this.grupo.parent.remove(this.grupo); this.descartar(this.grupo); }
        const g = new THREE.Group(), m4 = new THREE.Matrix4();
        const alvos = new THREE.InstancedMesh(new THREE.BoxGeometry(3.4, ALT + .3, p.passo - .1), new THREE.MeshBasicMaterial(), lista.length);
        const larg = (p.passo - .9) / BLOCOS, matrizes: THREE.Matrix4[] = [], cores: THREE.Color[] = [];
        const apagada = new THREE.Color("#8d8a84"), eixoY = v3(0, 1, 0);
        lista.forEach((m, j) => {
            const s = sinal(m.lado), z = sForno(p, m.vao), x = s * (p.largura / 2 - RECUO), r = (k: number) => sorteio(m.forno * 13 + k);
            alvos.setMatrixAt(j, m4.makeTranslation(s * (p.largura / 2 - .6), ALT / 2, z));
            const por = (bx: number, by: number, bz: number, giro: number, tom = 1) => {
                matrizes.push(new THREE.Matrix4().compose(v3(bx, by, bz), new THREE.Quaternion().setFromAxisAngle(eixoY, giro), v3(1, 1, 1)));
                const cor = new THREE.Color(COR[m.st]).multiplyScalar((.86 + .22 * sorteio(m.forno * 7 + matrizes.length)) * tom);
                if (bloco !== null && (m.bloco !== bloco || m.lado !== lado)) cor.lerp(apagada, .8);   // trecho aberto em destaque
                cores.push(cor);
            };
            let caidos = 0;
            const quebrada = m.st === Situacao.Quebrada;
            for (const f of [0, 1]) for (let k = 0; k < BLOCOS; k++) {
                const bz = z - p.passo / 2 + .45 + larg * (k + .5);
                if (!falta(m.st, r, f, f * BLOCOS + k)) { por(x, .16 + ALT_BLOCO * (f + .5), bz, 0); continue; }
                // uma parte do que falta aparece caida no chao
                if (caidos < (quebrada ? 8 : 3) && r(k + 40 + f * 9) < (quebrada ? .75 : .5)) {
                    caidos++;
                    por(x + s * (.6 + r(k + 60) * 1.5), .16 + ALT_BLOCO * .45, bz + (r(k + 70) - .5), r(k + 80) * 3, .92);
                }
            }
        });
        const blocos = new THREE.InstancedMesh(new THREE.BoxGeometry(1.05, ALT_BLOCO - .035, larg - .09), toon("#ffffff"), matrizes.length);
        matrizes.forEach((q, i) => { blocos.setMatrixAt(i, q); blocos.setColorAt(i, cores[i]); });
        blocos.castShadow = true; blocos.receiveShadow = true;
        blocos.computeBoundingSphere();
        alvos.visible = false;
        alvos.computeBoundingSphere();
        const marca = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(3.2, ALT, p.passo - .5)), new THREE.LineBasicMaterial({ color: 0x113CEA }));
        marca.visible = false;
        g.add(blocos, alvos, marca);
        this.predios[p.id].grupo.add(g);
        this.grupo = g; this.alvos = alvos; this.marca = marca;
    }

    // some de vez com o predio que estiver entre a camera e a fachada; as outras salas ficam transparentes
    public limparFrente(): void {
        const v = this.vista, tapam = new Set<number>();
        if (v.sala !== null && this.grupo) {
            const a = v.bloco !== null ? this.abertas() : this.abertas().slice(0, 30), pontos: THREE.Vector3[] = [];
            for (let k = 0; k < 6; k++) { const m = a[Math.round(k * (a.length - 1) / 5)]; pontos.push(this.posicao(m, 1, 3), this.posicao(m, 12, 3)); }
            for (const q of this.predios) if (q.p.id !== this.pid(v.sala) && pontos.some(x => this.segmentoCortaPredio(this.camera.position, x, q))) tapam.add(q.p.id);
        }
        const chave = [...tapam].join() + (v.sala ?? "") + v.lado;
        if (chave === this.apagados) return;
        this.apagados = chave;
        for (const q of this.predios) q.grupo.visible = !tapam.has(q.p.id);
        this.fabrica.abrir(v.sala === null ? -1 : this.pid(v.sala));
    }
    public esquecerFrente(): void { this.apagados = "x"; }

    // primeiro a mureta (ou o numero dela) mais perto do dedo; de lado, o vao vizinho pegava o toque
    public pegarForno(e: MouseEvent): number {
        if (this.vista.sala === null || !this.alvos) return -1;
        const r = this.canvas.getBoundingClientRect(), esc = r.width / this.larg || 1;
        const x = (e.clientX - r.left) / esc, y = (e.clientY - r.top) / esc;
        let perto: { d: number; i: number } | null = null;
        for (const m of this.abertas()) {
            if (m.st === Situacao.SemDado) continue;
            for (const q of [this.posicao(m, 1), this.rotulo(m)]) {
                const t = this.projetar(q), d = Math.hypot(t.x - x, t.y - y);
                if (t.ok && d < 26 && (!perto || d < perto.d)) perto = { d, i: m.idx };
            }
        }
        if (perto) return perto.i;
        this.raycaster.setFromCamera(this.ndc(e), this.camera);
        this.alvos.updateMatrixWorld();
        const hit = this.raycaster.intersectObject(this.alvos, false).map(h => this.lista[h.instanceId]).find(m => m.lado === this.vista.lado && m.st !== Situacao.SemDado);
        return hit ? hit.idx : -1;
    }

    // ---------- camera ----------
    public verPlanta(salas: string[], animar: boolean, celular: boolean): void {
        const pts: THREE.Vector3[] = [];
        for (const s of salas) {
            const p = this.muretas.predio.get(s);
            for (const a of [0, p.comp]) for (const n of [-13, 13]) pts.push(this.mundo(p.x + a * p.ux + n * p.nx, p.y + a * p.uy + n * p.ny, 12));
        }
        const alvo = pts.reduce((t, q) => t.add(q), v3(0, 0, 0)).multiplyScalar(1 / pts.length);
        alvo.y = 0;
        this.irPara(this.enquadrar(pts, this.direcaoVista(celular ? 42 : 30), alvo, .95), alvo, animar);
    }

    // camera na rua, de frente pras muretas da lista. folga > 0 = chega perto de uma so
    public verRua(lista: Mureta[], animar: boolean, obliquo: number, elev: number, folga = 0): void {
        const p = this.muretas.predio.get(lista[0].sala), po = this.predios[p.id], trecho = this.vista.bloco !== null;
        const eixo = v3(p.ux, 0, -p.uy);
        const pontas = [lista[0], lista[lista.length - 1]].map((m, i) => this.posicao(m, 0).addScaledVector(eixo, (i ? 1 : -1) * p.passo * (.5 + folga)));
        const pts = pontas.flatMap(q => [0, folga || trecho ? 5 : 14].map(y => v3(q.x, y, q.z)));
        const alvo = pontas[0].clone().lerp(pontas[1], .5);
        alvo.y = folga ? 2 : trecho ? 5.2 : 6;
        const frente = this.localParaMundo(po, sinal(lista[0].lado), 0, 0).sub(this.localParaMundo(po, 0, 0, 0)).normalize();
        // morro entre a camera e a fachada: tenta o outro lado e depois sobe
        const livre = (c: THREE.Vector3) => {
            for (let k = 0; k <= 14; k++) { const q = c.clone().lerp(alvo, k / 16); if (this.alturaTerreno(q.x, -q.z) > q.y - 1.5) return false; }
            return true;
        };
        let pos: THREE.Vector3 | null = null;
        for (const graus of [elev, 20, 28, 36, 46]) for (const q of [1, -1]) {
            if (pos) break;
            const e = graus * Math.PI / 180;
            const d = frente.clone().addScaledVector(eixo, -obliquo * q).normalize().multiplyScalar(Math.cos(e));
            d.y = Math.sin(e);
            const c = this.enquadrar(pts, d, alvo, .95);
            if (livre(c) || (graus === 46 && q < 0)) pos = c;
        }
        this.irPara(pos, alvo, animar);
    }
}
