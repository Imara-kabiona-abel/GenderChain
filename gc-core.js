/* GenderChain : fonctions partagées (hachage, Merkle, texte sécurisé). Aucune dépendance. */
(function(){
"use strict";
var K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
function sha256(s){
  var b=new TextEncoder().encode(s),n=b.length,w=new Array(64),i,j,m=[];
  for(i=0;i<n;i++)m[i>>2]|=b[i]<<(24-(i%4)*8);
  m[n>>2]|=0x80<<(24-(n%4)*8);m[(((n+8)>>6)+1)*16-1]=n*8;
  for(i=0;i<m.length;i++)if(m[i]===undefined)m[i]=0;
  var h=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  for(i=0;i<m.length;i+=16){
    var a=h.slice();
    for(j=0;j<64;j++){
      if(j<16)w[j]=m[i+j]|0;else{var x=w[j-15],y=w[j-2];
        w[j]=(w[j-16]+(((x>>>7)|(x<<25))^((x>>>18)|(x<<14))^(x>>>3))+w[j-7]+(((y>>>17)|(y<<15))^((y>>>19)|(y<<13))^(y>>>10)))|0}
      var e=a[4],t1=(a[7]+(((e>>>6)|(e<<26))^((e>>>11)|(e<<21))^((e>>>25)|(e<<7)))+((e&a[5])^(~e&a[6]))+K[j]+w[j])|0;
      var q=a[0],t2=((((q>>>2)|(q<<30))^((q>>>13)|(q<<19))^((q>>>22)|(q<<10)))+((q&a[1])^(q&a[2])^(a[1]&a[2])))|0;
      a=[(t1+t2)|0,a[0],a[1],a[2],(a[3]+t1)|0,a[4],a[5],a[6]];
    }
    for(j=0;j<8;j++)h[j]=(h[j]+a[j])|0;
  }
  return h.map(function(v){return('00000000'+(v>>>0).toString(16)).slice(-8)}).join('');
}

/* Échappement complet (y compris les guillemets : indispensable dans les attributs HTML) */
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')}

/* Mini-Markdown sûr : titres (##), listes (-), **gras**, liens https/mailto. Le HTML saisi est neutralisé. */
function md(src){
  var out=[],list=false;
  function inl(s){s=esc(s);
    s=s.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>');
    return s.replace(/\[([^\]]+)\]\((https:\/\/[^\s)"]+|mailto:[^\s)"]+)\)/g,'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')}
  String(src||'').split(/\r?\n/).forEach(function(l){var m;
    if((m=l.match(/^- (.+)/))){if(!list){out.push('<ul>');list=true}out.push('<li>'+inl(m[1])+'</li>');return}
    if(list){out.push('</ul>');list=false}
    if((m=l.match(/^## (.+)/)))out.push('<h3>'+inl(m[1])+'</h3>');else if(l.trim())out.push('<p>'+inl(l)+'</p>')});
  if(list)out.push('</ul>');return out.join('')}

/* Certificats : empreinte d'un certificat, feuille de Merkle, racine */
function certHash(c){return sha256('gc-cert|v1|'+JSON.stringify([c.code,c.holder_name,c.kind,c.title,c.issued_on,c.issuer]))}
function leaf(h){return sha256('leaf|'+h)}
function root(leaves){var L=leaves.slice().sort();if(!L.length)return'';
  while(L.length>1){var N=[];for(var i=0;i<L.length;i+=2)N.push(i+1<L.length?sha256('node|'+L[i]+L[i+1]):L[i]);L=N}return L[0]}
function genCode(){var A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',b=new Uint8Array(10),s='';crypto.getRandomValues(b);
  for(var i=0;i<10;i++)s+=A[b[i]%32];return'GC-'+s}
function lang(){var r=document.querySelector("input[name='lang']:checked");return r&&r.value==='en'?'en':'fr'}
function explorer(net,tx){return(net==='mainnet'?'https://cardanoscan.io/transaction/':'https://preprod.cardanoscan.io/transaction/')+tx}

window.GCore={sha256:sha256,esc:esc,md:md,certHash:certHash,leaf:leaf,root:root,genCode:genCode,lang:lang,explorer:explorer};
})();
