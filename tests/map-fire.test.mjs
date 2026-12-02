import assert from 'node:assert/strict';
import {drawFireEffect,fireEnvelope} from '../map-fire.mjs';
import {drawEffect} from '../map-objects.mjs';
import {mapSourceItem} from '../map-timing.mjs';

function recorder(){
  let state={globalAlpha:1};const stack=[],log=[];
  const ctx=new Proxy({}, {
    get(_,key){
      if(key in state)return state[key];
      if(key==='save')return()=>stack.push({...state});
      if(key==='restore')return()=>{state=stack.pop();};
      if(key==='createLinearGradient'||key==='createRadialGradient')return(...args)=>({type:key,args,stops:[],addColorStop(at,color){this.stops.push([at,color]);}});
      return(...args)=>log.push({op:key,args,alpha:state.globalAlpha,fill:state.fillStyle});
    },set(_,key,value){state[key]=value;return true;},
  });
  return{ctx,log};
}
const a={id:'persistent-fire',type:'effect',fx:'fire',start:0,dur:600,animDur:30,color:'#ff5a1f',size:1};
assert.equal(fireEnvelope(a,-1),0);assert.equal(fireEnvelope(a,0),0);assert.equal(fireEnvelope(a,600),0);
assert.equal(fireEnvelope(a,300),1,'fire stays active after its reveal animation ends');
assert.ok(fireEnvelope(a,599)>0&&fireEnvelope(a,599)<.02,'layer exit fades gradually');
assert.equal(fireEnvelope({...a,dur:1},0),1,'one-frame effects remain visible');
assert.equal(fireEnvelope(mapSourceItem({...a,start:120,dur:120,sourceStart:0,sourceDur:600}),120),1,'split clips do not restart fire fades');
const render=(seconds,seed='persistent-fire')=>{const {ctx,log}=recorder();drawFireEffect(ctx,{seconds,seed,size:40});assert.equal(ctx.globalAlpha,1,'rendering restores canvas state');return JSON.stringify(log);};
assert.equal(render(3),render(3),'scrubbing to the same time is deterministic');
assert.notEqual(render(3),render(3.2),'flames, smoke and embers evolve with time');
assert.notEqual(render(3),render(3,'another-fire'),'separate fires do not move in sync');
const hidden=recorder();drawFireEffect(hidden.ctx,{opacity:0});assert.equal(hidden.log.length,0);
const H={actAlpha:(item,frame)=>frame>=item.start&&frame<item.start+item.dur?1:0,resolveLoc:()=>({X:0,Y:0}),project:()=>({x:100,y:200,z:1}),actionProgress:()=>1};
for(const fx of ['fire','siegeFire']){
  const {ctx,log}=recorder();drawEffect(H,ctx,{unit:1,fps:30},{},{...a,fx},300,[]);
  assert.ok(log.filter(op=>op.op==='fill'&&op.alpha>.1).length>20,fx+' remains visibly active during its hold');
}
const offscreen=recorder();drawEffect({...H,project:()=>({x:10000,y:200,z:1})},offscreen.ctx,{unit:1,fps:30,W:640,H:360},{},a,300,[]);
assert.equal(offscreen.log.length,0,'retained offscreen fire skips rendering work');
console.log('Fire: deterministic turbulence, varied seeds, smoke/embers, long holds, smooth lifetime fades, split clocks and canvas state passed');
