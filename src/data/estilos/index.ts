// Listas por estilo: até 10 mais ouvidas por ano de lançamento do single.
// Ao criar um arquivo novo nesta pasta, importe-o aqui.
import arrocha from "./arrocha.json";
import axe from "./axe.json";
import bossaNova from "./bossa-nova.json";
import brega from "./brega.json";
import country from "./country.json";
import disco from "./disco.json";
import eletronicaBr from "./eletronica-br.json";
import eletronica from "./eletronica.json";
import folk from "./folk.json";
import forro from "./forro.json";
import funk from "./funk.json";
import gospel from "./gospel.json";
import hipHop from "./hip-hop.json";
import infantil from "./infantil.json";
import kPop from "./k-pop.json";
import latina from "./latina.json";
import metal from "./metal.json";
import mpb from "./mpb.json";
import pagode from "./pagode.json";
import piseiro from "./piseiro.json";
import popBr from "./pop-br.json";
import pop from "./pop.json";
import rapBr from "./rap-br.json";
import reggaeBr from "./reggae-br.json";
import reggae from "./reggae.json";
import rnb from "./rnb.json";
import rockNacional from "./rock-nacional.json";
import rock from "./rock.json";
import samba from "./samba.json";
import sertanejo from "./sertanejo.json";
import soulBr from "./soul-br.json";
import soulFunk from "./soul-funk.json";
import trapBr from "./trap-br.json";

export type ArquivoEstilo = {
  genero: string;
  origem: "brasil" | "internacional";
  anos: Record<string, { songs: { title: string; artist: string; released?: string; fonte?: string }[] }>;
};

export const ARQUIVOS_ESTILO = [
  arrocha, axe, bossaNova, brega, country, disco, eletronicaBr, eletronica, folk, forro, funk, gospel,
  hipHop, infantil, kPop, latina, metal, mpb, pagode, piseiro, popBr, pop, rapBr, reggaeBr, reggae, rnb,
  rockNacional, rock, samba, sertanejo, soulBr, soulFunk, trapBr,
] as ArquivoEstilo[];
