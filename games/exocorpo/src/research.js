import { TECH, TECH_BY_ID } from './data.js';

export function researchLayout(branch) {
  const nodes=TECH.filter(t=>t.branch===branch);
  const ranks=new Map();
  function rank(tech,visiting=new Set()) {
    if(ranks.has(tech.id))return ranks.get(tech.id);
    if(visiting.has(tech.id))throw new Error('Research dependencies contain a cycle.');
    const next=new Set(visiting);next.add(tech.id);
    const parents=tech.requires.map(id=>TECH_BY_ID[id]).filter(t=>t.branch===branch);
    const value=parents.length?Math.max(...parents.map(t=>rank(t,next)))+1:0;
    ranks.set(tech.id,value);return value;
  }
  nodes.forEach(t=>rank(t));
  const layers=[];
  for(const tech of nodes)(layers[ranks.get(tech.id)]||=([])).push(tech);
  const width=Math.max(800,...layers.map(layer=>layer.length*190));
  const positions=new Map();
  for(let row=0;row<layers.length;row++) {
    const layer=layers[row],spacing=width/layer.length;
    layer.forEach((tech,i)=>positions.set(tech.id,{x:spacing*(i+.5)-82,y:36+row*190,w:164,h:120,rank:row}));
  }
  const edges=nodes.flatMap(tech=>tech.requires.filter(id=>positions.has(id)).map(id=>({from:id,to:tech.id})));
  return {nodes,positions,edges,width,height:layers.length*190+35,layers};
}
export function prerequisiteClosure(id) {
  const found=new Set();
  function visit(key) {
    if(found.has(key))return;
    const tech=TECH_BY_ID[key];if(!tech)throw new Error('Unknown research prerequisite.');
    found.add(key);tech.requires.forEach(visit);
  }
  visit(id);found.delete(id);return found;
}
