import {buildQuery,normalizeElements,splitGeometry,makeGPX,tagStats,safeFilename,xml} from '../docs/core.js';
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
console.log(`${passed} tests passed.`);
