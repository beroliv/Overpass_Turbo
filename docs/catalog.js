export const presets = [
  {id:'viewpoint', name:'Aussichtspunkte', en:'viewpoints scenic panorama', icon:'mountain', description:'Schöne Aussichten für deine nächste Pause.', key:'tourism', value:'viewpoint', mode:'points', type:'nwr'},
  {id:'gravel', name:'Schotterwege', en:'gravel unpaved schotterstrassen schotterstraßen kies', icon:'route', description:'Straßen und Wege mit Schotter oder Feinschotter.', filters:[{key:'highway',op:'exists',value:''},{key:'surface',op:'~',value:'^(gravel|fine_gravel)$'}], mode:'lines', type:'way'},
  {id:'pass', name:'Bergpässe', en:'mountain pass pässe paesse passhöhe', icon:'mountain', description:'Als Pass markierte Punkte in OpenStreetMap.', key:'mountain_pass',value:'yes',mode:'points',type:'nwr'},
  {id:'fuel', name:'Tankstellen', en:'fuel petrol gas benzin', icon:'fuel', description:'Tankstopps entlang deiner Tour.',key:'amenity',value:'fuel',mode:'points',type:'nwr'},
  {id:'camp', name:'Campingplätze', en:'camping campsite camp zelt tent tents caravan caravans wohnwagen motorhome wohnmobil',icon:'tent',description:'Campingplätze nach Unterkunft filtern. Separate Wohnmobilstellplätze werden nicht geladen.',key:'tourism',value:'camp_site',mode:'points',type:'nwr'},
  {id:'water',name:'Trinkwasser',en:'drinking water wasser brunnen',icon:'drop',description:'Öffentliche Trinkwasserstellen.',key:'amenity',value:'drinking_water',mode:'points',type:'nwr'},
  {id:'picnic',name:'Picknickplätze',en:'picnic rastplatz pause',icon:'tree',description:'Orte für eine Pause im Grünen.',key:'tourism',value:'picnic_site',mode:'points',type:'nwr'},
  {id:'motorcycle',name:'Motorrad-Verbot',en:'motorcycle no gesperrt sperrung motorradsperrung',icon:'ban',description:'Wege mit explizitem motorcycle=no. Andere oder zeitabhängige Verbote sind damit nicht vollständig erfasst.',filters:[{key:'highway',op:'exists',value:''},{key:'motorcycle',op:'=',value:'no'}],mode:'lines',type:'way'},
  {id:'unpaved',name:'Unbefestigte Wege',en:'unpaved dirt ground earth sand unbefestigt naturstrasse naturstraße',icon:'route',description:'Wege mit explizit erfasster unbefestigter Oberfläche.',filters:[{key:'highway',op:'exists',value:''},{key:'surface',op:'~',value:'^(unpaved|gravel|fine_gravel|ground|dirt|earth|sand|grass|compacted)$'}],mode:'lines',type:'way'},
  {id:'parking',name:'Parkplätze',en:'parking parkplatz parken',icon:'parking',description:'Parkmöglichkeiten als Wegpunkte.',key:'amenity',value:'parking',mode:'points',type:'nwr'},
  {id:'cafe',name:'Cafés',en:'cafe coffee kaffee cafe',icon:'coffee',description:'Ein Kaffee zwischendurch.',key:'amenity',value:'cafe',mode:'points',type:'nwr'},
  {id:'hotel',name:'Hotels',en:'hotel übernachten unterkunft',icon:'bed',description:'Hotels als Wegpunkte für deine Reise.',key:'tourism',value:'hotel',mode:'points',type:'nwr'}
];
export const keyTranslations = {oberfläche:'surface',oberflaeche:'surface',belag:'surface',straße:'highway',strasse:'highway',wege:'highway',zugang:'access',motorrad:'motorcycle',tourismus:'tourism',einrichtung:'amenity',geschwindigkeit:'maxspeed',name:'name'};
export const valueTranslations = {gravel:'Schotter',fine_gravel:'Feinschotter',asphalt:'Asphalt',paved:'Befestigt',unpaved:'Unbefestigt',compacted:'Verdichtetes Material',ground:'Naturboden',dirt:'Erde',sand:'Sand',grass:'Gras',yes:'Ja',no:'Nein',private:'Privat',destination:'Anlieger',permissive:'Geduldet',designated:'Ausgewiesen',viewpoint:'Aussichtspunkt',fuel:'Tankstelle',camp_site:'Campingplatz',drinking_water:'Trinkwasser',cafe:'Café',hotel:'Hotel',track:'Wirtschaftsweg',path:'Pfad',residential:'Wohnstraße',service:'Erschließungsweg',primary:'Hauptstraße',secondary:'Überregionale Straße',tertiary:'Regionale Straße',unclassified:'Nebenstraße',motorway:'Autobahn',footway:'Fußweg',cycleway:'Radweg',parking:'Parkplatz'};
export const filtersFor = preset => preset.filters ? preset.filters.map(f=>({...f})) : [{key:preset.key,op:'=',value:preset.value}];

export const campingTypes = {tents:'Zelt',caravans:'Wohnwagen',motorhome:'Wohnmobil',all:'Alle Campingplätze'};
export function campingFilters({type='tents',includeUnknown=false}={}) {
  if(!Object.hasOwn(campingTypes,type))throw new Error('Unbekannte Camping-Unterkunft.');
  const filters=[{key:'tourism',op:'=',value:'camp_site'}];
  if(type!=='all')filters.push({key:type,op:includeUnknown?'!=':'=',value:includeUnknown?'no':'yes'});
  return filters;
}
export function campingFromFilters(filters) {
  const f=filters.find(f=>['tents','caravans','motorhome'].includes(f.key)&&['=','!='].includes(f.op));
  return {type:f?.key||'all',includeUnknown:f?.op==='!='};
}
export function campingName(options) {return `Campingplätze · ${campingTypes[options.type]}${options.type!=='all'?(options.includeUnknown?' (inkl. ungeklärter Angaben)':' (bestätigt)'):''}`;}
export function campingSummary(tags) {
  if(!['camp_site','caravan_site'].includes(tags.tourism))return '';
  return Object.entries(campingTypes).filter(([key])=>key!=='all').map(([key,label])=>`${label}: ${tags[key]==='yes'?'ja':tags[key]==='no'?'nein':tags[key]||'unbekannt'}`).join(' · ');
}
export const isFranceArea = area => area?.kind==='relation'&&[2202162,1403916].includes(area.id);
export function franceArea(scope,source={}) {
  if(!['europe','all'].includes(scope))throw new Error('Unbekannter Gebietsteil.');
  const fullBbox=source.fullBbox||(source.id===2202162?source.bbox:null)||[-85,-180,85,180];
  const europe=scope==='europe';
  return {kind:'relation',id:europe?1403916:2202162,name:europe?'Frankreich · Europa inkl. Korsika':'Frankreich · inkl. Übersee',subtitle:europe?'Europäischer Teil, ohne Überseegebiete':'Gesamtes Staatsgebiet einschließlich Übersee',bbox:europe?[41.2611155,-5.4517733,51.3055721,9.8282225]:fullBbox,center:europe?[46.6,2.5]:[10,0],fullBbox};
}

// Mainland scopes use real administrative exclusions, not a geographic guess from a place name.
// The registry covers the major island regions relevant for European road trips.
const mainlandScopes = {
  FR:{name:'Frankreich',fullId:2202162,baseId:1403916,exclude:[76910],label:'ohne Korsika und Überseegebiete',bbox:[42.2,-5.6,51.4,8.4],center:[46.6,2.5]},
  ES:{name:'Spanien',exclude:[348981,349048],landBbox:[35.95,-9.8,44.2,4],label:'ohne Balearen, Kanaren und nordafrikanische Gebiete',bbox:[35.95,-9.5,44.1,3.5],center:[40.3,-3.6]},
  IT:{name:'Italien',exclude:[39152,7361997],label:'ohne Sizilien und Sardinien',bbox:[37.8,6.5,47.2,18.7],center:[42.8,12.5]},
  PT:{name:'Portugal',exclude:[1629145,1629146],label:'ohne Madeira und Azoren',bbox:[36.8,-9.6,42.3,-6.1],center:[39.5,-8]}
};
const normalizePlace = value=>String(value??'').normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase('de').trim().replace(/\s+/g,' ');
const countryNames = typeof Intl.DisplayNames==='function'?['de','en'].map(lang=>new Intl.DisplayNames(lang,{type:'region',fallback:'none'})):[];
export function featureCountryCode(feature){
  const p=feature?.properties||{};
  if(p.osm_type!=='R')return null;
  if([2202162,1403916].includes(Number(p.osm_id)))return 'FR';
  const code=String(p.countrycode||'').toUpperCase();
  return p.type==='country'&&/^[A-Z]{2}$/.test(code)?code:null;
}
function exactCountry(feature,q){
  const p=feature.properties,code=featureCountryCode(feature);
  if(!code&&p.type!=='country')return false;
  const names=[p.name,p.country];
  if(code)names.push(...countryNames.map(n=>n.of(code)),mainlandScopes[code]?.name);
  return names.some(n=>n&&normalizePlace(n)===q);
}
export function rankPlaces(features,query){
  const q=normalizePlace(query);
  const valid=(Array.isArray(features)?features:[]).filter(f=>['R','N','W'].includes(f?.properties?.osm_type)&&Array.isArray(f.geometry?.coordinates)&&f.geometry.coordinates.slice(0,2).every(Number.isFinite)&&f.geometry.coordinates.length>=2);
  const exact=valid.filter(f=>exactCountry(f,q)&&f.properties.osm_type==='R');
  const rank=f=>{const p=f.properties;return (normalizePlace(p.name)===q?100:0)+({country:50,state:40,county:30,city:20,district:15,locality:10}[p.type]||0)+(p.osm_type==='R'?1:0);};
  const ordered=(exact.length?exact:valid).slice().sort((a,b)=>rank(b)-rank(a));
  const seen=new Set();
  return ordered.filter(f=>{
    const p=f.properties,code=featureCountryCode(f);
    const key=exact.length&&code?'country:'+code:p.osm_type+'/'+p.osm_id;
    if(seen.has(key))return false;seen.add(key);return true;
  });
}
export function supportedCountry(area){
  if(area?.kind!=='relation')return null;
  if(isFranceArea(area))return 'FR';
  return Object.hasOwn(mainlandScopes,area.countryCode)?area.countryCode:null;
}
export function countryScope(area){
  if(!supportedCountry(area))return null;
  if(area.scope)return area.scope;
  return isFranceArea(area)&&area.id===1403916?'europe':'all';
}
export function countryScopeOptions(area){
  const code=supportedCountry(area);if(!code)return [];
  const config=mainlandScopes[code];
  return [['mainland','Festland · '+config.label],...(code==='FR'?[['europe','Europa inklusive Korsika']]:[]),['all','Gesamtes Staatsgebiet']];
}
export function countryArea(scope,source){
  const code=supportedCountry(source),config=mainlandScopes[code];
  if(!config||!countryScopeOptions(source).some(([value])=>value===scope))throw new Error('Unbekannter Gebietsteil.');
  const full=source.fullCountry||{id:config.fullId||source.id,bbox:code==='FR'?(source.fullBbox||(source.id===2202162?source.bbox:null)||[-85,-180,85,180]):source.bbox,center:source.center};
  if(code==='FR'&&scope==='europe')return {...franceArea('europe',{fullBbox:full.bbox}),countryCode:code,scope,fullCountry:full};
  if(scope==='all')return {kind:'relation',id:full.id,name:config.name+' · gesamtes Staatsgebiet',subtitle:'Land · Alle Landesgebiete',bbox:full.bbox,center:full.center,countryCode:code,scope,fullCountry:full};
  return {kind:'relation',id:config.baseId||full.id,name:config.name+' · Festland',subtitle:'Land · '+config.label,bbox:[...config.bbox],center:[...config.center],excludeRelationIds:[...config.exclude],...(config.landBbox?{landBbox:[...config.landBbox]}:{}),countryCode:code,scope,fullCountry:full};
}
export function placeArea(feature,query,radius){
  const p=feature.properties,center=[feature.geometry.coordinates[1],feature.geometry.coordinates[0]],code=featureCountryCode(feature);
  const typeLabel=({country:'Land',state:'Region / Bundesland',county:'Bezirk / Landkreis',city:'Stadt / Gemeinde',district:'Ortsteil',locality:'Ort',street:'Strasse',house:'Adresse',island:'Insel',islet:'Insel'})[p.type]||(p.osm_value==='island'?'Insel':'Ort / Gebiet');
  const subtitle=[code?'Land':typeLabel,p.city,p.county,p.state,p.country].filter((v,i,a)=>v&&v!==p.name&&a.indexOf(v)===i).join(' · ');
  const area=p.osm_type==='R'?{kind:'relation',id:Number(p.osm_id),name:p.name||query,subtitle,center,bbox:p.extent?[p.extent[3],p.extent[0],p.extent[1],p.extent[2]]:null,...(code?{countryCode:code}:{})}:{kind:'around',lat:center[0],lon:center[1],radius,name:p.name||query,subtitle};
  return supportedCountry(area)?countryArea('mainland',area):area;
}
