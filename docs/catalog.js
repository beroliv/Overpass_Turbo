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
