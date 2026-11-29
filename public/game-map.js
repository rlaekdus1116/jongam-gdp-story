const GDP_MAPS = {
  square:{sky:"#bdb1ee",hill:"#8b80b6",route:"#e4c9bd",earth:"#a880a3",trim:"#7d6193",roof:"#9869b3",front:"#fff0d9"},
  bikes:{sky:"#cfb9f2",hill:"#9c84bb",route:"#e5cac2",earth:"#a37e9c",trim:"#845984",roof:"#a068ad",front:"#ffe7cf"},
  factory:{sky:"#c0dfe1",hill:"#8aaab8",route:"#d6d9c7",earth:"#809f9d",trim:"#42687b",roof:"#639999",front:"#e0eee0"},
  bakery:{sky:"#665776",hill:"#4d435e",route:"#d1a98c",earth:"#8d657a",trim:"#593b65",roof:"#b77479",front:"#f3d3a6"},
  houses:{sky:"#e2c3da",hill:"#b090a9",route:"#efd2bc",earth:"#a87d95",trim:"#866581",roof:"#c27795",front:"#fff0cf"},
  river:{sky:"#b6d0ef",hill:"#8295b6",route:"#b9c7af",earth:"#7b96a1",trim:"#4f6a87",roof:"#64939f",front:"#daeac9"}
};

function createGDPMap(canvas, scene, active) {
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  let w = 400; const h = 172;
  canvas.width=1200;canvas.height=516;ctx.scale(3,3);ctx.imageSmoothingEnabled=false;
  const backdrop=new Image();
  backdrop.src="/assets/gdp-worlds.webp";
  const sprites=[new Image(),new Image(),new Image()];
  sprites[0].src="/assets/student-girl.webp";sprites[1].src="/assets/teacher-v2.webp";sprites[2].src="/assets/student-boy.webp";
  const icons={};for(const name of ["rider-girl","rider-boy","chest","potion","portal","bicycle","staff","school-lunch","school-clock","school-snack","school-homework","school-ball","school-exam"]){icons[name]=new Image();icons[name].src="/assets/"+name+".webp";}
  function icon(name,x,y,height,flip=1){const im=icons[name];if(!im.complete||!im.naturalWidth)return false;const width=height*im.naturalWidth/im.naturalHeight;ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(flip,1);ctx.drawImage(im,-width/2,-height,width,height);ctx.restore();return true;}
  let camera = 0;
  let last = performance.now();
  let moteClock = 0;
  let frame;

  function rect(x,y,width,height,color) {
    ctx.fillStyle=color;
    ctx.fillRect(Math.round(x),Math.round(y),width,height);
  }
  function cloud(x,y,color) {
    rect(x,y+4,31,5,color); rect(x+6,y+1,19,5,color); rect(x+11,y-2,10,5,color);
  }
  function building(x,y,width,height,palette,variant) {
    rect(x,y,width,height,palette.front);
    rect(x,y,width,3,palette.trim); rect(x,y+height-4,width,4,palette.trim);
    rect(x-4,y-5,width+8,6,palette.roof);
    if (variant%2 === 0) {
      rect(x+2,y-10,width-4,5,palette.roof);
      rect(x+8,y-14,width-16,4,palette.roof);
      rect(x+15,y-17,width-30,3,palette.roof);
    } else {
      rect(x+5,y-11,8,8,palette.trim); rect(x+19,y-15,8,12,palette.roof);
    }
    for (let i=8;i<width-10;i+=21) {
      rect(x+i,y+8,12,15,palette.trim); rect(x+i+2,y+10,8,10,"#fff1a8");
      rect(x+i+5,y+10,1,10,"#c7937f"); rect(x+i+2,y+14,8,1,"#c7937f");
    }
    rect(x+width/2-6,y+height-20,12,17,palette.trim);
    rect(x+width/2+2,y+height-12,2,2,"#f6d282");
  }
  function flowers(x,y) {
    rect(x,y,2,5,"#5e9d78"); rect(x-2,y-2,6,3,"#ffa6c2"); rect(x,y-2,2,2,"#ffdc99");
  }
  function tree(x,y,leaf) {
    rect(x-2,y-23,5,24,"#815876"); rect(x-11,y-28,24,11,leaf);
    rect(x-8,y-35,17,17,leaf); rect(x-4,y-39,9,8,leaf);
    rect(x-5,y-32,4,3,"#ffd8d6"); rect(x+4,y-24,4,3,"#ffd8d6");
  }
  function bike(x,y,spin,direction,bell) {
    if(icon("bicycle",x,y+2,24,direction))return;
    for (const dx of [-11,11]) {
      rect(x+dx-5,y-8,10,10,"#51445e"); rect(x+dx-6,y-6,12,6,"#51445e");
      rect(x+dx-3,y-6,6,6,"#d4cfdf");
      rect(x+dx+(spin?1:-1),y-7,1,8,"#766685");
    }
    rect(x-11,y-5,22,2,"#ed8797"); rect(x-3,y-12,3,8,"#f2a3ad");
    rect(x+7*direction,y-12,3,9,"#ef92a2");
    rect(x+8*direction-1,y-14,6,2,"#554568");
    if (bell) rect(x+9*direction,y-16,3,2,"#ffce70");
  }
  function person(x,y,teacher,direction,step,mounted,bell,avatar="girl",guard=false,immune=0) {
    const sprite=sprites[teacher?1:avatar==="boy"?2:0];
    const bob=step?1:0;
    if(mounted&&!teacher){
      ctx.save();if(immune>0)ctx.globalAlpha=.75+.25*Math.abs(Math.sin(performance.now()/50));
      const drawn=icon(avatar==="boy"?"rider-boy":"rider-girl",x,y-bob,46,direction);ctx.restore();
      if(drawn){if(guard){ctx.save();ctx.strokeStyle="#a9f8ee";ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x+direction*15,y-22,13,24,0,-Math.PI/2,Math.PI/2);ctx.stroke();ctx.restore();}return;}
    }
    if(sprite.complete&&sprite.naturalWidth){
      const height=teacher?43:39, width=height*sprite.naturalWidth/sprite.naturalHeight;
      ctx.save();if(!teacher&&immune>0)ctx.globalAlpha=.75+.25*Math.abs(Math.sin(performance.now()/50));ctx.translate(Math.round(x),Math.round(y-(mounted?8:0)-bob));ctx.scale(direction,1);
      ctx.drawImage(sprite,-width/2,-height,width,height);ctx.restore();
      if(guard&&!teacher){ctx.save();ctx.strokeStyle="#a9f8ee";ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x+direction*9,y-20,11,22,0,-Math.PI/2,Math.PI/2);ctx.stroke();ctx.restore();}
    }
  }

  const INK="#4c355e";
  function slab(x,y,width,height,radius,fill) {
    ctx.beginPath();ctx.moveTo(x+radius,y);ctx.lineTo(x+width-radius,y);ctx.quadraticCurveTo(x+width,y,x+width,y+radius);
    ctx.lineTo(x+width,y+height-radius);ctx.quadraticCurveTo(x+width,y+height,x+width-radius,y+height);ctx.lineTo(x+radius,y+height);
    ctx.quadraticCurveTo(x,y+height,x,y+height-radius);ctx.lineTo(x,y+radius);ctx.quadraticCurveTo(x,y,x+radius,y);ctx.closePath();
    ctx.fillStyle=fill;ctx.fill();
  }
  function platform(pl,palette,time) {
    const x=Math.round(pl.x-camera)-2,y=149-Math.round(pl.h),width=pl.w+4;
    if(x>w+10||x+width<-10)return;
    ctx.save();
    ctx.fillStyle="#2a1d3338";ctx.beginPath();ctx.ellipse(x+width/2,y+13,width/2-2,2.5,0,0,Math.PI*2);ctx.fill();
    if(pl.moving){
      // 움직이는 발판: 빛나는 받침과 이동 방향 표시
      ctx.globalAlpha=.55+.25*Math.sin(time*5);ctx.fillStyle="#aef6e6";
      ctx.beginPath();ctx.moveTo(x+width/2-7,y+9);ctx.lineTo(x+width/2+7,y+9);ctx.lineTo(x+width/2,y+17);ctx.closePath();ctx.fill();ctx.globalAlpha=1;
    }
    slab(x,y,width,9,3,palette.earth);ctx.lineWidth=.9;ctx.strokeStyle=INK;ctx.stroke();
    slab(x+.6,y+.6,width-1.2,4,2.4,pl.moving?"#d9fff4":palette.route);
    ctx.fillStyle=palette.trim;for(let i=6;i<width-4;i+=11)ctx.fillRect(x+i,y+5.4,.8,2.6);
    ctx.fillStyle=pl.moving?"#7fe0cb":"#8fc98a";
    for(let i=3;i<width-5;i+=9)ctx.fillRect(x+i,y-.9,3.2+((i*7)%3),1.5);
    ctx.fillStyle="#ffffff90";ctx.fillRect(x+3,y+1.4,width-6,.7);
    ctx.restore();
  }
  // 구역별 무기 그림. 원점은 손잡이, 날은 위쪽(-y)을 향한다.
  function weaponArt(index,flip) {
    if(index===0){icon("staff",0,0,23,flip);return;}
    ctx.save();ctx.scale(flip,1);ctx.lineJoin="round";ctx.lineCap="round";ctx.lineWidth=.9;ctx.strokeStyle=INK;
    const shape=(points,fill)=>{ctx.beginPath();points.forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py));ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.stroke();};
    if(index===1){ // 벨 부메랑
      ctx.beginPath();ctx.moveTo(-2,3);ctx.quadraticCurveTo(-5,-13,9,-21);ctx.quadraticCurveTo(3,-11,3.5,3);ctx.closePath();ctx.fillStyle="#ffcf5a";ctx.fill();ctx.stroke();
      ctx.beginPath();ctx.moveTo(-.5,-2);ctx.quadraticCurveTo(-1.5,-11,4.5,-16);ctx.strokeStyle="#fff3b8";ctx.lineWidth=1.1;ctx.stroke();ctx.strokeStyle=INK;ctx.lineWidth=.9;
      ctx.beginPath();ctx.arc(1,-5,3,0,Math.PI*2);ctx.fillStyle="#ff9db5";ctx.fill();ctx.stroke();
      ctx.fillStyle="#fff";ctx.fillRect(.2,-6.6,1.2,1.2);
    } else if(index===2){ // 스패너 해머
      shape([[-1.4,4],[1.4,4],[1.4,-16],[-1.4,-16]],"#b98a6c");
      ctx.fillStyle="#8d6250";ctx.fillRect(-1.4,-2,2.8,1);ctx.fillRect(-1.4,1,2.8,1);
      shape([[-7.5,-24],[7.5,-24],[8.5,-21],[7.5,-15],[-7.5,-15],[-8.5,-18]],"#b6c1d4");
      shape([[5,-24],[9.5,-26.5],[9.5,-20],[7,-20.5]],"#8e9bb3");
      ctx.fillStyle="#eef3fb";ctx.fillRect(-6,-22.6,10,1.2);ctx.fillStyle="#6f7b93";ctx.fillRect(-6,-17.2,12,1);
    } else if(index===3){ // 바게트 대검
      ctx.beginPath();ctx.moveTo(-3.2,-2);ctx.quadraticCurveTo(-4.6,-17,0,-29);ctx.quadraticCurveTo(4.6,-17,3.2,-2);ctx.closePath();ctx.fillStyle="#edbd7b";ctx.fill();ctx.stroke();
      ctx.strokeStyle="#b97d44";ctx.lineWidth=1;for(const y of [-7,-12.5,-18,-23]){ctx.beginPath();ctx.moveTo(-2.2,y+1.6);ctx.lineTo(2.2,y-1.6);ctx.stroke();}
      ctx.strokeStyle="#fff0cf";ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(-1.6,-5);ctx.quadraticCurveTo(-2.6,-16,-.4,-25);ctx.stroke();
      ctx.strokeStyle=INK;ctx.lineWidth=.9;shape([[-5.5,-2.6],[5.5,-2.6],[5.5,-.4],[-5.5,-.4]],"#8a62a8");shape([[-1.3,-.4],[1.3,-.4],[1.3,4.4],[-1.3,4.4]],"#5f4577");
      ctx.beginPath();ctx.arc(0,-1.5,1.1,0,Math.PI*2);ctx.fillStyle="#ffd978";ctx.fill();
    } else if(index===4){ // 빗자루 창
      shape([[-1,6],[1,6],[1,-21],[-1,-21]],"#a9785c");
      shape([[-3.6,-20],[3.6,-20],[2.4,-24.5],[-2.4,-24.5]],"#f3cf6d");
      ctx.strokeStyle="#c79a3d";ctx.lineWidth=.6;for(const dx of [-1.6,0,1.6]){ctx.beginPath();ctx.moveTo(dx,-20.4);ctx.lineTo(dx*.7,-24);ctx.stroke();}
      ctx.strokeStyle=INK;ctx.lineWidth=.9;shape([[-2.6,-24.5],[2.6,-24.5],[0,-33]],"#e4eef8");
      ctx.fillStyle="#ffffff";ctx.fillRect(-.4,-30,.8,4.5);ctx.fillStyle="#ff9db5";ctx.fillRect(-1,-4,2,2.4);
    } else { // 계산기 캐논
      shape([[2,-9],[15,-10.5],[15,-4.5],[2,-6]],"#8fa0cf");
      shape([[13.5,-12],[17,-12],[17,-3],[13.5,-3]],"#55648f");
      ctx.beginPath();ctx.arc(17,-7.5,1.5+Math.sin(performance.now()/120)*.5,0,Math.PI*2);ctx.fillStyle="#aef8ff";ctx.fill();
      shape([[-5,-14],[5,-14],[5,2],[-5,2]],"#5d6fa8");
      ctx.fillStyle="#c6fff0";ctx.fillRect(-3.6,-12.4,7.2,3.6);ctx.fillStyle="#3c7f77";ctx.fillRect(-.6,-11.4,3.4,1.2);
      for(let r=0;r<3;r++)for(let c=0;c<3;c++){ctx.fillStyle=r===2&&c===2?"#ff9db5":"#f6f1ff";ctx.fillRect(-3.6+c*2.7,-7.2+r*2.7,1.8,1.8);}
    }
    ctx.restore();
  }
  function sign(x,y,label) {
    ctx.font="9px Gowun, sans-serif";
    const width=Math.ceil(ctx.measureText(label).width)+9;
    rect(x-width/2,y,width,13,"#fff2dc"); rect(x-width/2,y+12,width,1,"#b38a96");
    ctx.fillStyle="#503b59"; ctx.textAlign="center"; ctx.fillText(label,x,y+9);
  }
  function object(obj,x,floor,time) {
    const y=floor-8+(["card","potion","star"].includes(obj.kind)?Math.sin(time*3+obj.x)*2:0);
    if(!obj.done && obj.kind!=="npc"){
      ctx.save();ctx.globalAlpha=.22+.1*Math.sin(time*3);ctx.fillStyle=obj.kind==="gate"?"#9bfff1":"#ffe49c";
      ctx.beginPath();ctx.ellipse(x,floor-12,17,20,0,0,Math.PI*2);ctx.fill();ctx.restore();
    }
    if (obj.kind==="star") {
      const sy=149-obj.h+Math.sin(time*3+obj.x)*2;
      rect(x-1,sy-5,3,11,"#f8d478"); rect(x-5,sy-1,11,3,"#f8d478");
      rect(x-3,sy-3,7,7,"#ffe59a"); rect(x-1,sy-2,3,3,"#fff8db"); return;
    }
    if (obj.kind==="npc") {
      person(x,floor,true,1,false,false,false); sign(x,floor-59,"다연쌤"); return;
    }
    if (obj.kind==="gate") {
      ctx.save();if(!obj.ready)ctx.globalAlpha=.62;const drawn=icon("portal",x,floor+2,51);ctx.restore();
      if(drawn){sign(x,floor-65,obj.label||(obj.ready?"포털 열림":"조사 후 이동"));return;}
      ctx.save();ctx.strokeStyle=obj.ready?"#c4fff5":"#c1a3de";ctx.lineWidth=3;
      ctx.beginPath();ctx.ellipse(x,floor-23,15+Math.sin(time*3),24,0,0,Math.PI*2);ctx.stroke();ctx.restore();
      rect(x-13,floor-40,26,41,"#715783");
      rect(x-10,floor-37,20,36,obj.ready?"#b5e6cb":"#564569");
      rect(x-7,floor-33,14,30,obj.ready?"#d9f7df":"#756486");
      rect(x-3,floor-29,6,4,obj.ready?"#ffffff":"#bd9cbb");
      sign(x,floor-58,obj.ready?"이동":"잠김");
      return;
    }
    if (obj.kind==="bag") {
      rect(x-7,y-5,14,3,"#6a4a71");
      rect(x-9,y-2,18,10,obj.ready?"#e29a68":"#decdb8");
      rect(x-8,y+5,16,2,"#8c576b"); rect(x-2,y,4,4,"#ffdc80"); return;
    }
    if (obj.kind==="potion") {
      if(icon("potion",x,y+6,19))return;
      rect(x-2,y-7,4,3,"#aa75c4"); rect(x-3,y-4,6,2,"#f3edff");
      rect(x-5,y-2,10,9,"#a87cdb"); rect(x-3,y,6,5,"#e5b8fb"); rect(x-3,y,2,2,"#fff"); return;
    }
    if (obj.kind==="card") {
      rect(x-6,y-7,12,14,"#634775"); rect(x-5,y-6,10,12,"#fff3ce");
      rect(x-3,y-3,6,1,"#c9a282"); rect(x-3,y,6,1,"#c9a282"); rect(x-3,y+3,4,1,"#c9a282"); return;
    }
    if(obj.mini){rect(x-36,floor+1,72,5,"#593b65");rect(x-34,floor,68,2,"#cab4b8");for(let i=0;i<7;i++)rect(x-32+i*10-(Math.floor(time*8)%10)/2,floor+3,4,1,"#ecc396");}
    if(icon("chest",x,y+7,20)){if(obj.done)sign(x,y-28,"완료");return;}
    rect(x-7,y-6,14,13,obj.done?"#8fbea5":"#d5986d");
    rect(x-6,y-5,12,4,obj.done?"#b3dfba":"#ffd198");
    rect(x-1,y-1,2,5,obj.done?"#53866e":"#9e6b73");
  }
  function draw(now) {
    frame = requestAnimationFrame(draw);
    const dt = Math.min(.05,(now-last)/1000); last=now;
    if (!active()) return;
    const ratio=canvas.clientWidth/Math.max(1,canvas.clientHeight);
    const wanted=Math.max(85,Math.min(600,h*ratio));
    if(canvas.clientHeight>0&&Math.abs(w-wanted)>1){w=wanted;canvas.width=Math.round(w*3);canvas.height=h*3;ctx.setTransform(3,0,0,3,0,0);ctx.imageSmoothingEnabled=false;}
    const s=scene(dt);
    if (!s) return;
    const p=GDP_MAPS[s.map];
    camera=Math.round(Math.max(0,Math.min(s.width-w,s.x-w/2)));
    moteClock+=dt;
    rect(0,0,w,h,p.sky);
    if(backdrop.complete && backdrop.naturalWidth) {
      const index=Object.keys(GDP_MAPS).indexOf(s.map);
      const sw=backdrop.naturalWidth/2,sh=backdrop.naturalHeight/3,tile=Math.round(172*sw/sh);
      for(let n=Math.floor(camera/tile);n*tile-camera<w;n++){
        ctx.save();
        if(n%2){ctx.translate((n+1)*tile-camera,0);ctx.scale(-1,1);}else ctx.translate(n*tile-camera,0);
        ctx.drawImage(backdrop,(index%2)*sw+1,Math.floor(index/2)*sh,sw-2,sh,0,0,tile+.5,172);
        ctx.restore();
      }
    }
    for(const pl of s.plats||[])platform(pl,p,moteClock);
    for (const obj of s.objects) object(obj,obj.x-camera,149-(obj.h||0),moteClock);
    for(const enemy of s.enemies||[]){
      const ex=enemy.x-camera, height=enemy.boss?46:enemy.elite?38:32, ground=149-enemy.h, ey=149-enemy.y;
      if(enemy.phase==="drop"){
        // 기습 예고: 착지 지점에 경고 표시 → 위에서 떨어진다
        ctx.save();ctx.globalAlpha=.45+.35*Math.sin(moteClock*24);ctx.fillStyle="#ff6f8d";ctx.beginPath();ctx.ellipse(ex,ground-1,24,4,0,0,Math.PI*2);ctx.fill();ctx.restore();
        sign(ex,ground-58,"⚠ 기습!");
        icon(enemy.icon,ex,ey,height);
        continue;
      }
      const bounce=enemy.y>enemy.h?0:Math.abs(Math.sin(moteClock*4))*2;
      ctx.save();ctx.fillStyle="#44314e35";ctx.beginPath();ctx.ellipse(ex,ground,(enemy.boss?20:13)*(enemy.y>enemy.h?.6:1),3,0,0,Math.PI*2);ctx.fill();ctx.restore();
      if(enemy.phase==="windup"){
        ctx.save();ctx.fillStyle="#f7838580";ctx.beginPath();ctx.ellipse(ex,ground-1,27,4,0,0,Math.PI*2);ctx.fill();ctx.restore();
        sign(ex,ey-height-40,enemy.pattern==="leap"?"도약 예고!":"공격 예고!");
        if(enemy.pattern==="rain")rect(enemy.aim-camera-30,146,60,2,"#f27b93");
        if(enemy.pattern==="leap"){ctx.save();ctx.globalAlpha=.5;rect(enemy.aim-camera-12,ground-1,24,2,"#f27b93");ctx.restore();}
      }
      if(enemy.phase==="recover")sign(ex,ey-height-40,"반격 기회!");
      const squash=enemy.phase==="windup"&&enemy.pattern==="leap"?.82:1;
      icon(enemy.icon,ex,ey-bounce,height*squash);
      rect(ex-17,ey-height-9,34,4,"#4c355e");rect(ex-16,ey-height-8,32*enemy.hp/enemy.max,2,enemy.boss?"#ffb14f":enemy.elite?"#c79bff":"#ec99b7");
      ctx.font="7px Gowun,sans-serif";ctx.fillStyle="#fff";ctx.textAlign="center";ctx.strokeStyle="#4c355e";ctx.lineWidth=2;
      const label=(enemy.boss?"♛ ":enemy.elite?"★ ":"")+enemy.name+" "+enemy.hp+"/"+enemy.max;
      ctx.strokeText(label,ex,ey-height-14);ctx.fillText(label,ex,ey-height-14);
    }
    person(s.x-camera,s.floorY-s.jump,false,s.direction,s.moving&&Math.floor(now/100)%2===0,s.mounted,s.bell,s.avatar,s.guarding,s.invincible);
    if(s.weapon>=0){
      const kind=["bolt","boomerang","slam","slash","thrust","beam"][s.weapon],swingP=s.swing?1-s.swing/.32:-1;
      let angle=.15,reach=0;
      if(swingP>=0){
        if(kind==="slam"||kind==="slash")angle=-.9+2.3*swingP;
        else if(kind==="thrust"){angle=1.4;reach=Math.sin(swingP*Math.PI)*9;}
        else if(kind==="beam")angle=-.12;
        else angle=-.7;
      }else if(kind==="beam")angle=0;
      ctx.save();ctx.translate(s.x-camera+s.direction*(11+reach),s.floorY-s.jump-17);ctx.rotate(s.direction*angle);weaponArt(s.weapon,s.direction);ctx.restore();
    }
    for(const hazard of s.hazards||[]){
      if(hazard.age<0)continue;
      const hx=hazard.x-camera;
      if(hazard.kind==="rain"&&hazard.age<hazard.wait){rect(hx-7,146,14,2,"#f57790");continue;}
      if(hazard.kind==="wave"){ctx.strokeStyle="#ff9c7f";ctx.lineWidth=3;ctx.beginPath();ctx.arc(hx,149-hazard.base,10,Math.PI,0);ctx.stroke();}
      else if(hazard.kind==="ball")icon("school-ball",hx,hazard.y-hazard.base+5,12);
      else if(hazard.kind==="snack")icon("school-snack",hx,hazard.y-hazard.base+5,10);
      else {rect(hx-4,hazard.y-6,8,12,"#fff4d8");rect(hx-2,hazard.y-3,4,1,"#b57a92");}
    }
    for(const shot of s.shots||[]){
      const t=Math.min(1,shot.t/shot.duration), fx=shot.fromX-camera, tx=shot.toX-camera, px=fx+(tx-fx)*t, py=shot.fromY+(shot.toY-shot.fromY)*t, big=shot.special?1.5:1;
      ctx.save();ctx.lineCap="round";
      if(shot.kind==="boomerang"){
        ctx.translate(px,py);ctx.rotate(now/38);ctx.scale(big,big);
        ctx.beginPath();ctx.moveTo(-6,3);ctx.quadraticCurveTo(0,-9,6,3);ctx.quadraticCurveTo(0,-3,-6,3);ctx.closePath();ctx.fillStyle="#ffcf5a";ctx.fill();ctx.lineWidth=.9;ctx.strokeStyle=INK;ctx.stroke();
      } else if(shot.kind==="slam"){
        ctx.strokeStyle="#ffe097";ctx.lineWidth=2.5*big;ctx.globalAlpha=1-t*.6;
        ctx.beginPath();ctx.arc(tx,shot.toY+22,(6+t*20)*big,Math.PI,0);ctx.stroke();
        ctx.strokeStyle="#fff";ctx.lineWidth=1;for(let j=0;j<5;j++){const a=Math.PI+(j+.5)*Math.PI/5;ctx.beginPath();ctx.moveTo(tx+Math.cos(a)*8,shot.toY+20+Math.sin(a)*8);ctx.lineTo(tx+Math.cos(a)*(14+t*14),shot.toY+20+Math.sin(a)*(14+t*14));ctx.stroke();}
      } else if(shot.kind==="slash"){
        ctx.translate(px-shot.dir*8,py);ctx.scale(shot.dir*big,big);ctx.globalAlpha=1-t*.5;
        ctx.beginPath();ctx.arc(0,0,17,-1.15,1.15);ctx.strokeStyle="#ffe9b0";ctx.lineWidth=4.5*(1-t)+1.2;ctx.stroke();
        ctx.beginPath();ctx.arc(-2,0,17,-.9,.9);ctx.strokeStyle="#fff";ctx.lineWidth=1.2;ctx.stroke();
      } else if(shot.kind==="thrust"){
        ctx.strokeStyle="#dff6ff";ctx.lineWidth=2.4*big;ctx.globalAlpha=.9;ctx.beginPath();ctx.moveTo(fx,shot.fromY);ctx.lineTo(px,py);ctx.stroke();
        ctx.fillStyle="#fff";ctx.beginPath();ctx.moveTo(px+shot.dir*7,py);ctx.lineTo(px-shot.dir*2,py-3.4);ctx.lineTo(px-shot.dir*2,py+3.4);ctx.closePath();ctx.fill();
      } else if(shot.kind==="beam"){
        ctx.shadowColor="#8ff3ff";ctx.shadowBlur=10;ctx.strokeStyle="#8ff3ff";ctx.lineWidth=(5-3*t)*big;ctx.beginPath();ctx.moveTo(fx+shot.dir*19,shot.fromY-2);ctx.lineTo(px,py);ctx.stroke();
        ctx.shadowBlur=0;ctx.strokeStyle="#fff";ctx.lineWidth=1.4*big;ctx.stroke();
        ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(px,py,(2.5+t*2)*big,0,Math.PI*2);ctx.fill();
      } else {
        ctx.shadowColor="#a4fff2";ctx.shadowBlur=12;ctx.fillStyle="#e6fff5";ctx.beginPath();ctx.arc(px,py,3*big,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
        for(let j=1;j<=3;j++)rect(px-j*2*shot.dir,py-1,2,2,"#98f1d9");
      }
      ctx.restore();
    }
    for(const spark of s.sparks||[]){
      ctx.save();ctx.globalAlpha=Math.max(0,1-spark.t/.75);
      for(let j=0;j<10;j++){const angle=j*Math.PI/5,dist=spark.t*50;rect(spark.x-camera+Math.cos(angle)*dist,spark.y+Math.sin(angle)*dist,2,2,j%2?"#ffe097":"#aeffe9");}
      ctx.font="bold 11px Gowun,sans-serif";ctx.fillStyle="#fff6bb";ctx.strokeStyle="#644572";ctx.lineWidth=2;ctx.textAlign="center";
      const label=spark.label||(spark.killed?"승리!":"HIT!");ctx.strokeText(label,spark.x-camera,spark.y-15-spark.t*20);ctx.fillText(label,spark.x-camera,spark.y-15-spark.t*20);ctx.restore();
    }
    if(s.hurtFlash>0){ctx.save();ctx.fillStyle="#f56c8240";ctx.fillRect(0,0,w,h);ctx.restore();}
    if(s.near){
      const x=s.near.x-camera,y=98-(s.near.h||0);
      rect(x-7,y,14,11,"#513968");
      ctx.font="bold 8px sans-serif";ctx.fillStyle="#fff";ctx.textAlign="center";ctx.fillText("E",x,y+8);
    }
    for(let i=0;i<9;i++){
      const x=(i*47+Math.sin(moteClock+i)*7)%w;
      const y=22+(i*37+Math.floor(moteClock*3))%105;
      rect(x,y,1+(i%2),1,i%2?"#fff1cc":"#fff2f2");
    }
  }
  frame=requestAnimationFrame(draw);
  return {stop:()=>cancelAnimationFrame(frame)};
}
