"use strict";

// Mapa Muretas 3D - custom visual Power BI. Le uma linha por mureta e entrega pro mapa.

import powerbi from "powerbi-visuals-api";
import "./../style/visual.less";

import VisualConstructorOptions = powerbi.extensibility.visual.VisualConstructorOptions;
import VisualUpdateOptions = powerbi.extensibility.visual.VisualUpdateOptions;
import IVisual = powerbi.extensibility.visual.IVisual;
import IVisualEventService = powerbi.extensibility.IVisualEventService;
import PrimitiveValue = powerbi.PrimitiveValue;

import { Mapa } from "./mapa";
import { Linha } from "./muretas";

const texto = (v: PrimitiveValue): string => (v === null || v === undefined ? "" : String(v));

export class Visual implements IVisual {
    private eventos: IVisualEventService;
    private mapa: Mapa;
    private anterior = "";

    constructor(o: VisualConstructorOptions) {
        this.eventos = o.host.eventService;
        const raiz = document.createElement("div");
        raiz.style.cssText = "width:100%;height:100%";
        o.element.appendChild(raiz);
        this.mapa = new Mapa(raiz);
    }

    public update(o: VisualUpdateOptions): void {
        this.eventos?.renderingStarted(o);
        try {
            this.mapa.ajustar();
            const dv = o.dataViews?.[0], cat = dv?.categorical?.categories?.[0];
            if (!cat || !dv.metadata.columns.some(c => c.roles?.situacao)) {
                this.mapa.aviso(cat ? "Nenhuma mureta com esses filtros." : "Coloque o Forno e a Situação da mureta nos campos do visual.");
            } else {
                const campo = (papel: string) => (dv.categorical.values || []).find(c => c.source.roles?.[papel])?.values || [];
                const sit = campo("situacao"), tre = campo("trecho"), des = campo("desde"), ins = campo("inspecao"), obs = campo("observacao");
                const linhas: Linha[] = [];
                cat.values.forEach((f, i) => {
                    if (f === null || f === undefined || sit[i] === null || sit[i] === undefined) return;
                    linhas.push({ forno: Number(f), situacao: texto(sit[i]), trecho: texto(tre[i]), desde: texto(des[i]), inspecao: texto(ins[i]), observacao: texto(obs[i]) });
                });
                // so redesenha quando algum dado mudou
                const chave = JSON.stringify(linhas);
                if (chave !== this.anterior) { this.mapa.carregar(linhas); if (this.mapa.cena) this.anterior = chave; }
            }
            this.eventos?.renderingFinished(o);
        } catch (e) {
            console.error(e);
            this.mapa.aviso("Não consegui montar o mapa com esses dados.");
            this.eventos?.renderingFailed(o, String(e));
        }
    }

    public destroy(): void { this.mapa.destruir(); }
}
