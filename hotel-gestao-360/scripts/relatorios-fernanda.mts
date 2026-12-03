/**
 * Gera os 5 PDFs da Direção a partir de uma pasta de CSVs do DataHotel.
 *   npx tsx scripts/relatorios-fernanda.mts <pasta> <conferencia.json> <inicio> <fim> <saida>
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { reconhecer } from "../src/dominio/hotel/conferencia-arquivos.js";
import { gerarRelatorios } from "../src/dominio/hotel/relatorios.js";
import type { Fonte } from "../src/dominio/hotel/conferencia.js";

const [pasta, confJson, inicio, fim, saida] = process.argv.slice(2) as [string, string, string, string, string];
mkdirSync(saida, { recursive: true });
const porFonte = new Map<Fonte, string>();
for (const n of readdirSync(pasta).filter((n) => /\.(csv|txt)$/.test(n)).sort()) {
  const b = readFileSync(join(pasta, n)); let t = b.toString("utf8"); if (t.includes("�")) t = b.toString("latin1");
  const f = reconhecer(t); if (f) porFonte.set(f, t); // o mais recente (ordem do nome) vale
}
const hoje = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
const rels = gerarRelatorios({ texto: (f) => porFonte.get(f) ?? null, conf: JSON.parse(readFileSync(confJson, "utf8")), inicio, fim, hoje,
  contas: existsSync(join(pasta, "contas_pagar.json")) ? JSON.parse(readFileSync(join(pasta, "contas_pagar.json"), "utf8")) : undefined,
  extras: existsSync(join(pasta, "extras_hotel.json")) ? JSON.parse(readFileSync(join(pasta, "extras_hotel.json"), "utf8")) : undefined,
  logo: "data:image/png;base64," + readFileSync(new URL("../servidor/marca/logo-email.png", import.meta.url)).toString("base64") });
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
for (const r of rels) {
  const h = join(saida, r.nome + ".html");
  // "2 conta(s)" vira "2 contas" e "1 conta(s)" vira "1 conta": o número já está ali (mesma regra das telas).
  const plural = (t: string) => t.replace(/(\d[\d.]*)((?:<\/b>)?\s+)((?:[A-Za-zÀ-ÿ]+(?:\((?:s|ns|es|ões)\))?\s){0,2}[A-Za-zÀ-ÿ]+?\((?:s|ns|es|ões)\))/g, (_m, num: string, meio: string, palavras: string) => {
    const um = parseInt(num.replace(/\./g, ""), 10) === 1;
    return num + meio + palavras.replace(/([A-Za-zÀ-ÿ]+?)\((s|ns|es|ões)\)/g, (_x, p: string, suf: string) => um ? p : suf === "ns" ? p.replace(/m$/, "") + "ns" : suf === "ões" ? p.replace(/ão$/, "") + "ões" : p + suf);
  });
  writeFileSync(h, plural(r.html), "utf8");
  rmSync(join(saida, r.nome + ".pdf"), { force: true }); // senão a espera abaixo acha o PDF antigo
  execFileSync(EDGE, ["--headless=new", "--disable-gpu", `--user-data-dir=${join(tmpdir(), "hotel-edge")}`, "--no-pdf-header-footer", `--print-to-pdf=${join(saida, r.nome + ".pdf")}`, pathToFileURL(h).href], { stdio: "ignore" });
  const pdf = join(saida, r.nome + ".pdf");
  // O Edge pode devolver o controle antes de terminar de gravar: espera o PDF aparecer.
  for (let i = 0; i < 120 && !existsSync(pdf); i++) execFileSync("powershell", ["-NoProfile", "-Command", "Start-Sleep -Milliseconds 500"]);
  rmSync(h);
  console.log(existsSync(pdf) ? "PDF:" : "FALHOU:", pdf);
}
