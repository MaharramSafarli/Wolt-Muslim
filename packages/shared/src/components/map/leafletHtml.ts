import { TILE_ATTRIBUTION, TILE_URL } from '../../config';
import { colors } from '../../theme';
import { LEAFLET_CSS, LEAFLET_JS } from './leafletAssets';

// Escape so the inlined code can't close the surrounding <script> tag
const inlineJs = LEAFLET_JS.replace(/<\/script/gi, '<\\/script');

/**
 * Self-contained Leaflet page (OpenStreetMap) shown inside a WebView.
 * The app sends { markers, route, line, fit, center, zoom, pickable } with injectJavaScript;
 * the page answers { type: 'pick', lat, lng } when the map is tapped.
 */
export function leafletHtml() {
  return `<!doctype html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<style>${LEAFLET_CSS}</style>
<script>${inlineJs}</script>
<style>
html,body,#map{margin:0;padding:0;height:100%;width:100%;background:#eef2f5}
.m{display:flex;align-items:center;justify-content:center;border-radius:50%;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.3);font-size:17px}
.store{background:#202125}.home{background:${colors.primary}}.courier{background:#fff;border-color:${colors.primary};font-size:22px}.pin{background:${colors.primary}}
.leaflet-control-attribution{font-size:9px}
</style></head><body><div id="map"></div><script>
var map=L.map('map',{zoomControl:false}).setView([40.4093,49.8671],13);
L.tileLayer(${JSON.stringify(TILE_URL)},{maxZoom:19,attribution:${JSON.stringify(TILE_ATTRIBUTION)}}).addTo(map);
var markers={},lines=[],lastKey='',lastLine='',pickable=false;
var EMOJI={store:'🏪',home:'🏠',courier:'🛵',pin:'📍'};
function icon(kind){var s=kind==='courier'?44:36;return L.divIcon({className:'',html:'<div class="m '+kind+'" style="width:'+s+'px;height:'+s+'px">'+EMOJI[kind]+'</div>',iconSize:[s,s],iconAnchor:[s/2,s/2]});}
function send(m){if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify(m))}
function animate(m,to){var from=m.getLatLng(),t0=performance.now(),d=900;function step(t){var k=Math.min(1,(t-t0)/d);m.setLatLng([from.lat+(to[0]-from.lat)*k,from.lng+(to[1]-from.lng)*k]);if(k<1)requestAnimationFrame(step)}requestAnimationFrame(step)}
window.__update=function(d){
  pickable=!!d.pickable;
  var seen={},ms=d.markers||[];
  ms.forEach(function(mk){seen[mk.id]=1;var ll=[mk.lat,mk.lng];
    if(markers[mk.id]){if(markers[mk.id]._k!==mk.kind){markers[mk.id].setIcon(icon(mk.kind));markers[mk.id]._k=mk.kind}animate(markers[mk.id],ll)}
    else{var m=L.marker(ll,{icon:icon(mk.kind)}).addTo(map);m._k=mk.kind;if(mk.label)m.bindTooltip(mk.label);markers[mk.id]=m}});
  Object.keys(markers).forEach(function(id){if(!seen[id]){map.removeLayer(markers[id]);delete markers[id]}});
  lines.forEach(function(l){map.removeLayer(l)});lines=[];
  if(d.line&&d.line.length>1)lines.push(L.polyline(d.line,{color:'${colors.primary}',weight:5,opacity:.85}).addTo(map));
  var r=(d.route||[]).map(function(id){var m=ms.find(function(x){return x.id===id});return m?[m.lat,m.lng]:null}).filter(Boolean);
  if(r.length>1)lines.push(L.polyline(r,{color:'${colors.primary}',weight:3,dashArray:'8 8',opacity:.8}).addTo(map));
  var key=ms.map(function(m){return m.id}).sort().join(',');
  if(d.center){map.setView([d.center.lat,d.center.lng],d.zoom||map.getZoom())}
  else if(d.fit!==false&&key!==lastKey&&ms.length){
    if(ms.length===1)map.setView([ms[0].lat,ms[0].lng],d.zoom||15);
    else map.fitBounds(L.latLngBounds(ms.map(function(m){return[m.lat,m.lng]})),{padding:[50,50],maxZoom:16});
  }
  lastKey=key;
};
map.on('click',function(e){if(pickable)send({type:'pick',lat:e.latlng.lat,lng:e.latlng.lng})});
send({type:'ready'});
</script></body></html>`;
}
