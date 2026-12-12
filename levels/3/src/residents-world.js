import * as THREE from 'three';
import { BUILDINGS, distance, localPoint, randomGenerator, walkHeightAt } from './geography.js';
import { dockFloor } from './boat.js';
import { frame, piece, batch, lathe } from './landmark-mesh.js';
import { DISTRICT as D, RAIL, RESIDENTS, SHOPS, SHOP_HOURS, TOWN_PLACES as P,
  railPoint, residentsAt, shopOpen, trainAt } from './residents.js';

const pi=Math.PI,up=new THREE.Vector3(0,1,0),v=(x,y,z)=>new THREE.Vector3(x,y,z);
const ink=0x323d40,cream=0xe6d7ae,brass=0xb9985a,cedar=0x885d42,leaf=0x68845b;
const floor=(x,z)=>dockFloor(x,z)??walkHeightAt(x,z);

// Letterpress cards share one atlas and one draw per moving root, including the train.
function printShop(){
  const c=document.createElement('canvas');c.width=2048;c.height=1024;
  const ctx=c.getContext('2d'),texture=new THREE.CanvasTexture(c),cards=new Map();
  texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  const mat=new THREE.MeshStandardMaterial({map:texture,roughness:.88,emissive:0xffffff,emissiveMap:texture,emissiveIntensity:.11});
  function sign(p,x,y,z,w,h,title,sub='',color='#345450',yaw=0){
    const key=[title,sub,color].join('|');
    if(!cards.has(key)){
      const i=cards.size,xx=i%4*512,yy=Math.floor(i/4)*96;
      ctx.fillStyle=color;ctx.fillRect(xx,yy,512,96);ctx.strokeStyle='#c6b995';ctx.lineWidth=2;ctx.strokeRect(xx+5,yy+5,502,86);
      ctx.fillStyle='#ffedcd';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='bold 34px Georgia';ctx.fillText(title,xx+256,yy+(sub?38:49),482);
      if(sub){ctx.font='16px monospace';ctx.fillText(sub,xx+256,yy+70,480);}
      cards.set(key,[xx,yy]);texture.needsUpdate=true;
    }
    const f=frame(p,x,y,z,yaw);f.scale.set(w,h,1);f.userData.card=cards.get(key);
  }
  function bake(root){
    root.updateWorldMatrix(true,true);
    const inv=root.matrixWorld.clone().invert(),xyz=[],uv=[],ix=[];
    root.traverse(o=>{
      if(!o.userData.card)return;
      const [x,y]=o.userData.card,m=new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld),n=xyz.length/3;
      for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
        xyz.push(...v(a-.5,b-.5,0).applyMatrix4(m).toArray());
        uv.push((x+1+a*510)/2048,1-(y+1+(1-b)*94)/1024);
      }
      ix.push(n,n+1,n+2,n,n+2,n+3);
    });
    batch(root);
    if(ix.length){
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
      root.add(new THREE.Mesh(g,mat));
    }
  }
  return {sign,bake,cardMat:mat};
}

function kit(materials){
  const geo={box:new THREE.BoxGeometry(1,1,1),cyl:new THREE.CylinderGeometry(1,1,1,12),
    disk:new THREE.CylinderGeometry(1,1,1,40),egg:new THREE.SphereGeometry(1,12,8),rock:new THREE.IcosahedronGeometry(1,1),
    cone:new THREE.ConeGeometry(1,1,12),ring:new THREE.TorusGeometry(1,.052,6,36),
    bowl:lathe([[0,0],[.5,.04],[.76,.25],[1,.90],[.96,1],[.84,.92],[.54,.24],[0,.14]]),
    coat:lathe([[.20,0],[.22,.08],[.17,.43],[.225,.57],[.21,.65],[.105,.69]]),
  };
  const solid=new THREE.MeshStandardMaterial({roughness:.8});
  const glaze=new THREE.MeshStandardMaterial({roughness:.32,metalness:.15});
  const light=new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xffebad,emissiveIntensity:.36,roughness:.48});
  const timber=materials?.wood||solid,stone=materials?.stone||solid;
  const part=(p,key,x,y,z,w,h,d,c,mat=solid)=>piece(p,geo[key],mat,x,y,z,w,h,d,c);
  const box=(...args)=>part(args[0],'box',...args.slice(1));
  const oval=(...args)=>part(args[0],'egg',...args.slice(1));
  function rod(p,a,b,r,c,mat=solid){
    const end=v(...b).sub(v(...a)),mid=v(...a).addScaledVector(end,.5);
    const o=part(p,'cyl',mid.x,mid.y,mid.z,r,end.length(),r,c,mat);o.quaternion.setFromUnitVectors(up,end.normalize());return o;
  }
  const ground=(p,x,z,yaw=0)=>frame(p,x,floor(x,z),z,yaw);
  return {part,box,oval,rod,ground,solid,glaze,light,timber,stone,...printShop()};
}

// Fitted inlays follow the actual terrain triangles closely enough to walk straight over them.
function pavers(p,k,x,z,w,d,color,dx=1.2,dz=1.1,lift=.075){
  const nx=Math.ceil(w/dx),nz=Math.ceil(d/dz);
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const px=x-w/2+(i+.5)*w/nx,pz=z-d/2+(j+.5)*d/nz,a=w/nx,b=d/nz;
    const o=k.box(p,px,floor(px,pz)+lift,pz,a*.98,.045,b*.975,color[(i*3+j)%color.length]);
    o.rotation.order='ZXY';o.rotation.z=Math.atan2(floor(px+a/2,pz)-floor(px-a/2,pz),a);
    o.rotation.x=-Math.atan2(floor(px,pz+b/2)-floor(px,pz-b/2),b);
  }
}
function bench(p,k,x,y,z,w=2.2){
  const {box,timber}=k;
  for(const xx of [-1,1])box(p,x+xx*w*.36,y+.25,z,.13,.50,.53,ink);
  for(let i=0;i<4;i++)box(p,x,y+.50,z+(i-1.5)*.135,w,.09,.11,cedar,timber);
  for(const xx of [-1,1])box(p,x+xx*w*.4,y+.74,z-.23,.07,.5,.08,ink);
  for(const yy of [.81,1])box(p,x,y+yy,z-.24,w,.12,.08,cedar,timber);
}
function flower(p,k,x,y,z,color,scale=1){
  k.rod(p,[x,y,z],[x+.035*scale,y+.40*scale,z],.017*scale,leaf);
  const h=y+.39*scale;
  for(let i=0;i<5;i++){
    const a=2*pi*i/5;
    k.oval(p,x+.035*scale+Math.cos(a)*.068*scale,h,z+Math.sin(a)*.068*scale,.067*scale,.047*scale,.067*scale,color);
  }
  k.oval(p,x+.035*scale,h+.04*scale,z,.052*scale,.033*scale,.052*scale,brass);
}
function clockSquare(street,root,k){
  const {box,part,oval,rod,ground,stone,glaze,light}=k,q=D.fountain;
  pavers(street,k,q.x,q.z,9.3,7.3,[0xc8b591,0xc0ad8e,0xb5a48a,0xd4bf9e],.83,.63);
  const f=ground(street,q.x,q.z);
  part(f,'disk',0,.17,0,1.81,.20,1.81,0xa7a592,stone);
  part(f,'bowl',0,.22,0,1.70,.52,1.70,0xb6b8a2,stone);
  part(f,'disk',0,.64,0,1.53,.042,1.53,0x68a6a4,glaze);
  part(f,'cyl',0,1.05,0,.40,1.32,.40,0x9a9277,stone);
  part(f,'bowl',0,1.59,0,.80,.36,.80,0xb5a27c,stone);
  part(f,'cyl',0,2.38,0,.16,1.1,.16,0x536560);
  for(let i=0;i<6;i++){
    const a=2*pi*i/6,dx=Math.sin(a),dz=Math.cos(a);
    for(let n=0;n<6;n++){
      const pt=t=>[dx*(.55+.7*t),1.84+.24*Math.sin(pi*t)-1.17*t*t,dz*(.55+.7*t)];
      rod(f,pt(n/6),pt((n+1)/6),.022,0xa9d6c6,glaze);
    }
  }
  box(f,0,3.54,0,1.15,1.3,1.15,0x496660);
  const hands=[];
  for(let j=0;j<4;j++){
    const a=j*pi/2,g=frame(f,Math.sin(a)*.597,3.55,Math.cos(a)*.597,a);
    const disc=part(g,'disk',0,0,0,.51,.07,.51,brass);disc.rotation.x=pi/2;
    const face=part(g,'disk',0,0,.044,.46,.032,.46,cream,light);face.rotation.x=pi/2;
    for(let i=0;i<12;i++){
      const angle=i*pi/6;box(g,Math.sin(angle)*.395,Math.cos(angle)*.395,.073,.025,i%3?.06:.11,.026,ink).rotation.z=-angle;
    }
    const axis=frame(root,q.x+Math.sin(a)*.684,f.position.y+3.55,q.z+Math.cos(a)*.684,a);
    const hr=frame(axis),min=frame(axis);
    box(hr,0,.112,0,.053,.264,.042,ink);box(min,0,.162,.026,.031,.363,.042,0x734e39);
    hands.push([hr,min]);
  }
  part(f,'cone',0,4.46,0,.99,.57,.99,0x526d61).rotation.y=pi/4;
  oval(f,0,4.83,0,.09,.14,.09,brass);
  const seat=ground(street,q.x-4.9,q.z+.9,pi/2);bench(seat,k,0,0,0);
  k.sign(f,0,2.17,.18,1.1,.32,'CLOCKWATER','SOUTH QUAY','#40574e');
  return now=>{
    const m=now?now.hour*60:(2*60+17);
    for(const [h,n] of hands){h.rotation.z=-(m%720)/720*2*pi;n.rotation.z=-(m%60)/60*2*pi;}
  };
}
function storefronts(street,root,landmarks,k){
  const {box,part,oval,sign,bake,timber,glaze}=k,doors=[];
  for(const s of SHOPS){
    const b=s.b,g=frame(street,b.x,b.groundY,b.z,b.turn*pi/2),z=b.d/2+.63,c=s.paint,w=s.width;
    const face=frame(g,s.x,0,z),open=frame(root,b.x,b.groundY,b.z,b.turn*pi/2),closed=frame(landmarks,b.x,b.groundY,b.z,b.turn*pi/2);
    open.name='town-'+s.key+'-open';closed.name='town-'+s.key+'-shutters';
    const stock=frame(open,s.x,0,z),blind=frame(closed,s.x,0,z);
    box(face,0,1.51,0,w,2.94,.27,c);
    box(face,0,1.58,.15,w-.36,2.54,.06,0x334547);
    box(face,0,.46,.25,w-.56,.92,.4,0xaa8766,timber);
    box(face,0,.99,.34,w-.38,.14,.85,0xc8a27a,timber);
    for(const x of [-1,1])box(face,x*(w/2-.16),1.6,.24,.15,3.08,.22,cream);
    for(let i=0;i<12;i++){
      box(face,-w/2+(i+.5)*w/12,2.84,.76,w/12+.008,.12,1.69,i%3===1?cream:c).rotation.x=.12;
      box(face,-w/2+(i+.5)*w/12,2.63,1.60,w/12,.23,.09,i%3===1?cream:c);
    }
    const [opening,closing]=SHOP_HOURS[s.key];
    sign(face,0,3.32,.32,w-.18,.83,s.name.toUpperCase(),`DAILY  /  ${String(opening).padStart(2,'0')}:00 – ${closing}:00`,s.ink);
    sign(stock,w*.31,1.99,.23,1.08,.47,'OPEN','WELCOME','#476857');
    const count=Math.floor(w/1.1);
    for(let i=0;i<count;i++){
      const x=(i-(count-1)/2)*.94;
      if(s.key==='bakery'){
        box(stock,x,1.11,.51,.77,.07,.48,cedar,timber);
        for(let j=0;j<2;j++){
          oval(stock,x+(j-.5)*.32,1.24,.51,.155,.13,.23,j?0xd39a5a:0xbf8354);
          for(let n=-1;n<=1;n++)box(stock,x+(j-.5)*.32,1.352,.51+n*.09,.148,.014,.025,cream).rotation.y=-.35;
        }
      }else if(s.key==='ramen'){
        part(stock,'bowl',x,1.08,.51,.23,.18,.23,i%2?0xa9d1c5:cream,glaze);
        part(stock,'cyl',x,1.24,.51,.18,.015,.18,0xc2934f);
        oval(stock,x-.045,1.26,.5,.065,.028,.074,cream);
        for(const n of [0,.045])k.rod(stock,[x+.06+n,1.21,.47],[x+.24+n,1.57,.54],.014,cedar);
      }else if(s.key==='bookstore'){
        for(let j=0;j<4;j++)box(stock,x+(j-1.5)*.15,1.34,.4,.12,.47+(j%3)*.06,.31,
          [0x9b6551,0x607a77,0xc1a464,0x75849b][(j+i)%4]).rotation.z=j===0?.12:0;
        box(stock,x,1.08,.50,.79,.06,.52,brass);
      }else{
        part(stock,'cyl',x,1.25,.42,.13,.34,.13,i%2?cream:0x9eae9d,glaze);
        part(stock,'ring',x+.134,1.27,.42,.069,.083,.073,cream);
        part(stock,'cyl',x,1.43,.42,.10,.01,.10,0x563e2d);
      }
    }
    for(let i=0;i<13;i++)box(blind,0,1.08+i*.12,.97,w-.31,.115,.065,i%2?0x74837c:0x85918a);
    sign(blind,0,1.78,1.014,1.7,.64,'CLOSED','BACK AT '+String(opening).padStart(2,'0')+':00','#514c47');
    if(s.key==='cafe'){
      const byTable=offset=>localPoint(b,s.x-1.6+offset,b.d/2+3.98);
      for(const [offset,isSeat] of [[-.82,true],[0,false],[.82,true]]){
        const q=byTable(offset),item=k.ground(street,q.x,q.z),height=isSeat?.49:.84,r=isSeat?.245:.45;
        part(item,'cyl',0,height,0,r,.09,r,isSeat?cedar:0x859b8b);
        part(item,'cyl',0,height/2,0,.065,height,.065,ink);
        part(item,'cyl',0,.055,0,r*.73,.07,r*.73,ink);
        if(!isSeat){
          for(const x of [-.22,.22])part(item,'cyl',x,.963,0,.08,.15,.08,cream,glaze);
        }
      }
    }
    bake(open);bake(closed);doors.push({s,open,closed});
  }
  return now=>{for(const {s,open,closed} of doors){const isOpen=!!now&&shopOpen(s.key,now);open.visible=isOpen;closed.visible=!isOpen;}};
}

function station(street,root,k){
  const {box,part,oval,rod,sign,ground,timber,glaze}=k,green=0x52726a;
  for(let i=1;i<RAIL.length;i++){
    const a=RAIL[i-1],b=RAIL[i],u=(i-.5)/24,q=railPoint(u),yaw=-Math.atan2(b.z-a.z,b.x-a.x);
    const len=distance(a,b),g=ground(street,q.x,q.z,yaw);
    box(g,0,.07,0,len+.035,.13,2.4,0x897e70);
    for(let n=0;n<5;n++)box(g,(n-2)*len/5,.16,0,.17,.13,1.76,0x806950,timber);
    for(const side of [-.61,.61])box(g,0,.252,side,len+.025,.115,.076,0x9b9b89,glaze);
  }
  for(const u of [0,1]){
    const q=railPoint(u),g=ground(street,q.x,q.z);
    for(const z of [-.64,.64]){
      box(g,0,.48,z,.25,.91,.16,green);
      rod(g,[0,.78,z],[(u?-.8:.8),.18,z],.085,green);
    }
    box(g,0,.85,0,.16,.22,1.62,0xc0ad7a);
  }
  const q=D.platform,n=railPoint(.117,3.55),yaw=-Math.atan2(n.z-q.z,n.x-q.x),g=ground(street,q.x,q.z,yaw);
  for(let i=0;i<28;i++)for(let j=0;j<4;j++){
    const p=railPoint(.008+i*.008,2.00+j*.71),g=ground(street,p.x,p.z,yaw);
    const tile=box(g,0,.085,0,.615,.055,.69,j?0xb5ab96:0xe6bc62);
    tile.rotation.x=-Math.atan2(floor(p.x,p.z+.34)-floor(p.x,p.z-.34),.68);
  }
  for(const x of [-7,-2.8,2.8,7]){
    box(g,x,1.28,1.20,.135,4,.15,green);box(g,x,2.97,.05,.13,.14,3.07,green);
    rod(g,[x,2.29,1.2],[x,2.96,-.95],.047,green);
  }
  for(let i=0;i<41;i++)box(g,(i-20)*.37,3.11,.04,.38,.09,3.43,i%2?0x778d7b:0x869985).rotation.x=.075;
  box(g,0,3.02,-1.7,15.2,.27,.12,cream);
  sign(g,0,3.57,-1.76,5.4,.99,'STILLWATER HALT','PLATFORM 1  /  SHORE LINE','#324f4a',pi);
  sign(g,0,3.57,-1.73,5.4,.99,'STILLWATER HALT','PLATFORM 1  /  SHORE LINE','#324f4a');
  const board=railPoint(.155,5.23),bg=ground(street,board.x,board.z,yaw);
  for(const x of [-1.25,1.25])box(bg,x,1.25,0,.095,2.5,.1,green);
  box(bg,0,1.67,0,2.75,1.12,.13,cedar,timber);
  sign(bg,0,1.68,-.08,2.60,.96,'DEPARTURES  :00  :30','06:00 – 21:30  /  EAST SHED IN 8 MIN','#354b4a',pi);
  sign(bg,0,1.68,.08,2.60,.96,'SOUTH QUAY LINE','EAST SHED  /  EVERY HALF HOUR','#354b4a');
  const seat=railPoint(.091,5.03);bench(ground(street,seat.x,seat.z,pi+yaw),k,0,.04,0,3.4);
  const train=frame(root);train.name='quay-timetable-shuttle';
  box(train,0,.83,0,1.90,.35,8.25,ink);
  box(train,0,1.44,0,1.97,.96,8.46,0x54796d);
  box(train,0,2.39,0,2.02,.99,8.29,cream);
  box(train,0,1.94,0,2.04,.105,8.47,0xd7ae69);
  box(train,0,2.98,0,2.16,.22,8.63,0x6a726a);
  box(train,0,3.13,0,1.52,.13,7.83,0x849082);
  for(const side of [-1,1]){
    for(const zz of [-2.7,2.7]){
      const wheel=part(train,'cyl',side*.615,.56,zz,.29,.16,.29,ink);wheel.rotation.z=pi/2;
      box(train,side*.88,.63,zz,.16,.29,1.35,0x514f47);
    }
    for(let i=0;i<8;i++){
      const z=-3.48+i*.996,door=i===1||i===6;
      if(door){
        box(train,side*1.014,1.92,z,.05,1.86,.8,green);
        box(train,side*1.045,2.32,z,.034,.7,.62,0x516f71,glaze);
        box(train,side*1.064,1.79,z+.27,.027,.22,.036,brass);
      }else{
        box(train,side*1.018,2.38,z,.045,.73,.82,0x364e53,glaze);
        box(train,side*1.045,2.63,z,.025,.11,.73,0x779597);
        box(train,side*1.05,2.36,z,.034,.68,.039,0xb7af8f);
      }
    }
    box(train,side*1.005,1.27,0,.05,.18,2.58,cream);
    const cab=frame(train,0,0,side*4.22,side>0?0:pi);
    for(const x of [-.45,.45]){
      box(cab,x,2.33,.012,.73,.72,.065,0x3e585e,glaze);
      oval(cab,x,1.36,.065,.114,.118,.074,cream,k.light);
    }
    box(cab,0,.93,.12,1.9,.13,.29,ink);
    sign(cab,0,2.86,.067,1.38,.29,'QUAY SHUTTLE','','#354a42');
  }
  for(const z of [-1.9,.5])box(train,0,3.28,z,.79,.18,1.09,green);
  rod(train,[-.3,3.35,.8],[.3,3.79,1.43],.039,ink);rod(train,[.3,3.79,1.43],[-.3,4.14,.65],.039,ink);
  rod(train,[-.59,4.14,.65],[.59,4.14,.65],.038,ink);
  for(let i=0;i<4;i++){
    const p=railPoint(.02+i*.319,-1.68),post=ground(street,p.x,p.z);
    rod(post,[0,0,0],[0,4.82,0],.075,green);rod(post,[0,4.79,0],[0,4.37,1.72],.041,green);
    if(i<3){
      const end=railPoint(.02+(i+1)*.319),start=railPoint(.02+i*.319),ym=floor(start.x,start.z)+4.40,ye=floor(end.x,end.z)+4.40;
      rod(street,[start.x,ym,start.z],[(start.x+end.x)/2,(ym+ye)/2-.13,(start.z+end.z)/2],.013,ink);
      rod(street,[(start.x+end.x)/2,(ym+ye)/2-.13,(start.z+end.z)/2],[end.x,ye,end.z],.013,ink);
    }
  }
  k.bake(train);
  return now=>{const p=trainAt(now);train.position.set(p.x,floor(p.x,p.z),p.z);train.rotation.y=p.yaw;};
}

function schoolyard(street,root,k){
  const {box,part,rod,ground,sign,timber}=k,b=D.school,g=frame(street,b.x,b.groundY,b.z,b.turn*pi/2),z=b.d/2+.38;
  sign(g,0,3.12,z,b.w-.9,1.14,'SOUTH QUAY SCHOOL','CLASS  08:30–15:00    /    VISITORS TO THE YARD','#40596a');
  box(g,0,2.55,z+.6,b.w-.4,.17,1.55,0x748e91).rotation.x=.09;
  const board=ground(street,b.x+b.w/2+.18,b.z-1,pi/2);
  box(board,0,1.43,0,3.60,1.65,.12,cedar,timber);
  sign(board,0,1.48,.071,3.39,1.39,'LAKE STUDIES','TIDES   /   RAINFALL   /   MIGRATING BIRDS','#36564e');
  box(board,.43,.67,.16,1.8,.07,.29,cedar,timber);
  const porch=ground(street,b.x+b.w/2+2.16,b.z-1.02);
  box(porch,0,3.38,0,4.23,.15,5.83,0x829b91).rotation.z=-.064;
  for(const z of [-2.7,2.7]){
    box(porch,1.93,1.45,z,.12,3.63,.12,0x707b68);
    rod(porch,[1.94,2.55,z],[1.14,3.22,z],.05,0x707b68);
  }
  const q=D.pitch;pavers(street,k,q.x,q.z,15.7,5.85,[0x758869,0x7d8d6d,0x81916f],1.2,.76,.07);
  const paint=(x,z,X,Z,c=cream)=>{
    const len=Math.hypot(X-x,Z-z),n=Math.ceil(len/.7);for(let i=0;i<n;i++){
      const t=(i+.5)/n,xx=x+(X-x)*t,zz=z+(Z-z)*t;
      const a=i/n,b=(i+1)/n,y0=floor(x+(X-x)*a,z+(Z-z)*a),y1=floor(x+(X-x)*b,z+(Z-z)*b);
      const bar=box(street,xx,(y0+y1)/2+.132,zz,.065,.018,Math.hypot(len/n,y1-y0)+.02,c);
      bar.rotation.order='YXZ';bar.rotation.y=Math.atan2(X-x,Z-z);bar.rotation.x=-Math.atan2(y1-y0,len/n);
    }
  };
  for(const s of [-1,1]){
    paint(q.x+s*7.42,q.z-2.55,q.x+s*7.42,q.z+2.55);paint(q.x-7.42,q.z+s*2.55,q.x+7.42,q.z+s*2.55);
    const f=ground(street,q.x+s*7.35,q.z);
    for(const zz of [-1.23,1.23]){
      rod(f,[0,-.4,zz],[0,1.48,zz],.045,cream);rod(f,[0,1.48,zz],[s*.55,.08,zz],.035,cream);
    }
    rod(f,[0,1.48,-1.23],[0,1.48,1.23],.045,cream);
    for(let i=0;i<=8;i++){const zz=-1.23+i*.3075;rod(f,[0,1.45,zz],[s*.55,.10,zz],.012,0xbbc5ae);}
    for(let i=1;i<=4;i++)rod(f,[s*.55*i/4,1.45-i*.336,-1.23],[s*.55*i/4,1.45-i*.336,1.23],.012,0xbbc5ae);
  }
  paint(q.x,q.z-2.55,q.x,q.z+2.55);
  for(let i=0;i<20;i++){const a=i*pi/10,b=a+pi/10;paint(q.x+Math.cos(a),q.z+Math.sin(a),q.x+Math.cos(b),q.z+Math.sin(b));}
  const swings=ground(street,q.x+2.3,q.z+5.25);
  for(const x of [-2.15,2.15])for(const s of [-1,1])rod(swings,[x,-.32,s*.96],[x,2.94,0],.079,0x94774b);
  rod(swings,[-2.35,2.94,0],[2.35,2.94,0],.086,0x557a7a);
  for(const x of [-.98,.98]){
    for(const s of [-.29,.29])rod(swings,[x+s,2.90,0],[x+s,.65,0],.019,ink);
    box(swings,x,.61,0,.77,.1,.36,0xa96850,timber);
  }
  const ball=frame(root);ball.name='schoolyard-football';
  k.oval(ball,0,0,0,.158,.158,.158,cream);
  for(let i=0;i<8;i++){const a=i*2.40,h=(i-3.5)/4.3,r=Math.sqrt(1-h*h);
    part(ball,'rock',Math.cos(a)*r*.151,h*.151,Math.sin(a)*r*.151,.044,.042,.044,ink);}
  k.bake(ball);
  return (now,people)=>{
    const players=people.filter(p=>p.pose==='football');
    let x=q.x+6.6,z=q.z+.34,bounce=0;
    if(players.length>1){
      const kick=now.hour*60/.72,i=Math.floor(kick),t=kick-i,a=players[i%players.length],b=players[(i+1)%players.length];
      x=a.x+(b.x-a.x)*t;z=a.z+(b.z-a.z)*t+.26;bounce=.34*Math.sin(pi*t);
    }
    ball.position.set(x,floor(x,z)+.275+bounce,z);ball.rotation.x=players.length?now.hour*76:0;
  };
}

function discoveries(street,k){
  const {box,part,oval,rod,sign,ground,timber,stone,glaze}=k,rand=randomGenerator(9504);
  const cave=ground(street,D.cave.x,D.cave.z,Math.atan2(-D.cave.x,-D.cave.z)),slates=[0x747e73,0x899083,0x9a9986,0x676f6b];
  for(let i=0;i<5;i++){
    const z=-2+i*.99;
    for(const s of [-1,1]){
      const rock=part(cave,'rock',s*(2.9+rand()*.28),.95,z,1.18,1.88+rand()*.2,1.15,slates[i%4],stone);
      rock.rotation.z=s*.19;
    }
    part(cave,'rock',(rand()-.5)*.45,2.78+rand()*.3,z,3.45,.88,1.35,slates[(i+2)%4],stone);
  }
  for(let i=0;i<4;i++)part(cave,'rock',(i-1.5)*1.5,1.0,-2.75,1.35,1.65,1.03,slates[i],stone);
  for(let i=0;i<13;i++)part(cave,'rock',-1.79+rand()*.94,.10+rand()*.15,-1.6+rand()*2.2,.09,.16,.12,
    [0x79b9a2,0x799fb1,0xc0d4c2][i%3],glaze);
  const beach=P.beach;
  for(let i=0;i<57;i++){
    const x=beach.x+(rand()-.5)*7.5,z=beach.z+(rand()-.48)*2.8;
    part(street,'rock',x,floor(x,z)+.035,z,.07+rand()*.12,.04,.08+rand()*.08,i%4?0xb7af8e:0xe9d4b0);
  }
  const drift=ground(street,beach.x+2.55,beach.z+.9,.45);
  rod(drift,[-1.28,0,.2],[1.26,.19,-.23],.13,0xa69b7a,timber);
  rod(drift,[.3,.14,-.05],[.79,.37,-.31],.084,0xa69b7a,timber);
  const passage=ground(street,D.tunnel.x,D.tunnel.z),l=8.65;
  for(const z of [-1.68,1.68]){
    box(passage,0,.62,z,l,2.24,.32,0xad8768,stone);
    box(passage,0,1.70,z,l+.13,.18,.49,0xcab994,stone);
  }
  for(let j=0;j<12;j++){
    const a=(j+.5)/12*pi;
    const o=box(passage,0,1.71+1.50*Math.sin(a),1.68*Math.cos(a),l+.10,.35,.48,j%2?0xa8886d:0xb49374,stone);
    o.rotation.x=a-pi/2;
  }
  for(const s of [-1,1]){
    for(let i=0;i<11;i++){
      const a=i/10*pi;
      part(passage,'rock',s*l/2,1.76+1.58*Math.sin(a),1.70*Math.cos(a),.32,.29,.35,0xd3c0a3,stone);
    }
    sign(passage,s*(l/2+.1),2.72,0,2.38,.49,'PORTERS’ PASSAGE','FOOT TRAFFIC ONLY','#455c58',s*pi/2);
  }
  for(const x of [-2.7,0,2.7]){
    box(passage,x,2.65,-1.02,.42,.09,.21,ink);oval(passage,x,2.56,-1.0,.13,.11,.13,cream,k.light);
  }
  const a=D.arcade,arc=frame(street,a.x,a.groundY,a.z,a.turn*pi/2);
  for(let i=0;i<2;i++){
    const cab=frame(arc,(i-.5)*1.26,0,a.d/2+1.44),color=i?0x738a99:0x9f6254;
    box(cab,0,.63,0,1.02,1.26,.72,color);
    for(const s of [-1,1])box(cab,s*.46,1.30,0,.10,1.55,.77,color);
    box(cab,0,1.46,-.02,.85,.69,.45,ink);
    box(cab,0,1.49,.22,.69,.53,.045,i?0x4f8582:0x506286,k.light).rotation.x=-.14;
    for(let j=0;j<9;j++)box(cab,(j%3-1)*.18,1.40+Math.floor(j/3)*.10,.269,.09,.043,.012,
      i?0xc0d285:0xe6b978);
    box(cab,0,1.03,.22,1.03,.12,.58,ink);
    rod(cab,[-.24,1.06,.37],[-.26,1.20,.38],.019,brass);
    oval(cab,-.26,1.23,.38,.049,.049,.049,0xb85b53);
    for(const x of [.16,.28])part(cab,'cyl',x,1.11,.36,.045,.037,.045,0xd5b85e);
    box(cab,0,1.94,.04,1.04,.34,.78,ink);
    sign(cab,0,1.96,.437,.98,.30,i?'TIDE RUNNER':'STAR BEETLE','','#395969');
  }
  const h=D.hideout,club=frame(street,h.x,h.groundY,h.z,h.turn*pi/2);
  const board=frame(club,h.w/2-.23,1.66,1.50,-pi/2);
  box(board,0,0,0,2.75,1.19,.13,cedar,timber);sign(board,0,0,.08,2.59,1.04,'LANTERN CLUB','MAPS / SHELLS / SECRET MEETINGS','#675247');
  for(let j=0;j<9;j++){
    const xx=-2.3+j*.58;
    rod(club,[xx,2.84,h.d/2-.49],[xx+.58,2.84,h.d/2-.49],.013,cedar);
    part(club,'cone',xx+.24,2.70,h.d/2-.49,.13,.31,.05,[0xc89069,0x7d9e8d,0xc1ac68][j%3]).rotation.z=pi;
  }
  const camp=ground(street,P.camp.x+7.5,P.camp.z+1.5);
  for(const side of [-1,1]){
    const flap=box(camp,side*.80,.84,0,2.37,.065,3.31,side>0?0xb69b69:0xa18e63);flap.rotation.z=-side*.79;
    for(const z of [-1.62,1.62])rod(camp,[0,1.65,z],[side*2.18,-.03,z+Math.sign(z)*.56],.020,cedar);
  }
  rod(camp,[0,1.65,-1.78],[0,1.65,1.78],.055,cedar,timber);
  box(camp,.34,.09,-.22,.65,.13,1.75,0x637b73);
  part(camp,'cyl',-1.92,.17,.87,.20,.31,.20,ink);part(camp,'ring',-1.92,.36,.87,.14,.15,.13,ink);
  const roof=P.rooftop,g=ground(street,roof.x,roof.z);
  for(const x of [-4.3,4.2])for(const z of [-3.8,0,3.8]){
    box(g,x,.32,z,1.11,.59,1.55,cedar,timber);
    for(let i=0;i<7;i++)part(g,'rock',x+(rand()-.5)*.8,.72+rand()*.12,z+(rand()-.5),.30,.42,.32,
      [0x709a78,0x89975f,0x5e856f][i%3]);
  }
  const scope=frame(g,2,0,-2.1,-.77);
  for(let i=0;i<3;i++){const a=i*2*pi/3;rod(scope,[0,1.19,0],[.58*Math.sin(a),0,.58*Math.cos(a)],.047,cedar);}
  rod(scope,[0,1.28,-.45],[0,1.71,.56],.145,0xa98c58,glaze);
  rod(scope,[0,1.71,.56],[0,1.75,.65],.153,0x456372,glaze);
}

function pet(root,k,dog){
  const p=frame(root),{oval,part,rod}=k,coat=dog?0xad8662:0x726c61,snout=dog?0xc5ac84:0xd9cbb1;
  oval(p,0,.38,0,dog?.193:.14,dog?.24:.185,dog?.4:.29,coat);
  oval(p,0,.62,.31,.145,.16,.15,coat);
  oval(p,0,.57,.45,.10,.079,dog?.15:.073,snout);
  for(const s of [-1,1]){
    const ear=part(p,dog?'egg':'cone',s*.105,dog?.64:.796,.28,.070,dog?.138:.14,.075,coat);ear.rotation.z=-s*.18;
    oval(p,s*.073,.65,.449,.018,.019,.016,ink);
    for(const z of [-.205,.195])rod(p,[s*.088,.31,z],[s*.10,.055,z+.025],dog?.052:.037,coat);
  }
  oval(p,0,.602,dog?.584:.512,.034,.027,.02,ink);
  rod(p,[0,.44,-.22],[.06,.63,-.44],dog?.061:.043,coat);rod(p,[.06,.63,-.44],[.17,.77,-.47],dog?.052:.036,coat);
  if(dog)part(p,'cyl',0,.52,.245,.134,.045,.15,0x557c7e);
  k.bake(p);return p;
}
function neighborhood(street,root,k){
  const {box,part,oval,rod,ground,sign,bake,timber}=k,home=D.home,rand=randomGenerator(8031);
  const wash=[],curtains=[];
  for(const id of [home.id,'block-0-31','block-1-32','block-0-29']){
    const b=BUILDINGS.find(h=>h.id===id),s=frame(street,b.x,b.groundY,b.z,b.turn*pi/2),z=b.d/2;
    for(const x of [-b.w*.43,b.w*.43])rod(s,[x,4.62,z+.80],[x,4.62,z+2.16],.039,ink);
    const items=frame(root,b.x,b.groundY,b.z,b.turn*pi/2);
    for(let i=0;i<8;i++){
      const pos=t=>[(t-.5)*b.w*.86,4.62-.27*Math.sin(pi*t),z+2.12];
      rod(s,pos(i/8),pos((i+1)/8),.014,ink);
      const [x,y,zz]=pos((i+.5)/8),color=[0xd5c8ac,0x94a9a8,0xb9999b,0xc8ad7b][i%4];
      if(i%3===0){
        box(items,x,y-.35,zz,.52,.71,.041,color);
        for(const side of [-1,1])box(items,x+side*.31,y-.14,zz,.22,.23,.041,color).rotation.z=side*-.38;
      }else box(items,x,y-.31,zz,.60,.63,.039,color);
      for(const side of [-1,1])box(s,x+side*.15,y+.027,zz+.018,.031,.087,.033,cedar);
    }
    bake(items);wash.push({items,y:b.groundY});
    const drapes=frame(root,b.x,b.groundY,b.z,b.turn*pi/2);
    for(const x of [-b.w*.32,b.w*.32])for(const side of [-1,1]){
      for(let j=0;j<4;j++)box(drapes,x+side*(.10+j*.185),5.57,z+.264,.21,1.58,.08,j%2?0xc7ab92:0xb99885);
    }
    bake(drapes);curtains.push(drapes);
  }
  const g=frame(street,home.x,home.groundY,home.z,home.turn*pi/2),z=home.d/2;
  sign(g,-3.15,1.78,z+.21,1.05,.47,'WILLOW LANE','NO. 17','#435f5b');
  const bloom=frame(root,home.x,home.groundY,home.z,home.turn*pi/2),bud=frame(root,home.x,home.groundY,home.z,home.turn*pi/2);
  bloom.name='hana-windowbox-blooms';
  for(const x of [-4.55,4.3]){
    box(g,x,.28,z+.69,2.29,.50,.84,cedar,timber);box(g,x,.53,z+.69,2.16,.037,.71,0x584736);
    for(let i=0;i<10;i++){
      const xx=x-.9+(i%5)*.43,zz=z+.52+Math.floor(i/5)*.30;
      part(g,'rock',xx,.62,zz,.18,.22,.16,leaf);
      flower(bloom,k,xx,.62,zz,[0xd9818e,0xe7be68,0xb9a1ce,0xddb9b1][i%4],.78+rand()*.37);
      if(i%3===0)flower(bud,k,xx,.58,zz,0xb7a3a6,.51);
    }
  }
  bake(bloom);bake(bud);
  const after=frame(root),season=frame(root),winter=frame(root),festival=frame(root),q=D.fountain;
  festival.name='square-lantern-string';after.name='morning-after-the-fair';
  for(const x of [-4.55,4.3])box(winter,home.x+x,home.groundY+.555,home.z+z+.69,2.21,.042,.75,0xd1d7ce);
  const paper=[0xd66a53,0xe29d4f,0x68a598,0xb2778d].map(color=>new THREE.MeshStandardMaterial({
    color,emissive:color,emissiveIntensity:.31,roughness:.83,
  }));
  const fest=ground(festival,q.x,q.z+2.94),cord=t=>[-4.8+9.6*t,3.55-.42*4*t*(1-t),0];
  for(const x of [-4.8,4.8])rod(fest,[x,0,0],[x,3.62,0],.053,cedar,timber);
  for(let i=0;i<9;i++){
    rod(fest,cord(i/9),cord((i+1)/9),.012,ink);
    const [x,y,z]=cord((i+.5)/9);rod(fest,[x,y,z],[x,y-.16,z],.011,ink);
    oval(fest,x,y-.34,z,.124,.198,.124,0xffffff,paper[i%4]);
    for(const dy of [-.51,-.17])part(fest,'cyl',x,y+dy,z,.073,.035,.073,cedar);
  }
  for(let i=0;i<32;i++){
    const x=q.x-3.69+rand()*.81,z=q.z+1.9+rand()*.93;
    box(after,x,floor(x,z)+.125,z,.047+rand()*.13,.014,.078,
      [0xa66c70,0xb8a572,0x71a1a0][i%3]).rotation.y=rand()*pi;
  }
  for(let i=0;i<52;i++){
    const x=home.x+(rand()-.5)*11,z=home.z+home.d/2+1+rand()*2.67;
    part(season,'rock',x,floor(x,z)+.058,z,.095,.025,.071,[0xa66d46,0xca9656,0x8c7151][i%3]).rotation.y=rand()*pi;
  }
  bake(after);bake(season);bake(winter);bake(festival);
  const dog=pet(root,k,true),cat=pet(root,k,false),birds=[];
  const p0={x:-120,z:341},p1={x:-94,z:345};
  const wire=t=>[p0.x+(p1.x-p0.x)*t,Math.max(floor(p0.x,p0.z),floor(p1.x,p1.z))+6.35-.59*4*t*(1-t),p0.z+(p1.z-p0.z)*t];
  for(const t of [0,1]){
    const [x,y,z]=wire(t),base=floor(x,z);rod(street,[x,base,z],[x,y+.39,z],.085,cedar,timber);
    box(street,x,y+.07,z,1.54,.12,.16,cedar,timber);
  }
  for(let i=0;i<10;i++)rod(street,wire(i/10),wire((i+1)/10),.018,ink);
  for(let i=0;i<6;i++){
    const p=frame(root);oval(p,0,.10,0,.075,.074,.145,0x635b50);oval(p,0,.178,.10,.054,.057,.061,0x4a4741);
    part(p,'cone',0,.166,.171,.025,.079,.025,brass).rotation.x=pi/2;
    for(const s of [-1,1])oval(p,s*.058,.114,-.015,.035,.05,.11,0x7b7668);
    bake(p);birds.push(p);
  }
  return (t,game,now)=>{
    for(let i=0;i<wash.length;i++)wash[i].items.position.y=wash[i].y+Math.sin(t*1.12+i)*.021;
    for(const p of curtains)p.visible=now.hour<7||now.hour>=18.5;
    const helped=game.life?.helpedDay,fest=game.life?.festivalDay;
    winter.visible=/winter/i.test(now.season);bloom.visible=!!game.life?.helpedHana||(Number.isFinite(helped)&&helped>=0&&helped<=now.day);
    bud.visible=!bloom.visible&&!winter.visible;after.visible=Number.isFinite(fest)&&fest>=0&&now.day===fest+1&&now.hour<12;
    festival.visible=!!now.festival&&now.hour>=16||after.visible;
    season.visible=/autumn|fall/i.test(now.season);
    const a=now.hour*.86;
    dog.position.set(home.x+3.46+Math.sin(a)*1.27,0,home.z+z+3.04);
    dog.position.y=floor(dog.position.x,dog.position.z)+.055;dog.rotation.y=Math.cos(a)>0?pi/2:-pi/2;
    cat.position.set(q.x+4.1,0,q.z-1+.64*Math.sin(t*.16));cat.position.y=floor(cat.position.x,cat.position.z)+.125;
    cat.rotation.y=Math.cos(t*.16)>0?.26:pi+.26;
    for(let i=0;i<birds.length;i++){
      const b=birds[i],pos=wire(.22+i*.107),phase=(t*.046+i*.17)%1,flight=phase>.85?Math.sin((phase-.85)/.15*pi):0;
      b.position.set(pos[0]+flight*2.1,pos[1]+flight*2.55,pos[2]+flight*.70);b.rotation.y=i%2?.92:-.91;b.visible=now.hour>5&&now.hour<19.7;
    }
  };
}

function mannequin(k,p){
  const {box,part,oval,rod}=k,root=new THREE.Group(),body=frame(root),legs=[],arms=[],shins=[],wrists=[];
  const skin=p.skin,coat=p.coat,hair=p.hair,pants=p.role==='child'?0x586776:0x555d5d;
  for(const s of [-1,1]){
    const leg=frame(body,s*.105,.78,0),shin=frame(leg,0,-.344,.018),arm=frame(body,s*.197,1.36,0);
    const elbow=frame(arm,s*.026,-.252,0),hand=frame(elbow,0,-.212,.02);
    rod(leg,[0,0,0],[0,-.354,.018],.091,pants);
    rod(shin,[0,.02,0],[0,-.338,-.008],.075,pants);
    oval(shin,0,-.362,.045,.086,.055,.15,0x443c36);
    rod(arm,[0,0,0],[s*.026,-.259,0],.075,coat);
    rod(elbow,[0,0,0],[0,-.220,.02],.061,p.role==='child'?skin:coat);
    oval(hand,0,-.021,0,.052,.071,.047,skin);
    legs.push(leg);shins.push(shin);arms.push(arm);wrists.push(elbow);
    if(s>0){
      function accessory(tag){const g=frame(hand);g.userData.only=tag;return g;}
      if(p.role==='fisher'){
        const rodG=accessory('fish');
        rod(rodG,[0,-.16,-.10],[0,.44,.55],.032,cedar);
        rod(rodG,[0,.44,.55],[0,1.05,1.58],.024,0x746e54);
        rod(rodG,[0,1.05,1.58],[0,1.25,2.52],.014,0x777a70);
        rod(rodG,[0,1.25,2.52],[0,-.74,2.69],.008,0xc1bd9f);
        oval(rodG,0,-.68,2.69,.035,.065,.035,0xd78f66);
      }
      if(p.id==='hana'){
        const can=accessory('water');
        part(can,'cyl',0,-.19,.06,.139,.24,.15,0x618f87);
        part(can,'ring',0,-.049,.03,.099,.10,.08,0x526e68);
        rod(can,[0,-.22,.13],[0,-.10,.41],.035,0x618f87);
        oval(can,0,-.09,.43,.060,.038,.06,0x778e80);
        for(let i=0;i<5;i++)oval(can,(i%3-1)*.025,-.18-i*.069,.45+i*.019,.012,.03,.012,0x9ac4b2);
      }
      if(p.role==='porter'){
        const flag=accessory('signal');rod(flag,[0,0,0],[0,.44,0],.017,cedar);
        box(flag,.135,.34,0,.27,.19,.021,0xc68754);
      }
      const read=accessory('read');
      box(read,-.066,.034,.045,.138,.025,.201,cream).rotation.z=.15;
      box(read,.067,.034,.045,.138,.025,.201,cream).rotation.z=-.15;
    }
  }
  part(body,'coat',0,.736,0,1,1,.76,coat);
  for(const s of [-1,1])box(body,s*.055,1.37,.118,.089,.092,.03,cream).rotation.z=s*.45;
  part(body,'cyl',0,1.448,0,.066,.132,.068,skin);
  const head=frame(body,0,1.615,.01);
  oval(head,0,0,0,.133,.165,.124,skin);
  oval(head,0,.092,-.018,.137,.106,.133,hair);
  oval(head,0,.018,-.095,.115,.129,.072,hair);
  oval(head,0,-.014,.125,.030,.037,.039,skin);
  for(const s of [-1,1]){
    oval(head,s*.052,.024,.115,.013,.012,.009,ink);oval(head,s*.127,-.001,-.004,.025,.041,.023,skin);
    if(p.glasses)part(head,'ring',s*.054,.027,.125,.048,.033,.036,ink);
  }
  if(p.bun)oval(head,0,.055,-.155,.083,.086,.071,hair);
  if(p.hat){
    const c=p.hat==='baker'||p.hat==='wrap'?cream:p.hat==='porter'?0x354a5b:0x7e806b;
    part(head,'cyl',0,.125,0,.144,.069,.14,c);
    if(p.hat==='baker'){
      for(let i=0;i<5;i++){const a=i*2*pi/5;oval(head,.076*Math.sin(a),.214,.074*Math.cos(a),.094,.088,.092,cream);}
    }else if(p.hat==='wrap')box(head,.095,.102,-.087,.078,.099,.14,c).rotation.z=.45;
    else {oval(head,0,.18,-.008,.151,.078,.141,c);oval(head,0,.122,.103,.124,.021,.108,c);}
  }
  if(['baker','cook','barista'].includes(p.role)){
    box(body,0,.98,.15,.32,.50,.045,0xd2c8a9);box(body,0,1.264,.134,.18,.20,.052,0xd2c8a9);
    box(body,.053,1.02,.18,.12,.08,.019,0xa39e86);
  }
  if(p.role==='child'){
    box(body,0,1.05,-.216,.36,.48,.19,0x986c51);
    box(body,0,1.19,-.32,.34,.15,.045,0xbe9972);
    for(const s of [-1,1])rod(body,[s*.116,1.37,.09],[s*.161,.95,.092],.021,0x765741);
  }
  if(p.role==='elder'){
    box(body,-.03,1.27,.147,.088,.29,.037,0xb7af8e);
    if(p.id==='sol')rod(body,[-.27,.92,.19],[-.3,.04,.16],.023,cedar);
  }
  const umbrella=frame(body,-.23,1.97,.055);umbrella.userData.only='umbrella';
  rod(umbrella,[0,-.93,0],[0,.10,0],.017,ink);
  part(umbrella,'cone',0,.072,0,.55,.27,.55,p.coat);
  for(let i=0;i<8;i++){const a=i*pi/4;rod(umbrella,[0,.198,0],[.54*Math.sin(a),-.061,.54*Math.cos(a)],.009,cream);}
  root.scale.setScalar(p.scale||1);
  return {root,body,head,legs,shins,arms,wrists,active:false};
}

// Detached poses feed shared dynamic instance buffers: one draw per shape, not per limb or resident.
function crowd(root,k,world){
  const bucket=new Map(),rigs=new Map(),colors=new Map(),scene=frame(root);
  scene.name='scheduled-resident-instances';
  const homes=(world?.buildings||BUILDINGS).filter(b=>b.id===D.home.id||b.id===D.hideout.id);
  for(const p of RESIDENTS){
    const rig=mannequin(k,p);rigs.set(p.id,rig);
    rig.root.traverse(o=>{
      if(!o.isMesh)return;
      const key=o.geometry.id+':'+o.material.id;
      if(!bucket.has(key))bucket.set(key,{parts:[],geometry:o.geometry,material:o.material});
      let a=o;while(a&&!a.userData.only)a=a.parent;
      const hex=o.userData.tint??0xffffff;
      if(!colors.has(hex))colors.set(hex,new THREE.Color(hex));
      bucket.get(key).parts.push({o,rig,only:a?.userData.only,hex,color:colors.get(hex)});
    });
  }
  for(const b of bucket.values()){
    const m=new THREE.InstancedMesh(b.geometry,b.material,b.parts.length);m.count=0;m.frustumCulled=false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.receiveShadow=true;scene.add(m);b.mesh=m;b.slots=[];
  }
  return (t,people,game,now)=>{
    for(const rig of rigs.values())rig.active=false;
    const wet=/rain|snow|storm/i.test(now.weather);
    for(let i=0;i<people.length;i++){
      const p=people[i],rig=rigs.get(p.id);
      if(!game.binoculars&&game.player&&distance(p,game.player)>300)continue;
      rig.active=true;rig.pose=p.pose;rig.umbrella=wet&&p.walking;
      const phase=t*(p.pose==='football'?8.1:5.7)+p.id.charCodeAt(0)*.71;
      const sway=p.walking?Math.sin(phase):0,breath=Math.sin(t*1.85+i);
      let y=dockFloor(p.x,p.z)??(walkHeightAt(p.x,p.z)+.135);
      for(const h of homes)if(Math.abs(p.x-h.x)<h.w/2&&Math.abs(p.z-h.z)<h.d/2)y=h.groundY+.177;
      const {body,head,arms,legs,shins,wrists}=rig;
      rig.root.position.set(p.x,y,p.z);rig.root.rotation.y=p.yaw;
      body.position.y=p.walking?Math.abs(sway)*.026:breath*.009;body.rotation.x=0;body.rotation.z=sway*.022;
      head.rotation.y=p.walking?0:Math.sin(t*.43+i)*.16;
      for(let j=0;j<2;j++){
        const s=j?-1:1;
        legs[j].rotation.x=-s*sway*.48;shins[j].rotation.x=p.walking?Math.max(0,-s*sway)*.42:0;
        arms[j].rotation.set(s*sway*.36,0,s*.064);wrists[j].rotation.x=-.19;
      }
      if(p.pose==='read'||p.pose==='study'){arms[0].rotation.x=-.43;arms[1].rotation.x=-.51;wrists[0].rotation.x=-.83;wrists[1].rotation.x=-.77;head.rotation.x=.15;}
      else head.rotation.x=0;
      if(p.pose==='water'){body.rotation.x=.18;arms[1].rotation.x=-.58+breath*.11;wrists[1].rotation.x=-.12;}
      if(p.pose==='fish'){arms[1].rotation.x=-.29+breath*.035;wrists[1].rotation.x=-.13;arms[0].rotation.x=-.49;}
      if(['serve','pack','teach','feed'].includes(p.pose)){
        arms[1].rotation.x=-.52+breath*.19;wrists[1].rotation.x=-.45;
      }
      if(p.pose==='signal'){arms[1].rotation.z=.95+Math.sin(t*2.7)*.23;wrists[1].rotation.x=-.48;}
      if(rig.umbrella){arms[0].rotation.x=-.31;wrists[0].rotation.x=-1.05;}
      if(p.pose==='sit'){
        body.position.y=-.31;for(let j=0;j<2;j++){legs[j].rotation.x=-1.22;shins[j].rotation.x=1.19;}
      }
      rig.root.updateMatrixWorld(true);
    }
    for(const b of bucket.values()){
      let n=0,dirty=false;
      for(const p of b.parts){
        if(!p.rig.active||(p.only&&(p.only==='umbrella'?!p.rig.umbrella:p.rig.pose!==p.only)))continue;
        b.mesh.setMatrixAt(n,p.o.matrixWorld);
        if(b.slots[n]!==p.hex){b.mesh.setColorAt(n,p.color);b.slots[n]=p.hex;dirty=true;}n++;
      }
      b.mesh.count=n;b.mesh.instanceMatrix.needsUpdate=true;
      if(dirty)b.mesh.instanceColor.needsUpdate=true;
    }
  };
}

export function buildResidents(scene,world,materials){
  let landmarks,district,k,clock,shops,train,field,daily,people;
  function initLandmarks(){
    if(landmarks)return;
    landmarks=frame(scene);landmarks.name='stillwater-civic-landmarks';
    district=frame(scene);district.name='town-life-districts';district.visible=false;
    const street=frame(landmarks);street.name='quay-civic-architecture';
    k=kit(materials);
    clock=clockSquare(street,landmarks,k);shops=storefronts(street,district,landmarks,k);
    train=station(street,district,k);field=schoolyard(street,district,k);
    daily=neighborhood(street,district,k);people=crowd(district,k,world);
    discoveries(street,k);k.bake(street);
  }
  return (t,game,now)=>{
    initLandmarks();
    const power=now?(now.hour>=17.5||now.hour<6.2?.36:.08):(game?.power?.36:0);
    k.light.emissiveIntensity=power;
    k.cardMat.emissiveIntensity=now?.11:(game?.power?.11:0);
    clock(now);shops(now);
    district.visible=!!now;
    if(!now)return;
    const residents=residentsAt(now);
    train(now);field(now,residents);daily(t,game,now);people(t,residents,game,now);
  };
}
