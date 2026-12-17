"use strict";

// Muretas: um vao por forno, de cada lado da sala. O numero do forno diz a sala, o lado e o vao.

import { Planta, Predio } from "./layout";

export enum Situacao { OK, Parcial, Quebrada, SemRegistro, SemDado }
export const NOME = ["OK", "Parcial", "Quebrada", "Sem registro"];
export const COR = ["#1F9150", "#F5AC1B", "#D22F20", "#8C94A8", "#D5D9E3"];
// da mais grave pra menos grave
export const GRAVIDADE = [Situacao.Quebrada, Situacao.Parcial, Situacao.SemRegistro, Situacao.OK];
const CODIGO: Record<string, Situacao> = { OK: Situacao.OK, PARCIAL: Situacao.Parcial, QUEBRADA: Situacao.Quebrada, SEM_REGISTRO: Situacao.SemRegistro };

export interface Linha { forno: number; situacao: string; trecho?: string; desde?: string; inspecao?: string; observacao?: string; }

export interface Mureta {
    idx: number;
    forno: number;
    sala: string;
    lado: number;       // 0 ou 1
    vao: number;        // posicao na fileira
    bloco: number;      // trecho dentro do lado
    st: Situacao;
    linha?: Linha;
}

export class Muretas {
    public todas: Mureta[] = [];
    public foraDoMapa = 0;
    public readonly salas: string[] = [];
    public readonly predio = new Map<string, Predio>();
    private vaos: { forno: number; sala: string; lado: number; vao: number }[] = [];

    constructor(planta: Planta) {
        for (const p of planta.predios) {
            if (p.contexto) continue;
            this.predio.set(p.nome, p);
            this.salas.push(p.nome);
            for (const lado of [0, 1]) for (let vao = 0; vao < p.nLinha; vao++) this.vaos.push({ forno: p.ini + lado * 100 + vao, sala: p.nome, lado, vao });
        }
    }

    public carregar(linhas: Linha[]): void {
        const dados = new Map(linhas.map(l => [l.forno, l]));
        const conhecidos = new Set(this.vaos.map(v => v.forno));
        this.foraDoMapa = linhas.filter(l => !conhecidos.has(l.forno)).length;
        this.todas = this.vaos.map((v, idx) => {
            const linha = dados.get(v.forno);
            const st = linha ? CODIGO[String(linha.situacao || "").trim().toUpperCase()] ?? Situacao.SemRegistro : Situacao.SemDado;
            return { ...v, idx, bloco: Math.floor(v.vao / 10), st, linha };
        });
        // o trecho vem do cadastro; sem filtro ele cobre o lado todo e manda no agrupamento
        for (const sala of this.salas) for (const l of [0, 1]) {
            const a = this.lado(sala, l);
            if (a.every(m => m.linha && m.linha.trecho)) {
                const ordem = [...new Set(a.map(m => m.linha.trecho))];
                for (const m of a) m.bloco = ordem.indexOf(m.linha.trecho);
            } else if (a.length % 10 && a.length % 10 < 3) for (const m of a) m.bloco = Math.min(m.bloco, Math.floor((a.length - 3) / 10));
        }
    }

    public porForno(n: number): Mureta | undefined { return this.todas.find(m => m.forno === n); }
    public sala(s: string): Mureta[] { return this.todas.filter(m => m.sala === s); }
    public lado(s: string, l: number): Mureta[] { return this.todas.filter(m => m.sala === s && m.lado === l); }
    public trecho(s: string, l: number, b: number): Mureta[] { return this.todas.filter(m => m.sala === s && m.lado === l && m.bloco === b); }
    public comDado(lista: Mureta[]): boolean { return lista.some(m => m.st !== Situacao.SemDado); }
    public conta(lista: Mureta[], st: Situacao): number { return lista.filter(m => m.st === st).length; }

    // abre no lado que ta pior
    public ladoInicial(s: string): number {
        const a = this.lado(s, 0), b = this.lado(s, 1);
        if (!this.comDado(a)) return 1;
        if (!this.comDado(b)) return 0;
        const peso = (x: Mureta[]) => this.conta(x, Situacao.Quebrada) * 99 + this.conta(x, Situacao.Parcial);
        return peso(b) > peso(a) ? 1 : 0;
    }
}
