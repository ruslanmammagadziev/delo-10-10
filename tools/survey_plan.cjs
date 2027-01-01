// OSM subset from the game's local metre projection. No player or session data.
const fs=require('node:fs');
global.window={};
require('../js/village/geodata.js');
const {lon,lat,dx,dz,bounds,roads,houses}=window.KubachiGeoData;
fs.mkdirSync('site/kubachi',{recursive:true});
fs.writeFileSync('site/kubachi/plan.json',JSON.stringify({
  source:'© OpenStreetMap contributors · ODbL 1.0 · https://www.openstreetmap.org/copyright',
  lon,lat,dx,dz,bounds,roads:roads.map(([,kind,name,line])=>[kind,name,line]),houses:houses.map(h=>h[3])
}));
