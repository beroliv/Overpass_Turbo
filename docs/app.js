import {buildQuery, areaQuery, areaCheckQuery, missingAreaRelations, normalizeElements, makeGPX, safeFilename, tagStats} from './core.js';
import {presets, filtersFor, keyTranslations, valueTranslations, campingFilters, campingFromFilters, campingName, campingSummary, rankPlaces, placeArea, countryScopeOptions, countryScope, countryArea} from './catalog.js';

const $ = id => document.getElementById(id);
const paths = {
 layers:'m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5',
 search:'m21 21-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
 mountain:'m2 20 7-14 5 9 3-5 5 10H2Zm4-8 3 2 3-2',
 route:'M5 5a2 2 0 1 0 0 .1M19 19a2 2 0 1 0 0 .1M7 5h9a4 4 0 0 1 0 8H8a3 3 0 0 0 0 6h9',
 fuel:'M4 21V4h10v17M3 21h12M4 10h10M14 8h2l3 3v6a2 2 0 0 0 4 0V8l-4-4M19 5v4h4',
 tent:'m2 20 10-16 10 16H2Zm7 0 3-6 3 6M10 2l4 4M14 2l-4 4',
 drop:'M12 2S5 10 5 15a7 7 0 0 0 14 0c0-5-7-13-7-13ZM8 15c0 2 1 3 3 3',
 tree:'m12 2-6 8h3l-5 7h7v5h2v-5h7l-5-7h3L12 2Z',
 ban:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM6 6l12 12',
 parking:'M5 3h14v18H5V3Zm5 14V7h3a3 3 0 0 1 0 6h-3',
 coffee:'M4 4h12v10a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V4Zm12 2h2a3 3 0 0 1 0 6h-2M2 22h18',
 bed:'M3 18V5m0 9h18v7m-18-3h18M7 10a2 2 0 1 0 0 .1M11 14V8h6a4 4 0 0 1 4 4v2',
 locate:'M12 2v4m0 12v4M2 12h4m12 0h4M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-4 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 scan:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 globe:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c-5 5-5 13 0 18 5-5 5-13 0-18Z',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6',
 share:'M12 16V3m-5 5 5-5 5 5M5 12H3v9h18v-9h-2',
 help:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3h.01',
 settings:'M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1 1-3Zm7 9a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
 pin:'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 0 1 14 0Zm-4 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 star:'m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z'
};
function icon(name) { const s = document.createElementNS('http://www.w3.org/2000/svg','svg'); s.setAttribute('viewBox','0 0 24 24'); s.setAttribute('fill','none');s.setAttribute('stroke','currentColor');s.setAttribute('stroke-linecap','round');s.setAttribute('stroke-linejoin','round');s.setAttribute('aria-hidden','true'); const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',paths[name] || paths.pin);s.append(p);return s; }
document.querySelectorAll('[data-icon]').forEach(e=>e.replaceChildren(icon(e.dataset.icon)));
document.querySelectorAll('[data-icon-before]').forEach(e=>e.prepend(icon(e.dataset.iconBefore)));
function el(tag, className, text) {const e=document.createElement(tag);if(className)e.className=className;if(text!==undefined)e.textContent=text;return e;}
function readLocal(key, fallback) {try{return JSON.parse(localStorage.getItem(key)) ?? fallback;}catch{return fallback;}}
function saveLocal(key, data) {try{localStorage.setItem(key,JSON.stringify(data));return true;}catch{return false;}}
let toastTimer;
function toast(message) {$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,5000);}
function status(id, message='', kind='') {$(id).textContent=message;$(id).className=`inline-status ${kind}`;}
const defaults={overpass:'https://overpass-api.de/api/interpreter',photon:'https://photon.komoot.io/api/'};
let settings={...defaults,...readLocal('overlay-settings',{})};
let favorites=readLocal('overlay-favorites',[]);
if(!Array.isArray(favorites)) favorites=[];
let area=null, filters=[], presetId=null, allPresets=false, features=[], selected=new Set(), snapshot=null;
let map, resultLayer, areaLayer, layers=new Map(), running=null, pageSize=60, areaSearchSerial=0, tagSearchSerial=0;
const requestCache=new Map();

async function fetchJSON(url, options={}, timeout=30000) {
  const controller=new AbortController();
  const onAbort=()=>controller.abort(options.signal?.reason);
  if(options.signal?.aborted) onAbort(); else options.signal?.addEventListener('abort',onAbort,{once:true});
  let expired=false;
  const timer=setTimeout(()=>{expired=true;controller.abort();},timeout);
  try {
    const response=await fetch(url,{...options,signal:controller.signal});
    if(response.status===400&&options.method==='POST'){
      const body=await response.text();
      const doc=new DOMParser().parseFromString(body,'text/html');
      const messages=[...doc.querySelectorAll('p')].map(p=>p.textContent.trim()).filter(t=>/error|fehler/i.test(t));
      const details=(messages.join(' ')||doc.body.textContent.trim()).replace(/\s+/g,' ').slice(0,500);
      throw new Error('Overpass hat die Abfrage abgelehnt (HTTP 400).'+(details?' '+details:' Bitte Abfragesyntax prüfen.'));
    }
    if(!response.ok) throw new Error(response.status===429?'Der Dienst ist ausgelastet. Bitte etwas warten oder den Server in den Einstellungen wechseln.':`Der Server meldet HTTP ${response.status}. Bitte später erneut versuchen oder einen anderen Server wählen.`);
    const text=await response.text();
    let data;try{data=JSON.parse(text);}catch{throw new Error('Der Server hat keine gültigen JSON-Daten geliefert. Bitte Abfrage und Server prüfen.');}
    if(data.remark) throw new Error(`Overpass meldet einen Fehler; mögliche Teilergebnisse werden nicht übernommen. ${data.remark.slice(0,350)}`);
    return data;
  } catch(error) {
    if(expired) throw new Error('Zeitlimit erreicht. Bitte ein kleineres Gebiet, spezifischere Tags oder einen anderen Server wählen.');
    if(error.name==='TypeError') throw new Error('Der Dienst ist nicht erreichbar. Internetverbindung prüfen oder in den Einstellungen einen anderen Server wählen.');
    throw error;
  } finally {clearTimeout(timer);options.signal?.removeEventListener('abort',onAbort);}
}
async function overpass(query,signal) { return fetchJSON(settings.overpass,{method:'POST',body:new URLSearchParams({data:query}),signal},105000); }
function initMap() {
  if(!window.L){$('map-message').hidden=false;$('map-message').textContent='Die Kartenbibliothek konnte nicht geladen werden. Bitte die Seite neu laden.';return;}
  map=L.map('map',{zoomControl:false,preferCanvas:true,worldCopyJump:true}).setView([46.8,9.2],6);
  L.control.zoom({position:'topright'}).addTo(map);
  const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
  let tileErrors=0;tiles.on('tileerror',()=>{if(++tileErrors>3){$('map-message').textContent='Kartenkacheln nicht erreichbar. Suche und GPX-Export bleiben verfügbar.';$('map-message').hidden=false;}});
  tiles.on('tileload',()=>{tileErrors=0;$('map-message').hidden=true;});
  resultLayer=L.featureGroup().addTo(map);areaLayer=L.featureGroup().addTo(map);
}
function visibleBbox() {
  if(!map) throw new Error('Die Karte ist noch nicht verfügbar.');
  const b=map.getBounds();return [Math.max(-90,b.getSouth()),b.getWest(),Math.min(90,b.getNorth()),b.getEast()].map(n=>Number(n.toFixed(6)));
}
const areaTitle = a => a ? a.name+(a.clipBbox?' · Kartenausschnitt':'') : 'Eigene Abfrage';
function setArea(next) {
  area=next;$('area-results').replaceChildren();status('area-status');$('selected-area').hidden=!area;$('radius-row').hidden=area?.kind!=='around';
  const scopeOptions=countryScopeOptions(area);$('country-options').hidden=!scopeOptions.length;
  if(scopeOptions.length){$('country-scope').replaceChildren(...scopeOptions.map(([value,label])=>{const option=el('option','',label);option.value=value;return option;}));$('country-scope').value=countryScope(area);}
  $('area-limit').hidden=area?.kind!=='relation';$('area-limit').open=!!area?.clipBbox;$('clear-area-limit').hidden=!area?.clipBbox;
  $('limit-to-map').textContent=area?.clipBbox?'Aktuellen Kartenausschnitt übernehmen':'Gebiet auf Kartenausschnitt begrenzen';
  $('area-limit-help').textContent=area?.clipBbox?'Begrenzt: Nur Treffer im gewählten Gebiet UND im festgehaltenen Kartenausschnitt. Verschieben der Karte ändert die Abfrage erst nach erneutem Übernehmen.':'Auf der Karte in deine Reiseregion zoomen, dann begrenzen. Die Landes- oder Regionsgrenze bleibt zusätzlich wirksam.';
  areaLayer?.clearLayers();
  if(area) {
    const info=el('div');info.append(el('strong','',areaTitle(area)),el('small','',area.kind==='relation'?'OSM-Gebietsgrenze · '+(area.subtitle||'weltweit'):area.kind==='around'?`${area.radius/1000} km Umkreis`:'Sichtbarer Kartenausschnitt · eingefroren'));
    const remove=el('button','','×');remove.setAttribute('aria-label','Gebiet entfernen');remove.onclick=()=>setArea(null);
    $('selected-area').replaceChildren(icon('pin'),info,remove);
    if(map && area.kind==='around'){const c=L.circle([area.lat,area.lon],{radius:area.radius,color:'#416e5b',weight:2,fillOpacity:.06}).addTo(areaLayer);map.fitBounds(c.getBounds());}
    else if(map && (area.clipBbox||area.bbox)){const [s,w,n,e]=area.clipBbox||area.bbox;const rect=L.rectangle([[s,w],[n,e]],{color:area.clipBbox?'#c87337':'#668b77',weight:1.5,dashArray:'5 6',fillOpacity:.02}).bindTooltip(area.clipBbox?'Abfrage nur innerhalb dieses Ausschnitts UND der gewählten Gebietsgrenze.':area.kind==='relation'?'Orientierungsrahmen – die Abfrage verwendet die OSM-Gebietsgrenze.':'Abfragegebiet').addTo(areaLayer);map.fitBounds(rect.getBounds(),{padding:[25,25],maxZoom:13});}
    else if(map && area.center) map.setView(area.center,9);
    $('map-title').textContent=areaTitle(area);
  } else $('map-title').textContent='Die nächste Tour beginnt hier.';
  updateQuery();
}
$('country-scope').onchange=()=>{if(countryScope(area))setArea(countryArea($('country-scope').value,area));};
$('limit-to-map').onclick=()=>{if(area?.kind!=='relation')return;try{const next={...area,clipBbox:visibleBbox()};areaQuery(next);setArea(next);}catch(error){status('area-status',error.message,'error');}};
$('clear-area-limit').onclick=()=>{if(area){const next={...area};delete next.clipBbox;setArea(next);}};

$('area-form').addEventListener('submit',async event=>{
  event.preventDefault();const q=$('area-search').value.trim();if(q.length<2)return;
  const serial=++areaSearchSerial;$('area-search-button').disabled=true;status('area-status','Gebiete werden gesucht …');$('area-results').replaceChildren();
  try {
    const url=new URL(settings.photon);url.search=new URLSearchParams({q,lang:'de',limit:'12'}).toString();
    let data=requestCache.get(url.href);if(!data){data=await fetchJSON(url.href);requestCache.set(url.href,data);}
    if(serial!==areaSearchSerial)return;
    const found=rankPlaces(data.features,q);
    status('area-status',found.length?'Passendes Gebiet auswählen:':'Kein Gebiet gefunden. Versuche den lokalen Namen oder ergänze das Land.');
    for(const f of found){
      const next=placeArea(f,q,Number($('radius').value));
      const button=el('button','search-result');button.type='button';
      button.append(el('span','',next.name),el('small','',`${next.subtitle}${next.subtitle?' · ':''}${next.kind==='relation'?'Gebietsgrenze':'als Umkreis auswählen'}`));
      button.onclick=()=>setArea(next.kind==='around'?{...next,radius:Number($('radius').value)}:next);
      $('area-results').append(button);
    }
  }catch(error){if(serial===areaSearchSerial)status('area-status',error.message,'error');}finally{if(serial===areaSearchSerial)$('area-search-button').disabled=false;}
});
$('nearby').onclick=()=>{
  if(!navigator.geolocation){status('area-status','Standort wird von diesem Browser nicht unterstützt.','error');return;}
  status('area-status','Standort wird ermittelt …');$('nearby').disabled=true;
  navigator.geolocation.getCurrentPosition(position=>{ $('nearby').disabled=false;setArea({kind:'around',lat:position.coords.latitude,lon:position.coords.longitude,radius:Number($('radius').value),name:'In meiner Nähe'});},()=>{$('nearby').disabled=false;status('area-status','Standort nicht verfügbar oder nicht freigegeben. Du kannst stattdessen einen Ort suchen.','error');},{timeout:15000,maximumAge:60000});
};
$('radius').onchange=()=>{if(area?.kind==='around')setArea({...area,radius:Number($('radius').value)});};
$('use-map').onclick=()=>{try{setArea({kind:'bbox',bbox:visibleBbox(),name:'Mein Kartenausschnitt'});}catch(error){status('area-status',error.message,'error');}};
$('map-toggle').onclick=()=>{const hidden=!$('map-wrap').hidden;$('map-wrap').hidden=hidden;$('map-toggle').textContent=hidden?'Karte anzeigen':'Karte ausblenden';$('map-toggle').setAttribute('aria-expanded',String(!hidden));if(!hidden)map?.invalidateSize();};

function renderPresets(){
  $('preset-description').textContent=presets.find(p=>p.id===presetId)?.description||(filters.length?'Eigene Tag-Filter sind aktiv.':'Wähle ein Thema oder stelle eigene Tags zusammen.');
  const q=$('preset-search').value.trim().toLocaleLowerCase('de');const list=presets.filter(p=>`${p.name} ${p.en} ${p.key||''} ${p.value||''}`.toLocaleLowerCase('de').includes(q));
  $('preset-grid').replaceChildren();for(const p of (q||allPresets?list:list.slice(0,6))){const b=el('button',`preset-card${p.id===presetId?' active':''}`);b.setAttribute('aria-pressed',String(p.id===presetId));b.append(icon(p.icon),el('span','',p.name));b.onclick=()=>choosePreset(p);$('preset-grid').append(b);}
  if(!list.length)$('preset-grid').append(el('p','field-help','Kein Thema gefunden. Unter „Eigene Tags & Filter“ kannst du jeden OSM-Tag verwenden.'));
  $('more-presets').hidden=!!q;$('more-presets').textContent=allPresets?'Weniger Themen anzeigen':'Alle Themen anzeigen';
}
function choosePreset(p){presetId=p.id;filters=p.id==='camp'?campingFilters():filtersFor(p);$('object-type').value=p.type;$('output-mode').value=p.mode;$('custom-query').checked=false;$('preset-description').textContent=p.description;renderPresets();renderFilters();updateQuery();}
function renderCamping(){
  $('camping-options').hidden=presetId!=='camp'||$('custom-query').checked;
  if(presetId!=='camp')return;
  const options=campingFromFilters(filters);$('camping-type').value=options.type;$('camping-unknown').checked=options.includeUnknown;$('camping-unknown-row').hidden=options.type==='all';
  $('camping-help').textContent=options.type==='all'?'Alle als Campingplatz erfassten Anlagen, unabhängig von der Unterkunft.':options.includeUnknown?'Auch Plätze ohne bestätigte Eignung werden gezeigt. Ausdrücklich ungeeignete Plätze bleiben ausgeschlossen.':'Nur Plätze mit ausdrücklich bestätigter Eignung für diese Unterkunft. Fehlende Angaben werden ausgelassen.';
}
function changeCamping(){filters=campingFilters({type:$('camping-type').value,includeUnknown:$('camping-unknown').checked});renderFilters();updateQuery();}
$('camping-type').onchange=changeCamping;$('camping-unknown').onchange=changeCamping;
function presetName(){return presetId==='camp'?campingName(campingFromFilters(filters)):presets.find(p=>p.id===presetId)?.name||'Eigene Tags';}
$('preset-search').oninput=renderPresets;$('more-presets').onclick=()=>{allPresets=!allPresets;renderPresets();};
function renderFilters(){
  $('filter-list').replaceChildren();for(const [index,f] of filters.entries()){const chip=el('div','filter-chip');chip.append(el('span','',f.op==='exists'?`${f.key}=*`:`${f.key}${f.op}${f.value}`));const remove=el('button','','×');remove.setAttribute('aria-label',`Filter ${f.key} entfernen`);remove.onclick=()=>{filters.splice(index,1);presetId=null;renderFilters();renderPresets();updateQuery();};chip.append(remove);$('filter-list').append(chip);}
}
function addFilter(key,value){key=keyTranslations[key.toLowerCase()]||key;key=key.trim();value=value.trim();if(!key)return;const f={key,op:value?'=':'exists',value};if(!filters.some(x=>x.key===f.key&&x.value===f.value&&x.op===f.op))filters.push(f);presetId=null;$('custom-query').checked=false;$('tag-details').open=true;renderFilters();renderPresets();updateQuery();}
$('tag-form').onsubmit=event=>{event.preventDefault();addFilter($('tag-key').value,$('tag-value').value);$('tag-value').value='';status('tag-status','Filter hinzugefügt. Alle Filter werden mit UND kombiniert.');};
$('tag-values').onclick=async()=>{
  const raw=$('tag-key').value.trim().toLowerCase();const key=keyTranslations[raw]||raw;if(!key){status('tag-status','Bitte einen Schlüssel eingeben, z. B. surface oder Oberfläche.');return;}
  $('tag-key').value=key;const serial=++tagSearchSerial;$('tag-values').disabled=true;$('tag-results').replaceChildren();status('tag-status','Häufige Werte werden von Taginfo geladen …');
  try{
    const url=`https://taginfo.openstreetmap.org/api/4/key/values?${new URLSearchParams({key,page:'1',rp:'40',sortname:'count',sortorder:'desc'})}`;
    let data=requestCache.get(url);if(!data){data=await fetchJSON(url);requestCache.set(url,data);}if(serial!==tagSearchSerial)return;
    status('tag-status',data.data?.length?'Häufige Werte weltweit. Anklicken übernimmt den Wert; danach „Filter hinzufügen“.':'Keine Werte gefunden. Du kannst Schlüssel und Wert auch frei eingeben.');
    for(const item of data.data||[]){const b=el('button');b.type='button';b.append(el('span','',valueTranslations[item.value]?`${valueTranslations[item.value]} · ${item.value}`:item.value||'(leerer Wert)'),el('small','',`${Number(item.count).toLocaleString('de-CH')} Verwendungen weltweit`));b.onclick=()=>{$('tag-key').value=key;$('tag-value').value=item.value;$('tag-value').focus();};$('tag-results').append(b);}
  }catch(error){status('tag-status',error.message,'error');}finally{$('tag-values').disabled=false;}
};
$('tag-keys').onclick=async()=>{
  const raw=$('tag-key').value.trim().toLowerCase();const key=keyTranslations[raw]||raw;
  if(!key){status('tag-status','Bitte einen Begriff eingeben, z. B. surface oder access.');return;}
  const serial=++tagSearchSerial;$('tag-keys').disabled=true;$('tag-results').replaceChildren();status('tag-status','Passende Schlüssel werden gesucht …');
  try{
    const url=`https://taginfo.openstreetmap.org/api/4/keys/all?${new URLSearchParams({query:key,page:'1',rp:'25',sortname:'count_all',sortorder:'desc'})}`;
    let data=requestCache.get(url);if(!data){data=await fetchJSON(url);requestCache.set(url,data);}if(serial!==tagSearchSerial)return;
    status('tag-status',data.data?.length?'Schlüssel auswählen, danach „Werte finden“.':'Keine Schlüssel gefunden. Versuche einen englischen OSM-Begriff.');
    for(const item of data.data||[]){const b=el('button');b.type='button';b.append(el('span','',item.key),el('small','',`${Number(item.count_all).toLocaleString('de-CH')} Verwendungen weltweit`));b.onclick=()=>{$('tag-key').value=item.key;$('tag-value').value='';$('tag-values').click();};$('tag-results').append(b);}
  }catch(error){if(serial===tagSearchSerial)status('tag-status',error.message,'error');}finally{$('tag-keys').disabled=false;}
};
function configKey(){return JSON.stringify({area,filters,presetId,type:$('object-type').value,mode:$('output-mode').value,custom:$('custom-query').checked?$('query-editor').value:null});}
function updateQuery(){
  renderCamping();
  $('query-editor').readOnly=!$('custom-query').checked;
  if(!$('custom-query').checked){try{$('query-editor').value=buildQuery(area,filters,$('object-type').value,$('output-mode').value);}catch(error){$('query-editor').value=`// ${error.message}`;}}
  $('stale-warning').hidden=!snapshot||snapshot.config===configKey();
}
['object-type','output-mode','custom-query'].forEach(id=>$(id).onchange=updateQuery);
$('query-editor').oninput=()=>{$('stale-warning').hidden=!snapshot||snapshot.config===configKey();};
$('open-turbo').onclick=()=>{const q=$('query-editor').value;if(q.startsWith('//')){toast('Bitte zuerst Gebiet und Thema wählen.');return;}window.open(`https://overpass-turbo.eu/?Q=${encodeURIComponent(q)}`,'_blank','noopener');};

$('run-query').onclick=async()=>{
  let query;try{
    query=$('custom-query').checked?$('query-editor').value:buildQuery(area,filters,$('object-type').value,$('output-mode').value);
    if(query.includes('{{bbox}}'))query=query.replaceAll('{{bbox}}',visibleBbox().join(','));
    if(/{{.*?}}/.test(query))throw new Error('Es wird nur das Turbo-Makro {{bbox}} unterstützt.');
    if(!/\[\s*out\s*:\s*json\s*\]/i.test(query))throw new Error('Die Abfrage muss [out:json] enthalten.');
  }catch(error){status('query-status',error.message,'error');return;}
  const controller=new AbortController();running=controller;
  const requested={area:area?JSON.parse(JSON.stringify(area)):null,name:$('custom-query').checked?'Eigene Abfrage':presetName(),config:configKey(),mode:$('output-mode').value,query};
  $('run-query').disabled=true;$('query-progress').hidden=false;status('query-status');
  let seconds=0;$('progress-label').textContent='Overpass wird abgefragt …';const timer=setInterval(()=>{$('progress-label').textContent=`Abfrage läuft · ${++seconds} s${seconds>15?' · große Gebiete brauchen länger':''}`;},1000);
  try{
    // Validate the selected polygon before querying, avoiding silent empty results for non-area relations.
    if(requested.area?.kind==='relation'&&!$('custom-query').checked){const check=await overpass(areaCheckQuery(requested.area),controller.signal);const missing=missingAreaRelations(requested.area,check.elements);if(missing.length)throw new Error('Nicht alle benötigten Overpass-Gebietsgrenzen sind verfügbar. Bitte einen anderen Server oder Gebietsausschnitt wählen.');}
    const data=await overpass(query,controller.signal);
    if(!Array.isArray(data.elements))throw new Error('Die Antwort enthält keine OSM-Elemente.');
    if(data.elements.length>30000)throw new Error('Mehr als 30.000 Objekte gefunden. Bitte ein kleineres Gebiet oder einen spezifischeren Filter wählen, damit die Karte auch auf dem Handy bedienbar bleibt.');
    const normalized=normalizeElements(data.elements,requested.mode);
    features=normalized.features;selected=new Set(features.map(f=>f.id));snapshot={...requested,time:new Date().toISOString(),dataTime:data.osm3s?.timestamp_osm_base||null};pageSize=60;$('result-filter').value='';
    renderResults();drawResults();updateQuery();
    const message=features.length?`${features.length.toLocaleString('de-CH')} Objekte geladen.${normalized.skipped?` ${normalized.skipped} Objekte ohne passende Geometrie wurden übersprungen.`:''}`:'Keine passenden Objekte gefunden. Prüfe die Tags oder wähle ein anderes Gebiet.';
    status('query-status',message,features.length?'success':'');
    try{await dbSet({features,snapshot});}catch{toast('Ergebnisse geladen. Offline-Speicherung ist in diesem Browser nicht verfügbar.');}
    if(window.innerWidth<761)$('map-title').scrollIntoView({behavior:'smooth',block:'start'});
  }catch(error){status('query-status',error.name==='AbortError'?'Abfrage abgebrochen. Vorherige Ergebnisse bleiben erhalten.':error.message,'error');}
  finally{clearInterval(timer);running=null;$('run-query').disabled=false;$('query-progress').hidden=true;}
};
$('cancel-query').onclick=()=>running?.abort();
function popup(f){const box=el('div');box.append(el('strong','',f.name));const dl=el('dl');for(const [k,v] of Object.entries(f.tags)){dl.append(el('dt','',k),el('dd','',v));}box.append(dl);const a=el('a','','Auf OpenStreetMap ansehen');a.href=`https://www.openstreetmap.org/${f.osmType}/${f.osmId}`;a.target='_blank';a.rel='noopener';box.append(a);return box;}
function drawResults(){
  if(!map)return;resultLayer.clearLayers();layers.clear();
  for(const f of features){const layer=f.kind==='point'?L.circleMarker([f.point.lat,f.point.lon],{radius:6,color:'#fff',weight:2,fillColor:'#cd773b',fillOpacity:1}):L.polyline(f.segments.map(s=>s.map(p=>[p.lat,p.lon])),{color:'#c87337',weight:3,opacity:.85});layer.bindPopup(()=>popup(f));layer.addTo(resultLayer);layers.set(f.id,layer);}
  $('fit-results').hidden=!features.length;if(features.length)fitResults();
}
function fitResults(){if(resultLayer?.getLayers().length){if($('map-wrap').hidden)$('map-toggle').click();map.invalidateSize();map.fitBounds(resultLayer.getBounds(),{padding:[35,35],maxZoom:15});}}
$('fit-results').onclick=fitResults;
function selectionChanged(){
  $('select-all').checked=features.length>0&&selected.size===features.length;$('select-all').indeterminate=selected.size>0&&selected.size<features.length;
  $('export-gpx').disabled=!selected.size;const chosen=features.filter(f=>selected.has(f.id));const points=chosen.filter(f=>f.kind==='point').length;const tracks=chosen.length-points;
  $('export-summary').textContent=features.length?`${points} Wegpunkte · ${tracks} Tracks ausgewählt`:'Dein Overlay zum Mitnehmen';
  $('share-gpx').hidden=!(selected.size&&navigator.canShare&&navigator.share);
  for(const [id,layer] of layers){const on=selected.has(id);layer.setStyle({opacity:on ? .85 : .16,fillOpacity:on ? 1 : .16});}
}
function renderResults(){
  $('result-count').textContent=features.length.toLocaleString('de-CH');$('result-summary').textContent=features.length?`${features.filter(f=>f.kind==='point').length} Punkte · ${features.filter(f=>f.kind==='track').length} Tracks`:'Bereit für Kurviger & Co.';
  $('empty-state').hidden=features.length>0;$('result-content').hidden=!features.length;
  if(snapshot){$('result-context').textContent=`${areaTitle(snapshot.area)} · ${snapshot.name} · geladen ${new Date(snapshot.time).toLocaleString('de-CH')}`;$('map-badge-text').textContent=`${snapshot.name} · ${features.length} Treffer`;}else{$('result-context').textContent='';$('map-badge-text').textContent='Wähle dein Gebiet und ein Thema';}
  renderList();renderDiscovered();selectionChanged();
}
function renderList(){
  const q=$('result-filter').value.toLowerCase();const filtered=features.filter(f=>`${f.name} ${Object.entries(f.tags).map(([k,v])=>`${k}=${v}`).join(' ')}`.toLowerCase().includes(q));$('result-list').replaceChildren();
  for(const f of filtered.slice(0,pageSize)){const row=el('div',`result-row${selected.has(f.id)?'':' excluded'}`);const checkbox=el('input');checkbox.type='checkbox';checkbox.checked=selected.has(f.id);checkbox.id=`select-${f.id.replace('/','-')}`;checkbox.onchange=()=>{if(checkbox.checked)selected.add(f.id);else selected.delete(f.id);row.classList.toggle('excluded',!checkbox.checked);selectionChanged();};const label=el('label');label.htmlFor=checkbox.id;label.append(el('strong','',f.name),el('small','',`${f.kind==='point'?'Wegpunkt':'Track'} · ${Object.entries(f.tags).filter(([k])=>['surface','highway','tourism','amenity','motorcycle','mountain_pass'].includes(k)).map(([k,v])=>`${k}=${v}`).join(' · ') || f.id}`));const campInfo=campingSummary(f.tags);if(campInfo)label.append(el('small','camp-summary',campInfo));const show=el('button','icon-button');show.setAttribute('aria-label',`${f.name} auf Karte anzeigen`);show.append(icon('locate'));show.onclick=()=>{if(!map)return;if($('map-wrap').hidden)$('map-toggle').click();map.invalidateSize();const layer=layers.get(f.id);if(f.kind==='point')map.setView([f.point.lat,f.point.lon],16);else map.fitBounds(layer.getBounds(),{padding:[40,40],maxZoom:16});layer.openPopup();$('map-wrap').scrollIntoView({behavior:'smooth',block:'center'});};row.append(checkbox,label,show);$('result-list').append(row);}
  if(!filtered.length)$('result-list').append(el('p','notice','Keine Treffer für diesen Listenfilter. Die Exportauswahl bleibt unverändert.'));
  $('show-more-results').hidden=filtered.length<=pageSize;
}
$('select-all').onchange=()=>{selected=$('select-all').checked?new Set(features.map(f=>f.id)):new Set();renderList();selectionChanged();};
$('result-filter').oninput=()=>{pageSize=60;renderList();};$('show-more-results').onclick=()=>{pageSize+=60;renderList();};
function renderDiscovered(){ $('discovered-list').replaceChildren();for(const t of tagStats(features).slice(0,60)){const b=el('button','','');b.append(el('span','',`${t.key}=${t.value}`),el('small','',`${t.count} Treffer`));b.onclick=()=>{addFilter(t.key,t.value);toast('Tag als zusätzlichen UND-Filter übernommen.');};$('discovered-list').append(b);}}
function exportData(){const chosen=features.filter(f=>selected.has(f.id));const name=`${areaTitle(snapshot?.area)} - ${snapshot?.name||'Entdeckungen'}`;return {name:safeFilename(name),blob:new Blob([makeGPX(chosen,{name,source:`OpenStreetMap via Overpass API; Abfrage vom ${snapshot?.time||''}`})],{type:'application/gpx+xml'})};}
$('export-gpx').onclick=()=>{try{const {name,blob}=exportData();const url=URL.createObjectURL(blob);const a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);toast('GPX erstellt. In Kurviger als Kartenoverlay importieren.');}catch(error){toast(error.message);}};
$('share-gpx').onclick=async()=>{try{const {name,blob}=exportData();const file=new File([blob],name,{type:'application/gpx+xml'});if(!navigator.canShare({files:[file]})){toast('Dein Browser kann GPX nicht direkt teilen. Bitte herunterladen und in Kurviger importieren.');return;}await navigator.share({files:[file],title:'Mein Kartenoverlay'});}catch(error){if(error.name!=='AbortError')toast('Teilen ist nicht verfügbar. Bitte die GPX-Datei herunterladen.');}};

function renderFavorites(){ $('favorite-count').textContent=favorites.length;$('favorites-list').replaceChildren();for(const [index,f] of favorites.entries()){const row=el('div','favorite-row');const b=el('button');b.append(el('span','',`${areaTitle(f.area)} · ${f.name}`));b.onclick=()=>{setArea(f.area);filters=f.filters.map(filter=>({...filter})); presetId=f.presetId;$('object-type').value=f.type;$('output-mode').value=f.mode;$('custom-query').checked=false;renderPresets();renderFilters();updateQuery();};const remove=el('button','','×');remove.setAttribute('aria-label','Favorit löschen');remove.onclick=()=>{favorites.splice(index,1);saveLocal('overlay-favorites',favorites);renderFavorites();};row.append(b,remove);$('favorites-list').append(row);}}
$('save-favorite').onclick=()=>{if(!area||!filters.length){toast('Bitte zuerst ein Gebiet und ein Thema auswählen.');return;}if($('custom-query').checked){toast('Favoriten speichern Gebiet und Tag-Filter. Bitte dafür den Expertenmodus ausschalten.');return;}const f={area,filters,presetId,name:presetName(),type:$('object-type').value,mode:$('output-mode').value};if(!favorites.some(x=>JSON.stringify(x)===JSON.stringify(f)))favorites.push(JSON.parse(JSON.stringify(f)));favorites=favorites.slice(-20);const saved=saveLocal('overlay-favorites',favorites);renderFavorites();toast(saved?'Favorit auf diesem Gerät gespeichert.':'Browser-Speicher nicht verfügbar. Favorit nur für diese Sitzung gemerkt.');};

for(const name of ['help','settings','privacy'])$(name+'-open').onclick=()=>$(name+'-dialog').showModal();
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}}));
function loadSettingsUI(){const known=[...$('overpass-server').options].some(o=>o.value===settings.overpass);$('overpass-server').value=known?settings.overpass:'custom';$('custom-server').hidden=known;$('custom-server').value=known?'':settings.overpass;$('photon-server').value=settings.photon;}
$('overpass-server').onchange=()=>{$('custom-server').hidden=$('overpass-server').value!=='custom';};
$('settings-form').onsubmit=event=>{event.preventDefault();try{const overpass=$('overpass-server').value==='custom'?$('custom-server').value:$('overpass-server').value;const photon=$('photon-server').value;for(const value of [overpass,photon])if(new URL(value).protocol!=='https:')throw new Error('Bitte eine vollständige HTTPS-Adresse verwenden.');settings={overpass,photon};saveLocal('overlay-settings',settings);requestCache.clear();$('settings-dialog').close();toast('Einstellungen gespeichert.');}catch(error){toast(error.message);}};

function database(){return new Promise((resolve,reject)=>{const request=indexedDB.open('overlay-studio',1);request.onupgradeneeded=()=>request.result.createObjectStore('data');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});}
async function dbSet(value){const db=await database();try{await new Promise((resolve,reject)=>{const tx=db.transaction('data','readwrite');tx.objectStore('data').put(value,'last');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}finally{db.close();}}
async function dbGet(){const db=await database();try{return await new Promise((resolve,reject)=>{const r=db.transaction('data').objectStore('data').get('last');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}finally{db.close();}}
$('clear-local').onclick=async()=>{if(!confirm('Gespeicherte Ergebnisse und Favoriten auf diesem Gerät löschen?'))return;try{await dbSet(null);localStorage.removeItem('overlay-favorites');favorites=[];features=[];selected.clear();snapshot=null;renderFavorites();renderResults();drawResults();updateQuery();toast('Ergebnisse und Favoriten gelöscht.');}catch{toast('Der lokale Speicher konnte nicht gelöscht werden.');}};

async function start(){
  initMap();renderPresets();renderFavorites();loadSettingsUI();renderFilters();updateQuery();
  try{const last=await dbGet();if(last?.features&&last.snapshot){features=last.features;snapshot=last.snapshot;const saved=JSON.parse(snapshot.config);filters=saved.filters||[];$('object-type').value=saved.type||'nwr';$('output-mode').value=saved.mode||'auto';$('custom-query').checked=!!saved.custom;if(saved.custom)$('query-editor').value=saved.custom;presetId=saved.presetId||presets.find(p=>p.name===snapshot.name)?.id||null;setArea(saved.area);renderPresets();renderFilters();selected=new Set(features.map(f=>f.id));renderResults();drawResults();if(!Object.hasOwn(saved,'presetId'))snapshot.config=configKey();updateQuery();status('query-status','Letzte Ergebnisse aus diesem Browser wiederhergestellt. Eine neue Suche aktualisiert die Daten.');}}catch{/* Browsers with disabled storage remain usable. */}
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
start();
