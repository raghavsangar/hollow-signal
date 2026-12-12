import * as THREE from 'three';
import { LANTERN_MARKET as market, LAKE_STRETCH, marketArc, WATER_LEVEL, localPoint, randomGenerator, shorePoint } from './geography.js';
import { canvasTexture, signTexture } from './visuals.js';
import { frame, piece, batch, lathe } from './landmark-mesh.js';

const up=new THREE.Vector3(0,1,0),pi=Math.PI;

export function buildMarket(scene,materials,plaster,streetLamps){
  const root=frame(scene),street=frame(root),locals=frame(root),boats=frame(root),passengers=frame(boats);
  root.name='lantern-quay-market';street.name='market-shophouses';boats.name='market-skiffs';
  const random=randomGenerator(3619),pick=a=>a[Math.floor(random()*a.length)],emitters=[];
  const box=new THREE.BoxGeometry(1,1,1),cyl=new THREE.CylinderGeometry(1,1,1,10);
  const globe=new THREE.SphereGeometry(1,12,8),leaf=new THREE.IcosahedronGeometry(1,0),plane=new THREE.PlaneGeometry(1,1);
  const ring=new THREE.TorusGeometry(1,.065,5,28),cone=new THREE.ConeGeometry(1,1,18);
  const solid=new THREE.MeshStandardMaterial({roughness:.82}),glaze=new THREE.MeshStandardMaterial({roughness:.32});
  const oak=materials.wood.clone();oak.color.set(0xa38870);
  const roof=materials.roof.clone();roof.color.set(0x82736a);
  const lime=plaster.clone();lime.color.set(0xffffff);
  const block=(p,m,x,y,z,w,h,d,c)=>piece(p,box,m,x,y,z,w,h,d,c);
  const oval=(p,m,x,y,z,w,h,d,c)=>piece(p,globe,m,x,y,z,w,h,d,c);
  const v=(x,y,z)=>new THREE.Vector3(x,y,z);
  function rod(p,a,b,r,m=oak,c){
    const dir=v(...b).sub(v(...a)),mid=v(...a).addScaledVector(dir,.5);
    const o=piece(p,cyl,m,mid.x,mid.y,mid.z,r,dir.length(),r,c);o.quaternion.setFromUnitVectors(up,dir.normalize());
  }
  const deck=market.deck+.18,dark=0x49332b,brass=0xb88a4d,ink=0x262524;
  const paper=canvasTexture(128,(ctx,s)=>{
    const light=ctx.createLinearGradient(0,0,0,s);
    for(const [t,color]of[[0,'#6c513e'],[.18,'#cfa882'],[.48,'#f2dfb9'],[.78,'#cca47c'],[1,'#624837']])light.addColorStop(t,color);
    ctx.fillStyle=light;ctx.fillRect(0,0,s,s);
    for(let i=0;i<16;i++){ctx.fillStyle='#4f2d2380';ctx.fillRect(i*s/16,0,1.4,s);}
    for(let i=0;i<650;i++){ctx.fillStyle='#fef2cc15';ctx.fillRect(random()*s,random()*s,1+random()*5,1);}
  });
  const colors=[0xfa3826,0xff890e,0xf32e80,0xffc937,0x26caba];
  const shades=colors.map(color=>new THREE.MeshStandardMaterial({map:paper,color,emissive:color,emissiveMap:paper,emissiveIntensity:0,roughness:.85}));
  const amberGlass=new THREE.MeshStandardMaterial({color:0x67452e,emissive:0xff9d43,emissiveIntensity:0,roughness:.5});
  const silk=lathe([[.075,-.41],[.12,-.32],[.225,-.16],[.317,.015],[.33,.12],[.285,.23],[.17,.33],[.085,.36]]);
  function lantern(p,x,top,z,size,color,drop=.12){
    const y=top-drop-.38*size;
    rod(p,[x,top,z],[x,y+.36*size,z],.012,solid,ink);
    piece(p,silk,shades[color],x,y,z,size,size,size);
    for(const h of [-.42,.37])piece(p,cyl,solid,x,y+h*size,z,.10*size,.055*size,.10*size,dark);
    piece(p,cyl,solid,x,y-.56*size,z,.022*size,.23*size,.022*size,0x9b483b);
  }
  const bowl=lathe([[.05,0],[.69,.06],[.96,.68],[1,.93],[.96,1],[.85,.94],[.59,.23],[.03,.22]]);
  const jar=lathe([[.03,0],[.56,.04],[.84,.18],[1,.56],[.85,.73],[.48,.84],[.45,.95],[.56,.97],[.54,1],[.37,1]]);
  const shirt=lathe([[.24,.32],[.22,.72],[.155,1.08],[.19,1.24],[.215,1.37],[.14,1.43],[.075,1.45]]);
  function person(parent,x,y,z,yaw,cloth,hat=false,seated=false,walking=false){
    const p=frame(parent,x,y,z,yaw),skin=0xc48e69,dy=seated?-.43:0,limbs=[];
    for(const side of [-1,1]){
      const xx=side*.105,foot=seated?.25:side*.07;
      const hip=.77+dy*.35,leg=frame(p,xx,hip,0),arm=frame(p,side*.175,1.33+dy,0);
      rod(leg,[0,0,0],[0,.11-hip,foot],.092,solid,0xd1c8b3);
      oval(leg,solid,0,.065-hip,foot+.06,.087,.055,.15,0x463d38);
      rod(arm,[0,0,0],[side*.047,-.41,.085],.063,solid,cloth);
      oval(arm,solid,side*.047,-.45,.09,.045,.077,.046,skin);limbs.push(leg,arm);
    }
    piece(p,shirt,solid,0,dy,0,1,1,.73,cloth);
    piece(p,cyl,solid,0,1.45+dy,0,.065,.13,.06,skin);
    oval(p,solid,0,1.62+dy,.015,.122,.16,.112,skin);
    oval(p,solid,0,1.71+dy,-.014,.125,.095,.117,ink);
    oval(p,solid,0,1.63+dy,-.109,.077,.09,.073,ink);
    for(const xx of [-.048,.048])oval(p,solid,xx,1.64+dy,.115,.013,.008,.009,ink);
    if(hat)piece(p,cone,solid,0,1.81+dy,0,.30,.21,.30,0xd9b875);
    if(walking){
      p.remove(...limbs);batch(p);for(const limb of limbs){p.add(limb);batch(limb);}
      return phase=>limbs.forEach((limb,i)=>{limb.rotation.x=Math.sin(phase)*(i===0||i===3?.30:-.30);});
    }
  }
  function table(p,x,z,w,d){
    block(p,oak,x,.85,z,w,.12,d,0xbd9671);
    for(const dx of [-1,1])for(const dz of [-1,1])
      block(p,oak,x+dx*(w/2-.12),.41,z+dz*(d/2-.1),.09,.82,.09,dark);
    block(p,oak,x,.28,z,w-.19,.06,d-.15,dark);
  }
  function bicycle(p,x,z){
    const b=frame(p,x,0,z,.10);
    for(const cx of [-.62,.62]){
      piece(b,ring,solid,cx,.365,0,.34,.34,.34,ink);
      for(let j=0;j<8;j++){
        const dx=.32*Math.cos(j*pi/8),dy=.32*Math.sin(j*pi/8);
        rod(b,[cx-dx,.365-dy,0],[cx+dx,.365+dy,0],.006,solid,0x978e7e);
      }
    }
    for(const [a,b2]of[[[-.62,.365,0],[-.12,.39,0]],[[-.62,.365,0],[-.27,.91,0]],
      [[-.27,.91,0],[-.12,.39,0]],[[-.12,.39,0],[.41,.84,0]],[[.41,.96,0],[.62,.365,0]],
      [[.41,.96,0],[.36,1.13,0]],[[.36,1.13,-.19],[.36,1.13,.19]]])rod(b,a,b2,.028,solid,0x567976);
    oval(b,solid,-.27,.94,0,.14,.037,.09,0x6f4734);
    piece(b,bowl,oak,.67,.68,0,.20,.27,.15,0xc49863);
  }
  const clay=[0xc0ad8e,0x50898a,0x768996,0xd2c6ad],plasters=[0xe9aa4d,0xecc270,0xc99048,0xe8b461];
  const gable=new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-.5,0),new THREE.Vector2(.5,0),new THREE.Vector2(0,1)]),
    {depth:1,bevelEnabled:false}).translate(0,0,-.5).rotateY(pi/2);
  for(const [i,s]of market.shops.entries()){
    const g=frame(street,s.x,deck,s.z,pi),f=s.d/2,w=s.w,h=s.h,wash=plasters[i%4];
    block(g,lime,0,h/2-.1,0,w,h+.2,s.d,wash);
    piece(g,gable,lime,0,h-.05,0,w,1.36,s.d,wash);
    const run=f+.52,rise=1.50,slope=Math.hypot(run,rise);
    for(const side of [-1,1]){
      block(g,roof,0,h+.64,side*run/2,w+.62,.18,slope).rotation.x=side*Math.atan2(rise,run);
      for(let x=-w/2-.21;x<=w/2+.22;x+=.31)
        rod(g,[x,h+1.47,0],[x,h-.03,side*run],.058,roof);
    }
    rod(g,[-w/2-.42,h+1.49,0],[w/2+.42,h+1.49,0],.15,roof);
    block(g,oak,0,3.18,f+.51,w+.21,.22,1.35,dark);
    for(const side of [-1,1])block(g,oak,side*(w/2-.16),1.52,f+.02,.16,3.1,.22,dark);
    for(const x of [-w*.24,w*.24]){
      const upper=i%2===0||x<0;
      block(g,oak,x,1.31,f+.04,w*.42,2.62,.11,dark);
      block(g,amberGlass,x,1.82,f+.12,w*.32,1.08,.05);
      for(const row of [.30,1.12,1.61,2.35])block(g,oak,x,row,f+.17,w*.36,.07,.07,dark);
      for(const side of [-1,1])block(g,oak,x+side*w*.085,.70,f+.15,w*.13,.68,.07,0x79563a);
      for(const side of [-1,0,1])block(g,oak,x+side*w*.17,1.62,f+.18,.075,1.55,.09,dark);
      if(upper){
        block(g,oak,x,4.76,f+.035,1.42,2.26,.12,dark);
        block(g,amberGlass,x,4.81,f+.11,.98,1.77,.08);
        for(const side of [-1,1]){
          block(g,oak,x+side*.82,4.82,f+.11,.57,1.94,.13,0x805b43);
          for(let j=0;j<9;j++)block(g,oak,x+side*.82,4.01+j*.19,f+.2,.49,.055,.07,dark);
        }
        block(g,oak,x,4.8,f+.19,.07,1.85,.05,dark);
      }
    }
    for(const y of [3.38,4.14])block(g,oak,0,y,f+1.13,w+.09,.10,.10,dark);
    for(let x=-w/2+.12;x<w/2;x+=.37)block(g,oak,x,3.76,f+1.13,.065,.79,.07,dark);
    for(const side of [-1,1])block(g,oak,side*(w/2-.05),4.15,f+.56,.09,.09,1.17,dark);
    const title=new THREE.MeshStandardMaterial({map:signTexture(s.name.toUpperCase(),'LANTERN QUAY MARKET','#3f3028','#f1cd83',5),roughness:.85});
    piece(g,plane,title,0,2.76,f+.22,3.2,.64,1);
    const t=s.counter;
    if(s.wares==='tea'){
      piece(g,cyl,oak,t.x,.77,t.z,.53,.10,.53);piece(g,cyl,oak,t.x,.4,t.z,.13,.72,.13);
      for(const side of [-1,1]){
        const x=t.x+side*.94;
        piece(g,cyl,oak,x,.4,t.z,.23,.09,.23);piece(g,cyl,oak,x,.19,t.z,.10,.38,.10);
        piece(g,bowl,glaze,t.x+side*.23,.83,t.z,.076,.085,.076,0xcecab4);
      }
      piece(g,jar,glaze,t.x,.83,t.z-.13,.12,.19,.12,0x648f86);
    }else{
      table(g,t.x,t.z,t.w,t.d);
      for(let j=0;j<3;j++){
        const x=t.x+(j-1)*.84;
        if(s.wares==='fruit'){
          piece(g,bowl,oak,x,.92,t.z,.39,.17,.37,0xca9a64);
          for(let n=0;n<18;n++){
            const a=n*2.4,r=Math.sqrt(n/18)*.30;
            oval(g,solid,x+Math.cos(a)*r,1.19-r*.38,t.z+Math.sin(a)*r,.074,.072,.077,pick([
              [0xffc247,0xe79726],[0xaabd56,0xc8cc64],[0xc45c52,0xab4643]][j]));
          }
        }else if(s.wares==='pottery'){
          for(let k=0;k<3;k++)piece(g,jar,glaze,x+(k-1)*.21,.91,t.z+Math.sin(k*2)*.21,.12,.23+random()*.22,.12,pick(clay));
        }else{
          for(let k=0;k<3;k++)block(g,solid,x,.95+k*.08,t.z,.64,.078,.57,pick([0x507e78,0xb96253,0xe4c089]));
          lantern(g,x,3.03,f+.99,.65+(j%2)*.15,(i+j)%5,.18+(j%2)*.35);
        }
      }
    }
    if(i===1||i===5)bicycle(g,-w*.31,f+.42);
    for(let j=0;j<4;j++)lantern(g,-w*.39+j*w*.255,3.08,f+1.24,.65+random()*.28,[0,1,2,4,0,3][(j+i)%6],.10+random()*.17);
    if(i%2===0){
      for(let j=0;j<68;j++){
        const u=random(),x=-w*.45+u*w*.59+(random()-.5)*.23;
        const y=4.18+Math.sin(u*6)*.13-random()*(.32+.94*(1-u)**3);
        piece(g,leaf,solid,x,y,f+1.16+random()*.21,.19,.14,.16,pick([0x415e36,0x647447,0x344c31]));
        for(let n=0;n<2;n++)piece(g,leaf,solid,x+(random()-.5)*.19,y+(random()-.5)*.16,f+1.37,.071,.058,.056,
          pick([0xd63774,0xc72d65,0xee6195]));
      }
    }
    const face=localPoint(s,t.x,f+.89);
    emitters.push({position:v(face.x,deck+2.64,face.z),fixture:'quay-'+i,color:0xff9b54,intensity:25});
    if(i!==3){
      const stand=localPoint(s,t.x,t.z-.83);
      person(locals,stand.x,deck,stand.z,pi+.15*(i%3-1),[0x808e7f,0xc6afa0,0x806483][i%3],i%3===0);
    }
  }
  for(const lamp of streetLamps.filter(l=>l.kind==='promenade'&&marketArc(Math.atan2(l.z/LAKE_STRETCH,l.x)))){
    const shop=market.shops.reduce((a,b)=>Math.abs(a.x-lamp.x)<Math.abs(b.x-lamp.x)?a:b);
    const hook=localPoint(shop,-shop.w*.42,shop.d/2+.22);
    const a=v(hook.x,deck+shop.h-.48,hook.z),b=v(lamp.x,lamp.y+3.68*lamp.scale,lamp.z);
    const onWire=t=>a.clone().lerp(b,t).addScaledVector(up,-.68*4*t*(1-t));
    for(let j=0;j<10;j++)rod(street,onWire(j/10).toArray(),onWire((j+1)/10).toArray(),.018,solid,ink);
    for(let j=0;j<5;j++){
      const p=onWire((j+.5)/5);lantern(street,p.x,p.y,p.z,.8+random()*.32,pick([0,1,2,3,4]),.13);
    }
  }
  for(let i=0;i<48;i++){
    const edge=t=>shorePoint(market.from+(market.to-market.from)*t,2.30),a=edge(i/48),b=edge((i+1)/48);
    const g=frame(street,(a.x+b.x)/2,market.deck,(a.z+b.z)/2,Math.atan2(a.z-b.z,b.x-a.x));
    const w=Math.hypot(b.x-a.x,b.z-a.z);
    block(g,materials.stone,0,-1.47,0,w+.022,2.98,3.8,0xaa9b89);
    block(g,materials.stone,0,.08,0,w-.016,.15,3.94,0xcbbaa4);
  }
  for(const p of market.posts){
    block(street,materials.stone,p.x,deck+.32,p.z,.46,.64,.46,0xb3a38b);
    block(street,materials.stone,p.x,deck+.65,p.z,.53,.11,.53,0xccbba1);
  }
  const canopy=canvasTexture(128,(ctx,s)=>{
    for(let j=0;j<150;j++){
      const a=random()*2*pi,r=Math.sqrt(random())*s*.42,x=s/2+r*Math.cos(a),y=s/2+r*Math.sin(a);
      ctx.fillStyle=pick(['#85945a','#667c50','#a1a165','#516c46']);ctx.beginPath();
      ctx.ellipse(x,y,3+random()*4,1.8+random()*2,a,0,2*pi);ctx.fill();
    }
  });
  const leaves=new THREE.MeshStandardMaterial({map:canopy,side:THREE.DoubleSide,alphaTest:.32,roughness:1});
  for(const p of market.trees){
    const g=frame(street,p.x,deck,p.z);rod(g,[0,-.1,0],[.15,2.8,0],.17,oak);
    for(let j=0;j<9;j++){
      const a=j*2.4,x=Math.cos(a)*(1+random()),z=Math.sin(a)*(1+random()),y=3.5+random()*1.55;
      rod(g,[.15,2.25+j*.055,0],[x,y,z],.065,oak);
      for(let k=0;k<6;k++){
        const spray=piece(g,plane,leaves,x+random()-.5,y+random()*.65,z+random()-.5,1.6,1.18,1);
        spray.rotation.set(-.35-random()*.9,random()*2*pi,random()*.6);
      }
    }
  }
  const hullPositions=[],hullUV=[],hullIndices=[];
  for(let i=0;i<=16;i++){
    const t=i/8-1,beam=.85*(1-.96*Math.abs(t)**2.4),sheer=.36+.43*t**4;
    for(const [side,y]of[[-1,sheer],[-.86,.02],[-.43,-.25],[.43,-.25],[.86,.02],[1,sheer]]){
      hullPositions.push(t*3.35,y,beam*side);hullUV.push(i/4,(side+1)/2);
    }
    if(i)for(let k=0;k<5;k++){const n=i*6+k;hullIndices.push(n-6,n,n-5,n-5,n,n+1);}
  }
  const hull=new THREE.BufferGeometry();hull.setAttribute('position',new THREE.Float32BufferAttribute(hullPositions,3));
  hull.setAttribute('uv',new THREE.Float32BufferAttribute(hullUV,2));hull.setIndex(hullIndices);hull.computeVertexNormals();
  const hullWood=oak.clone();hullWood.side=THREE.DoubleSide;
  const reflections=frame(root);
  const streak=canvasTexture(128,(ctx,s)=>{
    for(let i=0;i<100;i++){
      const t=random(),w=(1-t)*(.12+random()*.55)*s;
      ctx.fillStyle=`rgba(255,255,255,${(1-t)*random()*.7})`;
      ctx.fillRect((s-w)/2+(random()-.5)*s*.23,t*s,w,1+random()*1.8);
    }
  });
  const glint=new THREE.MeshBasicMaterial({map:streak,transparent:true,opacity:.43,depthWrite:false,blending:THREE.AdditiveBlending});
  for(const [i,p]of market.boats.entries()){
    const g=frame(boats,p.x,WATER_LEVEL,p.z,p.yaw);piece(g,hull,hullWood,0,0,0,1,1,1,0x855640);
    for(const x of [-1.6,0,1.6])block(g,oak,x,.23,0,.34,.09,1.31,0xb6936c);
    for(const side of [-1,1]){
      const rail=t=>[t*3.35,.37+.43*t**4,side*.85*(1-.96*Math.abs(t)**2.4)];
      for(let j=0;j<12;j++)rod(g,rail(j/6-1),rail((j+1)/6-1),.044,oak,0xcc9b5d);
    }
    for(const [side,color]of[[-1,(i+2)%5],[1,i%2]]){
      rod(g,[side*2.45,.39,0],[side*2.55,1.43,0],.038,oak);
      rod(g,[side*2.55,1.43,0],[side*2.19,1.43,0],.032,oak);
      lantern(g,side*2.19,1.43,0,.81,color,.08);
      const gl=frame(reflections,p.x,WATER_LEVEL+.04,p.z,p.yaw);
      piece(gl,plane,glint,side*2.19,0,1.93,.82,3.8,1,colors[color]).rotation.x=-pi/2;
    }
    const crew=frame(passengers,p.x,WATER_LEVEL,p.z,p.yaw);
    person(crew,-1.6,.24,0,pi/2,0x747c67,true,true);
    if(i%2===0)person(crew,0,.24,0,-pi/2,0xc3a39a,false,true);
  }
  // Bake passengers independently so the boats remain moored when the town goes dark.
  boats.remove(passengers);batch(boats);boats.add(passengers);batch(passengers);batch(street);batch(locals);batch(reflections);
  const walkers=frame(root),steps=[person(walkers,-.40,0,0,-.09,0x8daea6,false,false,true),
    person(walkers,.40,0,.18,.12,0xe5d6b7,false,false,true)];
  const rider=frame(root);bicycle(rider,0,0);person(rider,-.27,.35,0,pi/2,0x946883,true,true);batch(rider);
  function follow(g,phase,first,last,s,bike=false){
    const u=(1+Math.cos(phase))*.5,a=market.from+(market.to-market.from)*(first+(last-first)*u);
    const p=shorePoint(a,s),q=shorePoint(a+.001,s),yaw=Math.atan2(q.x-p.x,q.z-p.z);
    g.position.set(p.x,deck,p.z);g.rotation.y=yaw+(bike?-pi/2:0)+pi*(.5+.5*THREE.MathUtils.clamp(Math.sin(phase)*5,-1,1));
  }
  return {emitters,animate(t,power,game){
    for(const shade of shades)shade.emissiveIntensity=power*.36;
    amberGlass.emissiveIntensity=power*.26;
    reflections.visible=power>0;glint.opacity=power*(.32+.06*Math.sin(t*2.4));
    const life=game?.life,hour=life?((life.minuteOfDay%1440)+1440)%1440/60:null;
    const marketOpen=hour===null?power>.05:(hour>=7&&hour<21);
    locals.visible=passengers.visible=walkers.visible=rider.visible=marketOpen;boats.position.y=Math.sin(t*.83)*.045;
    if(walkers.visible){
      follow(walkers,t*.085+1.9,.12,.54,6.65);steps.forEach((step,i)=>step(t*4.4+i*.84));
      follow(rider,t*.13+2.3,.52,.94,11.8,true);
    }
  }};
}
