export const TYPE_FONTS = ['Arial','Georgia','Verdana','Impact','Trebuchet MS','Courier New','Times New Roman'];
const finite = (value, fallback, min, max) => Number.isFinite(Number(value)) ? Math.max(min,Math.min(max,Number(value))) : fallback;
const color = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
export function normalizeTypography(value = {}) {
  if(!value||typeof value!=='object')value={};
  return { fontFamily:TYPE_FONTS.includes(value.fontFamily)?value.fontFamily:'Arial',fontSize:finite(value.fontSize,54,14,160),fontWeight:[400,600,700,900].includes(+value.fontWeight)?+value.fontWeight:700,
    align:['left','center','right'].includes(value.align)?value.align:'center',textColor:color(value.textColor,'#ffffff'),subtitleColor:color(value.subtitleColor,'#a5b8a9'),backgroundColor:color(value.backgroundColor,'#13221b'),backgroundOpacity:finite(value.backgroundOpacity,.94,0,1),
    lineHeight:finite(value.lineHeight,1.25,1,2),outlineWidth:finite(value.outlineWidth,2,0,8),uppercase:!!value.uppercase };
}
export function normalizeGraphic(value = {}) {
  if(!value||typeof value!=='object')value={};
  return { rows:typeof value.rows==='string'?value.rows.slice(0,24000):'',links:typeof value.links==='string'?value.links.slice(0,12000):'',
    from:finite(value.from,0,-1e12,1e12),to:finite(value.to,100,-1e12,1e12),maximum:finite(value.maximum,100,.0001,1e12),decimals:Math.round(finite(value.decimals,0,0,4)),
    prefix:typeof value.prefix==='string'?value.prefix.slice(0,20):'',suffix:typeof value.suffix==='string'?value.suffix.slice(0,20):'',
    revealSeconds:finite(value.revealSeconds,3,.2,60),showValues:value.showValues!==false,showLegend:value.showLegend!==false };
}
export function parseGraphicRows(source) {
  source=String(source||'');
  let first='',inQuotes=false;
  for(let i=0;i<source.length;i++){
    const char=source[i];if(char==='"'){if(inQuotes&&source[i+1]==='"')i++;else inQuotes=!inQuotes;}
    else if(!inQuotes){if(char==='\r'||char==='\n')break;first+=char;}
  }
  const delimiter=first.includes('\t')?'\t':first.includes(',')?',':first.includes(';')?';':',';
  const rows=[];let row=[],cell='',quoted=false;
  for(let index=0;index<source.length;index++){
    const char=source[index];
    if(char==='"'){if(quoted&&source[index+1]==='"'){cell+='"';index++;}else quoted=!quoted;}
    else if(char===delimiter&&!quoted){row.push(cell.trim());cell='';}
    else if((char==='\n'||char==='\r')&&!quoted){if(char==='\r'&&source[index+1]==='\n')index++;row.push(cell.trim());if(row.some(Boolean))rows.push(row);row=[];cell='';}
    else cell+=char;
  }
  if(quoted)throw Error('Close the quoted cell in your data. Use two quotation marks to include a quote inside a cell.');
  row.push(cell.trim());if(row.some(Boolean))rows.push(row);
  if(rows.length>65)throw Error('Use up to 64 data rows plus a header. Split larger datasets across multiple templates.');
  if(rows.some(row=>row.length>12))throw Error('Use up to 12 columns in one template.');
  return rows.map(row=>row.map(cell=>cell.slice(0,240)));
}
const numeric = (cell, label) => {
  const value=String(cell??'').replace(/,/g,'').replace(/%$/,'').trim();
  if(!value||!Number.isFinite(Number(value)))throw Error(`Enter a numeric ${label}; found “${String(cell??'').slice(0,40)}”.`);
  if(Math.abs(Number(value))>1e12)throw Error('Data values must be between −1 trillion and 1 trillion.');
  return Number(value);
};
const header = row => /^(id|node|name|label|category|task|date|time|stage|source|from|quadrant|group|level|layer|step)$/i.test(row?.[0]||'');
export function chartData(source, design) {
  const rows=parseGraphicRows(source);if(!rows.length)throw Error('Add at least one data row.');
  const hasHeader=header(rows[0])||/^(period|year)$/i.test(rows[0][0])||rows[0].length>1&&(!String(rows[0][1]).trim()||!Number.isFinite(Number(String(rows[0][1]).replace(/,/g,'').replace(/%$/,''))));
  const headings=hasHeader?rows.shift():Array.from({length:rows[0].length},(_,i)=>i===0?'Label':`Series ${i}`);
  if(!rows.length||rows.length>24)throw Error('Use between 1 and 24 chart rows.');
  const points=rows.map((row,i)=>({label:row[0]||`Item ${i+1}`,values:row.slice(1).map((value,j)=>numeric(value,`value in row ${i+1}, column ${j+2}`))}));
  if(points.some(point=>!point.values.length||point.values.length!==points[0].values.length))throw Error('Give every chart row the same number of numeric values.');
  if(design==='scatter'&&points.some(point=>point.values.length!==2))throw Error('Scatter data uses Label, X, Y.');
  if(['bar','pie','donut'].includes(design)&&points.some(point=>point.values.length!==1))throw Error('This chart uses two columns: label and value. Use a line chart for multiple series.');
  if(design==='race'&&points.some(point=>point.values.length<2))throw Error('Race charts need at least two time columns per item.');
  if(['pie','donut','race'].includes(design)&&points.some(point=>point.values.some(value=>value<0)))throw Error('Use non-negative values for pie, donut and race charts.');
  if(['pie','donut'].includes(design)&&points.every(point=>point.values[0]===0))throw Error('Add at least one positive value for the circle chart.');
  return {headings,points};
}
export function diagramData(source, connections='', design='flowchart') {
  let rows=parseGraphicRows(source),links=parseGraphicRows(connections);
  if(header(rows[0]))rows.shift();if(/^(from|source)$/i.test(links[0]?.[0]||''))links.shift();
  if(!rows.length)throw Error('Add at least one diagram row.');
  if(design==='sankey'){
    const edges=rows.map(row=>({from:row[0],to:row[1],value:numeric(row[2],'flow value')}));
    if(edges.some(edge=>!edge.from||!edge.to||edge.from===edge.to||edge.value<=0))throw Error('Each Sankey flow needs different source/target names and a positive value.');
    const nodes=[...new Set(edges.flatMap(edge=>[edge.from,edge.to]))].map(id=>({id,label:id}));
    if(nodes.length>24||edges.length>48)throw Error('Use up to 24 nodes and 48 flows.');
    const levels=graphLevels(nodes,edges,true);return {nodes,edges,levels};
  }
  if(['venn','matrix','pyramid','funnel','cause','before-after','stack','timeline-horizontal','timeline-vertical','fishbone','gantt','process','cycle'].includes(design)){
    if(rows.length>24)throw Error('Use up to 24 diagram rows.');
    if(design==='matrix'&&rows.length!==4)throw Error('A 2×2 matrix needs four rows, one per quadrant.');
    if(design==='venn'&&(rows.filter(row=>!/^overlap$/i.test(row[0])).length<2||rows.filter(row=>!/^overlap$/i.test(row[0])).length>3||rows.filter(row=>/^overlap$/i.test(row[0])).length>1))throw Error('Use two or three groups, plus an optional Overlap row.');
    if(['cause','before-after'].includes(design)&&rows.length!==2)throw Error('Use two rows for this comparison.');
    if(design==='gantt')for(const row of rows){const start=numeric(row[1],'task start'),end=numeric(row[2],'task end');if(end<=start)throw Error('Every Gantt task must end after it starts.');row[1]=start;row[2]=end;}
    if(['pyramid','funnel'].includes(design))for(const row of rows)if(row[1]!==undefined&&row[1]!==''){row[1]=numeric(row[1],'level value');if(row[1]<0)throw Error('Use non-negative level values.');}
    return {rows};
  }
  if(rows.length>24)throw Error('Use up to 24 nodes per diagram.');
  const nodes=rows.map(row=>({id:row[0],label:row[1]||row[0],parent:row[2]||'',shape:row[2]||'process'}));
  if(nodes.some(node=>!node.id)||new Set(nodes.map(node=>node.id)).size!==nodes.length)throw Error('Give every node a unique ID.');
  const ids=new Set(nodes.map(node=>node.id));
  let edges=links.map(row=>({from:row[0],to:row[1],label:row[2]||''}));
  if(['mind-map','hierarchy','org-chart','family-tree'].includes(design))edges=nodes.flatMap(node=>node.parent.split('|').filter(Boolean).map(parent=>({from:parent.trim(),to:node.id,label:''})));
  if(!edges.length&&design==='flowchart')edges=nodes.slice(1).map((node,i)=>({from:nodes[i].id,to:node.id,label:''}));
  if(edges.length>48||edges.some(edge=>!ids.has(edge.from)||!ids.has(edge.to)||edge.from===edge.to))throw Error('Connections must use existing, different node IDs (up to 48 connections).');
  const levels=graphLevels(nodes,edges,false);return {nodes,edges,levels};
}
export function graphLevels(nodes,edges,rejectCycles=false) {
  const indegree=new Map(nodes.map(node=>[node.id,0])),level=new Map(nodes.map(node=>[node.id,0]));
  for(const edge of edges)indegree.set(edge.to,indegree.get(edge.to)+1);
  const queue=nodes.filter(node=>!indegree.get(node.id)).map(node=>node.id);let count=0;
  while(queue.length){const id=queue.shift();count++;for(const edge of edges.filter(edge=>edge.from===id)){level.set(edge.to,Math.max(level.get(edge.to),level.get(id)+1));indegree.set(edge.to,indegree.get(edge.to)-1);if(!indegree.get(edge.to))queue.push(edge.to);}}
  if(count<nodes.length){
    if(rejectCycles)throw Error('Sankey flows must move forward without cycles. Use a cycle or network diagram for loops.');
    const roots=nodes.filter(node=>!edges.some(edge=>edge.to===node.id));const seen=new Set(),pending=(roots.length?roots:[nodes[0]]).map(node=>[node.id,0]);
    while(pending.length){const [id,depth]=pending.shift();if(seen.has(id))continue;seen.add(id);level.set(id,depth);for(const edge of edges.filter(edge=>edge.from===id))pending.push([edge.to,depth+1]);}
    for(const node of nodes)if(!seen.has(node.id))level.set(node.id,0);
  }
  return level;
}
export function tableData(source) {
  const rows=parseGraphicRows(source);if(rows.length<2)throw Error('Add a header row and at least one table row.');
  if(rows.length>26||rows[0].length>8)throw Error('Use up to 25 table rows and 8 columns for a readable table.');
  if(rows.some(row=>row.length!==rows[0].length))throw Error('Each table row needs the same number of columns as its header.');
  return rows;
}
