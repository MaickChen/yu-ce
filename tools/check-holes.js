const Stack = require('../sprite-stack.js');
const stacks = require('../stack-samples.js');
let bad = 0, total = 0;
for (const st of stacks) {
  let holes = 0, views = 0;
  for (let yaw = 0; yaw < 360; yaw += 7) for (const pitch of [0, 8, 15, 25, 35, 45, 60, 75, 90]) for (const layers of [st.layers, Math.ceil(st.layers/2), 3]) {
    const img = Stack.renderImage(st, { yaw, pitch, layers });
    const { w, h, rgba } = img;
    const seen = new Uint8Array(w*h);
    const q = [];
    const push = (x,y) => { if (x<0||y<0||x>=w||y>=h) return; const k=y*w+x; if (seen[k] || rgba[k*4+3]) return; seen[k]=1; q.push(k); };
    for (let x=0;x<w;x++){push(x,0);push(x,h-1);} for (let y=0;y<h;y++){push(0,y);push(w-1,y);}
    while (q.length){ const k=q.pop(); const x=k%w, y=(k-x)/w; push(x+1,y);push(x-1,y);push(x,y+1);push(x,y-1); }
    let inner = 0;
    for (let k=0;k<w*h;k++) if (!rgba[k*4+3] && !seen[k]) inner++;
    views++; total++;
    if (inner) { holes++; bad++; if (holes < 4) console.log(st.id, yaw, pitch, layers, 'holes', inner); }
  }
  console.log(st.id, 'views', views, 'with enclosed holes', holes);
}
console.log('total', total, 'bad', bad);
