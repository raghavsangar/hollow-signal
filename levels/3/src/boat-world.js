import * as THREE from 'three';
import { WATER_LEVEL } from './geography.js';
import { ALL_DOCKS, BOAT_SPEED, HELM, aboard, boatPoint, createBoat, pierY } from './boat.js';
import { frame, piece, batch } from './landmark-mesh.js';
import { canvasTexture, signTexture } from './visuals.js';

export function buildLaunch(scene,materials){
  const box=new THREE.BoxGeometry(1,1,1),cylinder=new THREE.CylinderGeometry(1,1,1,12),plane=new THREE.PlaneGeometry(1,1);
  const up=new THREE.Vector3(0,1,0),pierWood=materials.wood.clone();pierWood.color.set(0xddbc95);
  const paint=new THREE.MeshStandardMaterial({roughness:.58,side:THREE.DoubleSide});
  const brass=new THREE.MeshStandardMaterial({color:0xc49b50,metalness:.48,roughness:.35});
  const tar=0x30454a,teak=0xad7241,dark=0x6b412d;
  const block=(p,m,x,y,z,w,h,d,c)=>piece(p,box,m,x,y,z,w,h,d,c);
  function rod(p,a,b,r,m,c){
    const start=new THREE.Vector3(...a),dir=new THREE.Vector3(...b).sub(start),mid=start.addScaledVector(dir,.5);
    const o=piece(p,cylinder,m,mid.x,mid.y,mid.z,r,dir.length(),r,c);
    o.quaternion.setFromUnitVectors(up,dir.normalize());return o;
  }
  function surface(p,rows,m,name){
    const vertices=[],uv=[],indices=[],cols=rows[0].length;
    for(let i=0;i<rows.length;i++)for(let j=0;j<cols;j++){
      vertices.push(...rows[i][j]);uv.push(j/(cols-1),i/(rows.length-1)*3);
      if(i&&j){const k=i*cols+j;indices.push(k-cols-1,k-1,k-cols,k-cols,k-1,k);}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
    const object=new THREE.Mesh(g,m);object.name=name;object.receiveShadow=true;p.add(object);return object;
  }
  function sign(p,title,sub,x,y,z,w,h,turn=0){
    const material=new THREE.MeshStandardMaterial({map:signTexture(title,sub,'#254346','#f6e1aa',w/h),roughness:.63});
    piece(p,plane,material,x,y,z,w,h,1).rotation.y=turn;
  }
  const running=new THREE.MeshStandardMaterial({color:0xffe6af,emissive:0xffcc79,emissiveIntensity:.75});
  const dockRoots=[],lines=new Map();
  for(const d of ALL_DOCKS){
    const g=frame(scene,d.x,0,d.z,d.yaw);g.name='launch-dock-'+d.id;dockRoots.push(g);
    function plank(x,from,to,w,h,offset,tint){
      const a=pierY(d,from),b=pierY(d,to);
      const o=block(g,pierWood,x,(a+b)/2+offset,-(from+to)/2,w,h,Math.hypot(to-from,b-a),tint);
      o.rotation.x=Math.atan2(b-a,to-from);
    }
    const breaks=[0,d.flat,d.rampEnd,d.length];
    for(let k=1;k<breaks.length;k++){
      const a=breaks[k-1],b=breaks[k],n=Math.ceil((b-a)/.28);
      for(let j=0;j<n;j++)plank(0,a+(b-a)*j/n,a+(b-a)*(j+1)/n-.014,d.halfWidth*2,.14,-.07,[0xa59575,0xb7a182,0x99886d][j%3]);
      for(const side of [-1,1])plank(side*.92,a,b,.21,.24,-.24,dark);
    }
    for(const side of [-1,1]){
      const x=side*(d.halfWidth-.08);
      for(const u of [.55,d.flat,d.rampEnd/2,d.rampEnd,d.length-.30]){
        const y=pierY(d,u);
        rod(g,[x,Math.min(-1.3,y-1.6),-u],[x,y+(u>d.rampEnd?.31:.92),-u],.085,pierWood,dark);
      }
      for(const h of [.48,.91])for(const [a,b] of [[.55,d.flat],[d.flat,d.rampEnd]])
        rod(g,[x,pierY(d,a)+h,-a],[x,pierY(d,b)+h,-b],.045,pierWood,teak);
      block(g,paint,side*.91,d.pontoonY-.37,-(d.rampEnd+d.length)/2,.40,.48,d.length-d.rampEnd,tar);
      piece(g,cylinder,running,x,d.pontoonY+.33,-d.length+.30,.09,.07,.09);
    }
    for(const delta of [-2,2]){
      const z=-d.length+2.7+delta,x=d.side*(d.halfWidth-.08);
      block(g,brass,x,d.pontoonY+.10,z,.10,.20,.13);
      block(g,brass,x,d.pontoonY+.20,z,.12,.07,.43);
      piece(g,cylinder,paint,d.side*(d.halfWidth+.06),d.pontoonY-.23,z,.12,.51,.12,0xcacaba);
    }
    const sx=-d.side*(d.halfWidth+.34);
    block(g,pierWood,sx,d.top+.81,.1,.11,1.62,.12,dark);
    sign(g,'LAKE LAUNCH',d.name.toUpperCase(),sx,d.top+1.50,.19,2.1,.64);
    const mx=-d.side*(d.halfWidth-.08);
    block(g,pierWood,mx,d.pontoonY+.67,-d.length+.46,.11,1.34,.11,dark);
    sign(g,d.name.toUpperCase(),d.id==='heron-isle'?'ISLAND JETTY':'PASSENGER PIER',mx,d.pontoonY+1.22,-d.length+.38,2.0,.62,Math.PI);
    batch(g);
    const rope=frame(g);lines.set(d.id,rope);
    for(const dz of [-2,2]){
      const u=d.length-2.7;
      rod(rope,[d.side*(d.halfWidth-.06),d.pontoonY+.16,-u+dz-.38],
        [d.side*(3.25-1.39),WATER_LEVEL+.89,-u+dz],.027,paint,0xa89b75);
    }
    batch(rope);
  }

  const rest=createBoat(),model=frame(scene,rest.x,WATER_LEVEL,rest.z,rest.yaw);model.name='passenger-launch';
  const cabin=frame(model);cabin.name='timber-glazed-saloon';
  const grain=canvasTexture(256,(ctx,s)=>{
    ctx.fillStyle='#edcfaa';ctx.fillRect(0,0,s,s);
    for(let i=0;i<190;i++){
      const y=i*131%s;ctx.beginPath();ctx.moveTo(0,y);
      ctx.bezierCurveTo(s*.27,y+3*Math.sin(i),s*.71,y-4*Math.sin(i*1.6),s,y);
      ctx.strokeStyle=i%4?'#6c3e271b':'#ffedd461';ctx.lineWidth=.6+i%3*.25;ctx.stroke();
    }
  });
  const wood=new THREE.MeshStandardMaterial({map:grain,normalMap:materials.wood.normalMap,normalScale:new THREE.Vector2(.21,.21),
    color:0xfff5e1,roughness:.43,emissive:0x5f361c,emissiveMap:grain,emissiveIntensity:.27});
  // Stations describe the stem, flared shoulders and rounded transom; the gunwale rises at the bow.
  const stations=[[-4.78,.035,1.18],[-4.48,.57,1.07],[-3.95,1.02,.99],[-3.15,1.36,.90],
    [-1.90,1.53,.84],[0,1.58,.81],[1.8,1.54,.81],[3.16,1.42,.84],[4.01,1.24,.90],[4.55,.92,.95],[4.68,.64,.96]];
  const enamel=(color)=>new THREE.MeshStandardMaterial({color,roughness:.48,side:THREE.DoubleSide});
  const cream=enamel(0xf6e8c6),green=enamel(0x244b50),edge=enamel(0x8c542e);
  const deckWood=wood.clone();deckWood.side=THREE.DoubleSide;
  // A continuous cross section for each paint band keeps the cream topsides clear of the waterline.
  const rings=[[.32,-.64],[.83,-.18],[.91,.115],[.93,.18],[1,.68],[1,.73],[.99,1]];
  const vert=([z,w,h],[s,y],side)=>[side*w*s,y===1?h:y,z];
  for(const side of [-1,1]){
    for(const [a,b,m] of [[0,2,green],[2,3,cream],[3,4,cream],[4,5,edge],[5,6,cream]]){
      const rows=stations.map(st=>rings.slice(a,b+1).map(r=>vert(st,r,side)));
      surface(model,rows,m,'launch-topsides');
    }
  }
  for(const st of [stations[0],stations.at(-1)])
    surface(model,rings.map(r=>[-1,1].map(side=>vert(st,r,side))),cream,'launch-transom');
  surface(model,stations.map(([z,w,h])=>[[-w*.985,Math.max(.64,h-.19),z],[w*.985,Math.max(.64,h-.19),z]]),deckWood,'launch-teak-deck');
  for(const side of [-1,1])for(let i=1;i<stations.length;i++){
    const a=stations[i-1],b=stations[i];
    rod(cabin,[side*a[1],a[2],a[0]],[side*b[1],b[2],b[0]],.045,wood,teak);
  }
  const glazing=new THREE.MeshStandardMaterial({color:0xafdbdc,transparent:true,opacity:.14,
    metalness:.16,roughness:.18,side:THREE.DoubleSide,depthWrite:false,forceSinglePass:true});
  const front=-2.95,aft=2.85,bays=[front,-1.62,-.13,1.36,aft],sill=1.14,eave=2.64;
  for(const side of [-1,1]){
    const x=side*1.28;
    block(cabin,wood,x,.95,-.05,.10,.41,5.91,teak);
    for(const y of [sill,eave])block(cabin,wood,x,y,-.05,.12,.105,5.96,dark);
    for(const z of bays)block(cabin,wood,x,(sill+eave)/2,z,.12,eave-sill,.11,teak);
    for(let i=1;i<bays.length;i++){
      // The aft bay is open to the boarding step; the other lights are glazed.
      if(i===bays.length-1)continue;
      piece(cabin,plane,glazing,x,(sill+eave)/2,(bays[i]+bays[i-1])/2,bays[i]-bays[i-1]-.10,eave-sill-.09,1).rotation.y=Math.PI/2;
    }
    for(const z of [-.54,.70,1.94]){
      block(cabin,wood,side*.77,.82,z,.83,.33,.53,dark);
      block(cabin,paint,side*.77,1.015,z,.86,.12,.56,0x4f706b);
      block(cabin,wood,side*.77,1.19,z+.27,.87,.40,.085,teak);
    }
  }
  for(const z of [front,aft]){
    block(cabin,wood,0,sill,z,2.63,.105,.12,dark);
    for(const x of [-.64,.64])piece(cabin,plane,glazing,x,(sill+eave)/2,z,1.21,eave-sill-.10,1);
    block(cabin,wood,0,(sill+eave)/2,z,.07,eave-sill,.075,teak);
  }
  const roofY=x=>2.70+.23*(1-(x/1.52)**2);
  for(let i=0;i<13;i++){
    const a=-1.52+3.04*i/13,b=a+3.04/13;
    const o=block(cabin,wood,(a+b)/2,(roofY(a)+roofY(b))/2,-.08,Math.hypot(b-a,roofY(b)-roofY(a))+.012,.115,6.40,
      [0x9c6039,0xc08650,0xb57342,0xb9804c][i%4]);
    o.rotation.z=Math.atan2(roofY(b)-roofY(a),b-a);
  }
  for(const z of [front,-.1,aft])for(let i=0;i<8;i++){
    const x=-1.46+i*.365,xx=x+.365;
    rod(cabin,[x,roofY(x)-.10,z],[xx,roofY(xx)-.10,z],.05,wood,dark);
  }
  for(const z of [-1.68,1.45]){
    piece(cabin,cylinder,brass,0,2.81,z,.135,.06,.135);
    piece(cabin,cylinder,running,0,2.76,z,.102,.056,.102);
  }
  for(const side of [-1,1]){
    block(cabin,wood,side*1.5,2.68,-.08,.085,.19,6.45,dark);
    const nav=new THREE.MeshStandardMaterial({color:0xffefcb,emissive:side>0?0x3cbe80:0xcf4836,emissiveIntensity:1.15});
    piece(cabin,cylinder,nav,side*1.35,2.55,-2.61,.077,.11,.077);
    for(const z of [-2.0,2.0])block(cabin,brass,side*1.39,.90,z,.095,.075,.28);
  }
  piece(cabin,cylinder,brass,0,1.05,-4.13,.14,.12,.14);
  const bowLamp=new THREE.MeshStandardMaterial({color:0xffe9bd,emissive:0xffd69a,emissiveIntensity:.12});
  piece(cabin,cylinder,brass,0,1.19,-4.13,.128,.26,.128).rotation.x=Math.PI/2;
  piece(cabin,new THREE.CircleGeometry(.104,18),bowLamp,0,1.19,-4.265).rotation.y=Math.PI;
  sign(cabin,'MERE STAR','STILLWATER',0,1.45,aft+.058,1.00,.31);
  batch(cabin);

  const helm=frame(model,HELM.x,0,0);helm.name='launch-helm';
  block(helm,wood,0,.99,-2.67,.96,.72,.56,dark);
  block(helm,wood,0,1.42,-2.70,1.04,.15,.65,teak);
  const gauges=new THREE.MeshStandardMaterial({map:canvasTexture(256,(ctx,s)=>{
    ctx.fillStyle='#322b23';ctx.fillRect(0,0,s,s);
    for(const x of [.28,.72]){
      const cx=x*s;ctx.beginPath();ctx.ellipse(cx,128,49,86,0,0,Math.PI*2);ctx.fillStyle='#cfb377';ctx.fill();ctx.strokeStyle='#654f35';ctx.lineWidth=7;ctx.stroke();
      for(let i=0;i<=8;i++){const a=i/8*4.4-2.2;ctx.beginPath();ctx.moveTo(cx+Math.sin(a)*31,128-Math.cos(a)*57);
        ctx.lineTo(cx+Math.sin(a)*40,128-Math.cos(a)*71);ctx.lineWidth=3;ctx.stroke();}
      ctx.beginPath();ctx.moveTo(cx,128);ctx.lineTo(cx+(x<.5?-18:22),86);ctx.strokeStyle='#9d3e2e';ctx.lineWidth=5;ctx.stroke();
    }
  }),roughness:.53});
  piece(helm,plane,gauges,-.08,1.49,-2.54,.57,.21,1).rotation.x=-.30;
  rod(helm,[.39,1.49,-2.61],[.39,1.70,-2.53],.023,brass);
  piece(helm,cylinder,wood,.39,1.72,-2.53,.042,.065,.042,dark);
  batch(helm);
  const tilt=frame(helm,0,1.46,-2.37);tilt.rotation.x=-.29;
  const wheel=frame(tilt);wheel.name='launch-wheel';
  piece(wheel,new THREE.TorusGeometry(.245,.023,8,36),wood,0,0,0,1,1,1,teak);
  for(let i=0;i<8;i++){
    const a=i/8*Math.PI*2,x=Math.sin(a),y=Math.cos(a);
    rod(wheel,[0,0,0],[x*.246,y*.246,0],.014,brass);
    rod(wheel,[x*.240,y*.240,0],[x*.298,y*.298,0],.020,wood,dark);
  }
  piece(wheel,cylinder,brass,0,0,0,.051,.08,.051).rotation.x=Math.PI/2;batch(wheel);
  const foam=new THREE.MeshBasicMaterial({color:0xb4d5d3,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide});
  for(const side of [-1,1])surface(model,[[[side*.96,.035,4.27],[side*1.17,.035,4.27]],
    [[side*1.68,.035,6.35],[side*2.08,.035,6.35]],[[side*2.99,.035,9.42],[side*3.04,.035,9.42]]],foam,'launch-wake');

  return {model,docks:dockRoots,helm,wheel,animate(t,game,headlights,motion){
    const b=game?.boat??rest,occupied=aboard(game),lit=occupied&&game.flashlight&&!game.binoculars;
    model.position.set(b.x,WATER_LEVEL+(!occupied&&motion?.027*Math.sin(t*.91):0),b.z);model.rotation.y=b.yaw;
    wheel.rotation.z=b.rudder*.86;foam.opacity=Math.max(0,b.speed/BOAT_SPEED)*(.19+.035*Math.sin(t*6));
    bowLamp.emissiveIntensity=lit?2.2:.12;
    for(const [id,line]of lines)line.visible=id===b.moored;
    if(lit){
      const bow=boatPoint(b,0,-4.28),aim=boatPoint(b,0,-46);
      headlights.position.set(bow.x,WATER_LEVEL+1.20,bow.z);headlights.target.position.set(aim.x,WATER_LEVEL+.35,aim.z);
    }
  }};
}
