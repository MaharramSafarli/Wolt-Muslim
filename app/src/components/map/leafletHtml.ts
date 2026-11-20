import { TILE_ATTRIBUTION, TILE_URL } from '@/config';
import { colors } from '@/theme';
import { LEAFLET_CSS, LEAFLET_JS } from './leafletAssets';

// Escape so the inlined code can't close the surrounding <script> tag
const inlineJs = LEAFLET_JS.replace(/<\/script/gi, '<\\/script');

/**
 * A self-contained Leaflet page. Used inside a WebView (iOS/Android) and an iframe (web).
 * The host sends { markers, route, fit, center, zoom, pickable } with postMessage;
 * the page answers with { type: 'pick', lat, lng } when the user taps the map.
 */
export function leafletHtml(interactive: boolean) {
  return `<!doctype html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<style>${LEAFLET_CSS}</style>
<script>${inlineJs}</script>
<style>
html,body,#map{margin:0;padding:0;height:100%;width:100%;background:#eef2f5}
.m{display:flex;align-items:center;justify-content:center;border-radius:50%;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.3);font-size:18px}
.store{background:#202125}.home{background:${colors.primary}}.courier{background:#fff;border-color:${colors.primary};font-size:22px}
.me{background:${colors.primary};width:14px!important;height:14px!important;box-shadow:0 0 0 6px rgba(0,157,224,.25)}
.pin{background:${colors.primary}}
.leaflet-control-attribution{font-size:9px}
</style></head><body><div id="map"></div><script>
var interactive=${interactive ? 'true' : 'false'};
var map=L.map('map',{zoomControl:false,attributionControl:true,dragging:interactive,touchZoom:interactive,scrollWheelZoom:interactive,doubleClickZoom:interactive}).setView([40.4093,49.8671],13);
L.tileLayer(${JSON.stringify(TILE_URL)},{maxZoom:19,attribution:${JSON.stringify(TILE_ATTRIBUTION)}}).addTo(map);
var markers={},lines=[],lastKey='',pickable=false;
var EMOJI={store:'🏪',home:'🏠',courier:'🛵',me:'',pin:'📍'};
function icon(kind){var s=kind==='courier'?44:kind==='me'?14:36;return L.divIcon({className:'',html:'<div class="m '+kind+'" style="width:'+s+'px;height:'+s+'px">'+EMOJI[kind]+'</div>',iconSize:[s,s],iconAnchor:[s/2,s/2]});}
function send(msg){var s=JSON.stringify(msg);if(window.ReactNativeWebView){window.ReactNativeWebView.postMessage(s)}else if(window.parent){window.parent.postMessage(s,'*')}}
function animate(m,to){var from=m.getLatLng(),t0=performance.now(),d=900;function step(t){var k=Math.min(1,(t-t0)/d);m.setLatLng([from.lat+(to[0]-from.lat)*k,from.lng+(to[1]-from.lng)*k]);if(k<1)requestAnimationFrame(step)}requestAnimationFrame(step)}
function update(data){
  pickable=!!data.pickable;
  var seen={};
  (data.markers||[]).forEach(function(mk){seen[mk.id]=1;var ll=[mk.lat,mk.lng];
    if(markers[mk.id]){if(markers[mk.id]._kind!==mk.kind){markers[mk.id].setIcon(icon(mk.kind));markers[mk.id]._kind=mk.kind}animate(markers[mk.id],ll)}
    else{var m=L.marker(ll,{icon:icon(mk.kind)}).addTo(map);m._kind=mk.kind;if(mk.label)m.bindTooltip(mk.label);markers[mk.id]=m}});
  Object.keys(markers).forEach(function(id){if(!seen[id]){map.removeLayer(markers[id]);delete markers[id]}});
  lines.forEach(function(l){map.removeLayer(l)});lines=[];
  var r=(data.route||[]).map(function(id){var m=(data.markers||[]).find(function(x){return x.id===id});return m?[m.lat,m.lng]:null}).filter(Boolean);
  if(r.length>1)lines.push(L.polyline(r,{color:'${colors.primary}',weight:4,dashArray:'8 8',opacity:.8}).addTo(map));
  var key=(data.markers||[]).map(function(m){return m.id}).sort().join(',');
  if(data.center){map.setView([data.center.lat,data.center.lng],data.zoom||map.getZoom())}
  else if(data.fit!==false&&key!==lastKey&&data.markers&&data.markers.length){
    if(data.markers.length===1)map.setView([data.markers[0].lat,data.markers[0].lng],data.zoom||15);
    else map.fitBounds(L.latLngBounds(data.markers.map(function(m){return[m.lat,m.lng]})),{padding:[50,50],maxZoom:16});
  }
  lastKey=key;
}
map.on('click',function(e){if(pickable)send({type:'pick',lat:e.latlng.lat,lng:e.latlng.lng})});
function onMsg(e){try{var d=typeof e.data==='string'?JSON.parse(e.data):e.data;if(d&&d.__map)update(d)}catch(err){}}
window.addEventListener('message',onMsg);document.addEventListener('message',onMsg);
window.__update=update;
send({type:'ready'});
</script></body></html>`;
}
