import {buildQuery,queryResultElements,missingAreaRelations,normalizeElements,splitGeometry,makeGPX,tagStats,safeFilename,xml} from '../docs/core.js';
import {campingFilters,campingFromFilters,campingName,campingSummary,franceArea,isFranceArea,rankPlaces,placeArea,countryArea,countryScope,countryScopeOptions} from '../docs/catalog.js';
let passed=0;
function test(name,fn){try{fn();console.log(`PASS ${name}`);passed++;}catch(e){throw new Error(`${name}: ${e.message}`);}}
function equal(actual,expected){if(JSON.stringify(actual)!==JSON.stringify(expected))throw new Error(`Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);}
function ok(value){if(!value)throw new Error('Assertion failed');}
function throws(fn){let did=false;try{fn();}catch{did=true;}ok(did);}
const p=(lat,lon)=>({lat,lon});
test('Area IDs are used without depending on translated names',()=>{const q=buildQuery({kind:'relation',id:123},[{key:'tourism',op:'=',value:'viewpoint'}]);ok(q.includes('rel(123); map_to_area'));ok(q.includes('nwr["tourism"="viewpoint"](area.gebiet)'));});
test('Global bbox ordering and negative coordinates',()=>{const q=buildQuery({kind:'bbox',bbox:[-35,17,-33,20]},[{key:'amenity',op:'exists'}]);ok(q.includes('(-35,17,-33,20)'));});
test('Reject missing area, filters, invalid IDs and wrapped bbox',()=>{throws(()=>buildQuery(null,[{}]));throws(()=>buildQuery({kind:'relation',id:1},[]));throws(()=>buildQuery({kind:'relation',id:'1);node;'},[{}]));throws(()=>buildQuery({kind:'bbox',bbox:[0,170,10,190]},[{key:'x',op:'exists'}]));});
test('Quotes and backslashes cannot break tag query syntax',()=>{const q=buildQuery({kind:'relation',id:1},[{key:'name',op:'=',value:'a";node;\\b'}]);ok(q.includes('["name"="a\\";node;\\\\b"]'));});
test('Radius must be valid and bounded',()=>{throws(()=>buildQuery({kind:'around',lat:91,lon:0,radius:5000},[{key:'x',op:'exists'}]));const q=buildQuery({kind:'around',lat:0,lon:0,radius:5000},[{key:'x',op:'exists'}]);ok(q.includes('(around:5000,0,0)'));});
test('Geometry gaps are separate segments',()=>{equal(splitGeometry([p(1,1),p(2,2),null,p(5,5),p(6,6),p(91,0)]).map(s=>s.length),[2,2]);});
test('Nodes, ways and relation members export without fabricated connections',()=>{const {features}=normalizeElements([{type:'node',id:1,lat:1,lon:2,tags:{name:'A & B <café>'}},{type:'way',id:2,geometry:[p(3,4),p(4,5)]},{type:'relation',id:3,members:[{type:'way',ref:4,geometry:[p(6,7),p(7,8)]},{type:'way',ref:5,geometry:[p(8,9),p(9,10)]}]}]);equal(features.map(f=>f.kind),['point','track','track']);const gpx=makeGPX(features,{time:'2026-12-30T12:00:00Z'});equal((gpx.match(/<trk>/g)||[]).length,2);equal((gpx.match(/<trkseg>/g)||[]).length,3);equal((gpx.match(/<wpt /g)||[]).length,1);ok(gpx.includes('A &amp; B &lt;café&gt;'));ok(gpx.indexOf('<wpt')<gpx.indexOf('<trk>'));ok(!gpx.includes('<rte>'));});
test('Duplicate OSM objects and repeated standalone relation members are deduplicated',()=>{const w={type:'way',id:2,geometry:[p(1,1),p(2,2)]};equal(normalizeElements([w,w,{type:'relation',id:3,members:[{type:'way',ref:2,geometry:w.geometry}]}]).features.length,1);});
test('center output creates POIs from areas',()=>{const {features}=normalizeElements([{type:'way',id:2,center:p(47,9),tags:{amenity:'fuel'}}],'points');equal(features[0].kind,'point');equal(features[0].point,p(47,9));});
test('Node references can reconstruct user query ways',()=>{const r=normalizeElements([{type:'way',id:2,nodes:[1,3]},{type:'node',id:1,lat:1,lon:2},{type:'node',id:3,lat:3,lon:4}],'lines');equal(r.features.length,1);equal(r.features[0].segments[0],[p(1,2),p(3,4)]);});
test('Large geometries do not overflow function argument limits',()=>{const geometry=Array.from({length:150000},(_,i)=>p(i%90,i%180));const r=normalizeElements([{type:'way',id:1,geometry}],'points');equal(r.features.length,1);});
test('Tag frequencies and safe filenames',()=>{equal(tagStats([{tags:{surface:'gravel'}},{tags:{surface:'gravel'}}])[0].count,2);equal(safeFilename('../Pässe / Tirol'), 'Passe-Tirol.gpx');equal(xml('a\u0001b'),'ab');throws(()=>makeGPX([]));});
test('France defaults can use a real metropolitan area including Corsica',()=>{const source={kind:'relation',id:2202162,name:'France',bbox:[-50,-179,52,179]};const europe=franceArea('europe',source);equal(europe.id,1403916);ok(europe.bbox[0]<41.4&&europe.bbox[3]>9.5);ok(buildQuery(europe,campingFilters(),'nwr','points').includes('rel(1403916)'));const whole=franceArea('all',europe);equal(whole.id,2202162);equal(whole.bbox,source.bbox);equal(source.id,2202162);ok(isFranceArea(europe));ok(!isFranceArea({kind:'relation',id:123}));});
test('Country and viewport are intersected, not substituted',()=>{const q=buildQuery({kind:'relation',id:123,clipBbox:[42,2,44,5]},campingFilters(),'nwr','points');ok(q.includes('rel(123)'));ok(q.includes('(area.gebiet)(42,2,44,5)'));throws(()=>buildQuery({kind:'relation',id:123,clipBbox:[42,170,44,190]},campingFilters()));});
test('Tent default excludes caravan sites and requires explicit tents=yes',()=>{const filters=campingFilters();equal(filters,[{key:'tourism',op:'=',value:'camp_site'},{key:'tents',op:'=',value:'yes'}]);const q=buildQuery(franceArea('europe'),filters,'nwr','points');ok(q.includes('["tourism"="camp_site"]["tents"="yes"]'));ok(q.endsWith('out center;'));ok(!q.includes('caravan_site'));});
test('Camping subcategories use distinct OSM keys',()=>{for(const type of ['tents','caravans','motorhome']){const filters=campingFilters({type});equal(filters[1].key,type);equal(filters[1].value,'yes');equal(campingFromFilters(filters),{type,includeUnknown:false});}equal(campingFilters({type:'all'}).length,1);throws(()=>campingFilters({type:'camper'}));});
test('Unknown accommodation is opt-in, excludes explicit no and survives restoration',()=>{const options={type:'tents',includeUnknown:true};const filters=campingFilters(options);equal(filters[1],{key:'tents',op:'!=',value:'no'});equal(campingFromFilters(filters),options);ok(campingName(options).includes('ungeklärter'));equal(campingFromFilters([{key:'tourism',op:'=',value:'camp_site'}]).type,'all');});
test('Camping results expose missing suitability instead of implying permission',()=>{equal(campingSummary({tourism:'camp_site',tents:'yes',caravans:'no'}),'Zelt: ja · Wohnwagen: nein · Wohnmobil: unbekannt');equal(campingSummary({tourism:'viewpoint'}),'');});
const place=(name,type,osm_id,countrycode,extra={})=>({properties:{name,type,osm_id,osm_type:'R',countrycode,...extra},geometry:{coordinates:[2,46]}});
const france=place('Frankreich','country',2202162,'FR',{extent:[-180,52,180,-50]});
const franceEU=place('Frankreich EU','state',1403916,'FR');
const dubai=place('Frankreich','island',999,'AE',{country:'Vereinigte Arabische Emirate'});
const corsica=place('Korsika','state',76910,'FR',{country:'Frankreich'});
test('Exact country searches show the country, not namesakes or duplicate subareas',()=>{
  equal(rankPlaces([dubai,corsica,franceEU,france],'Frankreich'),[france]);
  equal(rankPlaces([dubai,france],' France '),[france]);
  ok(rankPlaces([dubai,france],'Frankreich, Dubai').includes(dubai));
  equal(rankPlaces([france,corsica],'Korsika')[0],corsica);
});
test('Exact country preference works globally, including diacritics and island countries',()=>{
  const georgia=place('Georgien','country',100,'GE'),state=place('Georgien','state',101,'US');
  equal(rankPlaces([state,georgia],'Georgien'),[georgia]);
  const austria=place('Österreich','country',102,'AT');
  equal(rankPlaces([austria],'Osterreich'),[austria]);
  const iceland=place('Island','country',103,'IS');
  equal(placeArea(iceland,'Island',10000).id,103);equal(countryScopeOptions(placeArea(iceland,'Island',10000)),[]);
});
test('France mainland is the new default; Corsica remains an independent selection',()=>{
  const a=placeArea(france,'Frankreich',10000);
  equal(a.id,1403916);equal(a.excludeRelationIds,[76910]);equal(countryScope(a),'mainland');
  equal(placeArea(corsica,'Korsika',10000).id,76910);ok(!placeArea(corsica,'Korsika',10000).excludeRelationIds);
  const q=buildQuery(a,campingFilters(),'nwr','points');
  ok(q.includes('rel(1403916); map_to_area -> .gebiet;'));
  ok(q.includes('rel(76910); map_to_area -> .ausgeschlossen;'));
  ok(q.includes('nwr["tourism"="camp_site"]["tents"="yes"](area.gebiet)->.treffer;'));
  ok(q.includes('(.treffer; - nwr.treffer(area.ausgeschlossen););'));ok(q.endsWith('out center;'));
  equal(countryArea('all',a).id,2202162);
  const europe=countryArea('europe',a);equal(europe.id,1403916);ok(!europe.excludeRelationIds);
  equal(countryScope(franceArea('europe')),'europe');equal(countryScope(franceArea('all')),'all');
  equal(countryArea('mainland',JSON.parse(JSON.stringify(a))).excludeRelationIds,[76910]);
});
test('Spain, Italy and Portugal use independent mainland scopes, with whole country opt-in',()=>{
  for(const [code,name,ids] of [['ES','Spanien',[348981,349048]],['IT','Italien',[39152,7361997]],['PT','Portugal',[1629145,1629146]]]){
    const a=placeArea(place(name,'country',111,code),name,10000);
    equal(a.scope,'mainland');equal(a.excludeRelationIds,ids);equal(a.id,111);
    const all=countryArea('all',a);equal(all.id,111);ok(!all.excludeRelationIds);ok(!all.landBbox);
    equal(countryArea('mainland',all).excludeRelationIds,ids);
    const q=buildQuery(a,campingFilters(),'way','lines');ok(q.includes('way.treffer(area.ausgeschlossen)'));ok(q.includes(`rel(id:${ids.join(',')}); map_to_area -> .ausgeschlossen;`));ok(q.includes('(.gebiet; .ausgeschlossen;); out ids;'));
    const clipped=buildQuery({...a,clipBbox:[40,-4,42,2]},campingFilters(),'node','points');ok(clipped.includes('(area.gebiet)(40,-4,42,2)'));
  }
  const spain=placeArea(place('Spanien','country',111,'ES'),'Spanien',10000);
  ok(buildQuery(spain,campingFilters()).includes('(35.95,-9.8,44.2,4)'));
  ok(buildQuery({...spain,clipBbox:[34,-5,38,0]},campingFilters()).includes('(35.95,-5,38,0)'));
  throws(()=>buildQuery({...spain,clipBbox:[27,-17,29,-15]},campingFilters()));
});
test('Single area query includes its validation marker',()=>{ok(buildQuery({kind:'relation',id:123},campingFilters()).includes('rel(123); map_to_area -> .gebiet;\n.gebiet out ids;'));});
test('Missing island boundaries fail closed before any result query',()=>{
  const a=placeArea(france,'Frankreich',10000);
  ok(buildQuery(a,campingFilters()).includes('(.gebiet; .ausgeschlossen;); out ids;'));
  equal(missingAreaRelations(a,[{type:'area',id:3601403916}]),[76910]);
  equal(missingAreaRelations(a,[{type:'area',id:3601403916},{type:'area',id:3600076910}]),[]);
  throws(()=>buildQuery({...a,excludeRelationIds:['1);node;']},campingFilters()));
});
test('Single response validates all area markers and excludes them from POIs and counts',()=>{
  const a=placeArea(france,'Frankreich',10000),main={type:'area',id:3601403916},island={type:'area',id:3600076910},poi={type:'node',id:1,lat:45,lon:2};
  equal(queryResultElements([main,island,poi],a),[poi]);
  throws(()=>queryResultElements([main,poi],a));throws(()=>queryResultElements([poi],a));
  equal(queryResultElements([poi],a,true),[poi]);
  equal(queryResultElements([poi],{kind:'bbox'}),[poi]);
  ok(!buildQuery({kind:'bbox',bbox:[43,1,44,2]},campingFilters()).includes('out ids;'));
});
console.log(`${passed} tests passed.`);
