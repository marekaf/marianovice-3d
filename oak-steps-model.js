const OakStepsModel=(()=>{
  function build(garden,houseFFL,id='atriumSteps'){
    const element=garden.elements.find(e=>e.id===id);
    const {steps,rise,going,topBpv}=element.meta;
    const run=element.parts.find(p=>p.kind==='rect'&&!p.role);
    const floorHeight=houseFFL+topBpv-397-steps*rise;
    const materials={oak:{color:'#9a7350',roughness:.78,grain:'y',finish:'solid-oak'},stone:{color:'#9d968a',roughness:.95},stoneDark:{color:'#857e72',roughness:.95}};
    const parts=[];
    const box=(name,x0,y0,z0,w,d,h,material)=>parts.push({name,type:'box',position:[x0+w/2,y0+d/2,z0+h/2],size:[w,d,h],material,category:'structure',bevel:.006});
    const footing=-.3;
    for(let i=0;i<steps;i++){
      const x1=run.x+run.w-i*going;
      box(`${id}_step_${i}`,x1-going,run.y,footing,going,run.d,(i+1)*rise-footing,element.meta.material??'oak');
    }
    const courses=Math.ceil((steps*rise+.05-footing)/.15);
    for(const [k,wall] of element.parts.filter(p=>p.role==='cheekWall').entries()){
      for(let c=0;c<courses;c++){
        const z0=footing+c*.15;
        const alongX=wall.w>=wall.d,total=alongX?wall.w:wall.d;
        let offset=0;
        for(let j=0;offset<total-1e-6;j++){
          let length=Math.min(total-offset,.32+((c*7+j*13+k*5)%5)*.06);
          let wallTop=steps*rise+(alongX?.05:0);
          if(element.meta.steppedCheeks&&alongX){
            const tread=Math.min(steps-1,Math.floor((wall.x+offset-run.x+1e-6)/going));
            length=Math.min(length,run.x+(tread+1)*going-wall.x-offset);
            wallTop=(steps-tread)*rise+.05;
          }
          const top=Math.min(.15,wallTop-z0);
          if(top>1e-6)box(`cheek_${k}_${c}_${j}`,wall.x+(alongX?offset:0),wall.y+(alongX?0:offset),z0,alongX?length:wall.w,alongX?wall.d:length,top,(c+j)%3?'stone':'stoneDark');
          offset+=length;
        }
      }
    }
    return {name:element.name,materials,parts,lights:[],floorHeight,
      plantingClearances:[run,...element.parts.filter(p=>['cheekWall','circulation'].includes(p.role))].map(p=>({x:p.x-.1,y:p.y-.1,w:p.w+.2,d:p.d+.2}))};
  }
  return {build};
})();
if(typeof module!=='undefined')module.exports={OakStepsModel};
