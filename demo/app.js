"use strict";
const copy = {
 en: {
  title:"Folio · Inventory trial", type:"Inventory trial", trial:"Trial migration / Paper goods",
  headline:"Can we switch stores?", intro:"Every export has the same totals. Check what changed for each colour and depot before switching the store over.",
  items:"Units per export", amount:"Stock value", trays:"Choose a trial", action:"What I would do next", ledger:"Variant by depot",
  sku:"SKU / depot", a:"ERP", b:"Store", check:"Result", same:"Match", hold:"Hold", pass:"Pass", count:(n,t)=>n+" of "+t+" keys blocked",
  north:"North", south:"South", missing:"Missing", duplicate:"Duplicate", stale:"Re-export", source:"ERP quantity", dest:"Store quantity",
  data:"Fictional data · Local, read-only comparison", rows:"rows", key:"Each key pairs one variant with one depot. Changes are store minus ERP.",
  cutoff:"Different cutoffs. Quantity changes cannot be inferred.", map:"Both store records claim the same variant. Keep both until the import is traced.",
  cases: {
   swap:["Colour swap","Six sage notebooks moved to coral.","Check the colour mapping in the source file. Rebuild the two North rows and repeat the trial. Changing total stock would hide the error."],
   duplicate:["Repeated key","Two rows point to sage. Coral is missing.","Trace both rows to their source variants. Restore one North row per colour and replay the import on a clean copy. Dropping a duplicate alone would lose units."],
   stale:["Time gap","Thirty minutes separate the exports.","Take both snapshots at the agreed cutoff, or replay the movements between them. The identical totals alone cannot rule out a sale and a return."],
   fixed:["Corrected trial","All ten keys agree on this snapshot.","Save the comparison with the approved mapping. Verify checkout, open orders and changes since the cutoff before the final switch. This check covers stock only."]
  }
 },
 pl: {
  title:"Folio · Próba migracji", type:"Kontrola stanów", trial:"Próba migracji / Artykuły papiernicze",
  headline:"Czy można przełączyć sklep?", intro:"Każdy eksport ma te same sumy. Przed zmianą sklepu porównaj stany według koloru i magazynu.",
  items:"Sztuk w eksporcie", amount:"Wartość zapasu", trays:"Wybierz próbę", action:"Następny krok", ledger:"Warianty w magazynach",
  sku:"SKU / magazyn", a:"ERP", b:"Sklep", check:"Wynik", same:"Zgodne", hold:"Wstrzymaj", pass:"Zgodne", count:(n,t)=>"Blokady w "+n+" z "+t+" pozycji",
  north:"Północ", south:"Południe", missing:"Brak", duplicate:"Duplikat", stale:"Inna godz.", source:"Stan w ERP", dest:"Stan w sklepie",
  data:"Dane fikcyjne · Porównanie lokalne, tylko do odczytu",rows:"wiersze",key:"Porównujemy wariant w konkretnym magazynie. Różnica to stan w sklepie pomniejszony o stan w ERP.",
  cutoff:"Eksporty pochodzą z różnych godzin. Nie da się wyliczyć wiarygodnej różnicy.",map:"Oba wpisy wskazują ten sam wariant. Zachowaj je do wyjaśnienia przyczyny.",
  cases:{
   swap:["Zamiana kolorów","Sześć zielonych notesów trafiło do czerwonych.","Sprawdź przypisanie kolorów w pliku źródłowym. Utwórz ponownie oba wiersze magazynu Północ i powtórz próbę. Zmiana sumy ukryłaby błąd."],
   duplicate:["Duplikat","Zielony wariant jest dwa razy. Brakuje czerwonego.","Sprawdź, z których wariantów pochodzą oba wpisy. Przywróć po jednym wierszu dla każdego koloru i ponów import na czystej kopii. Samo usunięcie duplikatu zmniejszy stan."],
   stale:["Rozbieżny czas","Eksporty dzieli pół godziny.","Pobierz oba zestawienia na tę samą godzinę albo odtwórz ruchy między eksportami. Sprzedaż i zwrot mogły się wzajemnie zrównoważyć."],
   fixed:["Po korekcie","Wszystkie pozycje są zgodne.","Zachowaj raport i zatwierdzone przypisania. Przed przełączeniem sprawdź koszyk, otwarte zamówienia i zmiany od czasu eksportu. Ta próba dotyczy tylko zapasów."]
  }
 }
};
const el=id=>document.getElementById(id);
function tag(name,text,cls){
 const node=document.createElement(name);
 if (text!==undefined) node.textContent=text;
 if (cls) node.className=cls;
 return node;
}
const params = new URLSearchParams(location.search);
let lang=params.get("lang")==="pl"?"pl":"en";
const options=Object.keys(copy.en.cases);
let trial=options.includes(location.hash.slice(1))?location.hash.slice(1):"swap";
const buttons=options.map((key,i)=>{
 const b=tag("button");
 b.addEventListener("click",()=>{trial=key; render();});
 b.dataset.trial=key;
 el("trials").append(b);
 return b;
});
for (const k of ["en","pl"]) el(k).addEventListener("click",()=>{lang=k;render();});
function render(){
 const c=copy[lang], [label,story,action]=c.cases[trial];
 const f=folioTrial(trial), r=folioAudit(f), ok=r.decision==="PASS";
 document.documentElement.lang=lang;
 document.title=c.title+" · "+label;
 for (const k of ["en","pl"]) el(k).setAttribute("aria-pressed",k===lang);
 for (const node of document.querySelectorAll("[data-copy]")) node.textContent=c[node.dataset.copy];
 el("trials").setAttribute("aria-label",c.trays);
 buttons.forEach((b,i)=>{
   b.replaceChildren(tag("span","0"+(i+1)),document.createTextNode(c.cases[options[i]][0]));
   b.setAttribute("aria-pressed",b.dataset.trial===trial);
 });
 el("totalUnits").textContent=r.source.units;
 el("totalMoney").textContent=new Intl.NumberFormat(lang==="pl"?"pl-PL":"en-GB",{style:"currency",currency:"GBP",maximumFractionDigits:0}).format(r.source.minorByCurrency.GBP/100);
 el("flag").textContent=ok?c.pass:c.hold;
 el("count").textContent=c.count(r.blocked,r.comparedKeys);
 el("story").textContent=story;
 el("evidence").className=ok?"pass":"hold";
 el("drawing").replaceChildren();
 el("legend").replaceChildren();
 const pair=r.results.filter(row=>row.location==="NORTH" && ["V-031","V-032"].includes(row.id));
 if(trial==="swap"||trial==="fixed"){
  for(const row of pair){
   const line=tag("div",undefined,"qrow");
   const sku=tag("span",row.source[0].sku);
   sku.append(tag("small",c.north));
   const bars=tag("div");
   for(const [which,qty] of [[0,row.source[0].units],[1,row.target[0].units]]){
    const band=tag("div",undefined,"qband "+(!which?"before":row.reasons.length?"bad":""));
    const mark=tag("i");mark.style.width=(qty/20*83)+"%";
    band.append(mark,tag("b",qty));
    bars.append(band);
   }
   line.append(sku,bars);el("drawing").append(line);
  }
  el("legend").append(tag("span",c.source),tag("span",c.dest));
 }else if(trial==="duplicate"){
  for(const row of pair) {
   const line=tag("div",undefined,"keys");
   line.append(tag("span",row.source[0].sku),tag("i",row.id+" · "+c.north),tag("b",row.target.length+" "+c.rows));
   el("drawing").append(line);
  }
 }else{
   for(const [key,name] of [["source",c.a],["target",c.b]]){
    const line=tag("div",undefined,"keys");
    const stamp=f[key].cutoff;
    line.append(tag("span",name),tag("i",stamp.slice(0,10)),tag("b",stamp.slice(11,16)+" UTC"));
    el("drawing").append(line);
   }
 }
 el("recovery").textContent=action;
 el("stamp").textContent=r.sameCutoff?f.source.cutoff.slice(0,10)+" · "+f.source.cutoff.slice(11,16)+" UTC":f.source.cutoff.slice(0,10);
 el("lines").replaceChildren();
 for(const x of r.results){
    const tr=tag("tr", undefined,x.reasons.length?"problem":"");
    const sku=tag("td",(x.source[0]||x.target[0]).sku);
    sku.append(tag("small",x.location==="NORTH"?c.north:c.south));
    const show=rows=>rows.length?rows.map(o=>o.units).join(" + "):"—";
    const verdict=!x.reasons.length?c.same:!r.sameCutoff?c.stale:x.target.length===0?c.missing:x.target.length>1?c.duplicate:(x.delta>0?"+":"")+x.delta;
    tr.append(sku,tag("td",show(x.source)),tag("td",show(x.target)),tag("td",verdict));
    el("lines").append(tr);
 }
 el("footnote").textContent=trial==="duplicate"?c.map:trial==="stale"?c.cutoff:c.key;
}
render();
